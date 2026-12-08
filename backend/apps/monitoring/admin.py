from django.contrib import admin

from .models import ApiRequestLog, CallbackLog


@admin.register(ApiRequestLog)
class ApiRequestLogAdmin(admin.ModelAdmin):
    list_display = ("method", "url", "status_code", "success", "duration_ms", "created_at")
    list_filter = ("environment", "success", "method")
    search_fields = ("url", "application__name")
    readonly_fields = [f.name for f in ApiRequestLog._meta.fields]


@admin.register(CallbackLog)
class CallbackLogAdmin(admin.ModelAdmin):
    list_display = ("callback_type", "application", "processed", "created_at")
    list_filter = ("callback_type", "processed", "environment")
    search_fields = ("application__name", "idempotency_key")
    readonly_fields = [f.name for f in CallbackLog._meta.fields]
