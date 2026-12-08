"""Consistent API error envelope shared across the toolkit."""
import logging

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from rest_framework import status
from rest_framework.exceptions import APIException, Throttled
from rest_framework.views import exception_handler

logger = logging.getLogger("apps.common")


class DarajaError(APIException):
    """Raised when a Daraja operation cannot be completed."""

    status_code = status.HTTP_502_BAD_GATEWAY
    default_detail = "The M-Pesa Daraja service could not process the request."
    default_code = "daraja_error"

    def __init__(self, detail=None, status_code=None, payload=None, code=None):
        if status_code is not None:
            self.status_code = status_code
        self.payload = payload or {}
        self.error_code = code or self.default_code
        super().__init__(detail or self.default_detail)


def _normalise_errors(data):
    if isinstance(data, dict):
        errors = {}
        for field, value in data.items():
            if isinstance(value, (list, tuple)):
                errors[field] = [str(item) for item in value]
            elif isinstance(value, dict):
                errors[field] = value
            else:
                errors[field] = [str(value)]
        return errors
    if isinstance(data, (list, tuple)):
        return {"non_field_errors": [str(item) for item in data]}
    return {"non_field_errors": [str(data)]}


def custom_exception_handler(exc, context):
    """Wrap DRF errors in a predictable ``{success, message, errors}`` envelope."""
    if isinstance(exc, DjangoValidationError):
        response = exception_handler(
            APIException(detail=getattr(exc, "message_dict", exc.messages)), context
        )
    else:
        response = exception_handler(exc, context)

    if response is None:
        if isinstance(exc, IntegrityError):
            logger.exception("Database integrity error")
            return response  # let Django return 500; nothing to wrap here
        return None

    data = response.data
    errors = _normalise_errors(data)

    if response.status_code == status.HTTP_400_BAD_REQUEST:
        message = "Validation failed."
    elif isinstance(exc, Throttled):
        message = f"Request was throttled. Try again in {int(exc.wait or 0)} seconds."
    elif isinstance(exc, DarajaError):
        message = str(exc.detail)
        if exc.payload:
            errors["daraja"] = exc.payload
    elif isinstance(data, dict) and set(data.keys()) == {"detail"}:
        message = str(data["detail"])
    else:
        message = "Request could not be completed."

    response.data = {
        "success": False,
        "message": message,
        "errors": errors,
    }
    return response
