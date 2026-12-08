from django.urls import path
from rest_framework.routers import DefaultRouter

from .callback_views import CallbackSimulateView
from .views import (
    AccountBalanceView,
    B2CPushView,
    C2BRegisterView,
    C2BSimulateView,
    STKPushView,
    STKQueryView,
    TransactionStatusView,
    TransactionViewSet,
)

app_name = "payments"

router = DefaultRouter()
router.register("transactions", TransactionViewSet, basename="transaction")

urlpatterns = [
    path("stk-push/", STKPushView.as_view(), name="stk-push"),
    path("stk-query/", STKQueryView.as_view(), name="stk-query"),
    path("c2b/register-url/", C2BRegisterView.as_view(), name="c2b-register-url"),
    path("c2b/simulate/", C2BSimulateView.as_view(), name="c2b-simulate"),
    path("b2c/", B2CPushView.as_view(), name="b2c"),
    path("transaction-status/", TransactionStatusView.as_view(), name="transaction-status"),
    path("account-balance/", AccountBalanceView.as_view(), name="account-balance"),
    path("callbacks/simulate/", CallbackSimulateView.as_view(), name="callback-simulate"),
] + router.urls
