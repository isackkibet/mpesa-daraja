"""Business logic for payment operations, callbacks and reconciliation."""
import hashlib
import json
import logging
from datetime import timedelta
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.db import transaction as db_transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.applications.models import Application, Credential
from apps.monitoring.models import CallbackLog

from .models import Transaction

logger = logging.getLogger("apps.payments")

VALID_ENVIRONMENTS = {e.value for e in Credential.Environment}


def resolve_credential(user, application_id, environment: str):
    if environment not in VALID_ENVIRONMENTS:
        raise ValidationError({"environment": ["Invalid environment."]})
    app = get_object_or_404(Application, pk=application_id, developer=user)
    credential = Credential.objects.filter(
        application=app, environment=environment
    ).first()
    if credential is None:
        raise ValidationError(
            {"credential": [f"No {environment} credentials configured for this application."]}
        )
    if not (credential.consumer_key and credential.consumer_secret):
        raise ValidationError(
            {"credential": ["Consumer key and consumer secret are required."]}
        )
    return app, credential


def callback_base() -> str:
    return settings.CALLBACK_BASE_URL.rstrip("/")


def stk_callback_url(application: Application, credential: Credential, environment: str) -> str:
    if credential.callback_url:
        return credential.callback_url
    return (
        f"{callback_base()}/api/callbacks/{environment}/stk/"
        f"{application.callback_token}/"
    )


def c2b_callback_urls(application: Application, environment: str) -> dict:
    token = application.callback_token
    return {
        "validation": f"{callback_base()}/api/callbacks/{environment}/c2b/validation/{token}/",
        "confirmation": f"{callback_base()}/api/callbacks/{environment}/c2b/confirmation/{token}/",
    }


def b2c_callback_urls(application: Application, environment: str) -> dict:
    token = application.callback_token
    return {
        "result": f"{callback_base()}/api/callbacks/{environment}/b2c/result/{token}/",
        "timeout": f"{callback_base()}/api/callbacks/{environment}/b2c/timeout/{token}/",
    }


def transaction_status_callback_url(application: Application, environment: str) -> str:
    return (
        f"{callback_base()}/api/callbacks/{environment}/transaction/result/"
        f"{application.callback_token}/"
    )


# ---------------------------------------------------------------------------
# Small parsing helpers
# ---------------------------------------------------------------------------
def _dec(value, default=Decimal("0.00")):
    if value is None or value == "":
        return default
    try:
        return Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        return default


def _stk_metadata(stk_callback: dict) -> dict:
    meta = {}
    items = (stk_callback.get("CallbackMetadata") or {}).get("Item") or []
    for item in items:
        if isinstance(item, dict):
            meta[item.get("Name")] = item.get("Value")
    return meta


def _result_parameters(result: dict) -> dict:
    params = {}
    items = (result.get("ResultParameters") or {}).get("ResultParameter") or []
    for item in items:
        if isinstance(item, dict):
            params[item.get("Key")] = item.get("Value")
    return params


# ---------------------------------------------------------------------------
# Idempotency
# ---------------------------------------------------------------------------
def build_idempotency_key(application: Application, callback_type: str, payload: dict) -> str:
    if callback_type == CallbackLog.CallbackType.STK:
        stk = (payload.get("Body") or {}).get("stkCallback") or {}
        ident = f"{stk.get('CheckoutRequestID')}:{stk.get('ResultCode')}"
    elif callback_type == CallbackLog.CallbackType.C2B_CONFIRMATION:
        ident = str(payload.get("TransID"))
    elif callback_type == CallbackLog.CallbackType.C2B_VALIDATION:
        ident = f"{payload.get('TransID')}:{payload.get('TransAmount')}"
    elif callback_type in {
        CallbackLog.CallbackType.B2C_RESULT,
        CallbackLog.CallbackType.TRANSACTION_RESULT,
    }:
        result = payload.get("Result") or {}
        ident = (
            f"{result.get('ConversationID') or result.get('TransactionID')}:"
            f"{result.get('ResultCode')}"
        )
    elif callback_type == CallbackLog.CallbackType.B2C_TIMEOUT:
        result = payload.get("Result") or {}
        ident = str(
            result.get("OriginatorConversationID") or result.get("ConversationID")
        )
    else:  # pragma: no cover - defensive
        ident = "unknown"

    key = f"{application.id}:{callback_type}:{ident}"
    if len(key) > 120 or ident in {"None", "None:None", ""}:
        digest = hashlib.sha256(
            json.dumps(payload, sort_keys=True, default=str).encode()
        ).hexdigest()
        key = f"{application.id}:{callback_type}:{digest}"
    return key[:128]


