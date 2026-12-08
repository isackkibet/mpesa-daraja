from django.contrib import admin

from .models import Application, Credential


class CredentialInline(admin.StackedInline):
    model = Credential
    extra = 0
    fields = (
        "environment",
        "short_code",
        "initiator_name",
        "callback_url",
        "is_active",
    )
    readonly_fields = ("consumer_key", "consumer_secret", "passkey", "security_credential")


@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display = ("name", "developer", "short_code", "is_active", "created_at")
    list_filter = ("is_active",)
    search_fields = ("name", "short_code", "developer__email")
    inlines = [CredentialInline]
    readonly_fields = ("callback_token",)


@admin.register(Credential)
class CredentialAdmin(admin.ModelAdmin):
    list_display = ("application", "environment", "short_code", "is_active", "updated_at")
    list_filter = ("environment", "is_active")
    search_fields = ("application__name", "short_code")
