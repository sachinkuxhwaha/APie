import express from "express";
import {
  apieMiddleware,
  apieErrorHandler,
} from "../../packages/sdk/src/index.js";

const app = express();
app.use(express.json());

const API_KEY =
  process.env.APIE_KEY || "apie_337f753b6f654fd1bb528c020b2bbefd9e82da69";
const RELEASE = process.env.APIE_RELEASE || "v1.0.0";

// 1. Attach APie monitoring middleware
app.use(
  apieMiddleware({
    apiKey: API_KEY,
    release: RELEASE,
    apiUrl: "http://localhost:4000/api/v1/telemetry",
    batchSize: 5,
    flushIntervalMs: 2000,
  }),
);

// Route 1: Dynamic ID route (tests route normalization: /api/orders/101 -> /api/orders/:id)
app.get("/api/orders/:id", (req, res) => {
  // Simulate latency regression in v1.0.1
  const delay = RELEASE === "v1.0.1" ? 380 : 35;
  setTimeout(() => {
    res.status(200).json({
      orderId: req.params.id,
      status: "shipped",
      release: RELEASE,
    });
  }, delay);
});

// Route 2: Checkout route (healthy in v1.0.0, throws a real bug in v1.0.1)
app.post("/api/checkout", (req, res, next) => {
  try {
    if (RELEASE === "v1.0.1") {
      // Simulate an unhandled null-reference bug introduced in v1.0.1
      const cart = null;
      return res.json({ total: cart.items.length });
    }
    res
      .status(200)
      .json({ success: true, orderId: "ord_8821", release: RELEASE });
  } catch (err) {
    next(err); // Pass error to Express error handlers
  }
});

// 2. Attach APie error handler BEFORE your final error response
app.use(apieErrorHandler);

app.use((err, req, res, next) => {
  res.status(500).json({ error: err.message });
});

const PORT = 5001;
app.listen(PORT, () => {
  console.log(`Mock app [${RELEASE}] running on http://localhost:${PORT}`);
});
