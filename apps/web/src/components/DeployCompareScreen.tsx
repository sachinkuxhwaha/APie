"use client";

import React, { useState, useEffect } from "react";
import {
  GitCompare,
  AlertOctagon,
  CheckCircle2,
  ArrowRight,
  Bell,
  Send,
  Loader2,
  Sparkles,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import {
  DeployComparisonResponse,
  fetchDeployComparison,
  updateProjectWebhook,
} from "@/lib/api";

interface DeployCompareScreenProps {
  projectId: string;
  releases: string[];
  currentWebhookUrl: string | null;
  onWebhookUpdated: (url: string) => void;
}

export function DeployCompareScreen({
  projectId,
  releases,
  currentWebhookUrl,
  onWebhookUpdated,
}: DeployCompareScreenProps) {
  const [baseline, setBaseline] = useState<string>("");
  const [target, setTarget] = useState<string>("");
  const [comparison, setComparison] = useState<DeployComparisonResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  const [notifying, setNotifying] = useState(false);
  const [webhookInput, setWebhookInput] = useState(currentWebhookUrl || "");
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [webhookStatus, setWebhookStatus] = useState<string | null>(null);

  // Auto-select oldest as baseline and newest as target when releases load
  useEffect(() => {
    if (releases.length >= 2) {
      const sorted = [...releases].sort();
      setBaseline((prev) => prev || sorted[0]);
      setTarget((prev) => prev || sorted[sorted.length - 1]);
    } else if (releases.length === 1) {
      setBaseline(releases[0]);
      setTarget(releases[0]);
    }
  }, [releases]);

  useEffect(() => {
    setWebhookInput(currentWebhookUrl || "");
  }, [currentWebhookUrl]);

  const runComparison = async (sendAlert = false) => {
    if (!baseline || !target) return;
    if (sendAlert) setNotifying(true);
    else setLoading(true);

    try {
      const data = await fetchDeployComparison(
        projectId,
        baseline,
        target,
        sendAlert,
      );
      setComparison(data);
      if (sendAlert && data.webhookResult) {
        setWebhookStatus(
          data.webhookResult.sent
            ? "Alert dispatched to Discord/Slack!"
            : `Not sent: ${data.webhookResult.reason}`,
        );
        setTimeout(() => setWebhookStatus(null), 4000);
      }
    } catch (err) {
      console.error("Comparison failed:", err);
    } finally {
      setLoading(false);
      setNotifying(false);
    }
  };

  useEffect(() => {
    if (baseline && target) {
      runComparison(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, baseline, target]);

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWebhook(true);
    try {
      await updateProjectWebhook(projectId, webhookInput.trim());
      onWebhookUpdated(webhookInput.trim());
      setWebhookStatus("Webhook URL saved.");
      setTimeout(() => setWebhookStatus(null), 3000);
    } catch {
      setWebhookStatus("Failed to save webhook URL.");
    } finally {
      setSavingWebhook(false);
    }
  };

  const isRegressed = comparison?.summary?.verdict === "REGRESSION_DETECTED";

  return (
    <div className="space-y-6">
      {/* Top Release Diff Selector Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <GitCompare className="w-4 h-4" />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Baseline Release
              </label>
              <select
                value={baseline}
                onChange={(e) => setBaseline(e.target.value)}
                className="mt-0.5 text-xs font-mono font-semibold bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none focus:border-sky-400"
              >
                {releases.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <ArrowRight className="w-4 h-4 text-slate-400 mt-4" />

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Target Deploy
              </label>
              <select
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="mt-0.5 text-xs font-mono font-semibold bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none focus:border-violet-400"
              >
                {releases.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => runComparison(true)}
            disabled={notifying || !baseline || !target}
            className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2.5 rounded-xl text-white bg-apie-gradient hover:opacity-95 transition-opacity shadow-sm disabled:opacity-50"
          >
            {notifying ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            Test & Send Regression Alert
          </button>
        </div>
      </div>

      {/* Verdict Banner: "Did my last deploy break anything?" */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
          Comparing endpoint percentiles across releases...
        </div>
      ) : comparison ? (
        <>
          <div
            className={`rounded-2xl border p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              isRegressed
                ? "bg-rose-50/70 border-rose-200"
                : "bg-emerald-50/70 border-emerald-200"
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isRegressed
                    ? "bg-rose-100 text-rose-600"
                    : "bg-emerald-100 text-emerald-600"
                }`}
              >
                {isRegressed ? (
                  <AlertOctagon className="w-5 h-5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2
                    className={`text-base font-bold ${
                      isRegressed ? "text-rose-900" : "text-emerald-900"
                    }`}
                  >
                    {isRegressed
                      ? `Regression Detected in ${comparison.target}`
                      : `Deploy ${comparison.target} Looks Healthy`}
                  </h2>
                </div>
                <p
                  className={`text-xs mt-1 ${
                    isRegressed ? "text-rose-700" : "text-emerald-700"
                  }`}
                >
                  {isRegressed
                    ? `${comparison.summary.regressedRoutes} of ${comparison.summary.totalRoutesCompared} endpoint(s) degraded compared to ${comparison.baseline}.`
                    : `All ${comparison.summary.totalRoutesCompared} monitored endpoint(s) are within healthy latency and error thresholds relative to ${comparison.baseline}.`}
                </p>
              </div>
            </div>

            <span
              className={`self-start sm:self-center text-xs font-mono font-bold px-3 py-1 rounded-full border ${
                isRegressed
                  ? "bg-white text-rose-700 border-rose-200"
                  : "bg-white text-emerald-700 border-emerald-200"
              }`}
            >
              {comparison.baseline} → {comparison.target}
            </span>
          </div>

          {/* Route-by-Route Diff Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {comparison.comparisons.map((item) => {
              const regressed = item.status === "regressed";
              const improved = item.status === "improved";

              return (
                <div
                  key={item.route}
                  className={`bg-white rounded-2xl border p-5 shadow-sm space-y-4 ${
                    regressed
                      ? "border-rose-300 ring-1 ring-rose-100"
                      : "border-slate-200/80"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-800">
                      {item.route}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full capitalize ${
                        regressed
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : improved
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-sky-50 text-sky-700 border border-sky-200"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  {/* Side-by-side P95 & Error Rate Metrics */}
                  <div className="grid grid-cols-2 gap-3 bg-slate-50/80 rounded-xl p-3 border border-slate-100">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        P95 Latency
                      </span>
                      <div className="flex items-center gap-1.5 mt-1 font-mono text-xs">
                        <span className="text-slate-500">
                          {item.baseline ? `${item.baseline.p95}ms` : "—"}
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                        <span className="font-bold text-slate-800">
                          {item.target.p95}ms
                        </span>
                      </div>
                      {item.baseline && item.p95DiffMs !== 0 && (
                        <span
                          className={`inline-flex items-center gap-0.5 text-[11px] font-medium mt-1 ${
                            item.p95DiffMs > 0
                              ? "text-rose-600"
                              : "text-emerald-600"
                          }`}
                        >
                          {item.p95DiffMs > 0 ? (
                            <TrendingUp className="w-3 h-3" />
                          ) : (
                            <TrendingDown className="w-3 h-3" />
                          )}
                          {item.p95DiffMs > 0
                            ? `+${item.p95DiffMs}ms`
                            : `${item.p95DiffMs}ms`}
                        </span>
                      )}
                    </div>

                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        5xx Error Rate
                      </span>
                      <div className="flex items-center gap-1.5 mt-1 font-mono text-xs">
                        <span className="text-slate-500">
                          {item.baseline ? `${item.baseline.errorRate}%` : "—"}
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                        <span className="font-bold text-slate-800">
                          {item.target.errorRate}%
                        </span>
                      </div>
                      {item.errorRateDiff !== 0 && (
                        <span
                          className={`inline-block text-[11px] font-medium mt-1 ${
                            item.errorRateDiff > 0
                              ? "text-rose-600"
                              : "text-emerald-600"
                          }`}
                        >
                          {item.errorRateDiff > 0
                            ? `+${item.errorRateDiff}%`
                            : `${item.errorRateDiff}%`}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Reasons */}
                  {item.reasons.length > 0 && (
                    <ul className="space-y-1 text-xs text-rose-700 bg-rose-50/60 rounded-lg px-3 py-2 border border-rose-100">
                      {item.reasons.map((reason, idx) => (
                        <li key={idx}>• {reason}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
          Tag requests with at least two release versions (e.g.,{" "}
          <code>v1.0.0</code> and <code>v1.0.1</code>) to compare deploy health.
        </div>
      )}

      {/* Webhook Alert Configuration Card */}
      <form
        onSubmit={handleSaveWebhook}
        className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              Discord / Slack Regression Webhook
              <Sparkles className="w-3 h-3 text-violet-500" />
            </h3>
            <p className="text-[11px] text-slate-400">
              Automatically posts a rich alert card when a deploy regresses
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-lg">
          <input
            type="url"
            placeholder="https://discord.com/api/webhooks/..."
            value={webhookInput}
            onChange={(e) => setWebhookInput(e.target.value)}
            className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            disabled={savingWebhook}
            className="text-xs font-semibold px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white transition-colors shrink-0"
          >
            {savingWebhook ? "Saving..." : "Save"}
          </button>
        </div>
      </form>

      {webhookStatus && (
        <div className="text-xs font-medium text-sky-700 bg-sky-50 border border-sky-200 rounded-xl px-4 py-2.5">
          {webhookStatus}
        </div>
      )}
    </div>
  );
}
