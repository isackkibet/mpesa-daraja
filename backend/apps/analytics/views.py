import csv
from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.http import HttpResponse
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.applications.models import Application, Credential
from apps.payments.models import Transaction
from apps.payments.services import run_reconciliation

VALID_ENVIRONMENTS = {e.value for e in Credential.Environment}


def base_queryset(request):
    qs = Transaction.objects.filter(application__developer=request.user)
    params = request.query_params
    if app_id := params.get("application"):
        qs = qs.filter(application_id=app_id)
    if environment := params.get("environment"):
        qs = qs.filter(environment=environment)
    start = params.get("start")
    end = params.get("end")
    if start:
        parsed = parse_datetime(start) or _date_to_dt(parse_date(start))
        if parsed:
            qs = qs.filter(created_at__gte=parsed)
    if end:
        parsed = parse_datetime(end) or _date_to_dt(parse_date(end), end_of_day=True)
        if parsed:
            qs = qs.filter(created_at__lte=parsed)
    if not start and not end:
        days = int(params.get("days", 30))
        qs = qs.filter(created_at__gte=timezone.now() - timedelta(days=days))
    return qs


def _date_to_dt(date, end_of_day=False):
    if not date:
        return None
    dt = timezone.datetime.combine(date, timezone.datetime.max.time() if end_of_day else timezone.datetime.min.time())
    return timezone.make_aware(dt, timezone.get_current_timezone())


class SummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = base_queryset(request)
        agg = qs.aggregate(
            total=Count("id"),
            successful=Count("id", filter=Q(status=Transaction.Status.SUCCESS)),
            failed=Count("id", filter=Q(status=Transaction.Status.FAILED)),
            pending=Count("id", filter=Q(status=Transaction.Status.PENDING)),
            volume=Sum("amount", filter=Q(status=Transaction.Status.SUCCESS)),
            gross=Sum("amount"),
            reconciled=Count("id", filter=Q(is_reconciled=True)),
        )
        total = agg["total"] or 0
        successful = agg["successful"] or 0
        success_rate = round((successful / total) * 100, 1) if total else 0.0
        return Response(
            {
                "total_transactions": total,
                "successful_transactions": successful,
                "failed_transactions": agg["failed"] or 0,
                "pending_transactions": agg["pending"] or 0,
                "success_rate": success_rate,
                "total_volume": str(agg["volume"] or Decimal("0.00")),
                "gross_amount": str(agg["gross"] or Decimal("0.00")),
                "reconciled_count": agg["reconciled"] or 0,
                "applications": Application.objects.filter(
                    developer=request.user
                ).count(),
            }
        )


class TimeSeriesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = base_queryset(request)
        rows = (
            qs.annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(
                count=Count("id"),
                successful=Count("id", filter=Q(status=Transaction.Status.SUCCESS)),
                failed=Count("id", filter=Q(status=Transaction.Status.FAILED)),
                volume=Sum("amount", filter=Q(status=Transaction.Status.SUCCESS)),
            )
            .order_by("day")
        )
        return Response(
            [
                {
                    "date": row["day"].isoformat(),
                    "count": row["count"],
                    "successful": row["successful"],
                    "failed": row["failed"],
                    "volume": str(row["volume"] or Decimal("0.00")),
                }
                for row in rows
            ]
        )


class ByTypeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = base_queryset(request)
        rows = (
            qs.values("transaction_type")
            .annotate(
                count=Count("id"),
                successful=Count("id", filter=Q(status=Transaction.Status.SUCCESS)),
                failed=Count("id", filter=Q(status=Transaction.Status.FAILED)),
                volume=Sum("amount", filter=Q(status=Transaction.Status.SUCCESS)),
            )
            .order_by("-count")
        )
        return Response(
            [
                {
                    "type": row["transaction_type"],
                    "count": row["count"],
                    "successful": row["successful"],
                    "failed": row["failed"],
                    "volume": str(row["volume"] or Decimal("0.00")),
                }
                for row in rows
            ]
        )


class ReconciliationView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        data = request.data
        application_id = data.get("application")
        environment = data.get("environment")
        if not application_id or environment not in VALID_ENVIRONMENTS:
            return Response(
                {
                    "success": False,
                    "message": "application and a valid environment are required.",
                },
                status=400,
            )
        application = Application.objects.filter(
            pk=application_id, developer=request.user
        ).first()
        if application is None:
            return Response(
                {"success": False, "message": "Application not found."}, status=404
            )
        start = parse_datetime(data.get("start", "")) if data.get("start") else None
        end = parse_datetime(data.get("end", "")) if data.get("end") else None
        report = run_reconciliation(application, environment, start, end)
        return Response({"success": True, "report": report})


class ExportTransactionsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = base_queryset(request).select_related("application").order_by("-created_at")
        response = HttpResponse(content_type="text/csv")
        filename = f"transactions-{timezone.now().strftime('%Y%m%d%H%M%S')}.csv"
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        writer = csv.writer(response)
        writer.writerow(
            [
                "Created At",
                "Application",
                "Environment",
                "Type",
                "Status",
                "Amount",
                "Phone",
                "Account Reference",
                "M-Pesa Receipt",
                "Checkout Request ID",
                "Conversation ID",
                "Result Code",
                "Reconciled",
            ]
        )
        for txn in qs.iterator():
            writer.writerow(
                [
                    txn.created_at.isoformat(),
                    txn.application.name,
                    txn.environment,
                    txn.transaction_type,
                    txn.status,
                    txn.amount,
                    txn.phone_number,
                    txn.account_reference,
                    txn.mpesa_receipt_number,
                    txn.checkout_request_id,
                    txn.conversation_id,
                    txn.result_code,
                    "yes" if txn.is_reconciled else "no",
                ]
            )
        return response
