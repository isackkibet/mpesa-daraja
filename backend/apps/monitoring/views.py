from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from .models import ApiRequestLog, CallbackLog
from .serializers import ApiRequestLogSerializer, CallbackLogSerializer


def _bool(value):
    if value is None:
        return None
    return value.lower() in {"1", "true", "yes"}


class ApiRequestLogListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = ApiRequestLogSerializer

    def get_queryset(self):
        qs = ApiRequestLog.objects.filter(
            application__developer=self.request.user
        ).select_related("application")
        params = self.request.query_params

        if app_id := params.get("application"):
            qs = qs.filter(application_id=app_id)
        if environment := params.get("environment"):
            qs = qs.filter(environment=environment)
        if method := params.get("method"):
            qs = qs.filter(method__iexact=method)
        success = _bool(params.get("success"))
        if success is not None:
            qs = qs.filter(success=success)
        if search := params.get("search"):
            from django.db.models import Q

            qs = qs.filter(Q(url__icontains=search) | Q(error__icontains=search))
        return qs


class ApiRequestLogDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = ApiRequestLogSerializer

    def get_queryset(self):
        return ApiRequestLog.objects.filter(
            application__developer=self.request.user
        ).select_related("application")


class CallbackLogListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = CallbackLogSerializer

    def get_queryset(self):
        qs = CallbackLog.objects.filter(
            application__developer=self.request.user
        ).select_related("application")
        params = self.request.query_params

        if app_id := params.get("application"):
            qs = qs.filter(application_id=app_id)
        if callback_type := params.get("callback_type"):
            qs = qs.filter(callback_type=callback_type)
        processed = _bool(params.get("processed"))
        if processed is not None:
            qs = qs.filter(processed=processed)
        return qs


class CallbackLogDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = CallbackLogSerializer

    def get_queryset(self):
        return CallbackLog.objects.filter(
            application__developer=self.request.user
        ).select_related("application")
