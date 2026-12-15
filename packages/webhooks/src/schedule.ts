/** Minutes to wait before each retry. With the first try that is 6 tries over about 15 hours. */
export const RETRY_SCHEDULE_MINUTES = [1, 5, 30, 120, 720] as const;

/** Failures in a row, across deliveries, after which an endpoint is paused. */
export const PAUSE_AFTER_CONSECUTIVE_FAILURES = 20;

/** Seconds a receiver has to answer. */
export const DELIVERY_TIMEOUT_MS = 10_000;

/** When to try again after `attemptsMade` failed tries, or null when the delivery has given up. */
export function nextAttemptAt(
  attemptsMade: number,
  now: Date,
  schedule: readonly number[] = RETRY_SCHEDULE_MINUTES,
): Date | null {
  const minutes = schedule[attemptsMade - 1];
  return minutes === undefined ? null : new Date(now.getTime() + minutes * 60_000);
}

export function shouldPause(
  consecutiveFailures: number,
  threshold = PAUSE_AFTER_CONSECUTIVE_FAILURES,
): boolean {
  return consecutiveFailures >= threshold;
}