# ---------------------------------------------------------------------------
# Callback processors
# ---------------------------------------------------------------------------
def process_stk_callback(application, environment, payload) -> Transaction:
    stk = (payload.get("Body") or {}).get("stkCallback") or {}
    checkout_id = stk.get("CheckoutRequestID", "")
    result_code = str(stk.get("ResultCode", ""))
    metadata = _stk_metadata(stk)

    with db_transaction.atomic():
        txn = (
            Transaction.objects.select_for_update()
            .filter(application=application, checkout_request_id=checkout_id)
            .first()
        )
        if txn is None:
            txn = Transaction(
                application=application,
                environment=environment,
                transaction_type=Transaction.Type.STK,
                checkout_request_id=checkout_id,
            )
        txn.callback_payload = payload
        txn.result_code = result_code
        txn.result_desc = stk.get("ResultDesc", "")
        if result_code == "0":
            txn.status = Transaction.Status.SUCCESS
            txn.mpesa_receipt_number = str(metadata.get("MpesaReceiptNumber") or "")
            if metadata.get("Amount") is not None:
                txn.amount = _dec(metadata.get("Amount"), txn.amount)
            if metadata.get("PhoneNumber"):
                txn.phone_number = str(metadata.get("PhoneNumber"))
            if txn.mpesa_receipt_number:
                txn.is_reconciled = True
                txn.reconciled_at = timezone.now()
        else:
            txn.status = Transaction.Status.FAILED
        txn.save()
    return txn


def process_c2b_validation(application, environment, payload) -> Transaction | None:
    # Validation determines whether a C2B payment should be accepted. This
    # toolkit accepts validly formed requests; confirmation records the payment.
    return None


def process_c2b_confirmation(application, environment, payload) -> Transaction:
    trans_id = str(payload.get("TransID") or "")
    with db_transaction.atomic():
        txn = (
            Transaction.objects.select_for_update()
            .filter(application=application, mpesa_receipt_number=trans_id)
            .first()
        )
        if txn is None:
            txn = Transaction(
                application=application,
                environment=environment,
                transaction_type=Transaction.Type.C2B,
            )
        txn.mpesa_receipt_number = trans_id
        txn.amount = _dec(payload.get("TransAmount"), txn.amount)
        txn.phone_number = str(payload.get("MSISDN") or txn.phone_number or "")
        txn.account_reference = str(
            payload.get("BillRefNumber") or txn.account_reference or ""
        )[:100]
        txn.transaction_desc = str(payload.get("TransactionType") or "C2B payment")[:255]
        txn.status = Transaction.Status.SUCCESS
        txn.result_code = "0"
        txn.result_desc = "C2B payment received."
        txn.callback_payload = payload
        txn.metadata = {**(txn.metadata or {}), "org_account_balance": payload.get("OrgAccountBalance")}
        txn.is_reconciled = True
        txn.reconciled_at = timezone.now()
        txn.save()
    return txn


def _find_b2c_transaction(application, result: dict):
    conversation_id = result.get("ConversationID")
    originator_id = result.get("OriginatorConversationID")
    transaction_id = result.get("TransactionID")
    qs = Transaction.objects.select_for_update().filter(application=application)
    if conversation_id:
        found = qs.filter(conversation_id=conversation_id).first()
        if found:
            return found
    if originator_id:
        found = qs.filter(originator_conversation_id=originator_id).first()
        if found:
            return found
    if transaction_id:
        found = qs.filter(mpesa_receipt_number=transaction_id).first()
        if found:
            return found
    return None


def process_b2c_result(application, environment, payload) -> Transaction:
    result = payload.get("Result") or {}
    code = str(result.get("ResultCode", ""))
    params = _result_parameters(result)

    with db_transaction.atomic():
        txn = _find_b2c_transaction(application, result)
        if txn is None:
            txn = Transaction(
                application=application,
                environment=environment,
                transaction_type=Transaction.Type.B2C,
            )
        txn.conversation_id = str(result.get("ConversationID") or txn.conversation_id or "")
        txn.originator_conversation_id = str(
            result.get("OriginatorConversationID") or txn.originator_conversation_id or ""
        )
        txn.result_code = code
        txn.result_desc = result.get("ResultDesc", "")
        txn.callback_payload = payload
        if code == "0":
            txn.status = Transaction.Status.SUCCESS
            txn.mpesa_receipt_number = str(
                result.get("TransactionID") or txn.mpesa_receipt_number or ""
            )
            if params.get("TransactionAmount") is not None:
                txn.amount = _dec(params.get("TransactionAmount"), txn.amount)
            if params.get("ReceiverPartyPublicName"):
                txn.metadata = {
                    **(txn.metadata or {}),
                    "receiver": params.get("ReceiverPartyPublicName"),
                }
            txn.is_reconciled = bool(txn.mpesa_receipt_number)
            if txn.is_reconciled:
                txn.reconciled_at = timezone.now()
        else:
            txn.status = Transaction.Status.FAILED
        txn.save()
    return txn


def process_b2c_timeout(application, environment, payload) -> Transaction:
    result = payload.get("Result") or {}
    with db_transaction.atomic():
        txn = _find_b2c_transaction(application, result)
        if txn is None:
            txn = Transaction(
                application=application,
                environment=environment,
                transaction_type=Transaction.Type.B2C,
            )
        txn.status = Transaction.Status.FAILED
        txn.result_code = str(result.get("ResultCode", ""))
        txn.result_desc = result.get("ResultDesc") or "The request timed out."
        txn.callback_payload = payload
        txn.save()
    return txn


