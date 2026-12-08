import uuid

from django.conf import settings
from django.db import models

from apps.common.fields import EncryptedTextField
from apps.common.models import TimeStampedModel


class Application(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    developer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="applications"
    )
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    short_code = models.CharField(
        max_length=20,
        help_text="Paybill or Till number used for this application.",
    )
    callback_token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["developer", "-created_at"])]

    def __str__(self):
        return self.name

    @property
    def masked_short_code(self):
        if len(self.short_code) <= 4:
            return self.short_code
        return f"{self.short_code[:2]}***{self.short_code[-2:]}"


class Credential(TimeStampedModel):
    class Environment(models.TextChoices):
        SANDBOX = "sandbox", "Sandbox"
        PRODUCTION = "production", "Production"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    application = models.ForeignKey(
        Application, on_delete=models.CASCADE, related_name="credentials"
    )
    environment = models.CharField(max_length=20, choices=Environment.choices)

    # All secrets are encrypted at rest via EncryptedTextField.
    consumer_key = EncryptedTextField(blank=True)
    consumer_secret = EncryptedTextField(blank=True)
    passkey = EncryptedTextField(blank=True)
    security_credential = EncryptedTextField(blank=True)

    short_code = models.CharField(
        max_length=20, blank=True, help_text="Optional override of the app short code."
    )
    initiator_name = models.CharField(max_length=100, blank=True)
    callback_url = models.URLField(
        blank=True, help_text="Optional custom callback URL override."
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["environment"]
        constraints = [
            models.UniqueConstraint(
                fields=["application", "environment"], name="unique_application_environment"
            )
        ]

    def __str__(self):
        return f"{self.application.name} ({self.environment})"

    def save(self, *args, **kwargs):
        if not self.short_code:
            self.short_code = self.application.short_code
        super().save(*args, **kwargs)

    @property
    def has_consumer_key(self) -> bool:
        return bool(self.consumer_key)

    @property
    def has_consumer_secret(self) -> bool:
        return bool(self.consumer_secret)

    @property
    def has_passkey(self) -> bool:
        return bool(self.passkey)

    @property
    def has_security_credential(self) -> bool:
        return bool(self.security_credential)

    @property
    def is_configured(self) -> bool:
        """Minimum required to obtain an OAuth token."""
        return bool(self.consumer_key and self.consumer_secret and self.short_code)
