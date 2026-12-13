/**
 * Computes P50, P95, P99, and average latency from an array of numbers (in ms).
 */
export function computeLatencyPercentiles(latencies) {
  if (!latencies || latencies.length === 0) {
    return { avg: 0, p50: 0, p95: 0, p99: 0 };
  }

  const sorted = [...latencies].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, val) => acc + val, 0);

  const getPercentile = (p) => {
    const index = Math.ceil((p / 100) * sorted.length) - 1;
    return Number(sorted[Math.max(0, index)].toFixed(2));
  };

  return {
    avg: Number((sum / sorted.length).toFixed(2)),
    p50: getPercentile(50),
    p95: getPercentile(95),
    p99: getPercentile(99),
  };
}

/**
 * Compares baseline release metrics against target release metrics for a single route
 * and flags latency or error-rate regressions.
 */
export function evaluateRegression(baseline, target) {
  // Brand-new route in target release with no baseline
  if (!baseline) {
    const hasHighErrors = target.errorRate > 5;
    return {
      status: hasHighErrors ? "regressed" : "new",
      reasons: hasHighErrors
        ? [`New route failing with ${target.errorRate}% error rate`]
        : ["New endpoint introduced in this release"],
      p95DiffMs: 0,
      p95ChangePct: 0,
      errorRateDiff: target.errorRate,
    };
  }

  const p95DiffMs = Number((target.p95 - baseline.p95).toFixed(2));
  const p95ChangePct =
    baseline.p95 > 0
      ? Number((((target.p95 - baseline.p95) / baseline.p95) * 100).toFixed(1))
      : 0;
  const errorRateDiff = Number(
    (target.errorRate - baseline.errorRate).toFixed(1),
  );

  const reasons = [];

  // Rule 1: P95 latency spiked > 50% AND at least +50ms
  if (p95ChangePct > 50 && p95DiffMs >= 50) {
    reasons.push(
      `P95 latency jumped ${p95ChangePct}% (${baseline.p95}ms → ${target.p95}ms)`,
    );
  }

  // Rule 2: Error rate jumped > 5 percentage points
  if (errorRateDiff > 5) {
    reasons.push(
      `Error rate spiked +${errorRateDiff}% (${baseline.errorRate}% → ${target.errorRate}%)`,
    );
  }

  let status = "healthy";
  if (reasons.length > 0) {
    status = "regressed";
  } else if (p95DiffMs <= -20 || errorRateDiff <= -5) {
    status = "improved";
  }

  return {
    status,
    reasons,
    p95DiffMs,
    p95ChangePct,
    errorRateDiff,
  };
}
