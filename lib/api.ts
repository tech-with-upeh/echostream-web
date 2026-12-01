const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL?.replace(/\/$/, "");

if (!BACKEND_URL) {
  console.warn("NEXT_PUBLIC_BACKEND_URL is not configured.");
}

export type LoginResponse = {
  access_token: string;
  refresh_token: string;
  token_type: string;
};
export type CurrentUser = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  is_verified: boolean;
  plan: string;
  subscription_status: string;
  trial_ends_at: string | null;
  subscription_ends_at: string | null;
  tt_image?: string | null;
};
export type PaymentMethodDetails = {
  method: string | null;
  brand: string | null;
  last4: string | null;
  bank: string | null;
  card_type: string | null;
};
export type SubscriptionManagement = {
  type: "one_time" | "recurring";
  plan: string;
  interval: string;
  payment_method: string;
  payment_channel: string | null;
  payment_method_details: PaymentMethodDetails;
  subscription_ends_at: string | null;
  can_cancel: boolean;
  can_renew: boolean;
  management_link: string | null;
  subscription_status?: string;
  link?: string | null;
  subscription_code?: string;
};
export type SubscriptionCheckoutResponse = {
  authorization_url: string | null;
  access_code: string | null;
  reference: string;
  plan: string;
  interval: string;
  status?: string;
  amount_due?: number;
  credit_applied?: number;
};
export type VoucherCheckoutQuote = {
  plan: string;
  interval: string;
  price: number;
  credit_available: number;
  credit_applied: number;
  amount_due: number;
  currency: string;
};
export type RedeemValidation = {
  valid: boolean;
  type: "voucher" | "subscription";
  plan: string | null;
  duration_days: number | null;
  credit: number;
  expires_at: string | null;
};
export type RedeemResponse = {
  success: boolean;
  type: "voucher" | "subscription";
  credit_added?: number;
  credit_balance?: number;
  plan?: string;
  starts_at?: string;
  expires_at?: string;
};
export type CreditBalance = {
  balance: number;
  currency: string;
};
export type UpgradeQuote = {
  current_plan: string;
  current_interval: string;
  new_plan: string;
  new_interval: string;
  currency: string;
  current_plan_price: number;
  new_plan_price: number;
  billing_interval: string;
  current_period_start: string;
  current_period_ends_at: string;
  total_days: number;
  remaining_days: number;
  unused_value: number;
  account_credit_available?: number;
  account_credit_applied?: number;
  voucher_credit_applied?: number;
  credit_applied: number;
  upgrade_amount: number;
  credit_remaining: number;
  first_debit: string;
};
export type UpgradeResponse = {
  status: string;
  payment_method?: "one_time" | "recurring" | "voucher_credit";
  payment_channel?: string;
  current_plan?: string;
  current_interval?: string;
  new_plan?: string;
  new_interval?: string;
  plan?: string;
  interval?: string;
  subscription_status?: string;
  subscription_ends_at?: string | null;
  reference?: string;
  subscription_code?: string | null;
  old_subscription_code?: string | null;
  authorization_url?: string | null;
  access_code?: string | null;
  credit_applied?: number;
  upgrade_amount?: number;
  first_debit?: string;
  credit_remaining?: number;
};
export type PaymentHistoryItem = {
  id: number;
  payment_id: string;
  receipt_number: string;
  provider: string;
  provider_reference: string;
  billing_type: string;
  method: string | null;
  reference: string;
  plan: string;
  interval: string | null;
  amount_minor: number | null;
  currency: string;
  usd_anchor_minor: number | null;
  refunded_amount_minor: number | null;
  refunded_at: string | null;
  revoked_at: string | null;
  status: string;
  event: string;
  paid_at: string | null;
  created_at: string;
};
export type PaymentHistoryResponse = {
  items: PaymentHistoryItem[];
  total: number;
  page: number;
  per_page: number;
};
export type PaymentReceiptResponse = {
  customer: { name: string; email: string };
  payment: {
    payment_id: string;
    receipt_number: string;
    provider: string;
    provider_reference: string;
    plan: string;
    interval: string | null;
    billing_type: string;
    method: string | null;
    amount_minor: number | null;
    currency: string;
    usd_anchor_minor: number | null;
    refunded_amount_minor: number | null;
    refunded_at: string | null;
    status: string;
    paid_at: string | null;
  };
  subscription: { starts_at: string | null; ends_at: string | null };
  issued_at: string;
};

