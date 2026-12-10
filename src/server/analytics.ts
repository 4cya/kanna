/**
 * What the server reports as events. This build ships no reporter that sends
 * them anywhere: `NoopAnalyticsReporter` is the only implementation, and the
 * interface stays so call sites do not care.
 */
export interface AnalyticsReporter {
  track: (eventName: string, properties?: Record<string, unknown>) => void
}

export const NoopAnalyticsReporter: AnalyticsReporter = {
  track: () => {},
}
