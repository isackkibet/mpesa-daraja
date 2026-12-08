from django.contrib import admin

from .models import Transaction


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "application",
        "transaction_type",
        "environment",
        "status",
        "amount",
        "phone_number",
        "mpesa_receipt_number",
        "created_at",
    )
    list_filter = ("transaction_type", "environment", "status", "is_reconciled")
    search_fields = (
        "mpesa_receipt_number",
        "checkout_request_id",
        "conversation_id",
        "phone_number",
        "account_reference",
    )
    readonly_fields = ("id", "created_at", "updated_at")
