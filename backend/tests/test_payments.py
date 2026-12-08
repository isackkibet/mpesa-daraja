import pytest

from apps.payments.models import Transaction

STK_URL = "/api/payments/stk-push/"


def _stk_payload(application, **overrides):
    payload = {
        "application": str(application.id),
        "environment": "sandbox",
        "phone_number": "0712345678",
        "amount": "10.00",
        "account_reference": "INV001",
        "transaction_desc": "Test payment",
    }
    payload.update(overrides)
    return payload


@pytest.mark.django_db
def test_stk_push_creates_pending_transaction(
    auth_client, application, credential, settings
):
    settings.DARAJA_MOCK = True
    response = auth_client.post(STK_URL, _stk_payload(application), format="json")
    assert response.status_code == 201, response.data
    assert response.data["success"] is True
    transaction = Transaction.objects.get(pk=response.data["transaction"]["id"])
    assert transaction.status == Transaction.Status.PENDING
    assert transaction.checkout_request_id.startswith("ws_CO_")
    assert transaction.phone_number == "254712345678"


@pytest.mark.django_db
def test_stk_push_requires_passkey(auth_client, application, credential):
    credential.passkey = ""
    credential.save()
    response = auth_client.post(STK_URL, _stk_payload(application), format="json")
    assert response.status_code == 400
    assert response.data["success"] is False


@pytest.mark.django_db
def test_stk_push_rejects_invalid_phone(auth_client, application, credential, settings):
    settings.DARAJA_MOCK = True
    response = auth_client.post(
        STK_URL, _stk_payload(application, phone_number="12345"), format="json"
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_stk_push_cannot_use_other_users_application(
    auth_client, other_user, settings
):
    from apps.applications.models import Application, Credential

    other_app = Application.objects.create(
        developer=other_user, name="Other", short_code="600000"
    )
    Credential.objects.create(
        application=other_app,
        environment="sandbox",
        consumer_key="k",
        consumer_secret="s",
        passkey="p",
        short_code="600000",
    )
    settings.DARAJA_MOCK = True
    response = auth_client.post(STK_URL, _stk_payload(other_app), format="json")
    assert response.status_code == 404


@pytest.mark.django_db
def test_stk_push_handles_network_failure(
    auth_client, application, credential, monkeypatch
):
    import requests

    def boom(*args, **kwargs):
        raise requests.ConnectionError("network down")

    monkeypatch.setattr("apps.common.daraja.requests.get", boom)
    monkeypatch.setattr("apps.common.daraja.requests.request", boom)

    response = auth_client.post(STK_URL, _stk_payload(application), format="json")
    assert response.status_code == 201
    assert response.data["success"] is False
    transaction = Transaction.objects.get(pk=response.data["transaction"]["id"])
    assert transaction.status == Transaction.Status.FAILED


@pytest.mark.django_db
def test_stk_query_updates_transaction(auth_client, application, credential, settings):
    settings.DARAJA_MOCK = True
    init = auth_client.post(STK_URL, _stk_payload(application), format="json")
    checkout_id = init.data["transaction"]["checkout_request_id"]

    response = auth_client.post(
        "/api/payments/stk-query/",
        {
            "application": str(application.id),
            "environment": "sandbox",
            "checkout_request_id": checkout_id,
        },
        format="json",
    )
    assert response.status_code == 200
    assert response.data["success"] is True
    transaction = Transaction.objects.get(checkout_request_id=checkout_id)
    assert transaction.status == Transaction.Status.SUCCESS


@pytest.mark.django_db
def test_c2b_register(auth_client, application, credential, settings):
    settings.DARAJA_MOCK = True
    response = auth_client.post(
        "/api/payments/c2b/register-url/",
        {"application": str(application.id), "environment": "sandbox"},
        format="json",
    )
    assert response.status_code == 200
    assert response.data["success"] is True
    assert "validation" in response.data["callback_urls"]


@pytest.mark.django_db
def test_b2c_requires_security_credential(auth_client, application, credential):
    credential.security_credential = ""
    credential.save()
    response = auth_client.post(
        "/api/payments/b2c/",
        {
            "application": str(application.id),
            "environment": "sandbox",
            "phone_number": "0712345678",
            "amount": "10.00",
        },
        format="json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_b2c_creates_transaction(auth_client, application, credential, settings):
    settings.DARAJA_MOCK = True
    response = auth_client.post(
        "/api/payments/b2c/",
        {
            "application": str(application.id),
            "environment": "sandbox",
            "phone_number": "0712345678",
            "amount": "50.00",
            "command_id": "BusinessPayment",
        },
        format="json",
    )
    assert response.status_code == 201, response.data
    transaction = Transaction.objects.get(pk=response.data["transaction"]["id"])
    assert transaction.transaction_type == Transaction.Type.B2C
    assert transaction.conversation_id


@pytest.mark.django_db
def test_transaction_list_filters(auth_client, application, credential, settings):
    settings.DARAJA_MOCK = True
    auth_client.post(STK_URL, _stk_payload(application), format="json")
    response = auth_client.get(
        f"/api/payments/transactions/?application={application.id}&status=pending"
    )
    assert response.status_code == 200
    assert response.data["count"] == 1


@pytest.mark.django_db
def test_manual_reconcile(auth_client, application, credential, settings):
    settings.DARAJA_MOCK = True
    init = auth_client.post(STK_URL, _stk_payload(application), format="json")
    txn_id = init.data["transaction"]["id"]
    response = auth_client.post(
        f"/api/payments/transactions/{txn_id}/reconcile/",
        {"status": "success", "mpesa_receipt_number": "RKT999", "note": "Verified"},
        format="json",
    )
    assert response.status_code == 200
    transaction = Transaction.objects.get(pk=txn_id)
    assert transaction.is_reconciled is True
    assert transaction.mpesa_receipt_number == "RKT999"
