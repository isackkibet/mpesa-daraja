from django.urls import path

from .views import (
    ByTypeView,
    ExportTransactionsView,
    ReconciliationView,
    SummaryView,
    TimeSeriesView,
)

app_name = "analytics"

urlpatterns = [
    path("summary/", SummaryView.as_view(), name="summary"),
    path("timeseries/", TimeSeriesView.as_view(), name="timeseries"),
    path("by-type/", ByTypeView.as_view(), name="by-type"),
    path("reconciliation/", ReconciliationView.as_view(), name="reconciliation"),
    path("export/", ExportTransactionsView.as_view(), name="export"),
]
