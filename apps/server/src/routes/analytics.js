import express from "express";
import Project from "../models/Project.js";
import Team from "../models/Team.js";
import RequestEvent from "../models/RequestEvent.js";
import { findAccessibleProject } from "../middleware/auth.js";
import {
  computeLatencyPercentiles,
  evaluateRegression,
} from "../utils/analytics.js";
import { sendRegressionWebhook } from "../utils/webhook.js";

const router = express.Router();

// Helper to group raw events by "METHOD /normalizedRoute"
function groupEventsByRoute(events) {
  const routeMap = new Map();

  for (const ev of events) {
    const key = `${ev.method} ${ev.normalizedRoute}`;
    if (!routeMap.has(key)) {
      routeMap.set(key, {
        key,
        method: ev.method,
        normalizedRoute: ev.normalizedRoute,
        latencies: [],
        errorCount: 0,
        totalCount: 0,
      });
    }

    const entry = routeMap.get(key);
    entry.totalCount += 1;
    entry.latencies.push(ev.responseTime);
    if (ev.statusCode >= 500) {
      entry.errorCount += 1;
    }
  }

  const results = new Map();
  for (const [key, entry] of routeMap.entries()) {
    const percentiles = computeLatencyPercentiles(entry.latencies);
    const errorRate =
      entry.totalCount > 0
        ? Number(((entry.errorCount / entry.totalCount) * 100).toFixed(1))
        : 0;

    results.set(key, {
      method: entry.method,
      normalizedRoute: entry.normalizedRoute,
      totalRequests: entry.totalCount,
      errorCount: entry.errorCount,
      errorRate,
      ...percentiles,
    });
  }

  return results;
}

// 1. List projects scoped to current workspace (Personal, Team, or Guest Sandbox)
router.get("/projects", async (req, res) => {
  try {
    const { teamId } = req.query;

    // Case A: Authenticated User
    if (req.user) {
      if (teamId && teamId !== "personal") {
        const team = await Team.findById(teamId).lean();
        if (!team) {
          return res.status(404).json({ error: "Team not found" });
        }
        const isMember =
          String(team.ownerId) === String(req.user._id) ||
          team.members.some((m) => String(m.userId) === String(req.user._id));

        if (!isMember) {
          return res.status(403).json({ error: "Access denied to team" });
        }

        const myRole =
          String(team.ownerId) === String(req.user._id)
            ? "leader"
            : team.members.find(
                (m) => String(m.userId) === String(req.user._id),
              )?.role || "member";

        const projects = await Project.find({ teamId: team._id })
          .select("_id name keyPrefix webhookUrl teamId ownerId createdAt")
          .sort({ createdAt: -1 })
          .lean();

        return res.status(200).json({
          success: true,
          projects: projects.map((p) => ({ ...p, role: myRole })),
        });
      }

      // Personal workspace projects
      const projects = await Project.find({
        ownerId: req.user._id,
        teamId: null,
      })
        .select("_id name keyPrefix webhookUrl teamId ownerId createdAt")
        .sort({ createdAt: -1 })
        .lean();

      return res.status(200).json({
        success: true,
        projects: projects.map((p) => ({ ...p, role: "leader" })),
      });
    }

    // Case B: Guest Sandbox Mode (strictly isolated to browser's x-guest-token)
    if (req.guestToken) {
      const projects = await Project.find({
        guestToken: req.guestToken,
        ownerId: null,
        teamId: null,
      })
        .select("_id name keyPrefix webhookUrl expiresAt createdAt")
        .sort({ createdAt: -1 })
        .lean();

      return res.status(200).json({
        success: true,
        projects: projects.map((p) => ({
          ...p,
          role: "leader",
          isGuest: true,
        })),
      });
    }

    return res.status(200).json({ success: true, projects: [] });
  } catch (error) {
    console.error("Fetch projects error:", error.message);
    res.status(500).json({ error: "Failed to fetch projects" });
  }
});

// 1b. Save Discord/Slack Webhook URL (Team Leader / Owner only)
router.patch("/projects/:projectId/webhook", async (req, res) => {
  try {
    const { projectId } = req.params;
    const { webhookUrl } = req.body;

    const { project, role } = await findAccessibleProject(projectId, req);
    if (!project) {
      return res
        .status(404)
        .json({ error: "Project not found or access denied" });
    }
    if (role !== "leader") {
      return res.status(403).json({
        error: "Only the Team Leader can update regression webhooks",
      });
    }

    const updated = await Project.findByIdAndUpdate(
      projectId,
      { webhookUrl: webhookUrl || null },
      { new: true },
    ).select("_id name webhookUrl");

    res.status(200).json({ success: true, project: updated });
  } catch (error) {
    res.status(500).json({ error: "Failed to update webhook URL" });
  }
});

