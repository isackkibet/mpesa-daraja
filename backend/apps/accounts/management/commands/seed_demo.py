import random
from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.accounts.models import Developer
from apps.applications.models import Application, Credential
from apps.monitoring.models import ApiRequestLog, CallbackLog
from apps.payments.models import Transaction

DEMO_EMAIL = "demo@mpesatoolkit.dev"
DEMO_PASSWORD = "DemoPass123!"


class Command(BaseCommand):
    help = "Seed a demo developer, applications, transactions, logs and callbacks."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete the demo developer and all related data before seeding.",
        )

    def handle(self, *args, **options):
        if options["reset"]:
            deleted, _ = Developer.objects.filter(email=DEMO_EMAIL).delete()
            self.stdout.write(self.style.WARNING(f"Removed existing demo data ({deleted} rows)."))

        developer, created = Developer.objects.get_or_create(
            email=DEMO_EMAIL,
            defaults={
                "full_name": "Demo Developer",
                "company": "Acme Payments",
                "phone": "+254708374149",
            },
        )
        if created:
            developer.set_password(DEMO_PASSWORD)
            developer.save()
            self.stdout.write(self.style.SUCCESS("Created demo developer."))
        else:
            self.stdout.write("Demo developer already exists.")

        store = self._application(
            developer,
            name="Demo Store",
            description="Online checkout using Lipa na M-Pesa STK Push.",
            short_code="174379",
            environments=["sandbox", "production"],
        )
        fees = self._application(
            developer,
            name="School Fees Portal",
            description="C2B collections for term fees and B2C refunds.",
            short_code="600000",
            environments=["sandbox"],
        )

        if not store.transactions.exists():
            self._transactions(store)
        if not fees.transactions.exists():
            self._transactions(fees, count=18)

        if not store.api_logs.exists():
            self._api_logs(store)
        if not store.callbacks.exists():
            self._callbacks(store)

        self.stdout.write(
            self.style.SUCCESS(
                f"Demo ready: {DEMO_EMAIL} / {DEMO_PASSWORD} "
                f"({store.transactions.count() + fees.transactions.count()} transactions)"
            )
        )

    def _application(self, developer, name, description, short_code, environments):
        app, _ = Application.objects.get_or_create(
            developer=developer,
            name=name,
            defaults={"description": description, "short_code": short_code},
        )
        for environment in environments:
            credential, created = Credential.objects.get_or_create(
                application=app,
                environment=environment,
                defaults={
                    "consumer_key": f"demo-{environment}-consumer-key",
                    "consumer_secret": f"demo-{environment}-consumer-secret",
                    "passkey": "bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919",
                    "security_credential": f"demo-{environment}-security-credential",
                    "short_code": short_code,
                    "initiator_name": "testapi",
                    "is_active": True,
                },
            )
            if created:
                self.stdout.write(f"  Added {environment} credentials for {name}.")
        return app

    def _transactions(self, application, count=45):
        rng = random.Random(application.short_code)
        now = timezone.now()
        phones = ["254708374149", "254712345678", "254722000111", "254733444555", "254701234567"]
        amounts = ["10.00", "50.00", "100.00", "250.00", "500.00", "1250.00", "2500.00"]
        types = [
            Transaction.Type.STK,
            Transaction.Type.STK,
            Transaction.Type.C2B,
            Transaction.Type.B2C,
        ]

        for index in range(count):
            txn_type = rng.choice(types)
            status = rng.choices(
                [Transaction.Status.SUCCESS, Transaction.Status.PENDING, Transaction.Status.FAILED],
                weights=[70, 12, 18],
            )[0]
            created = now - timedelta(
                days=rng.randint(0, 28),
                hours=rng.randint(0, 23),
                minutes=rng.randint(0, 59),
            )
            amount = Decimal(rng.choice(amounts))
            phone = rng.choice(phones)
            receipt = f"Q{rng.randint(100000, 999999)}{index}" if status == "success" else ""
            environment = "sandbox" if rng.random() < 0.85 else "production"

            payload = {
                "application": application.name,
                "phone_number": phone,
                "amount": str(amount),
            }
            txn = Transaction.objects.create(
                application=application,
                environment=environment,
                transaction_type=txn_type,
                status=status,
                amount=amount,
                phone_number=phone,
                account_reference=f"INV-{rng.randint(1000, 9999)}",
                transaction_desc="Demo payment",
                mpesa_receipt_number=receipt,
                result_code="0" if status == "success" else "",
                result_desc=(
                    "The service request is processed successfully."
                    if status == "success"
                    else "Demo pending" if status == "pending" else "Request failed"
                ),
                request_payload=payload,
                response_payload={"ResponseCode": "0", "ResponseDescription": "Accepted"},
                callback_payload={},
                metadata={"seeded": True},
            )
            if txn_type == Transaction.Type.STK:
                txn.checkout_request_id = f"ws_CO_{rng.randint(10**9, 10**10)}"
                txn.merchant_request_id = f"mr_{rng.randint(10**6, 10**7)}"
            elif txn_type == Transaction.Type.B2C:
                txn.conversation_id = f"AG_{rng.randint(10**9, 10**10)}"
                txn.originator_conversation_id = f"ocid-{rng.randint(10**5, 10**6)}"
            if status == Transaction.Status.SUCCESS and receipt:
                txn.is_reconciled = rng.random() < 0.5
                txn.reconciled_at = created if txn.is_reconciled else None
            txn.save()
            Transaction.objects.filter(pk=txn.pk).update(created_at=created)

        self.stdout.write(f"  Seeded {count} transactions for {application.name}.")

    def _api_logs(self, application):
        now = timezone.now()
        samples = [
            ("POST", "oauth/v1/generate?grant_type=client_credentials", 200, True, 214),
            ("POST", "mpesa/stkpush/v1/processrequest", 200, True, 612),
            ("POST", "mpesa/stkpushquery/v1/query", 200, True, 358),
            ("POST", "mpesa/c2b/v1/registerurl", 200, True, 401),
            ("POST", "mpesa/b2c/v1/paymentrequest", 500, False, 903),
        ]
        for offset, (method, path, status_code, success, duration) in enumerate(samples):
            log = ApiRequestLog.objects.create(
                application=application,
                environment="sandbox",
                method=method,
                url=f"https://sandbox.safaricom.co.ke/{path}",
                request_body={"demo": True},
                response_body={"demo": True, "status": status_code},
                status_code=status_code,
                duration_ms=duration,
                success=success,
                error="" if success else "Internal Server Error",
            )
            ApiRequestLog.objects.filter(pk=log.pk).update(
                created_at=now - timedelta(minutes=offset * 37)
            )

    def _callbacks(self, application):
        txn = application.transactions.filter(status=Transaction.Status.SUCCESS).first()
        payload = {
            "Body": {
                "stkCallback": {
                    "MerchantRequestID": txn.merchant_request_id if txn else "mr_demo",
                    "CheckoutRequestID": txn.checkout_request_id if txn else "ws_CO_demo",
                    "ResultCode": 0,
                    "ResultDesc": "The service request is processed successfully.",
                    "CallbackMetadata": {
                        "Item": [
                            {"Name": "Amount", "Value": float(txn.amount) if txn else 10.0},
                            {
                                "Name": "MpesaReceiptNumber",
                                "Value": txn.mpesa_receipt_number if txn else "QDEMO123",
                            },
                            {"Name": "PhoneNumber", "Value": 254708374149},
                        ]
                    },
                }
            }
        }
        CallbackLog.objects.create(
            application=application,
            callback_type=CallbackLog.CallbackType.STK,
            environment="sandbox",
            headers={"content-type": "application/json"},
            payload=payload,
            idempotency_key="demo-stk-callback-1",
            processed=True,
            processing_result="Transaction marked successful.",
            transaction=txn,
        )
