from decimal import Decimal

import pytest

from apps.payments.models import Transaction


@pytest.fixture
def seeded_transactions(application):
    Transaction.objects.create(
        application=application,
        environment="sandbox",
        transaction_type=Transaction.Type.STK,
        status=Transaction.Status.SUCCESS,
        amount=Decimal("100.00"),
        mpesa_receipt_number="RKT1",
        is_reconciled=True,
    )
    Transaction.objects.create(
        application=application,
        environment="sandbox",
        transaction_type=Transaction.Type.STK,
        status=Transaction.Status.FAILED,
        amount=Decimal("50.00"),
    )
    Transaction.objects.create(
        application=application,
        environment="sandbox",
        transaction_type=Transaction.Type.C2B,
        status=Transaction.Status.SUCCESS,
        amount=Decimal("200.00"),
        mpesa_receipt_number="RKT2",
    )
    return application


@pytest.mark.django_db
def test_summary(auth_client, seeded_transactions):
    response = auth_client.get("/api/analytics/summary/")
    assert response.status_code == 200
    data = response.data
    assert data["total_transactions"] == 3
    assert data["successful_transactions"] == 2
    assert data["failed_transactions"] == 1
    assert data["total_volume"] == "300.00"
    assert data["success_rate"] == 66.7


@pytest.mark.django_db
def test_timeseries(auth_client, seeded_transactions):
    response = auth_client.get("/api/analytics/timeseries/")
    assert response.status_code == 200
    assert len(response.data) >= 1
    assert response.data[0]["count"] == 3


@pytest.mark.django_db
def test_by_type(auth_client, seeded_transactions):
    response = auth_client.get("/api/analytics/by-type/")
    assert response.status_code == 200
    types = {row["type"]: row for row in response.data}
    assert types["stk_push"]["count"] == 2
    assert types["c2b"]["count"] == 1


@pytest.mark.django_db
def test_reconciliation_marks_successful_transactions(auth_client, seeded_transactions):
    response = auth_client.post(
        "/api/analytics/reconciliation/",
        {"application": str(seeded_transactions.id), "environment": "sandbox"},
        format="json",
    )
    assert response.status_code == 200, response.data
    report = response.data["report"]
    assert report["totals"]["transactions"] == 3
    assert report["totals"]["successful"] == 2
    assert report["newly_reconciled"] >= 0

    unreconciled = Transaction.objects.filter(
        application=seeded_transactions, is_reconciled=False, status="success"
    )
    assert unreconciled.count() == 0


@pytest.mark.django_db
def test_export_csv(auth_client, seeded_transactions):
    response = auth_client.get("/api/analytics/export/")
    assert response.status_code == 200
    assert response["Content-Type"].startswith("text/csv")
    content = response.content.decode()
    assert "M-Pesa Receipt" in content
    assert "RKT1" in content


@pytest.mark.django_db
def test_analytics_scoped_to_user(auth_client, other_user):
    from apps.applications.models import Application

    other_app = Application.objects.create(
        developer=other_user, name="Other", short_code="999999"
    )
    Transaction.objects.create(
        application=other_app,
        environment="sandbox",
        transaction_type=Transaction.Type.STK,
        status=Transaction.Status.SUCCESS,
        amount=Decimal("500.00"),
    )
    response = auth_client.get("/api/analytics/summary/")
    assert response.data["total_transactions"] == 0
