from rest_framework import serializers

from .models import ApiRequestLog, CallbackLog


class ApiRequestLogSerializer(serializers.ModelSerializer):
    application_name = serializers.CharField(source="application.name", read_only=True)

    class Meta:
        model = ApiRequestLog
        fields = (
            "id",
            "application",
            "application_name",
            "environment",
            "method",
            "url",
            "request_body",
            "response_body",
            "status_code",
            "duration_ms",
            "success",
            "error",
            "created_at",
        )
        read_only_fields = fields


class CallbackLogSerializer(serializers.ModelSerializer):
    application_name = serializers.CharField(source="application.name", read_only=True)

    class Meta:
        model = CallbackLog
        fields = (
            "id",
            "application",
            "application_name",
            "callback_type",
            "environment",
            "headers",
            "payload",
            "idempotency_key",
            "processed",
            "processing_result",
            "transaction",
            "created_at",
        )
        read_only_fields = fields
