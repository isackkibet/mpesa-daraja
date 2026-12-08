from django.core.validators import RegexValidator
from rest_framework import serializers

from .models import Application, Credential

short_code_validator = RegexValidator(
    r"^\d{3,9}$", "Short code must be 3-9 digits (Paybill or Till number)."
)


class CredentialSerializer(serializers.ModelSerializer):
    consumer_key = serializers.CharField(write_only=True, required=False, allow_blank=True)
    consumer_secret = serializers.CharField(
        write_only=True, required=False, allow_blank=True
    )
    passkey = serializers.CharField(write_only=True, required=False, allow_blank=True)
    security_credential = serializers.CharField(
        write_only=True, required=False, allow_blank=True
    )
    short_code = serializers.CharField(
        required=False, allow_blank=True, validators=[short_code_validator]
    )

    has_consumer_key = serializers.BooleanField(read_only=True)
    has_consumer_secret = serializers.BooleanField(read_only=True)
    has_passkey = serializers.BooleanField(read_only=True)
    has_security_credential = serializers.BooleanField(read_only=True)
    is_configured = serializers.BooleanField(read_only=True)

    class Meta:
        model = Credential
        fields = (
            "id",
            "environment",
            "consumer_key",
            "consumer_secret",
            "passkey",
            "security_credential",
            "short_code",
            "initiator_name",
            "callback_url",
            "is_active",
            "has_consumer_key",
            "has_consumer_secret",
            "has_passkey",
            "has_security_credential",
            "is_configured",
            "updated_at",
        )
        read_only_fields = ("id", "environment", "updated_at")

    def update(self, instance, validated_data):
        # Secrets are only overwritten when a non-empty value is supplied, so a
        # developer can update other fields without re-entering credentials.
        for secret_field in (
            "consumer_key",
            "consumer_secret",
            "passkey",
            "security_credential",
        ):
            value = validated_data.pop(secret_field, None)
            if value:
                setattr(instance, secret_field, value)
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        return instance


class ApplicationSerializer(serializers.ModelSerializer):
    short_code = serializers.CharField(validators=[short_code_validator])
    environments = serializers.SerializerMethodField()

    class Meta:
        model = Application
        fields = (
            "id",
            "name",
            "description",
            "short_code",
            "is_active",
            "callback_token",
            "environments",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "callback_token", "created_at", "updated_at")

    def get_environments(self, obj) -> dict:
        creds = {cred.environment: cred for cred in obj.credentials.all()}
        result = {}
        for env in ("sandbox", "production"):
            cred = creds.get(env)
            result[env] = {
                "exists": cred is not None,
                "is_configured": bool(cred and cred.is_configured),
                "has_passkey": bool(cred and cred.has_passkey),
                "has_security_credential": bool(cred and cred.has_security_credential),
                "is_active": bool(cred and cred.is_active),
            }
        return result
