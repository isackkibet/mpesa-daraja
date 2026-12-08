from datetime import datetime

from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.applications.models import Application
from apps.monitoring.models import CallbackLog
from apps.monitoring.serializers import CallbackLogSerializer

from .models import Transaction
from .serializers import CallbackSimulationSerializer
from .services import VALID_ENVIRONMENTS, ingest_callback

SAFE_HEADERS = {"user-agent", "content-type", "x-forwarded-for", "x-real-ip"}


class BaseCallbackView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_scope = "callback"
    callback_type: str | None = None

    def post(self, request, environment, token):
        if environment not in VALID_ENVIRONMENTS:
            return Response(
                {"ResultCode": "1", "ResultDesc": "Invalid environment."},
                status=status.HTTP_404_NOT_FOUND,
            )
        application = get_object_or_404(Application, callback_token=token)
        headers = {
            key: value
            for key, value in request.headers.items()
            if key.lower() in SAFE_HEADERS
        }
        payload = request.data if isinstance(request.data, dict) else {}
        log, created = ingest_callback(
            application, environment, self.callback_type, payload, headers
        )
        return Response(
            {
                "ResultCode": "0",
                "ResultDesc": "Accepted",
                "duplicate": not created,
                "processed": log.processed,
            }
        )


class StkCallbackView(BaseCallbackView):
    callback_type = CallbackLog.CallbackType.STK


class C2BValidationView(BaseCallbackView):
    callback_type = CallbackLog.CallbackType.C2B_VALIDATION


class C2BConfirmationView(BaseCallbackView):
    callback_type = CallbackLog.CallbackType.C2B_CONFIRMATION


class B2CResultView(BaseCallbackView):
    callback_type = CallbackLog.CallbackType.B2C_RESULT


class B2CTimeoutView(BaseCallbackView):
    callback_type = CallbackLog.CallbackType.B2C_TIMEOUT


class TransactionResultView(BaseCallbackView):
    callback_type = CallbackLog.CallbackType.TRANSACTION_RESULT


# ---------------------------------------------------------------------------
# Sample payload builder used by the in-app callback simulator
# ---------------------------------------------------------------------------
def build_sample_payload(callback_type: str, txn: Transaction | None) -> dict:
    now = datetime.now().strftime("%Y%m%d%H%M%S")
    amount = float(txn.amount) if txn else 10.0
    phone = txn.phone_number if txn else "254708374149"
    receipt = (txn.mpesa_receipt_number if txn else "") or f"T{now[-9:]}"

    if callback_type == CallbackLog.CallbackType.STK:
        checkout = txn.checkout_request_id if txn else f"ws_CO_{now}"
        merchant = txn.merchant_request_id if txn else f"mr_{now}"
        return {
            "Body": {
                "stkCallback": {
                    "MerchantRequestID": merchant,
                    "CheckoutRequestID": checkout,
                    "ResultCode": 0,
                    "ResultDesc": "The service request is processed successfully.",
                    "CallbackMetadata": {
                        "Item": [
                            {"Name": "Amount", "Value": amount},
                            {"Name": "MpesaReceiptNumber", "Value": receipt},
                            {"Name": "TransactionDate", "Value": int(now)},
                            {"Name": "PhoneNumber", "Value": int(phone)}
                            if phone.isdigit()
                            else phone,
                        ]
                    },
                }
            }
        }
    if callback_type == CallbackLog.CallbackType.C2B_CONFIRMATION:
        return {
            "TransactionType": "Pay Bill",
            "TransID": receipt,
            "TransTime": now,
            "TransAmount": str(amount),
            "BusinessShortCode": (txn.application.short_code if txn else "600000"),
            "BillRefNumber": (txn.account_reference if txn else "TEST"),
            "InvoiceNumber": "",
            "OrgAccountBalance": "10000.00",
            "ThirdPartyTransID": "",
            "MSISDN": phone,
            "FirstName": "Test",
        }
    if callback_type == CallbackLog.CallbackType.C2B_VALIDATION:
        return {
            "TransactionType": "Pay Bill",
            "TransID": receipt,
            "TransTime": now,
            "TransAmount": str(amount),
            "BusinessShortCode": (txn.application.short_code if txn else "600000"),
            "BillRefNumber": (txn.account_reference if txn else "TEST"),
            "MSISDN": phone,
        }

    result = {
        "ResultType": 0,
        "ResultCode": 0,
        "ResultDesc": "The service request is processed successfully.",
        "OriginatorConversationID": (txn.originator_conversation_id if txn else f"ocid-{now}"),
        "ConversationID": (txn.conversation_id if txn else f"conv-{now}"),
        "TransactionID": receipt,
        "ResultParameters": {
            "ResultParameter": [
                {"Key": "TransactionAmount", "Value": amount},
                {"Key": "TransactionReceipt", "Value": receipt},
                {"Key": "ReceiverPartyPublicName", "Value": f"{phone} - Test User"},
                {"Key": "B2CUtilityAccountAvailableFunds", "Value": 5000.0},
            ]
        },
        "ReferenceData": {
            "ReferenceItem": {"Key": "QueueTimeoutURL", "Value": ""}
        },
    }
    if callback_type == CallbackLog.CallbackType.B2C_TIMEOUT:
        result["ResultCode"] = 1
        result["ResultDesc"] = "The request timed out."
    return {"Result": result}


class CallbackSimulateView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "payment"

    def post(self, request):
        serializer = CallbackSimulationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        application = get_object_or_404(
            Application, pk=data["application"], developer=request.user
        )
        txn = None
        if data.get("transaction_id"):
            txn = get_object_or_404(
                Transaction, pk=data["transaction_id"], application=application
            )
        environment = data.get("environment") or (txn.environment if txn else "sandbox")
        payload = data.get("payload") or build_sample_payload(data["callback_type"], txn)

        log, created = ingest_callback(
            application,
            environment,
            data["callback_type"],
            payload,
            {"source": "toolkit-simulator"},
        )
        return Response(
            {
                "success": True,
                "duplicate": not created,
                "callback": CallbackLogSerializer(log).data,
            },
            status=status.HTTP_201_CREATED,
        )
