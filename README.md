<div align="center">

# APie

### API observability that's easy as pie.

[![npm version](https://img.shields.io/npm/v/apie-node?color=cb3837&label=apie-node&logo=npm)](https://www.npmjs.com/package/apie-node)

A lightweight, deploy-aware observability and regression detection platform for Express backends.<br/>
After every release, APie answers one question: **"Did my last deploy break anything?"**

**Live on npm:** [`apie-node`](https://www.npmjs.com/package/apie-node) · `npm i apie-node`

[Features](#-features) · [Benchmarks](#-benchmarks) · [Architecture](#-architecture) · [Getting Started](#-getting-started) · [SDK Reference](#-sdk-reference) · [API Reference](#-api-reference)

</div>

---

## Overview

After deploying a backend, developers often lose visibility into production: endpoints slow down, 500s appear intermittently, and debugging means digging through raw logs. Enterprise tools like Datadog and Sentry are powerful but can be heavy for small teams.

**APie bridges the gap.** Add the Express middleware, and every request is tagged with its release version. APie then compares releases, flags regressions, groups errors, and explains them with AI.

## Features

| Feature                                           | Description                                                                                                                                                                                            |
| :------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Deploy-regression detection**                   | Every request carries a release version (`GIT_SHA` or semver). APie compares p50 / p95 / p99 latency and 5xx error rates between a baseline and a target release, and flags regressions automatically. |
| **Route normalization**                           | Numeric IDs, MongoDB ObjectIds, and UUIDs collapse into parameterized routes (`/api/orders/101` → `/api/orders/:id`), preventing metric cardinality explosion.                                         |
| **Error fingerprinting + AI root-cause analysis** | Normalized error messages and top stack frames are hashed to group identical crashes, enabling one-click LLM diagnosis.                                                                                |
| **Discord and Slack alerts**                      | Structured Rich Embed / Block Kit messages are sent when a deploy degrades.                                                                                                                            |
| **Security and performance first**                | Only SHA-256 hashes of project API keys are stored, query parameters and PII are stripped at the SDK edge, batches are validated with Zod, and telemetry is flushed asynchronously.                    |

## Benchmarks

| Metric                        | Result                 | Test Setup                                   |
| :---------------------------- | :--------------------- | :------------------------------------------- |
| SDK middleware overhead (p95) | **~0.002 ms** (2.0 µs) | 10,000 simulated Express requests            |
| Ingestion API throughput      | **~6,698 events/sec**  | 2,000 batched events (20 × 100) into MongoDB |

> Measured locally. Results vary with hardware and network.

## Architecture

```mermaid
flowchart LR
    A["Your Express app<br/>+ apie-node"] -- "batched, async" --> B["Ingestion API<br/>(Express + Zod)"]
    B --> C[("MongoDB")]
    C --> D["Analytics API"]
    D --> E["Next.js dashboard"]
    D --> F["LLM<br/>error explanations"]
    D --> G["Discord / Slack<br/>alerts"]
```

The SDK never blocks your request path: events are buffered in memory and flushed in batches.

The dashboard has three screens:

- **Overview:** request volume, error rate, and latency percentiles
- **Endpoints:** per-route performance
- **Deploy Comparison:** baseline vs. target release

## Getting Started

### Prerequisites

- Node.js 18 or later
- A MongoDB instance
- An LLM API key (for error explanations)

### 1. Start the server

From the repository root:

```bash
cd apps/server
npm install
npm run dev
```

Configure these variables in `apps/server/.env`:

```env
PORT=4000
MONGODB_URI=mongodb://localhost:27017/apie
LLM_API_KEY=your_llm_api_key
```

### 2. Start the dashboard

In a new terminal, from the repository root:

```bash
cd apps/web
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 3. Add the SDK to your app

```bash
npm install apie-node
```

```javascript
import express from "express";
import { apieMiddleware, apieErrorHandler } from "apie-node";

const app = express();

app.use(
  apieMiddleware({
    apiKey: process.env.APIE_KEY,
    release: process.env.GIT_SHA || "v1.0.0",
    apiUrl: "http://localhost:4000/api/v1/telemetry",
  }),
);

app.get("/api/orders/:id", (req, res) => {
  res.json({ id: req.params.id });
});

// Place before your final error handler to capture stack traces
app.use(apieErrorHandler);

app.listen(3001); // The dashboard already uses port 3000
```

## SDK Reference

`apie-node` has **zero runtime dependencies** (native `crypto` and `fetch`, Node.js 18+).

| Option    | Description                                 |
| :-------- | :------------------------------------------ |
| `apiKey`  | Project API key from APie                   |
| `release` | Version tag for this deploy, e.g. a git SHA |
| `apiUrl`  | Telemetry ingestion endpoint                |

## API Reference

| Method | Endpoint                                           | Description                                         |
| :----- | :------------------------------------------------- | :-------------------------------------------------- |
| `POST` | `/api/v1/telemetry`                                | Ingest a batch of request events (API key required) |
| `POST` | `/api/v1/projects/:id/errors/:fingerprint/explain` | Generate an AI explanation for an error group       |

---

<div align="center">

Made with ❤️ by [sachinkuxhwaha.me](https://sachinkuxhwaha.me/)

</div>