// 1c. Delete a project and cascade-delete all captured telemetry (Team Leader / Owner only)
router.delete("/projects/:projectId", async (req, res) => {
  try {
    const { projectId } = req.params;

    const { project, role } = await findAccessibleProject(projectId, req);
    if (!project) {
      return res
        .status(404)
        .json({ error: "Project not found or access denied" });
    }
    if (role !== "leader") {
      return res.status(403).json({
        error: "Only the Team Leader can delete this service",
      });
    }

    await Project.findByIdAndDelete(projectId);
    const deletedEvents = await RequestEvent.deleteMany({ projectId });

    res.status(200).json({
      success: true,
      deletedProjectId: projectId,
      deletedEventsCount: deletedEvents.deletedCount || 0,
    });
  } catch (error) {
    console.error("Delete project error:", error.message);
    res.status(500).json({ error: "Failed to delete project" });
  }
});

// 2. Screen 1: Overview Metrics & Release List
router.get("/projects/:projectId/overview", async (req, res) => {
  try {
    const { projectId } = req.params;
    const { release } = req.query;

    const { project } = await findAccessibleProject(projectId, req);
    if (!project) {
      return res
        .status(404)
        .json({ error: "Project not found or access denied" });
    }

    const filter = { projectId };
    if (release && release !== "all") {
      filter.release = release;
    }

    const [events, releases] = await Promise.all([
      RequestEvent.find(filter).sort({ timestamp: -1 }).limit(2000).lean(),
      RequestEvent.distinct("release", { projectId }),
    ]);

    const totalRequests = events.length;
    const errorEvents = events.filter((e) => e.statusCode >= 500);
    const errorRate =
      totalRequests > 0
        ? Number(((errorEvents.length / totalRequests) * 100).toFixed(1))
        : 0;

    const latencies = events.map((e) => e.responseTime);
    const latency = computeLatencyPercentiles(latencies);

    res.status(200).json({
      success: true,
      releases: releases.filter((r) => r && r !== "unknown"),
      overview: {
        totalRequests,
        errorCount: errorEvents.length,
        errorRate,
        latency,
      },
    });
  } catch (error) {
    console.error("Overview error:", error.message);
    res.status(500).json({ error: "Failed to compute overview metrics" });
  }
});

// 3. Screen 2: Normalized Endpoints, Error Groups & Filtered Recent Logs
router.get("/projects/:projectId/endpoints", async (req, res) => {
  try {
    const { projectId } = req.params;
    const { release, method, status } = req.query;

    const { project } = await findAccessibleProject(projectId, req);
    if (!project) {
      return res
        .status(404)
        .json({ error: "Project not found or access denied" });
    }

    const filter = { projectId };
    if (release && release !== "all") filter.release = release;

    const events = await RequestEvent.find(filter)
      .sort({ timestamp: -1 })
      .limit(2000)
      .lean();

    const routeStats = Array.from(groupEventsByRoute(events).values()).sort(
      (a, b) => b.totalRequests - a.totalRequests,
    );

    const errorGroupMap = new Map();
    for (const ev of events) {
      if (ev.statusCode >= 500 && ev.errorFingerprint) {
        if (!errorGroupMap.has(ev.errorFingerprint)) {
          errorGroupMap.set(ev.errorFingerprint, {
            fingerprint: ev.errorFingerprint,
            method: ev.method,
            normalizedRoute: ev.normalizedRoute,
            errorMessage: ev.errorMessage || "Unhandled Server Error",
            errorStack: ev.errorStack || null,
            count: 0,
            releases: new Set(),
            lastSeen: ev.timestamp,
          });
        }
        const group = errorGroupMap.get(ev.errorFingerprint);
        group.count += 1;
        if (ev.release) group.releases.add(ev.release);
      }
    }

    const errorGroups = Array.from(errorGroupMap.values()).map((g) => ({
      ...g,
      releases: Array.from(g.releases),
    }));

    let recentLogs = events;
    if (method && method !== "ALL") {
      recentLogs = recentLogs.filter((e) => e.method === method.toUpperCase());
    }
    if (status === "5xx") {
      recentLogs = recentLogs.filter((e) => e.statusCode >= 500);
    } else if (status === "4xx") {
      recentLogs = recentLogs.filter(
        (e) => e.statusCode >= 400 && e.statusCode < 500,
      );
    } else if (status === "2xx") {
      recentLogs = recentLogs.filter(
        (e) => e.statusCode >= 200 && e.statusCode < 300,
      );
    }

    res.status(200).json({
      success: true,
      endpoints: routeStats,
      errorGroups,
      recentLogs: recentLogs.slice(0, 50),
    });
  } catch (error) {
    console.error("Endpoints error:", error.message);
    res.status(500).json({ error: "Failed to fetch endpoint analytics" });
  }
});

