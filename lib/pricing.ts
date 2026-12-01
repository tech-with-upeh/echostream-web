/**
 * Canonical USD list prices, in major units for display only.
 *
 * These must match `app/pricing.py` on the backend, which is the source of
 * truth for the USD anchor used by Paystack and by Apple's product pricing.
 * The public `GET /payments/pricing` endpoint also returns the same numbers in
 * minor units if a page prefers to fetch them.
 */

export type PaidPlanId = "essential" | "pro";
export type BillingInterval = "month" | "year";

export const PLAN_PRICING: Record<
  PaidPlanId,
  Record<BillingInterval, number>
> = {
  essential: { month: 4.99, year: 49.99 },
  pro: { month: 10.99, year: 109.99 },
};

export const PLAN_PRICES_MINOR: Record<
  PaidPlanId,
  Record<BillingInterval, number>
> = {
  essential: { month: 499, year: 4999 },
  pro: { month: 1099, year: 10999 },
};

export function planPrice(plan: PaidPlanId, interval: BillingInterval): number {
  return PLAN_PRICING[plan][interval];
}

export function monthlyEquivalent(
  plan: PaidPlanId,
  interval: BillingInterval,
): number {
  if (interval === "month") return PLAN_PRICING[plan].month;
  return Math.round((PLAN_PRICING[plan].year / 12) * 100) / 100;
}

export function annualSavings(plan: PaidPlanId): number {
  const fullYear = PLAN_PRICING[plan].month * 12;
  return Math.round((fullYear - PLAN_PRICING[plan].year) * 100) / 100;
}
