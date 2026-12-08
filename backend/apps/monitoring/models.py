import uuid

from django.db import models

from apps.applications.models import Application


class ApiRequestLog(models.Model):
    """Every outbound request the toolkit makes to Daraja is recorded here."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    application = models.ForeignKey(
        Application, on_delete=models.CASCADE, related_name="api_logs"
    )
    environment = models.CharField(max_length=20)
    method = models.CharField(max_length=10)
    url = models.URLField(max_length=600)
    request_body = models.JSONField(default=dict, blank=True)
    response_body = models.JSONField(default=dict, blank=True)
    status_code = models.PositiveIntegerField(default=0)
    duration_ms = models.PositiveIntegerField(default=0)
    success = models.BooleanField(default=False)
    error = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["application", "-created_at"]),
            models.Index(fields=["application", "environment"]),
        ]

    def __str__(self):
        return f"{self.method} {self.url} [{self.status_code}]"


class CallbackLog(models.Model):
    """Inbound callbacks / webhooks delivered by Safaricom."""

    class CallbackType(models.TextChoices):
        STK = "stk", "STK Push"
        C2B_VALIDATION = "c2b_validation", "C2B Validation"
        C2B_CONFIRMATION = "c2b_confirmation", "C2B Confirmation"
        B2C_RESULT = "b2c_result", "B2C Result"
        B2C_TIMEOUT = "b2c_timeout", "B2C Timeout"
        TRANSACTION_RESULT = "transaction_result", "Transaction Status Result"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    application = models.ForeignKey(
        Application, on_delete=models.CASCADE, related_name="callbacks"
    )
    callback_type = models.CharField(max_length=40, choices=CallbackType.choices)
    environment = models.CharField(max_length=20, blank=True)
    headers = models.JSONField(default=dict, blank=True)
    payload = models.JSONField(default=dict, blank=True)
    idempotency_key = models.CharField(max_length=128, unique=True)
    processed = models.BooleanField(default=False)
    processing_result = models.TextField(blank=True)
    transaction = models.ForeignKey(
        "payments.Transaction",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="callbacks",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["application", "-created_at"]),
            models.Index(fields=["application", "callback_type"]),
        ]

    def __str__(self):
        return f"{self.callback_type} for {self.application_id}"
