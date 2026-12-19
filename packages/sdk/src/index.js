import { normalizeRoute, createErrorFingerprint } from "./utils.js";

/**
 * APie Request Monitoring Middleware
 * Captures latency, normalized routes, release versions, and error fingerprints
 * using non-blocking in-memory batching (<2ms overhead).
 */
export function apieMiddleware({
  apiKey,
  release = process.env.APIE_RELEASE || process.env.GIT_SHA || "v1.0.0",
  apiUrl = "https://apie-v0oo.onrender.com/api/v1/telemetry",
  batchSize = 10,
  flushIntervalMs = 3000,
} = {}) {
  if (!apiKey) {
    console.warn(
      "[APie SDK] Warning: apiKey missing. Telemetry collection is disabled.",
    );
  }

  let queue = [];
  let flushTimer = null;

  // Sends queued events to APie ingestion backend in a single batch
  const flush = () => {
    if (queue.length === 0 || !apiKey) return;

    const batchToSend = queue.splice(0, queue.length);

    fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({ events: batchToSend }),
    }).catch((err) => {
      if (process.env.NODE_ENV !== "production") {
        console.error("[APie SDK] Batch flush failed:", err.message);
      }
    });
  };

  // Periodic background timer so low-traffic apps still flush every few seconds
  if (apiKey) {
    flushTimer = setInterval(flush, flushIntervalMs);
    // Prevent timer from keeping Node.js process alive during shutdown
    if (flushTimer.unref) flushTimer.unref();
  }

  return (req, res, next) => {
    if (!apiKey) return next();

    const startHrTime = process.hrtime();

    res.on("finish", () => {
      const elapsedHrTime = process.hrtime(startHrTime);
      const responseTime = Number(
        (elapsedHrTime[0] * 1000 + elapsedHrTime[1] / 1e6).toFixed(2),
      );

      // Strip query params from rawPath to avoid leaking tokens/PII in query strings
      const rawUrl = req.originalUrl || req.url || "/";
      const cleanRawPath = rawUrl.split("?")[0];
      const normalizedRoute = normalizeRoute(rawUrl);

      let errorFingerprint = null;
      let errorMessage = null;
      let errorStack = null;

      // Capture error details if an error occurred or status >= 500
      const capturedErr = res.locals?.apieError;
      if (capturedErr || res.statusCode >= 500) {
        errorMessage =
          capturedErr?.message ||
          `HTTP ${res.statusCode} on ${req.method} ${normalizedRoute}`;
        errorStack = capturedErr?.stack || null;
        errorFingerprint = createErrorFingerprint(errorMessage, errorStack);
      }

      queue.push({
        release,
        method: req.method,
        rawPath: cleanRawPath,
        normalizedRoute,
        statusCode: res.statusCode,
        responseTime,
        errorFingerprint,
        errorMessage,
        errorStack,
        timestamp: new Date().toISOString(),
      });

      if (queue.length >= batchSize) {
        flush();
      }
    });

    next();
  };
}

/**
 * Optional Express Error-Capturing Middleware
 * Place BEFORE your final error handler so APie captures the real stack trace.
 */
export function apieErrorHandler(err, req, res, next) {
  res.locals.apieError = err;
  next(err);
}
