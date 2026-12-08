export interface Developer {
  id: string;
  email: string;
  full_name: string;
  company: string;
  phone: string;
  is_staff: boolean;
  date_joined: string;
}

export interface EnvironmentStatus {
  exists: boolean;
  is_configured: boolean;
  has_passkey: boolean;
  has_security_credential: boolean;
  is_active: boolean;
}

export interface Application {
  id: string;
  name: string;
  description: string;
  short_code: string;
  is_active: boolean;
  callback_token: string;
  environments: {
    sandbox: EnvironmentStatus;
    production: EnvironmentStatus;
  };
  created_at: string;
  updated_at: string;
}

export interface Credential {
  id?: string;
  environment: "sandbox" | "production";
  short_code: string;
  initiator_name: string;
  callback_url: string;
  is_active: boolean;
  has_consumer_key: boolean;
  has_consumer_secret: boolean;
  has_passkey: boolean;
  has_security_credential: boolean;
  is_configured: boolean;
  exists?: boolean;
  updated_at?: string;
}

export type TransactionType = "stk_push" | "c2b" | "b2c" | "query";
export type TransactionStatus = "pending" | "success" | "failed" | "cancelled";

export interface Transaction {
  id: string;
  application: string;
  application_name: string;
  environment: "sandbox" | "production";
  transaction_type: TransactionType;
  status: TransactionStatus;
  merchant_request_id: string;
  checkout_request_id: string;
  conversation_id: string;
  originator_conversation_id: string;
  mpesa_receipt_number: string;
  amount: string;
  phone_number: string;
  account_reference: string;
  transaction_desc: string;
  result_code: string;
  result_desc: string;
  request_payload: Record<string, unknown>;
  response_payload: Record<string, unknown>;
  callback_payload: Record<string, unknown>;
  metadata: Record<string, unknown>;
  is_reconciled: boolean;
  reconciled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiRequestLog {
  id: string;
  application: string;
  application_name: string;
  environment: string;
  method: string;
  url: string;
  request_body: Record<string, unknown>;
  response_body: Record<string, unknown>;
  status_code: number;
  duration_ms: number;
  success: boolean;
  error: string;
  created_at: string;
}

export interface CallbackLog {
  id: string;
  application: string;
  application_name: string;
  callback_type: string;
  environment: string;
  headers: Record<string, unknown>;
  payload: Record<string, unknown>;
  idempotency_key: string;
  processed: boolean;
  processing_result: string;
  transaction: string | null;
  created_at: string;
}

export interface Paginated<T> {
  count: number;
  num_pages: number;
  page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface AnalyticsSummary {
  total_transactions: number;
  successful_transactions: number;
  failed_transactions: number;
  pending_transactions: number;
  success_rate: number;
  total_volume: string;
  gross_amount: string;
  reconciled_count: number;
  applications: number;
}

export interface TimeSeriesPoint {
  date: string;
  count: number;
  successful: number;
  failed: number;
  volume: string;
}

export interface TypeBreakdown {
  type: TransactionType;
  count: number;
  successful: number;
  failed: number;
  volume: string;
}

export interface CallbackUrls {
  callback_base_url: string;
  sandbox: Record<string, string>;
  production: Record<string, string>;
}

export interface ReconciliationReport {
  application: string;
  environment: string;
  period: { start: string | null; end: string | null };
  totals: {
    transactions: number;
    successful: number;
    failed: number;
    pending: number;
    success_amount: string;
    failed_amount: string;
    pending_amount: string;
  };
  newly_reconciled: number;
  exceptions: {
    missing_receipt: Array<{ id: string; amount: string; type: string; created_at: string }>;
    stale_pending: Array<{ id: string; amount: string; type: string; created_at: string }>;
  };
}

export interface DarajaResponse {
  success: boolean;
  message: string;
  daraja?: {
    ok: boolean;
    status_code: number;
    data: Record<string, unknown>;
    url: string;
    method: string;
    duration_ms: number;
    error: string | null;
  };
  transaction?: Transaction;
  callback_urls?: Record<string, string>;
}
