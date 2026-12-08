import uuid
from decimal import Decimal

from rest_framework import serializers

from apps.applications.models import Credential
from apps.common.utils import normalize_phone

from .models import Transaction

ENVIRONMENT_CHOICES = [e.value for e in Credential.Environment]


class PaymentRequestSerializer(serializers.Serializer):
    application = serializers.UUIDField()
    environment = serializers.ChoiceField(choices=ENVIRONMENT_CHOICES)


class PhoneAmountMixin(serializers.Serializer):
    phone_number = serializers.CharField(max_length=20)
    amount = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal("1")
    )

    def validate_phone_number(self, value):
        try:
            return normalize_phone(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc))


class STKPushSerializer(PaymentRequestSerializer, PhoneAmountMixin):
    account_reference = serializers.CharField(max_length=12, default="Payment")
    transaction_desc = serializers.CharField(
        max_length=100, required=False, allow_blank=True, default="Payment"
    )


class STKQuerySerializer(PaymentRequestSerializer):
    checkout_request_id = serializers.CharField(max_length=100)


class C2BRegisterSerializer(PaymentRequestSerializer):
    response_type = serializers.ChoiceField(
        choices=["Completed", "Cancelled"], default="Completed"
    )


class C2BSimulateSerializer(PaymentRequestSerializer, PhoneAmountMixin):
    command_id = serializers.ChoiceField(
        choices=["CustomerPayBillOnline", "CustomerBuyGoodsOnline"],
        default="CustomerPayBillOnline",
    )
    account_reference = serializers.CharField(max_length=20, default="test")


class B2CPushSerializer(PaymentRequestSerializer, PhoneAmountMixin):
    command_id = serializers.ChoiceField(
        choices=["BusinessPayment", "SalaryPayment", "PromotionPayment"],
        default="BusinessPayment",
    )
    remarks = serializers.CharField(max_length=100, required=False, default="Payment")
    occasion = serializers.CharField(
        max_length=100, required=False, allow_blank=True, default=""
    )


class TransactionStatusSerializer(PaymentRequestSerializer):
    transaction_id = serializers.CharField(max_length=100)
    party_a = serializers.CharField(max_length=20)
    identifier_type = serializers.ChoiceField(choices=["1", "2", "4"], default="4")
    remarks = serializers.CharField(max_length=100, required=False, default="Status query")


class AccountBalanceSerializer(PaymentRequestSerializer):
    identifier_type = serializers.ChoiceField(choices=["1", "2", "4"], default="4")


class TransactionSerializer(serializers.ModelSerializer):
    application_name = serializers.CharField(source="application.name", read_only=True)

    class Meta:
        model = Transaction
        fields = (
            "id",
            "application",
            "application_name",
            "environment",
            "transaction_type",
            "status",
            "merchant_request_id",
            "checkout_request_id",
            "conversation_id",
            "originator_conversation_id",
            "mpesa_receipt_number",
            "amount",
            "phone_number",
            "account_reference",
            "transaction_desc",
            "result_code",
            "result_desc",
            "request_payload",
            "response_payload",
            "callback_payload",
            "metadata",
            "is_reconciled",
            "reconciled_at",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class ReconcileSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[Transaction.Status.SUCCESS, Transaction.Status.FAILED],
        required=False,
    )
    mpesa_receipt_number = serializers.CharField(
        max_length=100, required=False, allow_blank=True
    )
    note = serializers.CharField(max_length=500, required=False, allow_blank=True)


class CallbackSimulationSerializer(serializers.Serializer):
    """Used by the callback debugger to replay a sample payload."""

    application = serializers.UUIDField()
    environment = serializers.ChoiceField(
        choices=ENVIRONMENT_CHOICES, required=False, default="sandbox"
    )
    callback_type = serializers.ChoiceField(
        choices=[
            "stk",
            "c2b_confirmation",
            "c2b_validation",
            "b2c_result",
            "b2c_timeout",
            "transaction_result",
        ],
        default="stk",
    )
    transaction_id = serializers.UUIDField(required=False)
    payload = serializers.JSONField(required=False)
