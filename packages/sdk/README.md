# apie-node

Lightweight Express.js observability and deploy-regression SDK for [APie](https://apie-steel.vercel.app). Zero external dependencies.

## Install

```bash
npm install apie-node
```

## Quick Start

Add `apieMiddleware` **before** your routes and `apieErrorHandler` **after** your routes.

```javascript
const express = require("express");
const { apieMiddleware, apieErrorHandler } = require("apie-node");

const app = express();
app.use(express.json());

// 1. Register before routes
app.use(
  apieMiddleware({
    apiKey: process.env.APIE_KEY,
    serviceName: "my-express-api",
    release: process.env.APP_VERSION || "v1.0.0",
    apiUrl: "https://apie-v0oo.onrender.com/api/v1/telemetry",
  }),
);

// Your routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// 2. Register after routes
app.use(apieErrorHandler());

app.listen(5001, () => {
  console.log("Server running on port 5001");
});
```

## Options

| Option        | Type     | Default                                           | Description                                                               |
| ------------- | -------- | ------------------------------------------------- | ------------------------------------------------------------------------- |
| `apiKey`      | `string` | **(required)**                                    | Project API key from the [APie dashboard](https://apie-steel.vercel.app). |
| `serviceName` | `string` | `"default-service"`                               | Name of the service sending telemetry.                                    |
| `release`     | `string` | `"v1.0.0"`                                        | Version tag used for deploy-regression checks.                            |
| `apiUrl`      | `string` | `https://apie-v0oo.onrender.com/api/v1/telemetry` | Ingestion endpoint URL.                                                   |

---

Built by [Sachin Kushwaha](https://sachinkuxhwaha.me/).
