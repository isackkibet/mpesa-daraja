import pytest

from apps.monitoring.models import ApiRequestLog, CallbackLog


@pytest.mark.django_db
def test_api_request_logs_recorded(auth_client, application, credential, settings):
    settings.DARAJA_MOCK = True
    auth_client.post(
        "/api/payments/stk-push/",
        {
            "application": str(application.id),
            "environment": "sandbox",
            "phone_number": "0712345678",
            "amount": "10.00",
        },
        format="json",
    )
    response = auth_client.get("/api/monitoring/logs/")
    assert response.status_code == 200
    assert response.data["count"] >= 1
    url = response.data["results"][0]["url"]
    assert "safaricom" in url or "sandbox" in url


@pytest.mark.django_db
def test_api_logs_scoped_to_user(auth_client, other_user):
    from apps.applications.models import Application

    other_app = Application.objects.create(
        developer=other_user, name="Other", short_code="123456"
    )
    ApiRequestLog.objects.create(
        application=other_app,
        environment="sandbox",
        method="POST",
        url="https://sandbox.safaricom.co.ke/test",
        success=True,
    )
    response = auth_client.get("/api/monitoring/logs/")
    assert response.data["count"] == 0


@pytest.mark.django_db
def test_callback_logs_listed(api_client, auth_client, application):
    url = f"/api/callbacks/sandbox/c2b/confirmation/{application.callback_token}/"
    api_client.post(
        url,
        {
            "TransID": "RKTLOG1",
            "TransAmount": "10",
            "MSISDN": "254712345678",
            "BillRefNumber": "X",
        },
        format="json",
    )
    response = auth_client.get("/api/monitoring/webhooks/")
    assert response.status_code == 200
    assert response.data["count"] == 1
    assert response.data["results"][0]["callback_type"] == "c2b_confirmation"
