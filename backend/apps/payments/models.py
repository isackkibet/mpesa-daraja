import uuid
from decimal import Decimal

from django.db import models

from apps.applications.models import Application
from apps.common.models import TimeStampedModel


class Transaction(TimeStampedModel):
    class Type(models.TextChoices):
        STK = "stk_push", "STK Push"
        C2B = "c2b", "C2B"
        B2C = "b2c", "B2C"
        QUERY = "query", "Transaction Query"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        SUCCESS = "success", "Success"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"

    class Environment(models.TextChoices):
        SANDBOX = "sandbox", "Sandbox"
        PRODUCTION = "production", "Production"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    application = models.ForeignKey(
        Application, on_delete=models.CASCADE, related_name="transactions"
    )
    environment = models.CharField(max_length=20, choices=Environment.choices)
    transaction_type = models.CharField(max_length=20, choices=Type.choices)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True
    )

    merchant_request_id = models.CharField(max_length=100, blank=True, db_index=True)
    checkout_request_id = models.CharField(max_length=100, blank=True, db_index=True)
    conversation_id = models.CharField(max_length=100, blank=True, db_index=True)
    originator_conversation_id = models.CharField(max_length=100, blank=True, db_index=True)
    mpesa_receipt_number = models.CharField(max_length=100, blank=True, db_index=True)

    amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    phone_number = models.CharField(max_length=20, blank=True)
    account_reference = models.CharField(max_length=100, blank=True)
    transaction_desc = models.CharField(max_length=255, blank=True)

    result_code = models.CharField(max_length=20, blank=True)
    result_desc = models.TextField(blank=True)

    request_payload = models.JSONField(default=dict, blank=True)
    response_payload = models.JSONField(default=dict, blank=True)
    callback_payload = models.JSONField(default=dict, blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    is_reconciled = models.BooleanField(default=False)
    reconciled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["application", "-created_at"]),
            models.Index(fields=["application", "environment", "status"]),
            models.Index(fields=["application", "transaction_type"]),
        ]

    def __str__(self):
        return f"{self.get_transaction_type_display()} {self.mpesa_receipt_number or self.id}"

    @property
    def is_final(self) -> bool:
        return self.status in {
            self.Status.SUCCESS,
            self.Status.FAILED,
            self.Status.CANCELLED,
        }