const SESSION_USER_KEY = "echostream_session_user";
const SESSION_SUBSCRIPTION_KEY = "echostream_session_subscription";
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** Default budget for ordinary reads and writes. */
const DEFAULT_TIMEOUT_MS = 20_000;

export type ApiRequestOptions = RequestInit & {
  /** Total budget for connect + headers + body. Defaults to 20s. */
  timeoutMs?: number;
};

export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  if (!BACKEND_URL) throw new Error("EchoStream backend URL is not configured.");

  const { timeoutMs = DEFAULT_TIMEOUT_MS, ...init } = options;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const callerSignal = init.signal ?? undefined;
  const forwardAbort = () => controller.abort();
  callerSignal?.addEventListener?.("abort", forwardAbort);

  // `/api/...` is the same-origin BFF (cookies); everything else is the API.
  const url = path.startsWith("/api/") ? path : `${BACKEND_URL}${path}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...init.headers },
    });
  } catch {
    if (timedOut) {
      throw new ApiError("The request timed out. Please try again.", 0);
    }
    throw new Error("Unable to connect to EchoStream. Please try again.");
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener?.("abort", forwardAbort);
  }

  const contentType = response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json") ? await response.json() : null;
  if (!response.ok) {
    const message = typeof data?.detail === "string" ? data.detail : "Something went wrong. Please try again.";
    throw new ApiError(message, response.status);
  }
  return data as T;
}

/**
 * Authenticated calls go through the same-origin BFF, which attaches the
 * httpOnly access cookie and refreshes it transparently on 401.
 */
async function authenticatedFetch<T>(path: string, options: ApiRequestOptions = {}) {
  try {
    return await apiFetch<T>(`/api/proxy${path}`, {
      ...options,
      credentials: "same-origin",
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      clearSessionData();
      if (typeof window !== "undefined") window.location.href = "/login";
    }
    throw error;
  }
}

async function authFetch<T>(path: string, body?: unknown): Promise<T> {
  try {
    return await apiFetch<T>(path, {
      method: "POST",
      credentials: "same-origin",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError("Unable to reach EchoStream. Please try again.", 0);
  }
}
function readSession<T>(key: string) {
  try {
    const value = sessionStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch { return null; }
}
function writeSession<T>(key: string, value: T) {
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {}
}
export function getSessionUser() { return readSession<CurrentUser>(SESSION_USER_KEY); }
export function getSessionSubscription() { return readSession<SubscriptionManagement>(SESSION_SUBSCRIPTION_KEY); }
export function cacheCurrentUser(user: CurrentUser) { writeSession(SESSION_USER_KEY, user); }
export function cacheSubscriptionManagement(subscription: SubscriptionManagement) { writeSession(SESSION_SUBSCRIPTION_KEY, subscription); }
export function clearSessionData() {
  try {
    sessionStorage.removeItem(SESSION_USER_KEY);
    sessionStorage.removeItem(SESSION_SUBSCRIPTION_KEY);
  } catch {}
}
export function getCurrentUser() { return authenticatedFetch<CurrentUser>("/users/me"); }
export function getSubscriptionManagement() { return authenticatedFetch<SubscriptionManagement>("/payments/manage"); }
export function getPaymentHistory(page = 1, perPage = 20, sort = "newest") {
  const params = new URLSearchParams({ page: String(page), per_page: String(perPage), sort });
  return authenticatedFetch<PaymentHistoryResponse>(`/payments/history?${params.toString()}`);
}
export function getPaymentReceipt(paymentId: string) {
  return authenticatedFetch<PaymentReceiptResponse>(
    `/payments/history/${encodeURIComponent(paymentId)}/receipt`,
    { timeoutMs: 45_000 },
  );
}
export function subscribeToPlan(plan: string, interval = "month") {
  return authenticatedFetch<SubscriptionCheckoutResponse>(
    `/payments/subscribe?plan=${encodeURIComponent(plan)}&interval=${encodeURIComponent(interval)}`,
    { method: "POST" },
  );
}
export function getVoucherCheckoutQuote(plan: string, interval: string) {
  return authenticatedFetch<VoucherCheckoutQuote>(
    `/redeem/checkout/quote?plan=${encodeURIComponent(plan)}&interval=${encodeURIComponent(interval)}`,
  );
}
export function voucherCheckout(plan: string, interval: string) {
  return authenticatedFetch<SubscriptionCheckoutResponse>(
    `/redeem/checkout?plan=${encodeURIComponent(plan)}&interval=${encodeURIComponent(interval)}`,
    { method: "POST" },
  );
}
export function verifyVoucherCheckout(reference: string) {
  return authenticatedFetch<SubscriptionCheckoutResponse>(
    `/redeem/checkout/verify/${encodeURIComponent(reference)}`,
  );
}
export function validateRedeemCode(code: string) {
  return authenticatedFetch<RedeemValidation>(`/redeem/validate?code=${encodeURIComponent(code)}`, { method: "POST" });
}
export function redeemCode(code: string) {
  return authenticatedFetch<RedeemResponse>(`/redeem?code=${encodeURIComponent(code)}`, { method: "POST" });
}
export function getCreditBalance() {
  return authenticatedFetch<CreditBalance>("/redeem/balance");
}
export function getUpgradeQuote(plan: string, interval: string, voucherCode?: string) {
  const params = new URLSearchParams({ plan, interval });
  if (voucherCode) params.set("voucher_code", voucherCode);
  return authenticatedFetch<UpgradeQuote>(`/payments/upgrade/quote?${params.toString()}`, { method: "POST" });
}
export function upgradeSubscription(plan: string, interval: string, voucherCode?: string) {
  const params = new URLSearchParams({ plan, interval });
  if (voucherCode) params.set("voucher_code", voucherCode);
  return authenticatedFetch<UpgradeResponse>(`/payments/upgrade?${params.toString()}`, { method: "POST" });
}
export function verifyPayment(reference: string) {
  return authenticatedFetch<UpgradeResponse>(`/payments/verify/${encodeURIComponent(reference)}`);
}
/** Sets httpOnly session cookies; the tokens are never returned to JS. */
export function login(email: string, password: string) {
  return authFetch<{ ok: true }>("/api/auth/login", { email, password });
}
export function googleLogin(idToken: string) {
  return authFetch<{ ok: true }>("/api/auth/google", { id_token: idToken });
}
export function verifyEmailToken(token: string) {
  return authFetch<{ ok: true; message: string }>(
    "/api/auth/verify-email",
    { token },
  );
}
export function hasSession() {
  return apiFetch<{ authenticated: boolean }>("/api/auth/session", {
    credentials: "same-origin",
  });
}
export function resetPassword(payload: {
  mode: "link" | "code";
  email: string;
  token: string;
  password: string;
}) {
  return authFetch<{ ok: true; message: string }>(
    "/api/auth/reset-password",
    payload,
  );
}
export function logout() {
  return authFetch<{ ok: true }>("/api/auth/logout");
}

// NOTIFICATIONS (dashboard bell)

export type AppNotification = {
  id: number;
  type: string;
  title: string;
  body: string;
  data: { screen?: string; reference?: string | null } | null;
  read_at: string | null;
  created_at: string;
};

export type NotificationList = {
  items: AppNotification[];
  total: number;
  unread: number;
  page: number;
  per_page: number;
};

export function getNotifications(page = 1, perPage = 10) {
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
  });
  return authenticatedFetch<NotificationList>(`/notifications?${params.toString()}`);
}

export function getUnreadNotificationCount() {
  return authenticatedFetch<{ unread: number }>("/notifications/unread-count");
}

export function markNotificationRead(id: number) {
  return authenticatedFetch<{ status: string; id: number }>(
    `/notifications/${id}/read`,
    { method: "POST" },
  );
}

export function markAllNotificationsRead() {
  return authenticatedFetch<{ status: string; updated: number }>(
    "/notifications/read-all",
    { method: "POST" },
  );
}
