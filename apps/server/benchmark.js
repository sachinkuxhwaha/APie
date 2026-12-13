import { EventEmitter } from "events";
import { apieMiddleware } from "../../packages/sdk/src/index.js";

const API_KEY = process.env.APIE_KEY || "YOUR_API_KEY_HERE";
const API_URL = "http://localhost:4000/api/v1/telemetry";

// 1. Measure pure middleware CPU overhead across 10,000 requests
async function benchmarkMiddlewareOverhead() {
  const middleware = apieMiddleware({
    apiKey: "apie_benchmark_dry_run_key",
    release: "bench-v1",
    apiUrl: "http://127.0.0.1:59999/noop", // unreachable port, non-blocking
    batchSize: 500,
    flushIntervalMs: 60000,
  });

  const durationsMs = [];

  for (let i = 0; i < 10000; i++) {
    const req = {
      method: "GET",
      originalUrl: `/api/orders/${i}?filter=active`,
    };
    const res = new EventEmitter();
    res.statusCode = 200;
    res.locals = {};

    const start = process.hrtime.bigint();
    middleware(req, res, () => {});
    res.emit("finish");
    const end = process.hrtime.bigint();

    durationsMs.push(Number(end - start) / 1e6);
  }

  durationsMs.sort((a, b) => a - b);
  const avg = durationsMs.reduce((a, b) => a + b, 0) / durationsMs.length;
  const p50 = durationsMs[Math.floor(durationsMs.length * 0.5)];
  const p95 = durationsMs[Math.floor(durationsMs.length * 0.95)];

  console.log("\n--- 1. SDK Middleware Overhead (10,000 requests) ---");
  console.log(`Average overhead: ${avg.toFixed(4)} ms`);
  console.log(`P50 overhead:     ${p50.toFixed(4)} ms`);
  console.log(`P95 overhead:     ${p95.toFixed(4)} ms`);
}

// 2. Measure live Ingestion API throughput (events/sec)
async function benchmarkIngestionThroughput() {
  if (API_KEY === "apie_337f753b6f654fd1bb528c020b2bbefd9e82da69") {
    console.log(
      "\n[Skip] Set APIE_KEY env var to run live ingestion throughput test.",
    );
    return;
  }

  const totalBatches = 20;
  const eventsPerBatch = 100; // 2,000 total events
  const sampleBatch = Array.from({ length: eventsPerBatch }, (_, idx) => ({
    release: "bench-v1",
    method: "GET",
    rawPath: `/api/items/${idx}`,
    normalizedRoute: "/api/items/:id",
    statusCode: 200,
    responseTime: 24.5,
  }));

  const start = performance.now();

  await Promise.all(
    Array.from({ length: totalBatches }, () =>
      fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": API_KEY,
        },
        body: JSON.stringify({ events: sampleBatch }),
      }),
    ),
  );

  const elapsedSec = (performance.now() - start) / 1000;
  const totalEvents = totalBatches * eventsPerBatch;
  const eventsPerSec = Math.round(totalEvents / elapsedSec);

  console.log("\n--- 2. Ingestion API Throughput (MongoDB Batch Insert) ---");
  console.log(`Total events ingested: ${totalEvents}`);
  console.log(`Elapsed time:          ${elapsedSec.toFixed(2)} s`);
  console.log(
    `Throughput:            ~${eventsPerSec.toLocaleString()} events/sec`,
  );
}

(async () => {
  await benchmarkMiddlewareOverhead();
  await benchmarkIngestionThroughput();
})();