// 4. Screen 3: Deploy Comparison ("Did my last deploy break anything?")
router.get("/projects/:projectId/compare", async (req, res) => {
  try {
    const { projectId } = req.params;
    const { baseline, target, notify } = req.query;

    if (!baseline || !target) {
      return res.status(400).json({
        error: "Both 'baseline' and 'target' release query params are required",
      });
    }

    const { project } = await findAccessibleProject(projectId, req);
    if (!project) {
      return res
        .status(404)
        .json({ error: "Project not found or access denied" });
    }

    const [baselineEvents, targetEvents] = await Promise.all([
      RequestEvent.find({ projectId, release: baseline }).lean(),
      RequestEvent.find({ projectId, release: target }).lean(),
    ]);

    const baselineMap = groupEventsByRoute(baselineEvents);
    const targetMap = groupEventsByRoute(targetEvents);

    const allRouteKeys = new Set([...baselineMap.keys(), ...targetMap.keys()]);
    const comparisons = [];
    const regressedRoutes = [];

    for (const key of allRouteKeys) {
      const baseMetrics = baselineMap.get(key) || null;
      const targetMetrics = targetMap.get(key) || null;

      if (!targetMetrics) continue;

      const evaluation = evaluateRegression(baseMetrics, targetMetrics);
      const item = {
        route: key,
        method: targetMetrics.method,
        normalizedRoute: targetMetrics.normalizedRoute,
        baseline: baseMetrics,
        target: targetMetrics,
        ...evaluation,
      };

      comparisons.push(item);
      if (evaluation.status === "regressed") {
        regressedRoutes.push(item);
      }
    }

    let webhookResult = null;
    if (notify === "true" && regressedRoutes.length > 0) {
      webhookResult = await sendRegressionWebhook({
        webhookUrl: project.webhookUrl,
        projectName: project.name,
        baseline,
        target,
        regressedRoutes,
      });
    }

    res.status(200).json({
      success: true,
      baseline,
      target,
      summary: {
        verdict: regressedRoutes.length > 0 ? "REGRESSION_DETECTED" : "HEALTHY",
        regressedRoutes: regressedRoutes.length,
        totalRoutesCompared: comparisons.length,
      },
      webhookResult,
      comparisons,
    });
  } catch (error) {
    console.error("Deploy comparison error:", error.message);
    res.status(500).json({ error: "Failed to compare releases" });
  }
});

// 5. AI "Explain this error group" endpoint
router.post(
  "/projects/:projectId/errors/:fingerprint/explain",
  async (req, res) => {
    try {
      const { projectId, fingerprint } = req.params;

      const { project } = await findAccessibleProject(projectId, req);
      if (!project) {
        return res
          .status(404)
          .json({ error: "Project not found or access denied" });
      }

      const sampleEvents = await RequestEvent.find({
        projectId,
        errorFingerprint: fingerprint,
      })
        .sort({ timestamp: -1 })
        .limit(20)
        .lean();

      if (sampleEvents.length === 0) {
        return res.status(404).json({ error: "Error group not found" });
      }

      const latest = sampleEvents[0];
      const releases = [...new Set(sampleEvents.map((e) => e.release))];
      const totalOccurrences = await RequestEvent.countDocuments({
        projectId,
        errorFingerprint: fingerprint,
      });

      const apiKey = process.env.LLM_API_KEY;
      const baseUrl =
        process.env.LLM_BASE_URL || "https://api.groq.com/openai/v1";
      const model = process.env.LLM_MODEL || "openai/gpt-oss-20b";

      if (!apiKey) {
        return res.status(200).json({
          success: true,
          source: "heuristic-fallback",
          fingerprint,
          explanation: {
            summary: `Recurring ${latest.statusCode} failure on ${latest.method} ${latest.normalizedRoute} (${totalOccurrences} occurrences across ${releases.join(", ")}).`,
            rootCause: `The handler threw "${latest.errorMessage}". Because this started in ${releases[0]}, it likely stems from an unguarded null/undefined object property or a changed payload shape introduced in that deploy.`,
            suggestedFix: [
              `Inspect the top stack frame in ${latest.normalizedRoute} and add defensive null checks (optional chaining) before accessing nested properties.`,
              `Validate incoming request body/params with Zod before executing business logic.`,
              `Compare release ${releases[0]} against the previous stable deploy in the Deploy Comparison tab.`,
            ],
          },
        });
      }

      const prompt = `You are a senior Node.js/Express backend engineer debugging a production regression.
Analyze this grouped API error and respond in strict JSON with keys: "summary" (1 sentence), "rootCause" (2 sentences), and "suggestedFix" (array of 3 concise actionable steps).

Endpoint: ${latest.method} ${latest.normalizedRoute}
Fingerprint: ${fingerprint}
Occurrences: ${totalOccurrences}
Affected Releases: ${releases.join(", ")}
Error Message: ${latest.errorMessage}
Stack Trace:
${latest.errorStack || "No stack trace captured"}`;

      const llmRes = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: prompt }],
          temperature: 0.2,
          response_format: { type: "json_object" },
        }),
      });

      if (!llmRes.ok) {
        const errText = await llmRes.text();
        throw new Error(`LLM provider returned ${llmRes.status}: ${errText}`);
      }

      const llmData = await llmRes.json();
      const content = llmData.choices?.[0]?.message?.content || "{}";
      const parsed = JSON.parse(content);

      res.status(200).json({
        success: true,
        source: "llm",
        fingerprint,
        explanation: parsed,
      });
    } catch (error) {
      console.error("AI explain error:", error.message);
      res.status(500).json({ error: "Failed to generate error explanation" });
    }
  },
);

export default router;
