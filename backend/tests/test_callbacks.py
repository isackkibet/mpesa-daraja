import pytest

from apps.monitoring.models import CallbackLog
from apps.payments.models import Transaction


def _stk_payload(application):
    return {
        "application": str(application.id),
        "environment": "sandbox",
        "phone_number": "0712345678",
        "amount": "10.00",
        "account_reference": "INV001",
    }


@pytest.mark.django_db
def test_stk_callback_updates_transaction(
    api_client, auth_client, application, credential, stk_callback_payload, settings
):
    settings.DARAJA_MOCK = True
    init = auth_client.post("/api/payments/stk-push/", _stk_payload(application), format="json")
    checkout_id = init.data["transaction"]["checkout_request_id"]

    url = f"/api/callbacks/sandbox/stk/{application.callback_token}/"
    payload = stk_callback_payload(checkout_id)
    response = api_client.post(url, payload, format="json")

    assert response.status_code == 200
    assert response.data["ResultCode"] == "0"

    transaction = Transaction.objects.get(checkout_request_id=checkout_id)
    assert transaction.status == Transaction.Status.SUCCESS
    assert transaction.mpesa_receipt_number == "RKT123456789"
    assert transaction.is_reconciled is True


@pytest.mark.django_db
def test_duplicate_callback_is_idempotent(
    api_client, auth_client, application, credential, stk_callback_payload, settings
):
    settings.DARAJA_MOCK = True
    init = auth_client.post("/api/payments/stk-push/", _stk_payload(application), format="json")
    checkout_id = init.data["transaction"]["checkout_request_id"]
    url = f"/api/callbacks/sandbox/stk/{application.callback_token}/"
    payload = stk_callback_payload(checkout_id)

    first = api_client.post(url, payload, format="json")
    second = api_client.post(url, payload, format="json")

    assert first.data["duplicate"] is False
    assert second.data["duplicate"] is True
    assert CallbackLog.objects.filter(application=application).count() == 1


@pytest.mark.django_db
def test_failed_stk_callback(
    api_client, auth_client, application, credential, stk_callback_payload, settings
):
    settings.DARAJA_MOCK = True
    init = auth_client.post("/api/payments/stk-push/", _stk_payload(application), format="json")
    checkout_id = init.data["transaction"]["checkout_request_id"]
    url = f"/api/callbacks/sandbox/stk/{application.callback_token}/"
    response = api_client.post(
        url, stk_callback_payload(checkout_id, result_code=1032), format="json"
    )
    assert response.status_code == 200
    transaction = Transaction.objects.get(checkout_request_id=checkout_id)
    assert transaction.status == Transaction.Status.FAILED


@pytest.mark.django_db
def test_c2b_confirmation_creates_transaction(api_client, application):
    url = f"/api/callbacks/sandbox/c2b/confirmation/{application.callback_token}/"
    payload = {
        "TransactionType": "Pay Bill",
        "TransID": "RKT777888999",
        "TransTime": "20260101120000",
        "TransAmount": "250.00",
        "BusinessShortCode": "174379",
        "BillRefNumber": "INV777",
        "MSISDN": "254712345678",
        "FirstName": "Test",
    }
    response = api_client.post(url, payload, format="json")
    assert response.status_code == 200
    transaction = Transaction.objects.get(
        application=application, mpesa_receipt_number="RKT777888999"
    )
    assert transaction.transaction_type == Transaction.Type.C2B
    assert transaction.status == Transaction.Status.SUCCESS
    assert str(transaction.amount) == "250.00"


@pytest.mark.django_db
def test_c2b_validation_accepts(api_client, application):
    url = f"/api/callbacks/sandbox/c2b/validation/{application.callback_token}/"
    response = api_client.post(
        url,
        {
            "TransactionType": "Pay Bill",
            "TransID": "RKTVALIDATE",
            "TransAmount": "10",
            "BusinessShortCode": "174379",
            "BillRefNumber": "X",
            "MSISDN": "254712345678",
        },
        format="json",
    )
    assert response.status_code == 200
    assert response.data["ResultCode"] == "0"


@pytest.mark.django_db
def test_b2c_result_updates_transaction(
    api_client, auth_client, application, credential, settings
):
    settings.DARAJA_MOCK = True
    init = auth_client.post(
        "/api/payments/b2c/",
        {
            "application": str(application.id),
            "environment": "sandbox",
            "phone_number": "0712345678",
            "amount": "50.00",
        },
        format="json",
    )
    conversation_id = init.data["transaction"]["conversation_id"]
    assert conversation_id

    url = f"/api/callbacks/sandbox/b2c/result/{application.callback_token}/"
    payload = {
        "Result": {
            "ResultType": 0,
            "ResultCode": 0,
            "ResultDesc": "The service request is processed successfully.",
            "OriginatorConversationID": "orig-1",
            "ConversationID": conversation_id,
            "TransactionID": "RKT555666777",
            "ResultParameters": {
                "ResultParameter": [
                    {"Key": "TransactionAmount", "Value": 50.0},
                    {"Key": "ReceiverPartyPublicName", "Value": "254712345678 - Test"},
                ]
            },
        }
    }
    response = api_client.post(url, payload, format="json")
    assert response.status_code == 200
    transaction = Transaction.objects.get(conversation_id=conversation_id)
    assert transaction.status == Transaction.Status.SUCCESS
    assert transaction.mpesa_receipt_number == "RKT555666777"


@pytest.mark.django_db
def test_callback_simulator_endpoint(auth_client, application, credential):
    response = auth_client.post(
        "/api/payments/callbacks/simulate/",
        {"application": str(application.id), "callback_type": "c2b_confirmation"},
        format="json",
    )
    assert response.status_code == 201, response.data
    assert response.data["success"] is True
    assert response.data["callback"]["processed"] is True
