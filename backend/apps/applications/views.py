from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.daraja import DarajaClient

from .models import Application, Credential
from .serializers import ApplicationSerializer, CredentialSerializer

VALID_ENVIRONMENTS = {Credential.Environment.SANDBOX, Credential.Environment.PRODUCTION}


def get_application(user, application_id) -> Application:
    return get_object_or_404(Application, pk=application_id, developer=user)


class ApplicationViewSet(viewsets.ModelViewSet):
    serializer_class = ApplicationSerializer
    permission_classes = [IsAuthenticated]
    throttle_scope = "user"

    def get_queryset(self):
        return Application.objects.filter(developer=self.request.user).prefetch_related(
            "credentials"
        )

    def perform_create(self, serializer):
        serializer.save(developer=self.request.user)

    @action(detail=True, methods=["get"])
    def summary(self, request, pk=None):
        from apps.payments.models import Transaction

        app = self.get_object()
        qs = Transaction.objects.filter(application=app)
        return Response(
            {
                "transactions": qs.count(),
                "successful": qs.filter(status=Transaction.Status.SUCCESS).count(),
                "pending": qs.filter(status=Transaction.Status.PENDING).count(),
                "failed": qs.filter(status=Transaction.Status.FAILED).count(),
            }
        )


class CallbackUrlsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, application_id):
        from apps.payments.services import b2c_callback_urls, c2b_callback_urls

        app = get_application(request.user, application_id)
        base = settings.CALLBACK_BASE_URL.rstrip("/")
        token = app.callback_token

        def urls_for(environment):
            c2b = c2b_callback_urls(app, environment)
            b2c = b2c_callback_urls(app, environment)
            return {
                "stk": f"{base}/api/callbacks/{environment}/stk/{token}/",
                "c2b_validation": c2b["validation"],
                "c2b_confirmation": c2b["confirmation"],
                "b2c_result": b2c["result"],
                "b2c_timeout": b2c["timeout"],
                "transaction_result": f"{base}/api/callbacks/{environment}/transaction/result/{token}/",
            }

        return Response(
            {
                "callback_base_url": base,
                "sandbox": urls_for("sandbox"),
                "production": urls_for("production"),
            }
        )


class CredentialView(APIView):
    permission_classes = [IsAuthenticated]

    def _resolve(self, request, application_id, environment):
        if environment not in VALID_ENVIRONMENTS:
            return None, Response(
                {"success": False, "message": "Invalid environment.", "errors": {}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        app = get_application(request.user, application_id)
        return app, None

    def get(self, request, application_id, environment):
        app, error = self._resolve(request, application_id, environment)
        if error:
            return error
        credential = Credential.objects.filter(
            application=app, environment=environment
        ).first()
        if credential is None:
            return Response(
                {
                    "environment": environment,
                    "short_code": app.short_code,
                    "initiator_name": "",
                    "callback_url": "",
                    "is_active": False,
                    "has_consumer_key": False,
                    "has_consumer_secret": False,
                    "has_passkey": False,
                    "has_security_credential": False,
                    "is_configured": False,
                    "exists": False,
                }
            )
        data = CredentialSerializer(credential).data
        data["exists"] = True
        return Response(data)

    def put(self, request, application_id, environment):
        app, error = self._resolve(request, application_id, environment)
        if error:
            return error
        credential, _ = Credential.objects.get_or_create(
            application=app, environment=environment
        )
        serializer = CredentialSerializer(credential, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        data = serializer.data
        data["exists"] = True
        return Response(data)


class CredentialTestView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "payment"

    def post(self, request, application_id, environment):
        if environment not in VALID_ENVIRONMENTS:
            return Response(
                {"success": False, "message": "Invalid environment."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        app = get_application(request.user, application_id)
        credential = Credential.objects.filter(
            application=app, environment=environment
        ).first()
        if credential is None or not credential.is_configured:
            return Response(
                {
                    "success": False,
                    "message": "Add a consumer key, secret and short code before testing.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        result = DarajaClient(credential).get_access_token()
        if result.ok:
            return Response(
                {
                    "success": True,
                    "message": "Daraja OAuth connection successful.",
                    "status_code": result.status_code,
                    "duration_ms": result.duration_ms,
                }
            )
        return Response(
            {
                "success": False,
                "message": result.error or "Could not authenticate with Daraja.",
                "status_code": result.status_code,
                "duration_ms": result.duration_ms,
            },
            status=status.HTTP_400_BAD_REQUEST,
        )
