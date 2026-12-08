from django.db.models import Q
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.applications.models import Application
from apps.common.daraja import DarajaClient

from .models import Transaction
from .serializers import (
    AccountBalanceSerializer,
    B2CPushSerializer,
    C2BRegisterSerializer,
    C2BSimulateSerializer,
    ReconcileSerializer,
    STKPushSerializer,
    STKQuerySerializer,
    TransactionSerializer,
    TransactionStatusSerializer,
)
from .services import (
    b2c_callback_urls,
    c2b_callback_urls,
    resolve_credential,
    stk_callback_url,
    transaction_status_callback_url,
)


def _daraja_payload(result, message_success, message_error=None):
    return {
        "success": result.ok,
        "message": (message_success if result.ok else (result.error or message_error)),
        "daraja": result.as_dict(),
    }


class STKPushView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "payment"

    def post(self, request):
        serializer = STKPushSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        app, credential = resolve_credential(
            request.user, data["application"], data["environment"]
        )
        if not credential.passkey:
            return Response(
                {
                    "success": False,
                    "message": "A Lipa na M-Pesa passkey is required for STK Push. "
                    "Add it under application credentials.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        callback_url = stk_callback_url(app, credential, data["environment"])
        result = DarajaClient(credential).stk_push(
            phone_number=data["phone_number"],
            amount=str(data["amount"]),
            account_reference=data["account_reference"],
            transaction_desc=data["transaction_desc"] or "Payment",
            callback_url=callback_url,
        )
        response_data = result.data or {}
        txn = Transaction.objects.create(
            application=app,
            environment=data["environment"],
            transaction_type=Transaction.Type.STK,
            status=Transaction.Status.PENDING if result.ok else Transaction.Status.FAILED,
            merchant_request_id=str(response_data.get("MerchantRequestID", "")),
            checkout_request_id=str(response_data.get("CheckoutRequestID", "")),
            amount=data["amount"],
            phone_number=data["phone_number"],
            account_reference=data["account_reference"],
            transaction_desc=data["transaction_desc"] or "Payment",
            result_code=str(response_data.get("ResponseCode", "")) if result.ok else "",
            result_desc=result.error or response_data.get("ResponseDescription", ""),
            request_payload=result.request_payload or {},
            response_payload=response_data,
            metadata={"callback_url": callback_url},
        )
        body = _daraja_payload(result, "STK Push request accepted for processing.")
        body["transaction"] = TransactionSerializer(txn).data
        return Response(body, status=status.HTTP_201_CREATED)


class STKQueryView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "payment"

    def post(self, request):
        serializer = STKQuerySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        app, credential = resolve_credential(
            request.user, data["application"], data["environment"]
        )
        result = DarajaClient(credential).stk_query(
            checkout_request_id=data["checkout_request_id"]
        )

        txn = Transaction.objects.filter(
            application=app, checkout_request_id=data["checkout_request_id"]
        ).first()
        if txn and result.ok:
            response_data = result.data or {}
            code = str(response_data.get("ResultCode", ""))
            txn.result_code = code
            txn.result_desc = response_data.get("ResultDesc", "")
            txn.response_payload = response_data
            if code == "0":
                txn.status = Transaction.Status.SUCCESS
            elif code == "1037":
                txn.status = Transaction.Status.PENDING
            else:
                txn.status = Transaction.Status.FAILED
            txn.save()

        body = _daraja_payload(result, "STK query completed.")
        if txn:
            body["transaction"] = TransactionSerializer(txn).data
        return Response(body)


class C2BRegisterView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "payment"

    def post(self, request):
        serializer = C2BRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        app, credential = resolve_credential(
            request.user, data["application"], data["environment"]
        )
        urls = c2b_callback_urls(app, data["environment"])
        result = DarajaClient(credential).c2b_register_url(
            confirmation_url=urls["confirmation"],
            validation_url=urls["validation"],
            response_type=data["response_type"],
        )
        body = _daraja_payload(result, "C2B callback URLs registered with Daraja.")
        body["callback_urls"] = urls
        return Response(body)


class C2BSimulateView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "payment"

    def post(self, request):
        serializer = C2BSimulateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        app, credential = resolve_credential(
            request.user, data["application"], data["environment"]
        )
        result = DarajaClient(credential).c2b_simulate(
            phone_number=data["phone_number"],
            amount=str(data["amount"]),
            command_id=data["command_id"],
            account_reference=data["account_reference"],
        )
        if result.ok:
            # Record a pending entry so the request is visible immediately; the
            # confirmation callback will attach the M-Pesa receipt number.
            Transaction.objects.create(
                application=app,
                environment=data["environment"],
                transaction_type=Transaction.Type.C2B,
                status=Transaction.Status.PENDING,
                amount=data["amount"],
                phone_number=data["phone_number"],
                account_reference=data["account_reference"],
                transaction_desc="C2B simulation",
                request_payload=result.request_payload or {},
                response_payload=result.data or {},
                metadata={"simulated": True},
            )
        return Response(
            _daraja_payload(result, "C2B payment simulation submitted to Daraja.")
        )


class B2CPushView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "payment"

    def post(self, request):
        serializer = B2CPushSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        app, credential = resolve_credential(
            request.user, data["application"], data["environment"]
        )
        if not (credential.initiator_name and credential.security_credential):
            return Response(
                {
                    "success": False,
                    "message": "B2C requires an initiator name and security credential. "
                    "Add them under application credentials.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        urls = b2c_callback_urls(app, data["environment"])
        result = DarajaClient(credential).b2c_payment(
            phone_number=data["phone_number"],
            amount=str(data["amount"]),
            command_id=data["command_id"],
            remarks=data["remarks"] or "Payment",
            occasion=data["occasion"] or "",
            result_url=urls["result"],
            timeout_url=urls["timeout"],
        )
        response_data = result.data or {}
        txn = Transaction.objects.create(
            application=app,
            environment=data["environment"],
            transaction_type=Transaction.Type.B2C,
            status=Transaction.Status.PENDING if result.ok else Transaction.Status.FAILED,
            conversation_id=str(response_data.get("ConversationID", "")),
            originator_conversation_id=str(
                response_data.get("OriginatorConversationID", "")
            ),
            amount=data["amount"],
            phone_number=data["phone_number"],
            account_reference=data["occasion"] or "",
            transaction_desc=data["remarks"] or "B2C payment",
            result_code=str(response_data.get("ResponseCode", "")) if result.ok else "",
            result_desc=result.error or response_data.get("ResponseDescription", ""),
            request_payload=result.request_payload or {},
            response_payload=response_data,
            metadata={"command_id": data["command_id"]},
        )
        body = _daraja_payload(result, "B2C payment request accepted for processing.")
        body["transaction"] = TransactionSerializer(txn).data
        return Response(body, status=status.HTTP_201_CREATED)


class TransactionStatusView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "payment"

    def post(self, request):
        serializer = TransactionStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        app, credential = resolve_credential(
            request.user, data["application"], data["environment"]
        )
        if not (credential.initiator_name and credential.security_credential):
            return Response(
                {
                    "success": False,
                    "message": "Transaction status queries require an initiator name "
                    "and security credential.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        result = DarajaClient(credential).transaction_status(
            transaction_id=data["transaction_id"],
            party_a=data["party_a"],
            identifier_type=data["identifier_type"],
            remarks=data["remarks"],
            result_url=transaction_status_callback_url(app, data["environment"]),
            timeout_url=b2c_callback_urls(app, data["environment"])["timeout"],
        )
        return Response(
            _daraja_payload(result, "Transaction status query submitted to Daraja.")
        )


class AccountBalanceView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "payment"

    def post(self, request):
        serializer = AccountBalanceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        app, credential = resolve_credential(
            request.user, data["application"], data["environment"]
        )
        if not (credential.initiator_name and credential.security_credential):
            return Response(
                {
                    "success": False,
                    "message": "Account balance queries require an initiator name "
                    "and security credential.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        result = DarajaClient(credential).account_balance(
            result_url=transaction_status_callback_url(app, data["environment"]),
            timeout_url=b2c_callback_urls(app, data["environment"])["timeout"],
            identifier_type=data["identifier_type"],
        )
        return Response(
            _daraja_payload(result, "Account balance query submitted to Daraja.")
        )


class TransactionViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = TransactionSerializer

    def get_queryset(self):
        qs = Transaction.objects.filter(
            application__developer=self.request.user
        ).select_related("application")
        params = self.request.query_params

        if app_id := params.get("application"):
            qs = qs.filter(application_id=app_id)
        if environment := params.get("environment"):
            qs = qs.filter(environment=environment)
        if txn_type := params.get("type"):
            qs = qs.filter(transaction_type=txn_type)
        if txn_status := params.get("status"):
            qs = qs.filter(status=txn_status)
        if reconciled := params.get("is_reconciled"):
            qs = qs.filter(is_reconciled=reconciled.lower() in {"1", "true", "yes"})
        if search := params.get("search"):
            qs = qs.filter(
                Q(mpesa_receipt_number__icontains=search)
                | Q(phone_number__icontains=search)
                | Q(checkout_request_id__icontains=search)
                | Q(conversation_id__icontains=search)
                | Q(account_reference__icontains=search)
            )
        if start := params.get("start"):
            parsed = parse_datetime(start)
            if parsed:
                qs = qs.filter(created_at__gte=parsed)
        if end := params.get("end"):
            parsed = parse_datetime(end)
            if parsed:
                qs = qs.filter(created_at__lte=parsed)
        return qs

    @action(detail=True, methods=["post"])
    def reconcile(self, request, pk=None):
        txn = self.get_object()
        serializer = ReconcileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        if data.get("status"):
            txn.status = data["status"]
        if data.get("mpesa_receipt_number") is not None:
            txn.mpesa_receipt_number = data["mpesa_receipt_number"]
        txn.is_reconciled = True
        txn.reconciled_at = timezone.now()
        note = data.get("note")
        if note:
            txn.metadata = {**(txn.metadata or {}), "reconciliation_note": note}
        txn.save()
        return Response(
            {"success": True, "message": "Transaction reconciled.", "transaction": TransactionSerializer(txn).data}
        )
