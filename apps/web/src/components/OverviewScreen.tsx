"use client";

import React, { useState } from "react";
import {
  Activity,
  AlertTriangle,
  Clock,
  GitCommit,
  Copy,
  Check,
  Terminal,
  Sparkles,
} from "lucide-react";
import { OverviewMetrics } from "@/lib/api";

interface OverviewScreenProps {
  overview: OverviewMetrics;
  releases: string[];
  selectedRelease: string;
  keyPrefix?: string;
}

export function OverviewScreen({
  overview,
  releases,
  selectedRelease,
  keyPrefix,
}: OverviewScreenProps) {
  const [copied, setCopied] = useState(false);

  const sdkSnippet = `import express from "express";
import { apieMiddleware, apieErrorHandler } from "@apie/sdk";

const app = express();
app.use(apieMiddleware({
  apiKey: process.env.APIE_KEY, // ${keyPrefix || "apie_..."}
  release: process.env.GIT_SHA || "v1.0.1",
}));

// ... your routes ...
app.use(apieErrorHandler);`;

  const handleCopy = () => {
    navigator.clipboard.writeText(sdkSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const maxLatency = Math.max(overview.latency.p99, 100);
  const percentileRows = [
    {
      label: "P50 (Median)",
      desc: "Typical user experience",
      value: overview.latency.p50,
      barColor: "bg-sky-500",
      badgeBg: "bg-sky-50 text-sky-700 border-sky-200",
    },
    {
      label: "P95 (Tail)",
      desc: "Slowest 5% of traffic",
      value: overview.latency.p95,
      barColor: "bg-violet-500",
      badgeBg: "bg-violet-50 text-violet-700 border-violet-200",
    },
    {
      label: "P99 (Worst)",
      desc: "Outlier spikes & cold starts",
      value: overview.latency.p99,
      barColor: "bg-rose-500",
      badgeBg: "bg-rose-50 text-rose-700 border-rose-200",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Row: 4 Asymmetric KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Requests */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:border-sky-300/80 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Requests Monitored
            </span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-slate-800 tracking-tight">
            {overview.totalRequests.toLocaleString()}
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            Scope:{" "}
            <span className="font-mono font-medium text-slate-700">
              {selectedRelease === "all" ? "All releases" : selectedRelease}
            </span>
          </p>
        </div>

        {/* Error Rate */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:border-rose-300/80 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              5xx Error Rate
            </span>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                overview.errorRate > 5
                  ? "bg-rose-50 text-rose-600"
                  : "bg-emerald-50 text-emerald-600"
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-800 tracking-tight">
              {overview.errorRate}%
            </span>
            <span className="text-xs font-medium text-slate-400">
              ({overview.errorCount} failed)
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            {overview.errorRate > 5
              ? "Elevated server failures detected"
              : "Within healthy error budget"}
          </p>
        </div>

        {/* P95 Latency */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:border-violet-300/80 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              P95 Tail Latency
            </span>
            <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-800 tracking-tight">
              {overview.latency.p95}
              <span className="text-base font-medium text-slate-400 ml-0.5">
                ms
              </span>
            </span>
            <span className="text-xs text-slate-400">
              avg {overview.latency.avg}ms
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            95% of requests finish faster than this
          </p>
        </div>

        {/* Tracked Deploys */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:border-indigo-300/80 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Tracked Deploys
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <GitCommit className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-slate-800 tracking-tight">
            {releases.length}
          </div>
          <div className="flex items-center gap-1.5 mt-1.5 overflow-hidden">
            {releases.slice(0, 3).map((rel) => (
              <span
                key={rel}
                className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-600"
              >
                {rel}
              </span>
            ))}
            {releases.length === 0 && (
              <span className="text-xs text-slate-400">
                No release tags yet
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Split: Latency Percentile Ladder (Left) + 1-Line SDK Quickstart (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Percentile Ladder Card */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-800">
                Latency Percentile Distribution
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tail latency breakdown across normalized endpoints
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-apie-soft text-violet-700 border border-violet-200/60">
              <Sparkles className="w-3.5 h-3.5" />
              &lt;2ms SDK overhead
            </span>
          </div>

          <div className="space-y-5">
            {percentileRows.map((row) => {
              const widthPct = Math.min(
                100,
                Math.max(6, (row.value / maxLatency) * 100),
              );
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${row.badgeBg}`}
                      >
                        {row.label}
                      </span>
                      <span className="text-xs text-slate-400 hidden sm:inline">
                        {row.desc}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-slate-800">
                      {row.value} ms
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${row.barColor}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* SDK Quickstart Card (Light Code Surface) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Terminal className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-semibold text-slate-800">
                  Drop-In Express Middleware
                </h2>
              </div>
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-slate-700 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              Batches telemetry asynchronously and tags every request with your
              release SHA.
            </p>
            <pre className="text-[11px] leading-relaxed font-mono bg-slate-50 border border-slate-200/80 text-slate-700 rounded-xl p-3.5 overflow-x-auto">
              {sdkSnippet}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
