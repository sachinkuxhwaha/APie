import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import crypto from "crypto";
import { z } from "zod";
import { connectDB } from "./db.js";
import Project from "./models/Project.js";
import RequestEvent from "./models/RequestEvent.js";
import analyticsRoutes from "./routes/analytics.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const hashApiKey = (rawKey) => {
  return crypto.createHash("sha256").update(rawKey).digest("hex");
};

const telemetryBatchSchema = z.object({
  events: z
    .array(
      z.object({
        release: z.string().optional().default("unknown"),
        method: z.string().min(1),
        rawPath: z.string().min(1),
        normalizedRoute: z.string().min(1),
        statusCode: z.number().int().min(100).max(599),
        responseTime: z.number().nonnegative(),
        errorFingerprint: z.string().nullable().optional().default(null),
        errorMessage: z.string().nullable().optional().default(null),
        errorStack: z.string().nullable().optional().default(null),
        timestamp: z.string().datetime().optional(),
      }),
    )
    .min(1)
    .max(500),
});

app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", service: "apie-ingestion" });
});

// Create a new project
app.post("/api/v1/projects", async (req, res) => {
  try {
    const { name, webhookUrl } = req.body;
    if (!name || typeof name !== "string") {
      return res.status(400).json({ error: "Project name is required" });
    }

    const rawApiKey = "apie_" + crypto.randomBytes(20).toString("hex");
    const apiKeyHash = hashApiKey(rawApiKey);
    const keyPrefix = rawApiKey.slice(0, 11) + "...";

    const project = await Project.create({
      name: name.trim(),
      apiKeyHash,
      keyPrefix,
      webhookUrl: webhookUrl || null,
    });

    res.status(201).json({
      success: true,
      project: {
        id: project._id,
        name: project.name,
        apiKey: rawApiKey,
        keyPrefix: project.keyPrefix,
        createdAt: project.createdAt,
      },
    });
  } catch (error) {
    console.error("Create project error:", error.message);
    res.status(500).json({ error: "Failed to create project" });
  }
});

// Batch Telemetry Ingestion
app.post("/api/v1/telemetry", async (req, res) => {
  try {
    const rawApiKey = req.headers["x-api-key"];
    if (!rawApiKey || typeof rawApiKey !== "string") {
      return res.status(401).json({ error: "Missing x-api-key header" });
    }

    const apiKeyHash = hashApiKey(rawApiKey);
    const project = await Project.findOne({ apiKeyHash }).select("_id");
    if (!project) {
      return res.status(403).json({ error: "Invalid API key" });
    }

    const parsed = telemetryBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Invalid telemetry payload",
        details: parsed.error.flatten(),
      });
    }

    const docs = parsed.data.events.map((event) => ({
      ...event,
      projectId: project._id,
      timestamp: event.timestamp ? new Date(event.timestamp) : new Date(),
    }));

    await RequestEvent.insertMany(docs, { ordered: false });

    res.status(202).json({
      success: true,
      ingested: docs.length,
    });
  } catch (error) {
    console.error("Telemetry ingestion error:", error.message);
    res.status(500).json({ error: "Failed to ingest telemetry batch" });
  }
});

// Analytics & Deploy Comparison Routes
app.use("/api/v1", analyticsRoutes);

const PORT = process.env.PORT || 4000;

const startServer = async () => {
  try {
    await connectDB();
    console.log("Connected to MongoDB successfully");
    app.listen(PORT, () => {
      console.log(`APie server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();
