"use client";

import React, { useState } from "react";
import {
  BookOpen,
  Cpu,
  ShieldCheck,
  Zap,
  Route,
  Bug,
  GitCompare,
  Bell,
  Copy,
  Check,
  ArrowRight,
  Layers,
  Terminal,
  Sparkles,
} from "lucide-react";

interface DocsScreenProps {
  keyPrefix?: string;
}

export function DocsScreen({ keyPrefix }: DocsScreenProps) {
  const [copiedBlock, setCopiedBlock] = useState<string | null>(null);

  const copyCode = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedBlock(id);
    setTimeout(() => setCopiedBlock(null), 1800);
  };

  const installCmd = `npm install apie-node`;

  const integrationCode = `import express from "express";
import { apieMiddleware, apieErrorHandler } from "apie-node";

const app = express();
app.use(express.json());

// 1. Attach APie before defining your routes (~0.002ms P95 overhead)
app.use(
  apieMiddleware({
    apiKey: process.env.APIE_KEY, // ${keyPrefix || "apie_live_..."}
    release: process.env.GIT_SHA || "v1.0.0",
    apiUrl: "http://localhost:4000/api/v1/telemetry",
    flushIntervalMs: 2000,
  })
);

// 2. Your normal Express routes
app.get("/api/orders/:id", async (req, res) => {
  res.json({ orderId: req.params.id, status: "confirmed" });
});

// 3. Attach APie error handler after your routes to capture 5xx stack traces
app.use(apieErrorHandler);

app.listen(5000);`;

  const sdkOptions = [
    {
      option: "apiKey",
      type: "string (required)",
      defaultVal: "—",
      desc: "Project API key generated from the APie header (+ button). Only its SHA-256 hash is stored on the server.",
    },
    {
      option: "release",
      type: "string",
      defaultVal: 'process.env.GIT_SHA || "unknown"',
      desc: "Git commit SHA or semantic version tag (e.g., v1.0.1) used to group metrics per deploy.",
    },
    {
      option: "apiUrl",
      type: "string",
      defaultVal: "http://localhost:4000/api/v1/telemetry",
      desc: "Ingestion endpoint URL of your hosted APie server.",
    },
    {
      option: "flushIntervalMs",
      type: "number",
      defaultVal: "2000",
      desc: "Background interval (in ms) for flushing queued telemetry events asynchronously.",
    },
    {
      option: "maxBatchSize",
      type: "number",
      defaultVal: "50",
      desc: "Maximum events buffered in memory before triggering an immediate background flush.",
    },
    {
      option: "ignoreRoutes",
      type: "string[]",
      defaultVal: '["/health", "/favicon.ico"]',
      desc: "Paths excluded from telemetry capture to prevent health-check noise.",
    },
  ];

  return (
    <div className="space-y-8 pb-8">
      {/* Hero Banner */}
      <div className="apie-card p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold px-3 py-1 rounded-full bg-apie-soft dark:bg-apie-soft-dark text-violet-700 dark:text-violet-300 border border-violet-200/80 dark:border-violet-500/30">
              <BookOpen className="w-3.5 h-3.5" />
              PRODUCT DOCUMENTATION &amp; ARCHITECTURE GUIDE
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              API observability that&apos;s{" "}
              <span className="apie-gradient-text">easy</span> as pie.
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              APie is a lightweight, deploy-aware observability platform built
              for Express.js backends. Every HTTP request is tagged with your
              release version, normalized into clean route patterns, and
              analyzed across deployments so you know immediately if your latest
              release slowed down endpoints or introduced new crashes.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-4">
              <div className="apie-label">SDK Overhead</div>
              <div className="apie-metric text-xl text-sky-600 dark:text-sky-400 mt-1">
                ~0.002 ms
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Non-blocking P95 impact
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-4">
              <div className="apie-label">External Setup</div>
              <div className="apie-metric text-xl text-violet-600 dark:text-violet-400 mt-1">
                Zero DB
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Only API key required
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 1: End-to-End Architecture Pipeline */}
      <div className="apie-card p-6 sm:p-7 space-y-5">
        <div>
          <span className="apie-label">System Architecture</span>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
            How Data Flows From Your Express App to APie
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            External developers never need to configure MongoDB or LLM keys.
            Only the central APie server holds database and AI credentials.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            {
              step: "01",
              title: "Express SDK (apie-node)",
              icon: <Zap className="w-4 h-4 text-sky-500" />,
              desc: "Measures high-resolution latency with process.hrtime.bigint(), captures 5xx stack traces, and pushes events into an in-memory batch queue.",
            },
            {
              step: "02",
              title: "Async Batch Ingestion",
              icon: <Layers className="w-4 h-4 text-violet-500" />,
              desc: "Every 2 seconds (or 50 requests), the SDK flushes compressed JSON over HTTP using x-api-key authentication without blocking user responses.",
            },
            {
              step: "03",
              title: "Normalization & Hashing",
              icon: <Cpu className="w-4 h-4 text-emerald-500" />,
              desc: "Dynamic IDs (/orders/101) collapse into /orders/:id, and recurring stack traces are grouped under a deterministic SHA-256 error fingerprint.",
            },
            {
              step: "04",
              title: "Deploy Diff & AI Alerts",
              icon: <Sparkles className="w-4 h-4 text-rose-500" />,
              desc: "Compares P50/P95/P99 latency and error rates across releases, diagnoses crashes with AI, and fires Discord/Slack regression alerts.",
            },
          ].map((node, idx) => (
            <div
              key={node.step}
              className="relative rounded-xl bg-slate-50/90 dark:bg-slate-900/75 border border-slate-200/90 dark:border-slate-800 p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                  STEP {node.step}
                </span>
                {node.icon}
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {node.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {node.desc}
              </p>
              {idx < 3 && (
                <ArrowRight className="hidden md:block w-4 h-4 text-slate-400 absolute -right-3 top-1/2 -translate-y-1/2 z-10" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: 3-Step Integration Guide + SDK Options */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Quickstart Code */}
        <div className="lg:col-span-6 apie-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-500/30 flex items-center justify-center">
              <Terminal className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Connect Any Express Backend in 60 Seconds
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Click + in the top bar to generate a project key, then paste
                below
              </p>
            </div>
          </div>

          {/* Step 1: Install */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="apie-label">1. Install SDK</span>
              <button
                onClick={() => copyCode("install", installCmd)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline"
              >
                {copiedBlock === "install" ? (
                  <>
                    <Check className="w-3 h-3" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" /> Copy
                  </>
                )}
              </button>
            </div>
            <pre className="text-xs font-mono bg-slate-900 text-slate-100 rounded-xl px-4 py-2.5 border border-slate-800 overflow-x-auto">
              {installCmd}
            </pre>
          </div>

          {/* Step 2: Middleware */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="apie-label">2. Register Middleware</span>
              <button
                onClick={() => copyCode("middleware", integrationCode)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline"
              >
                {copiedBlock === "middleware" ? (
                  <>
                    <Check className="w-3 h-3" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" /> Copy
                  </>
                )}
              </button>
            </div>
            <pre className="text-[11px] leading-relaxed font-mono bg-slate-900 text-slate-100 rounded-xl p-4 border border-slate-800 overflow-x-auto">
              {integrationCode}
            </pre>
          </div>
        </div>

        {/* Right: SDK Configuration Reference Table */}
        <div className="lg:col-span-6 apie-card p-6 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-500/30 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  SDK Configuration Options
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  All parameters accepted by{" "}
                  <code className="text-violet-600 dark:text-violet-300">
                    apieMiddleware(options)
                  </code>
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2.5 px-3 font-mono text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Option
                    </th>
                    <th className="py-2.5 px-3 font-mono text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Default
                    </th>
                    <th className="py-2.5 px-3 font-mono text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Purpose
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {sdkOptions.map((row) => (
                    <tr
                      key={row.option}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-2.5 px-3 font-mono font-semibold text-sky-700 dark:text-sky-300 align-top whitespace-nowrap">
                        {row.option}
                        <span className="block text-[10px] font-normal text-slate-500 dark:text-slate-400">
                          {row.type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 align-top">
                        {row.defaultVal}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 align-top leading-relaxed">
                        {row.desc}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl bg-sky-50/80 dark:bg-sky-500/10 border border-sky-200/80 dark:border-sky-500/30 p-3.5 text-xs text-slate-700 dark:text-slate-200">
            <strong className="font-semibold text-sky-800 dark:text-sky-300">
              Security Note:
            </strong>{" "}
            APie never stores raw API keys in MongoDB. Keys are hashed with
            SHA-256 upon creation and matched in constant time during ingestion.
          </div>
        </div>
      </div>

      {/* Section 3: Core Intelligence Engines Deep Dive */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="apie-card p-5 space-y-2.5">
          <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Route className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Route Normalization
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Automatically collapses numeric IDs, MongoDB ObjectIds, and UUIDs
            into <code>:id</code> placeholders (e.g.,{" "}
            <code>/api/orders/309</code> → <code>/api/orders/:id</code>) so
            high-cardinality URLs never fragment your latency metrics.
          </p>
        </div>

        <div className="apie-card p-5 space-y-2.5">
          <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <Bug className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Error Fingerprinting &amp; AI
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Groups identical 5xx crashes by hashing the route, error message,
            and top stack frame. Click <strong>Explain this error group</strong>{" "}
            to generate an AI root-cause breakdown and actionable code fix.
          </p>
        </div>

        <div className="apie-card p-5 space-y-2.5">
          <div className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center">
            <GitCompare className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Regression Thresholds
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Flags a route as <strong>Regressed</strong> if target P95 latency
            jumps &gt;50% (+50ms min), 5xx error rate rises &gt;5%, or a newly
            introduced endpoint fails &gt;10% of requests.
          </p>
        </div>

        <div className="apie-card p-5 space-y-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Bell className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Discord &amp; Slack Webhooks
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Paste any Discord or Slack incoming webhook URL in the{" "}
            <strong>Deploy Comparison</strong> tab to receive rich embed alerts
            listing degraded endpoints, latency deltas, and error rates.
          </p>
        </div>
      </div>
    </div>
  );
}
