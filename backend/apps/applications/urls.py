from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    ApplicationViewSet,
    CallbackUrlsView,
    CredentialTestView,
    CredentialView,
)

app_name = "applications"

router = DefaultRouter()
router.register("", ApplicationViewSet, basename="application")

urlpatterns = [
    path(
        "<uuid:application_id>/callback-urls/",
        CallbackUrlsView.as_view(),
        name="callback-urls",
    ),
    path(
        "<uuid:application_id>/credentials/<str:environment>/",
        CredentialView.as_view(),
        name="credential",
    ),
    path(
        "<uuid:application_id>/credentials/<str:environment>/test/",
        CredentialTestView.as_view(),
        name="credential-test",
    ),
] + router.urls
