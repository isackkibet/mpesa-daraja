from django.urls import path

from .views import (
    ApiRequestLogDetailView,
    ApiRequestLogListView,
    CallbackLogDetailView,
    CallbackLogListView,
)

app_name = "monitoring"

urlpatterns = [
    path("logs/", ApiRequestLogListView.as_view(), name="api-log-list"),
    path("logs/<uuid:pk>/", ApiRequestLogDetailView.as_view(), name="api-log-detail"),
    path("webhooks/", CallbackLogListView.as_view(), name="callback-list"),
    path("webhooks/<uuid:pk>/", CallbackLogDetailView.as_view(), name="callback-detail"),
]