def process_transaction_status_result(application, environment, payload) -> Transaction:
    result = payload.get("Result") or {}
    code = str(result.get("ResultCode", ""))
    params = _result_parameters(result)
    with db_transaction.atomic():
        txn = _find_b2c_transaction(application, result)
        if txn is None:
            txn = Transaction(
                application=application,
                environment=environment,
                transaction_type=Transaction.Type.QUERY,
                metadata={"source": "transaction_status"},
            )
        txn.conversation_id = str(result.get("ConversationID") or txn.conversation_id or "")
        txn.result_code = code
        txn.result_desc = result.get("ResultDesc", "")
        txn.callback_payload = payload
        if code == "0":
            txn.status = Transaction.Status.SUCCESS
            txn.mpesa_receipt_number = str(
                result.get("TransactionID") or txn.mpesa_receipt_number or ""
            )
            if params.get("Amount") is not None:
                txn.amount = _dec(params.get("Amount"), txn.amount)
            txn.is_reconciled = bool(txn.mpesa_receipt_number)
            if txn.is_reconciled:
                txn.reconciled_at = timezone.now()
        else:
            txn.status = Transaction.Status.FAILED
        txn.save()
    return txn


PROCESSORS = {
    CallbackLog.CallbackType.STK: process_stk_callback,
    CallbackLog.CallbackType.C2B_VALIDATION: process_c2b_validation,
    CallbackLog.CallbackType.C2B_CONFIRMATION: process_c2b_confirmation,
    CallbackLog.CallbackType.B2C_RESULT: process_b2c_result,
    CallbackLog.CallbackType.B2C_TIMEOUT: process_b2c_timeout,
    CallbackLog.CallbackType.TRANSACTION_RESULT: process_transaction_status_result,
}


def ingest_callback(application, environment, callback_type, payload, headers) -> tuple[CallbackLog, bool]:
    """Persist an inbound callback exactly once and process it.

    Returns ``(callback_log, created)``. When ``created`` is False the callback
    is a duplicate delivery and must not be processed again.
    """
    key = build_idempotency_key(application, callback_type, payload)
    log, created = CallbackLog.objects.get_or_create(
        idempotency_key=key,
        defaults={
            "application": application,
            "callback_type": callback_type,
            "environment": environment,
            "payload": payload,
            "headers": headers,
        },
    )
    if not created:
        return log, False

    try:
        processor = PROCESSORS[callback_type]
        txn = processor(application, environment, payload)
        log.transaction = txn
        log.processed = True
        log.processing_result = "Callback processed successfully."
    except Exception as exc:  # pragma: no cover - defensive
        logger.exception("Failed to process %s callback", callback_type)
        log.processed = False
        log.processing_result = f"Processing error: {exc}"
    log.save()
    return log, True


# ---------------------------------------------------------------------------
# Reconciliation
# ---------------------------------------------------------------------------
def run_reconciliation(application, environment, start=None, end=None) -> dict:
    qs = Transaction.objects.filter(application=application, environment=environment)
    if start:
        qs = qs.filter(created_at__gte=start)
    if end:
        qs = qs.filter(created_at__lte=end)

    now = timezone.now()
    stale_cutoff = now - timedelta(minutes=30)

    success_with_receipt = qs.filter(
        status=Transaction.Status.SUCCESS
    ).exclude(mpesa_receipt_number="")
    missing_receipt = qs.filter(status=Transaction.Status.SUCCESS, mpesa_receipt_number="")
    stale_pending = qs.filter(status=Transaction.Status.PENDING, created_at__lt=stale_cutoff)

    reconciled_count = success_with_receipt.filter(is_reconciled=False).update(
        is_reconciled=True, reconciled_at=now
    )

    total = qs.count()
    success = qs.filter(status=Transaction.Status.SUCCESS)
    failed = qs.filter(status=Transaction.Status.FAILED)
    pending = qs.filter(status=Transaction.Status.PENDING)

    return {
        "application": str(application.id),
        "environment": environment,
        "period": {
            "start": start.isoformat() if start else None,
            "end": end.isoformat() if end else None,
        },
        "totals": {
            "transactions": total,
            "successful": success.count(),
            "failed": failed.count(),
            "pending": pending.count(),
            "success_amount": str(
                sum((t.amount for t in success), Decimal("0.00"))
            ),
            "failed_amount": str(sum((t.amount for t in failed), Decimal("0.00"))),
            "pending_amount": str(sum((t.amount for t in pending), Decimal("0.00"))),
        },
        "newly_reconciled": reconciled_count,
        "exceptions": {
            "missing_receipt": [
                {
                    "id": str(t.id),
                    "amount": str(t.amount),
                    "type": t.transaction_type,
                    "created_at": t.created_at.isoformat(),
                }
                for t in missing_receipt[:100]
            ],
            "stale_pending": [
                {
                    "id": str(t.id),
                    "amount": str(t.amount),
                    "type": t.transaction_type,
                    "created_at": t.created_at.isoformat(),
                }
                for t in stale_pending[:100]
            ],
        },
    }
