import re

PHONE_RE = re.compile(r"^(?:\+?254|0)?(7|1)\d{8}$")


def normalize_phone(value: str) -> str:
    """Normalise Kenyan phone numbers to the 2547XXXXXXXX / 2541XXXXXXXX form."""
    if not value:
        raise ValueError("Phone number is required.")
    digits = re.sub(r"[^\d]", "", str(value))
    if digits.startswith("254"):
        digits = digits[3:]
    elif digits.startswith("0"):
        digits = digits[1:]
    if not re.fullmatch(r"(7|1)\d{8}", digits):
        raise ValueError(
            "Enter a valid Kenyan mobile number (e.g. 254712345678 or 0712345678)."
        )
    return f"254{digits}"


def mask_phone(value: str) -> str:
    if not value:
        return value
    return f"{value[:6]}***{value[-2:]}" if len(value) > 8 else value
