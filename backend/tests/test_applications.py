import pytest
from django.db import connection

from apps.applications.models import Application, Credential


@pytest.mark.django_db
def test_create_application_scoped_to_user(auth_client, user):
    response = auth_client.post(
        "/api/applications/",
        {"name": "My Shop", "short_code": "174379", "description": "Test"},
        format="json",
    )
    assert response.status_code == 201, response.data
    assert Application.objects.filter(developer=user, name="My Shop").exists()


@pytest.mark.django_db
def test_short_code_validated(auth_client):
    response = auth_client.post(
        "/api/applications/", {"name": "Bad", "short_code": "abc"}, format="json"
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_users_cannot_see_others_applications(auth_client, other_user):
    other_app = Application.objects.create(
        developer=other_user, name="Secret", short_code="123456"
    )
    response = auth_client.get(f"/api/applications/{other_app.id}/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_credentials_are_encrypted_at_rest(auth_client, application):
    response = auth_client.put(
        f"/api/applications/{application.id}/credentials/sandbox/",
        {
            "consumer_key": "super-secret-key",
            "consumer_secret": "super-secret-secret",
            "passkey": "super-secret-passkey",
            "short_code": "174379",
            "initiator_name": "testapi",
            "security_credential": "super-secret-credential",
        },
        format="json",
    )
    assert response.status_code == 200, response.data
    assert response.data["has_consumer_key"] is True
    assert "consumer_key" not in response.data

    credential = Credential.objects.get(application=application, environment="sandbox")
    assert credential.consumer_key == "super-secret-key"

    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT consumer_key, consumer_secret, passkey FROM applications_credential WHERE id = %s",
            [credential.id],
        )
        raw = cursor.fetchone()
    assert raw[0] != "super-secret-key"
    assert "super-secret" not in (raw[0] + raw[1] + raw[2])


@pytest.mark.django_db
def test_updating_credentials_without_secrets_preserves_them(auth_client, application):
    auth_client.put(
        f"/api/applications/{application.id}/credentials/sandbox/",
        {"consumer_key": "key-123", "consumer_secret": "secret-123", "short_code": "174379"},
        format="json",
    )
    response = auth_client.put(
        f"/api/applications/{application.id}/credentials/sandbox/",
        {"initiator_name": "newname"},
        format="json",
    )
    assert response.status_code == 200
    credential = Credential.objects.get(application=application, environment="sandbox")
    assert credential.consumer_key == "key-123"
    assert credential.initiator_name == "newname"


@pytest.mark.django_db
def test_resaving_does_not_double_encrypt(auth_client, application):
    auth_client.put(
        f"/api/applications/{application.id}/credentials/sandbox/",
        {"consumer_key": "key-123", "consumer_secret": "secret-123", "short_code": "174379"},
        format="json",
    )
    credential = Credential.objects.get(application=application, environment="sandbox")
    credential.initiator_name = "changed"
    credential.save()
    credential = Credential.objects.get(pk=credential.pk)
    assert credential.consumer_key == "key-123"


@pytest.mark.django_db
def test_callback_urls_are_environment_specific(auth_client, application):
    response = auth_client.get(f"/api/applications/{application.id}/callback-urls/")
    assert response.status_code == 200
    assert "sandbox" in response.data
    assert "production" in response.data
    assert str(application.callback_token) in response.data["sandbox"]["stk"]


@pytest.mark.django_db
def test_credential_connection_test(auth_client, application, credential, settings):
    settings.DARAJA_MOCK = True
    response = auth_client.post(
        f"/api/applications/{application.id}/credentials/sandbox/test/", {}, format="json"
    )
    assert response.status_code == 200, response.data
    assert response.data["success"] is True
