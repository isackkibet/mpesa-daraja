import pytest

from apps.accounts.models import Developer

REGISTER_URL = "/api/auth/register/"
LOGIN_URL = "/api/auth/login/"
ME_URL = "/api/auth/me/"


@pytest.mark.django_db
def test_register_creates_developer_and_returns_tokens(api_client):
    response = api_client.post(
        REGISTER_URL,
        {
            "email": "new@example.com",
            "full_name": "New Dev",
            "password": "StrongPass123!",
            "company": "Acme",
        },
        format="json",
    )
    assert response.status_code == 201, response.data
    assert response.data["user"]["email"] == "new@example.com"
    assert response.data["access"]
    assert response.data["refresh"]
    assert Developer.objects.filter(email="new@example.com").exists()


@pytest.mark.django_db
def test_register_rejects_duplicate_email(api_client, user):
    response = api_client.post(
        REGISTER_URL,
        {"email": user.email, "full_name": "Dup", "password": "StrongPass123!"},
        format="json",
    )
    assert response.status_code == 400
    assert response.data["success"] is False


@pytest.mark.django_db
def test_register_rejects_weak_password(api_client):
    response = api_client.post(
        REGISTER_URL,
        {"email": "weak@example.com", "full_name": "Weak", "password": "123"},
        format="json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_login_returns_jwt(api_client, user):
    response = api_client.post(
        LOGIN_URL, {"email": user.email, "password": "StrongPass123!"}, format="json"
    )
    assert response.status_code == 200, response.data
    assert response.data["access"]
    assert response.data["user"]["email"] == user.email


@pytest.mark.django_db
def test_login_wrong_password(api_client, user):
    response = api_client.post(
        LOGIN_URL, {"email": user.email, "password": "WrongPass123!"}, format="json"
    )
    assert response.status_code == 401


@pytest.mark.django_db
def test_me_requires_authentication(api_client):
    assert api_client.get(ME_URL).status_code == 401


@pytest.mark.django_db
def test_me_returns_current_developer(auth_client, user):
    response = auth_client.get(ME_URL)
    assert response.status_code == 200
    assert response.data["email"] == user.email


@pytest.mark.django_db
def test_change_password(auth_client, user):
    response = auth_client.post(
        "/api/auth/change-password/",
        {"current_password": "StrongPass123!", "new_password": "EvenStronger123!"},
        format="json",
    )
    assert response.status_code == 200
    user.refresh_from_db()
    assert user.check_password("EvenStronger123!")
