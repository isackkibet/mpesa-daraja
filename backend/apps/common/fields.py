"""Helpers for encrypting sensitive Daraja credentials at rest."""
import logging

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.db import models

logger = logging.getLogger("apps.common")


def _fernet() -> Fernet:
    key = settings.DERAJA_ENCRYPTION_KEY
    if isinstance(key, str):
        key = key.encode()
    return Fernet(key)


def encrypt(value: str) -> str:
    if value is None or value == "":
        return ""
    return _fernet().encrypt(value.encode()).decode()


def decrypt(value: str) -> str:
    if value is None or value == "":
        return ""
    try:
        return _fernet().decrypt(value.encode()).decode()
    except InvalidToken:
        logger.error("Failed to decrypt a stored credential. Check DERAJA_ENCRYPTION_KEY.")
        raise ValueError(
            "Stored credential could not be decrypted. The encryption key may have changed."
        )


class EncryptedTextField(models.TextField):
    """A TextField that transparently encrypts values before writing to the DB.

    Values are decrypted inside Python and re-encrypted on save, which means
    plaintext never touches the database or migrations.
    """

    description = "Text encrypted at rest with Fernet"

    def from_db_value(self, value, expression, connection):
        if value in (None, ""):
            return value
        try:
            return decrypt(value)
        except ValueError:
            return value

    def get_prep_value(self, value):
        value = super().get_prep_value(value)
        if value is None or value == "":
            return value
        return encrypt(value)
