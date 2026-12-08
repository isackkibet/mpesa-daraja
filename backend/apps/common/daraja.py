"""HTTP client for the Safaricom M-Pesa Daraja API.

The client is deliberately thin: it performs the real network calls described
in the official Daraja documentation and returns structured results. Every
outbound request is recorded in :class:`apps.monitoring.models.ApiRequestLog`
so it can be inspected in the dashboard.

Reference: https://developer.safaricom.co.ke/Documentation
"""
import base64
import logging
import time
from dataclasses import dataclass, field
from datetime import datetime

import requests
from django.conf import settings
from django.utils import timezone

logger = logging.getLogger("apps.common.daraja")


@dataclass
class DarajaResult:
    ok: bool
    status_code: int
    data: dict = field(default_factory=dict)
    url: str = ""
    method: str = "GET"
    request_payload: dict | None = None
    duration_ms: int = 0
    error: str | None = None

    def as_dict(self) -> dict:
        return {
            "ok": self.ok,
            "status_code": self.status_code,
            "data": self.data,
            "url": self.url,
            "method": self.method,
            "request_payload": self.request_payload,
            "duration_ms": self.duration_ms,
            "error": self.error,
        }


class DarajaClient:
    def __init__(self, credential):
        self.credential = credential
        self.application = credential.application
        self.environment = credential.environment
        self.base_url = (
            settings.DARAJA_SANDBOX_BASE_URL
            if credential.environment == "sandbox"
            else settings.DARAJA_PRODUCTION_BASE_URL
        ).rstrip("/")
        self.timeout = settings.DARAJA_REQUEST_TIMEOUT
        self._access_token: str | None = None

    # ------------------------------------------------------------------
    # Authentication
    # ------------------------------------------------------------------
    def get_access_token(self) -> DarajaResult:
        path = "/oauth/v1/generate?grant_type=client_credentials"
        url = f"{self.base_url}{path}"
        started = time.monotonic()
        try:
            if settings.DARAJA_MOCK:
                payload = {"access_token": "mock-access-token", "expires_in": "3599"}
                result = DarajaResult(
                    ok=True,
                    status_code=200,
                    data=payload,
                    url=url,
                    method="GET",
                    duration_ms=1,
                )
            else:
                response = requests.get(
                    url,
                    auth=(self.credential.consumer_key, self.credential.consumer_secret),
                    timeout=self.timeout,
                    headers={"Accept": "application/json"},
                )
                duration_ms = int((time.monotonic() - started) * 1000)
                try:
                    payload = response.json()
                except ValueError:
                    payload = {"raw": response.text[:2000]}
                ok = response.status_code < 400 and bool(payload.get("access_token"))
                result = DarajaResult(
                    ok=ok,
                    status_code=response.status_code,
                    data=payload,
                    url=url,
                    method="GET",
                    duration_ms=duration_ms,
                    error=None
                    if ok
                    else payload.get("errorMessage")
                    or payload.get("error")
                    or "Could not obtain a Daraja access token.",
                )
        except requests.RequestException as exc:
            result = DarajaResult(
                ok=False,
                status_code=0,
                url=url,
                method="GET",
                duration_ms=int((time.monotonic() - started) * 1000),
                error=f"Network error contacting Daraja: {exc}",
            )

        self._log(result, None)
        if result.ok:
            self._access_token = result.data.get("access_token")
        return result

    def _ensure_token(self) -> DarajaResult:
        if self._access_token:
            return DarajaResult(ok=True, status_code=200, data={})
        return self.get_access_token()

    # ------------------------------------------------------------------
    # Request plumbing
    # ------------------------------------------------------------------
    def _request(self, method: str, path: str, payload: dict | None = None) -> DarajaResult:
        url = f"{self.base_url}{path}"
        if settings.DARAJA_MOCK:
            data = self._mock_response(path, payload)
            result = DarajaResult(
                ok=True,
                status_code=200,
                data=data,
                url=url,
                method=method,
                request_payload=payload,
                duration_ms=2,
            )
            self._log(result, payload)
            return result

        token = self._ensure_token()
        if not token.ok:
            return token

        headers = {
            "Authorization": f"Bearer {self._access_token}",
            "Accept": "application/json",
        }
        started = time.monotonic()
        try:
            response = requests.request(
                method,
                url,
                headers=headers,
                json=payload,
                timeout=self.timeout,
            )
            duration_ms = int((time.monotonic() - started) * 1000)
            try:
                data = response.json()
            except ValueError:
                data = {"raw": response.text[:2000]}
            error = self._extract_error(response, data)
            result = DarajaResult(
                ok=error is None,
                status_code=response.status_code,
                data=data,
                url=url,
                method=method,
                request_payload=payload,
                duration_ms=duration_ms,
                error=error,
            )
        except requests.RequestException as exc:
            result = DarajaResult(
                ok=False,
                status_code=0,
                url=url,
                method=method,
                request_payload=payload,
                duration_ms=int((time.monotonic() - started) * 1000),
                error=f"Network error contacting Daraja: {exc}",
            )
        self._log(result, payload)
        return result

    @staticmethod
    def _extract_error(response, data: dict) -> str | None:
        if response.status_code >= 400:
            return (
                data.get("errorMessage")
                or data.get("error")
                or data.get("ResponseDescription")
                or f"Daraja returned HTTP {response.status_code}."
            )
        if isinstance(data, dict):
            if data.get("errorCode"):
                return str(data.get("errorMessage") or data.get("errorCode"))
            response_code = data.get("ResponseCode")
            if response_code is not None and str(response_code) not in {"0", "200"}:
                return str(data.get("ResponseDescription") or response_code)
        return None

    def _log(self, result: DarajaResult, payload: dict | None) -> None:
        try:
            from apps.monitoring.models import ApiRequestLog

            ApiRequestLog.objects.create(
                application=self.application,
                environment=self.environment,
                method=result.method,
                url=result.url,
                request_body=payload or {},
                response_body=result.data or {},
                status_code=result.status_code,
                duration_ms=result.duration_ms,
                success=result.ok,
                error=result.error or "",
            )
        except Exception:  # pragma: no cover - logging must never break a call
            logger.exception("Failed to persist API request log")

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------
    @staticmethod
    def _timestamp() -> str:
        return timezone.localtime(timezone.now()).strftime("%Y%m%d%H%M%S")

    def _password(self, timestamp: str) -> str:
        raw = f"{self.credential.short_code}{self.credential.passkey}{timestamp}"
        return base64.b64encode(raw.encode()).decode()

    # ------------------------------------------------------------------
    # STK Push (Lipa na M-Pesa Online)
    # ------------------------------------------------------------------
    def stk_push(
        self,
        *,
        phone_number: str,
        amount: str,
        account_reference: str,
        transaction_desc: str,
        callback_url: str,
    ) -> DarajaResult:
        timestamp = self._timestamp()
        payload = {
            "BusinessShortCode": self.credential.short_code,
            "Password": self._password(timestamp),
            "Timestamp": timestamp,
            "TransactionType": "CustomerPayBillOnline",
            "Amount": int(float(amount)),
            "PartyA": phone_number,
            "PartyB": self.credential.short_code,
            "PhoneNumber": phone_number,
            "CallBackURL": callback_url,
            "AccountReference": account_reference[:12],
            "TransactionDesc": transaction_desc[:100],
        }
        return self._request("POST", "/mpesa/stkpush/v1/processrequest", payload)

    def stk_query(self, *, checkout_request_id: str) -> DarajaResult:
        timestamp = self._timestamp()
        payload = {
            "BusinessShortCode": self.credential.short_code,
            "Password": self._password(timestamp),
            "Timestamp": timestamp,
            "CheckoutRequestID": checkout_request_id,
        }
        return self._request("POST", "/mpesa/stkpushquery/v1/query", payload)

    # ------------------------------------------------------------------
    # C2B (Customer to Business)
    # ------------------------------------------------------------------
    def c2b_register_url(
        self,
        *,
        confirmation_url: str,
        validation_url: str,
        response_type: str = "Completed",
    ) -> DarajaResult:
        payload = {
            "ShortCode": self.credential.short_code,
            "ResponseType": response_type,
            "ConfirmationURL": confirmation_url,
            "ValidationURL": validation_url,
        }
        return self._request("POST", "/mpesa/c2b/v2/registerurl", payload)

    def c2b_simulate(
        self,
        *,
        phone_number: str,
        amount: str,
        command_id: str = "CustomerPayBillOnline",
        account_reference: str = "test",
    ) -> DarajaResult:
        payload = {
            "ShortCode": self.credential.short_code,
            "CommandID": command_id,
            "Amount": int(float(amount)),
            "Msisdn": phone_number,
            "BillRefNumber": account_reference[:20],
        }
        return self._request("POST", "/mpesa/c2b/v1/simulate", payload)

    # ------------------------------------------------------------------
    # B2C (Business to Customer)
    # ------------------------------------------------------------------
    def b2c_payment(
        self,
        *,
        phone_number: str,
        amount: str,
        command_id: str = "BusinessPayment",
        remarks: str = "Payment",
        occasion: str = "",
        result_url: str,
        timeout_url: str,
    ) -> DarajaResult:
        payload = {
            "OriginatorConversationID": f"ocid-{int(timezone.now().timestamp())}",
            "InitiatorName": self.credential.initiator_name or "testapi",
            "SecurityCredential": self.credential.security_credential,
            "CommandID": command_id,
            "Amount": int(float(amount)),
            "PartyA": self.credential.short_code,
            "PartyB": phone_number,
            "Remarks": remarks[:100],
            "QueueTimeOutURL": timeout_url,
            "ResultURL": result_url,
            "Occasion": occasion[:100],
        }
        return self._request("POST", "/mpesa/b2c/v1/paymentrequest", payload)

    # ------------------------------------------------------------------
    # Transaction status and balance
    # ------------------------------------------------------------------
    def transaction_status(
        self,
        *,
        transaction_id: str,
        party_a: str,
        identifier_type: str = "4",
        remarks: str = "Status query",
        occasion: str = "",
        result_url: str,
        timeout_url: str,
    ) -> DarajaResult:
        payload = {
            "Initiator": self.credential.initiator_name or "testapi",
            "SecurityCredential": self.credential.security_credential,
            "CommandID": "TransactionStatusQuery",
            "TransactionID": transaction_id,
            "PartyA": party_a,
            "IdentifierType": identifier_type,
            "ResultURL": result_url,
            "QueueTimeOutURL": timeout_url,
            "Remarks": remarks[:100],
            "Occasion": occasion[:100],
        }
        return self._request("POST", "/mpesa/transactionstatus/v1/query", payload)

    def account_balance(
        self,
        *,
        result_url: str,
        timeout_url: str,
        identifier_type: str = "4",
        remarks: str = "Balance query",
    ) -> DarajaResult:
        payload = {
            "Initiator": self.credential.initiator_name or "testapi",
            "SecurityCredential": self.credential.security_credential,
            "CommandID": "AccountBalance",
            "PartyA": self.credential.short_code,
            "IdentifierType": identifier_type,
            "ResultURL": result_url,
            "QueueTimeOutURL": timeout_url,
            "Remarks": remarks[:100],
            "Occasion": "",
        }
        return self._request("POST", "/mpesa/accountbalance/v1/query", payload)

    # ------------------------------------------------------------------
    # Mock responses for local demos / automated tests
    # ------------------------------------------------------------------
    def _mock_response(self, path: str, payload: dict | None) -> dict:
        now = datetime.now().strftime("%Y%m%d%H%M%S%f")
        if "stkpushquery" in path:
            return {
                "ResponseCode": "0",
                "ResponseDescription": "The service request has been accepted successfully",
                "MerchantRequestID": "mock-merchant",
                "CheckoutRequestID": (payload or {}).get("CheckoutRequestID", ""),
                "ResultCode": "0",
                "ResultDesc": "The service request has been processed successfully.",
            }
        if "stkpush" in path:
            return {
                "MerchantRequestID": f"mock-merchant-{now}",
                "CheckoutRequestID": f"ws_CO_{now}",
                "ResponseCode": "0",
                "ResponseDescription": "Success. Request accepted for processing",
                "CustomerMessage": "Success. Request accepted for processing",
            }
        if "registerurl" in path:
            return {
                "ResponseCode": "0",
                "ResponseDescription": "Success",
            }
        if "simulate" in path:
            return {
                "ResponseCode": "0",
                "ResponseDescription": "Accept the service request successfully.",
            }
        if "paymentrequest" in path:
            return {
                "ConversationID": f"mock-conv-{now}",
                "OriginatorConversationID": (payload or {}).get(
                    "OriginatorConversationID", ""
                ),
                "ResponseCode": "0",
                "ResponseDescription": "Accept the service request successfully.",
            }
        if "transactionstatus" in path or "accountbalance" in path:
            return {
                "ConversationID": f"mock-conv-{now}",
                "OriginatorConversationID": f"mock-orig-{now}",
                "ResponseCode": "0",
                "ResponseDescription": "Accept the service request successfully.",
            }
        return {"ResponseCode": "0", "ResponseDescription": "Success"}
