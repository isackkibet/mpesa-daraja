from django.urls import path

from .callback_views import (
    B2CResultView,
    B2CTimeoutView,
    C2BConfirmationView,
    C2BValidationView,
    StkCallbackView,
    TransactionResultView,
)

app_name = "callbacks"

urlpatterns = [
    path("<str:environment>/stk/<uuid:token>/", StkCallbackView.as_view(), name="stk"),
    path(
        "<str:environment>/c2b/validation/<uuid:token>/",
        C2BValidationView.as_view(),
        name="c2b-validation",
    ),
    path(
        "<str:environment>/c2b/confirmation/<uuid:token>/",
        C2BConfirmationView.as_view(),
        name="c2b-confirmation",
    ),
    path(
        "<str:environment>/b2c/result/<uuid:token>/",
        B2CResultView.as_view(),
        name="b2c-result",
    ),
    path(
        "<str:environment>/b2c/timeout/<uuid:token>/",
        B2CTimeoutView.as_view(),
        name="b2c-timeout",
    ),
    path(
        "<str:environment>/transaction/result/<uuid:token>/",
        TransactionResultView.as_view(),
        name="transaction-result",
    ),
]
