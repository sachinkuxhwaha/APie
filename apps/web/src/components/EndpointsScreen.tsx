"use client";

import React, { useState } from "react";
import {
  Route,
  Bug,
  Sparkles,
  Loader2,
  Filter,
  CheckCircle2,
  XCircle,
  Layers,
} from "lucide-react";
import {
  EndpointMetric,
  ErrorGroup,
  RequestLog,
  AiExplanation,
  explainErrorGroup,
} from "@/lib/api";

interface EndpointsScreenProps {
  projectId: string;
  endpoints: EndpointMetric[];
  errorGroups: ErrorGroup[];
  recentLogs: RequestLog[];
  methodFilter: string;
  statusFilter: string;
  onMethodFilterChange: (m: string) => void;
  onStatusFilterChange: (s: string) => void;
}

const METHOD_STYLES: Record<string, string> = {
  GET: "bg-sky-50 text-sky-700 border-sky-200",
  POST: "bg-violet-50 text-violet-700 border-violet-200",
  PUT: "bg-amber-50 text-amber-700 border-amber-200",
  PATCH: "bg-indigo-50 text-indigo-700 border-indigo-200",
  DELETE: "bg-rose-50 text-rose-700 border-rose-200",
};

export function EndpointsScreen({
  projectId,
  endpoints,
  errorGroups,
  recentLogs,
  methodFilter,
  statusFilter,
  onMethodFilterChange,
  onStatusFilterChange,
}: EndpointsScreenProps) {
  const [loadingFingerprint, setLoadingFingerprint] = useState<string | null>(
    null,
  );
  const [explanations, setExplanations] = useState<
    Record<string, AiExplanation>
  >({});

  const handleExplainError = async (fingerprint: string) => {
    if (explanations[fingerprint]) return;
    setLoadingFingerprint(fingerprint);
    try {
      const res = await explainErrorGroup(projectId, fingerprint);
      if (res.explanation) {
        setExplanations((prev) => ({
          ...prev,
          [fingerprint]: res.explanation,
        }));
      }
    } catch (err) {
      console.error("Failed to explain error:", err);
    } finally {
      setLoadingFingerprint(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Tier: Split Normalized Endpoints (Left) & Error Groups with AI Button (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Normalized Routes Performance Table */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <Route className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-800">
                  Normalized Endpoints
                </h2>
                <p className="text-xs text-slate-400">
                  Dynamic IDs collapsed into{" "}
                  <code className="text-slate-600">:id</code> patterns
                </p>
              </div>
            </div>
            <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
              {endpoints.length} routes
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-5">Endpoint</th>
                  <th className="py-3 px-3 text-right">Reqs</th>
                  <th className="py-3 px-3 text-right">P50</th>
                  <th className="py-3 px-3 text-right">P95</th>
                  <th className="py-3 px-5 text-right">Error %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {endpoints.map((ep) => (
                  <tr
                    key={`${ep.method}-${ep.normalizedRoute}`}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                            METHOD_STYLES[ep.method] ||
                            "bg-slate-100 text-slate-700 border-slate-200"
                          }`}
                        >
                          {ep.method}
                        </span>
                        <span className="font-mono text-xs font-medium text-slate-800">
                          {ep.normalizedRoute}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-600">
                      {ep.totalRequests}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-600">
                      {ep.p50}ms
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold text-slate-800">
                      {ep.p95}ms
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          ep.errorRate > 0
                            ? "bg-rose-50 text-rose-700 border border-rose-200/70"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                        }`}
                      >
                        {ep.errorRate}%
                      </span>
                    </td>
                  </tr>
                ))}
                {endpoints.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 text-center text-sm text-slate-400"
                    >
                      No endpoint telemetry recorded for this filter yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Fingerprinted Error Groups + AI "Explain this error group" */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <Bug className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-800">
                  Fingerprinted Error Groups
                </h2>
                <p className="text-xs text-slate-400">
                  Identical stack traces grouped by hash
                </p>
              </div>
            </div>
            <span className="text-xs font-medium text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full">
              {errorGroups.length} groups
            </span>
          </div>

          <div className="space-y-4 flex-1">
            {errorGroups.map((group) => {
              const aiData = explanations[group.fingerprint];
              const isLoading = loadingFingerprint === group.fingerprint;

              return (
                <div
                  key={group.fingerprint}
                  className="rounded-xl border border-rose-200/80 bg-rose-50/30 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white border border-rose-200 text-rose-700 font-semibold">
                          #{group.fingerprint}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-700">
                          {group.method} {group.normalizedRoute}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-rose-900 mt-1.5">
                        {group.errorMessage}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800">
                      {group.count}x
                    </span>
                  </div>

                  {/* Releases tags */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-slate-400">Seen in:</span>
                    {group.releases.map((rel) => (
                      <span
                        key={rel}
                        className="text-[11px] font-mono px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600"
                      >
                        {rel}
                      </span>
                    ))}
                  </div>

                  {/* AI Explain Button or Result Card */}
                  {!aiData ? (
                    <button
                      onClick={() => handleExplainError(group.fingerprint)}
                      disabled={isLoading}
                      className="w-full inline-flex items-center justify-center gap-2 text-xs font-semibold text-white py-2 px-3.5 rounded-xl bg-apie-gradient hover:opacity-95 transition-opacity shadow-sm disabled:opacity-60"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Analyzing stack trace...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          Explain this error group
                        </>
                      )}
                    </button>
                  ) : (
                    <div className="bg-white rounded-xl border border-violet-200/80 p-3.5 space-y-2.5 shadow-sm">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-700">
                        <Sparkles className="w-3.5 h-3.5" />
                        AI Root-Cause Diagnosis
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {aiData.rootCause}
                      </p>
                      <div className="space-y-1 pt-1 border-t border-slate-100">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          Recommended Fixes
                        </span>
                        <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                          {aiData.suggestedFix.map((fix, idx) => (
                            <li key={idx}>{fix}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {errorGroups.length === 0 && (
              <div className="h-40 rounded-xl border border-dashed border-slate-200 flex flex-col items-center justify-center text-center p-4">
                <CheckCircle2 className="w-6 h-6 text-emerald-500 mb-1.5" />
                <p className="text-xs font-medium text-slate-700">
                  Zero error groups
                </p>
                <p className="text-[11px] text-slate-400">
                  No 5xx failures captured in this release
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Tier: Filtered Recent Requests Stream */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-800">
                Recent Telemetry Stream
              </h2>
              <p className="text-xs text-slate-400">
                Latest 50 captured requests with release & normalization
                metadata
              </p>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="w-3.5 h-3.5 text-slate-400 mr-1" />
            {(["ALL", "GET", "POST"] as const).map((m) => (
              <button
                key={m}
                onClick={() => onMethodFilterChange(m)}
                className={`text-xs font-medium px-2.5 py-1 rounded-lg border transition-colors ${
                  methodFilter === m
                    ? "bg-sky-50 border-sky-300 text-sky-700"
                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {m}
              </button>
            ))}
            <span className="text-slate-200">|</span>
            {(["ALL", "2xx", "5xx"] as const).map((st) => (
              <button
                key={st}
                onClick={() => onStatusFilterChange(st)}
                className={`text-xs font-medium px-2.5 py-1 rounded-lg border transition-colors ${
                  statusFilter === st
                    ? "bg-violet-50 border-violet-300 text-violet-700"
                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-2.5 px-5">Status</th>
                <th className="py-2.5 px-3">Method & Raw Path</th>
                <th className="py-2.5 px-3">Normalized Route</th>
                <th className="py-2.5 px-3">Release</th>
                <th className="py-2.5 px-5 text-right">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {recentLogs.map((log) => {
                const isErr = log.statusCode >= 500;
                return (
                  <tr key={log._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5">
                      <span
                        className={`inline-flex items-center gap-1 font-mono font-semibold px-2 py-0.5 rounded-md ${
                          isErr
                            ? "bg-rose-50 text-rose-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {isErr ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        {log.statusCode}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-700">
                      <span className="font-bold mr-1.5">{log.method}</span>
                      {log.rawPath}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-500">
                      {log.normalizedRoute}
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {log.release}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right font-mono font-medium text-slate-800">
                      {log.responseTime} ms
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
