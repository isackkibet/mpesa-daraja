# M-Pesa Developer Toolkit

A professional developer console for building, testing, monitoring and reconciling **Safaricom M-Pesa (Daraja) API** integrations. It pairs a Django REST backend with a modern Next.js dashboard so you can go from credentials to a verified payment without stitching together Postman collections, spreadsheets and console logs.

> Independent tooling for the official Daraja API. Not affiliated with Safaricom PLC.

![Next.js](https://img.shields.io/badge/Next.js-14.2-000000?logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6?logo=typescript&logoColor=white)
![Django](https://img.shields.io/badge/Django-5.1-092e20?logo=django&logoColor=white)
![DRF](https://img.shields.io/badge/DRF-3.15-a30000)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169e1?logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-06b6d4?logo=tailwindcss&logoColor=white)

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Repository structure](#repository-structure)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Demo data](#demo-data)
- [API reference](#api-reference)
- [Payment flows](#payment-flows)
- [Callbacks and idempotency](#callbacks-and-idempotency)
- [Testing](#testing)
- [Security model](#security-model)
- [Deployment notes](#deployment-notes)
- [Known notes](#known-notes)
- [Contributing](#contributing)
- [Disclaimer](#disclaimer)

---

## Overview

Integrating M-Pesa is deceptively hard: OAuth token lifecycles, passkey/timestamp password generation, security credentials, per-environment short codes, asynchronous callbacks, replay protection and reconciliation all have to line up before money moves correctly.

The M-Pesa Developer Toolkit gives you one audit-friendly workspace to:

1. Store Daraja credentials per application and environment (encrypted at rest).
2. Trigger STK Push, C2B and B2C against the sandbox or production.
3. Capture every outbound Daraja request and every inbound callback.
4. Debug and replay callbacks with idempotency guarantees.
5. Track transactions, success rates and volumes.
6. Reconcile successful payments and export CSVs for finance.

It is designed to be equally useful as a learning project, a portfolio piece and a real internal tool.

## Features

### Applications and credentials
- Multiple applications per developer, each with its own Paybill/Till short code.
- Separate **sandbox** and **production** environments.
- Encrypted storage for consumer key, consumer secret, Lipa na M-Pesa passkey and security credential (Fernet, `EncryptedTextField`).
- Secrets are write-only: the API returns only `has_*` flags, never the values.
- One-click OAuth connection test with latency reporting.
- Environment-scoped callback URLs generated from a per-application callback token.

### Payments
- **STK Push** (Lipa na M-Pesa Online) with status query.
- **C2B** URL registration and payment simulation.
- **B2C** payouts with command selection (Business, Salary, Promotion).
- **Transaction status** and **account balance** queries.
- Automatic transaction records with request, response and callback payloads.

### Monitoring and debugging
- Full API request log: method, URL, status, duration, request body, response body and error.
- Callback/webhook log with processing result and linked transaction.
- Callback simulator that runs realistic payloads through the real processing pipeline.
- Idempotency detection: duplicate deliveries are acknowledged but not reprocessed.

### Analytics and reconciliation
- Summary totals, success rate, volume and gross amount.
- Daily time series and breakdown by transaction type.
- Reconciled counts and exceptions (missing receipts, stale pending payments).
- One-click CSV export for finance.

### Platform
- JWT authentication with refresh tokens.
- Per-user authorization and validated request serializers.
- Scoped throttling for auth, payment and callback endpoints.
- Consistent error envelope: `{ "success": false, "message": "...", "errors": { ... } }`.
- Paginated list responses with `count`, `num_pages`, `page`, `page_size`, `next`, `previous`, `results`.
- Swagger UI at `/api/docs/`, OpenAPI schema at `/api/schema/`, health check at `/api/health/`.
- Optional `DARAJA_MOCK` mode for local demos and tests without calling Safaricom.

## Architecture

```mermaid
flowchart LR
  Dev[Developer] -->|HTTPS| Web[Next.js Console]
  Web -->|REST + JWT| API[Django REST API]
  API -->|SQL| DB[(PostgreSQL)]
  API -->|OAuth + payment requests| Daraja[Safaricom Daraja API]
  Daraja -->|Async callbacks| API
  API -->|Logs, transactions, reconciliation| DB
```

Request flow for an STK Push:

1. The console calls `POST /api/payments/stk-push/` with a JWT.
2. The backend resolves the application, checks ownership, decrypts credentials and obtains a Daraja OAuth token.
3. It builds the password, timestamp and callback URL, then calls Daraja.
4. A `Transaction` is persisted with the request and response payloads.
5. Daraja posts the result to `/api/callbacks/<env>/stk/<callback_token>/`.
6. The callback is logged, fingerprinted for idempotency and processed; the transaction is updated with the receipt.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 14 (App Router), React 18, TypeScript 5.6 |
| Styling | Tailwind CSS 3.4, custom design system, Lucide icons |
| Data / charts | SWR, Recharts |
| Backend | Django 5.1, Django REST Framework 3.15 |
| Auth | `djangorestframework-simplejwt` (access + refresh) |
| Database | PostgreSQL 16 |
| Encryption | `cryptography` (Fernet) |
| API docs | `drf-spectacular` (Swagger UI) |
| Infra | Docker Compose (PostgreSQL + Redis), WhiteNoise, Gunicorn |
| Tests | pytest, pytest-django, factory-boy |

## Repository structure

```text
Mpesa-Developer-Toolkit/
├── backend/
│   ├── apps/
│   │   ├── accounts/         # Developer user, JWT auth, demo seeding
│   │   ├── applications/     # Applications and encrypted credentials
│   │   ├── payments/         # STK, C2B, B2C, callbacks, reconciliation
│   │   ├── monitoring/       # API request logs and callback logs
│   │   ├── analytics/        # Summaries, time series, CSV export
│   │   └── common/           # Daraja client, encryption field, exceptions
│   ├── config/               # Django settings, URLs, WSGI/ASGI
│   ├── tests/                # pytest suite (43 tests)
│   ├── manage.py
│   ├── requirements.txt
│   └── requirements-dev.txt
├── frontend/
│   ├── src/app/              # App Router: landing, auth, dashboard pages
│   ├── src/components/       # UI primitives, layout, tool components
│   ├── src/lib/              # API client, auth context, types, formatting
│   ├── tailwind.config.ts
│   └── package.json
├── docker-compose.yml        # PostgreSQL + Redis
├── .gitignore
└── README.md
```

## Quick start

### Prerequisites

- Node.js 20+ and npm
- Python 3.11+
- Docker + Docker Compose (for PostgreSQL and Redis)
- A Safaricom Daraja sandbox account (optional for the demo; `DARAJA_MOCK=True` works without one)

### 1. Clone and start infrastructure

```bash
git clone https://github.com/isackkibet/mpesa-daraja.git
cd mpesa-daraja
docker compose up -d
```

This starts PostgreSQL on `5432` and Redis on `6379`.

### 2. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt

cp .env.example .env
```

Generate an encryption key and paste it into `DERAJA_ENCRYPTION_KEY` in `.env`:

```bash
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Also set a strong `DJANGO_SECRET_KEY`. Then:

```bash
python manage.py migrate
python manage.py seed_demo --reset
python manage.py runserver
```

The API is now at `http://localhost:8000` (docs at `/api/docs/`).

### 3. Frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### 4. Sign in

The seed command creates a ready-to-use demo account:

| Field | Value |
| --- | --- |
| Email | `demo@mpesatoolkit.dev` |
| Password | `DemoPass123!` |

You can also register a new account at `/register`.

> Windows PowerShell users: activate the virtualenv with `.venv\Scripts\activate` and copy files with `Copy-Item .env.example .env`.

## Environment variables

### Backend (`backend/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `DJANGO_SECRET_KEY` | — | Django secret key. Use a long random value. |
| `DJANGO_DEBUG` | `True` | Debug mode. Set `False` in production. |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1` | Comma-separated allowed hosts. |
| `POSTGRES_DB` | `mpesa_toolkit` | Database name. |
| `POSTGRES_USER` | `mpesa` | Database user. |
| `POSTGRES_PASSWORD` | `mpesa` | Database password. |
| `POSTGRES_HOST` | `127.0.0.1` | Database host. |
| `POSTGRES_PORT` | `5432` | Database port. |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` | Frontend origins allowed by CORS. |
| `CSRF_TRUSTED_ORIGINS` | `http://localhost:3000` | Trusted CSRF origins. |
| `CALLBACK_BASE_URL` | `http://localhost:8000` | Public base URL used to build callback URLs. Point at a tunnel for sandbox callbacks. |
| `DARAJA_MOCK` | `False` | Return canned Daraja responses. Never enable in production. |
| `DARAJA_REQUEST_TIMEOUT` | `30` | Daraja HTTP timeout in seconds. |
| `DERAJA_ENCRYPTION_KEY` | — | Fernet key used to encrypt credentials at rest. Required in production. |
| `JWT_ACCESS_MINUTES` | `60` | Access-token lifetime. |
| `JWT_REFRESH_DAYS` | `7` | Refresh-token lifetime. |
| `TIME_ZONE` | `Africa/Nairobi` | Server time zone. |

### Frontend (`frontend/.env.local`)

| Variable | Default | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000/api` | Base URL of the Django API, including `/api`. |

## Demo data

`python manage.py seed_demo --reset` creates:

- A developer account (`demo@mpesatoolkit.dev`).
- **Demo Store** (`174379`) with sandbox and production credentials.
- **School Fees Portal** (`600000`) with sandbox credentials.
- 60+ transactions spread across the last 30 days (STK, C2B, B2C; mixed statuses).
- Sample API request logs and a processed STK callback.

This makes the dashboard, analytics and reconciliation pages immediately meaningful. Seeded credentials are placeholders — replace them with real Daraja sandbox values to call Safaricom (or set `DARAJA_MOCK=True` to explore without an account).

## API reference

Base URL: `http://localhost:8000/api`

Interactive docs: `http://localhost:8000/api/docs/`

### Authentication

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/auth/register/` | Create a developer account |
| POST | `/auth/login/` | Obtain access and refresh tokens |
| POST | `/auth/refresh/` | Refresh an access token |
| GET | `/auth/me/` | Current developer profile |
| POST | `/auth/change-password/` | Change password |
| POST | `/auth/logout/` | Blacklist the refresh token |

### Applications and credentials

| Method | Endpoint | Description |
| --- | --- | --- |
| GET / POST | `/applications/` | List / create applications |
| GET / PATCH / DELETE | `/applications/{id}/` | Retrieve / update / delete an application |
| GET | `/applications/{id}/summary/` | Per-application transaction counts |
| GET | `/applications/{id}/callback-urls/` | Environment-scoped callback URLs |
| GET / PUT | `/applications/{id}/credentials/{env}/` | Read status / save credentials |
| POST | `/applications/{id}/credentials/{env}/test/` | Test Daraja OAuth |

`{env}` is `sandbox` or `production`.

### Payments

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/payments/stk-push/` | Initiate an STK Push |
| POST | `/payments/stk-query/` | Query an STK Push status |
| POST | `/payments/c2b/register-url/` | Register C2B validation/confirmation URLs |
| POST | `/payments/c2b/simulate/` | Simulate a C2B payment |
| POST | `/payments/b2c/` | Send a B2C payout |
| POST | `/payments/transaction-status/` | Transaction status query |
| POST | `/payments/account-balance/` | Account balance query |
| GET | `/payments/transactions/` | List transactions (filterable, paginated) |
| POST | `/payments/transactions/{id}/reconcile/` | Manually reconcile a transaction |
| POST | `/payments/callbacks/simulate/` | Replay a callback through the pipeline |

### Monitoring and analytics

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/monitoring/logs/` | API request logs |
| GET | `/monitoring/logs/{id}/` | Request log detail |
| GET | `/monitoring/webhooks/` | Callback logs |
| GET | `/monitoring/webhooks/{id}/` | Callback detail |
| GET | `/analytics/summary/` | Summary metrics |
| GET | `/analytics/timeseries/` | Daily time series |
| GET | `/analytics/by-type/` | Breakdown by transaction type |
| POST | `/analytics/reconciliation/` | Run reconciliation for an application |
| GET | `/analytics/export/` | Export transactions as CSV |

### Example: authenticate

```bash
curl -X POST http://localhost:8000/api/auth/login/ \
  -H "Content-Type: application/json" \
  -d '{
    "email": "demo@mpesatoolkit.dev",
    "password": "DemoPass123!"
  }'
```

Use the returned `access` token as `Authorization: Bearer <token>` on protected endpoints.

## Payment flows

### STK Push

```bash
curl -X POST http://localhost:8000/api/payments/stk-push/ \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "application": "<APP_ID>",
    "environment": "sandbox",
    "phone_number": "254708374149",
    "amount": 10,
    "account_reference": "INV-1042",
    "transaction_desc": "Payment for order"
  }'
```

In the sandbox, `254708374149` is Safaricom's test MSISDN.

### B2C payout

```bash
curl -X POST http://localhost:8000/api/payments/b2c/ \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "application": "<APP_ID>",
    "environment": "sandbox",
    "phone_number": "254708374149",
    "amount": 500,
    "command_id": "BusinessPayment",
    "remarks": "Payout",
    "occasion": "PAYOUT-220"
  }'
```

B2C requires an initiator name and security credential. The security credential is your initiator password encrypted with the Safaricom public certificate; the toolkit stores and uses it as-is.

### C2B

Register URLs, then simulate a payment:

```bash
curl -X POST http://localhost:8000/api/payments/c2b/register-url/ \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "application": "<APP_ID>",
    "environment": "sandbox",
    "response_type": "Completed"
  }'
```

### Save credentials

```bash
curl -X PUT http://localhost:8000/api/applications/<APP_ID>/credentials/sandbox/ \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "consumer_key": "your-consumer-key",
    "consumer_secret": "your-consumer-secret",
    "passkey": "your-lipa-na-mpesa-passkey",
    "security_credential": "encrypted-initiator-password",
    "short_code": "174379",
    "initiator_name": "testapi",
    "is_active": true
  }'
```

Leave a secret field blank to keep the existing value.

## Callbacks and idempotency

Callback URLs are scoped to an application and environment through a UUID `callback_token`:

```text
/api/callbacks/sandbox/stk/<callback_token>/
/api/callbacks/sandbox/c2b/validation/<callback_token>/
/api/callbacks/sandbox/c2b/confirmation/<callback_token>/
/api/callbacks/sandbox/b2c/result/<callback_token>/
/api/callbacks/sandbox/b2c/timeout/<callback_token>/
/api/callbacks/sandbox/transaction/result/<callback_token>/
```

Every inbound callback is fingerprinted into a unique `idempotency_key`. A duplicate delivery is acknowledged with `duplicate: true` and is **not** reprocessed, preventing double-counted payments.

For real sandbox callbacks, Safaricom must be able to reach your host. Expose the backend through a tunnel (ngrok, Cloudflare Tunnel, etc.) and set `CALLBACK_BASE_URL` to the public HTTPS origin. Alternatively, use the in-app **Simulate callback** tool to exercise the pipeline locally.

## Testing

Backend (43 tests):

```bash
cd backend
source .venv/bin/activate     # Windows: .venv\Scripts\activate
pytest
```

The suite covers authentication, applications and credentials, payment endpoints, callbacks and idempotency, analytics and monitoring. A benign `RemovedInDjango60Warning` about the `drf_format_suffix` converter may appear; it is emitted by DRF routers and does not affect behaviour.

Backend sanity check:

```bash
python manage.py check
```

Frontend:

```bash
cd frontend
npm run typecheck
npm run lint
npm run build
```

## Security model

- **Encryption at rest** — consumer secrets, passkeys and security credentials are encrypted with Fernet via a custom `EncryptedTextField`.
- **Write-only secrets** — the API never returns secret values, only `has_*` flags.
- **Per-user isolation** — every queryset is filtered to the authenticated developer; foreign resources return 404/403.
- **JWT auth** — short-lived access tokens with refresh; logout blacklists the refresh token.
- **Throttling** — separate scopes for auth (20/min), payments (60/min), callbacks (1200/min) and general users.
- **Idempotent callbacks** — unique idempotency keys prevent duplicate processing.
- **Callback tokens** — unguessable UUIDs scope inbound callbacks to a single application.
- **Mock mode** — `DARAJA_MOCK` is disabled by default and must never be enabled in production.

Never commit `.env` files. Generate a fresh `DERAJA_ENCRYPTION_KEY` per environment and keep it in a secrets manager. Rotating the key requires re-encrypting stored credentials.

## Deployment notes

### Backend

```bash
cd backend
pip install -r requirements.txt
python manage.py migrate
python manage.py collectstatic --noinput
gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 3
```

- Set `DJANGO_DEBUG=False`, a strong `DJANGO_SECRET_KEY`, a real `DERAJA_ENCRYPTION_KEY` and correct `DJANGO_ALLOWED_HOSTS`.
- Configure `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` for your frontend domain.
- Set `CALLBACK_BASE_URL` to your public HTTPS origin.
- Use a managed PostgreSQL instance and configure backups.
- Serve behind a reverse proxy with TLS. WhiteNoise serves static assets.

### Frontend

```bash
cd frontend
NEXT_PUBLIC_API_URL=https://api.example.com/api npm run build
npm run start
```

Deploy the built Next.js app to your platform of choice (Vercel, a Node server, a container). Ensure the API's CORS and allowed hosts include the frontend origin.

### Production checklist

- [ ] `DARAJA_MOCK=False`
- [ ] Strong, unique `DJANGO_SECRET_KEY`
- [ ] `DERAJA_ENCRYPTION_KEY` generated and backed up
- [ ] HTTPS everywhere, including callbacks
- [ ] `DJANGO_DEBUG=False`
- [ ] Real Daraja production credentials added per application
- [ ] Database backups configured
- [ ] `npm run build` and backend tests green

## Known notes

- The frontend targets the Next.js 14.2 line. For long-lived public deployments, plan an upgrade to the latest Next.js release and review `npm audit` output.
- `DARAJA_MOCK=True` is intended for local demos and tests only.
- The toolkit is an independent project; endpoint behaviour ultimately depends on Safaricom Daraja availability and account configuration.

## Contributing

1. Fork the repository and create a feature branch.
2. Make your changes with tests where appropriate.
3. Run `pytest` (backend) and `npm run typecheck && npm run lint && npm run build` (frontend).
4. Open a pull request describing the change and the motivation.

## Disclaimer

This project is not affiliated with, endorsed by, or sponsored by Safaricom PLC. "M-Pesa" and "Daraja" are trademarks of Safaricom PLC. Use the official Daraja documentation and your own credentials when integrating. You are responsible for compliance, security and any costs associated with your M-Pesa account.
