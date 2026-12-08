import pytest
from rest_framework.test import APIClient

from apps.accounts.models import Developer
from apps.applications.models import Application, Credential


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return Developer.objects.create_user(
        email="dev@example.com",
        password="StrongPass123!",
        full_name="Test Developer",
    )


@pytest.fixture
def other_user(db):
    return Developer.objects.create_user(
        email="other@example.com",
        password="StrongPass123!",
        full_name="Other Developer",
    )


@pytest.fixture
def auth_client(api_client, user):
    api_client.force_authenticate(user=user)
    return api_client


@pytest.fixture
def application(user):
    return Application.objects.create(
        developer=user, name="Test App", short_code="174379"
    )


@pytest.fixture
def credential(application):
    return Credential.objects.create(
        application=application,
        environment="sandbox",
        consumer_key="demo-consumer-key",
        consumer_secret="demo-consumer-secret",
        passkey="demo-passkey",
        short_code="174379",
        initiator_name="testapi",
        security_credential="demo-security-credential",
    )


@pytest.fixture
def stk_callback_payload():
    def _make(checkout_request_id, result_code=0, receipt="RKT123456789"):
        return {
            "Body": {
                "stkCallback": {
                    "MerchantRequestID": "mr-123",
                    "CheckoutRequestID": checkout_request_id,
                    "ResultCode": result_code,
                    "ResultDesc": (
                        "The service request is processed successfully."
                        if result_code == 0
                        else "Request cancelled by user"
                    ),
                    "CallbackMetadata": {
                        "Item": [
                            {"Name": "Amount", "Value": 10.0},
                            {"Name": "MpesaReceiptNumber", "Value": receipt},
                            {"Name": "TransactionDate", "Value": 20260101120000},
                            {"Name": "PhoneNumber", "Value": 254712345678},
                        ]
                    },
                }
            }
        }

    return _make
