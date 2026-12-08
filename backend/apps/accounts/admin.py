from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.forms import UserChangeForm, UserCreationForm

from .models import Developer


class DeveloperCreationForm(UserCreationForm):
    class Meta:
        model = Developer
        fields = ("email", "full_name", "company", "phone")


class DeveloperChangeForm(UserChangeForm):
    class Meta:
        model = Developer
        fields = "__all__"


@admin.register(Developer)
class DeveloperAdmin(UserAdmin):
    add_form = DeveloperCreationForm
    form = DeveloperChangeForm
    model = Developer
    list_display = ("email", "full_name", "company", "is_active", "is_staff", "date_joined")
    list_filter = ("is_active", "is_staff", "is_superuser")
    search_fields = ("email", "full_name", "company")
    ordering = ("-date_joined",)
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Profile", {"fields": ("full_name", "company", "phone")}),
        ("Permissions", {
            "fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")
        }),
        ("Dates", {"fields": ("last_login", "date_joined")}),
    )
    add_fieldsets = (
        (None, {
            "classes": ("wide",),
            "fields": ("email", "full_name", "company", "phone", "password1", "password2"),
        }),
    )
