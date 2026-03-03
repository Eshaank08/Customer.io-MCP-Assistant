/**
 * Universal Semantic Layer — Customer.io
 * All thresholds and business logic constants per semantic_layer.md
 */

export const SEMANTIC = {
  CHURNED_DAYS: 90,
  ACTIVE_DAYS: 30,
  AT_RISK_MIN_DAYS: 30,
  AT_RISK_MAX_DAYS: 90,
  QUALIFIED_LEAD_SCORE: 70,
  DEFAULT_SUBSCRIPTION_VALUE: 0,
  REVENUE_LEAK_WINDOW_DAYS: 90,
} as const;

export function daysSinceTimestamp(unixSeconds: number): number {
  const now = Date.now();
  const then = unixSeconds * 1000;
  return Math.floor((now - then) / (1000 * 60 * 60 * 24));
}

export function isChurned(lastActiveAt: number | undefined): boolean {
  if (!lastActiveAt) return true;
  return daysSinceTimestamp(lastActiveAt) > SEMANTIC.CHURNED_DAYS;
}

export function isActive(lastActiveAt: number | undefined): boolean {
  if (!lastActiveAt) return false;
  return daysSinceTimestamp(lastActiveAt) <= SEMANTIC.ACTIVE_DAYS;
}

export function isAtRisk(lastActiveAt: number | undefined): boolean {
  if (!lastActiveAt) return false;
  const days = daysSinceTimestamp(lastActiveAt);
  return days > SEMANTIC.AT_RISK_MIN_DAYS && days <= SEMANTIC.AT_RISK_MAX_DAYS;
}

export function safeSubscriptionValue(
  value: number | undefined | null
): number {
  return typeof value === "number" && !isNaN(value)
    ? value
    : SEMANTIC.DEFAULT_SUBSCRIPTION_VALUE;
}
