"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  GitCompare,
  AlertOctagon,
  CheckCircle2,
  ArrowRight,
  ArrowLeftRight,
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
import { CustomSelect } from "@/components/CustomSelect";

interface DeployCompareScreenProps {
  projectId: string;
  releases: string[];
  currentWebhookUrl: string | null;
  onWebhookUpdated: (url: string) => void;
}

function ReleaseSelect({
  label,
  value,
  onChange,
  releases,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  releases: string[];
}) {
  const options = useMemo(
    () => releases.map((r) => ({ value: r, label: r })),
    [releases],
  );

  return (
    <div>
      <label className="apie-label block mb-1.5">{label}</label>
      <CustomSelect
        value={value}
        onChange={onChange}
        options={options}
        placeholder="Select release"
        buttonClassName="font-mono font-semibold"
        className="min-w-[8.5rem]"
      />
    </div>
  );
}

function LatencyBar({
  label,
  value,
  max,
  fill,
}: {
  label: string;
  value: number | null;
  max: number;
  fill: string;
}) {
  const width = value === null ? 0 : Math.max((value / max) * 100, 3);
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-12 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
        {label}
      </span>
      <div className="flex-1 h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${fill}`}
          style={{ width: `${width}%` }}
        />
      </div>
      <span className="w-16 shrink-0 text-right font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
        {value === null ? "—" : `${value}ms`}
      </span>
    </div>
  );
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

  const swapReleases = () => {
    setBaseline(target);
    setTarget(baseline);
  };

  const isRegressed = comparison?.summary?.verdict === "REGRESSION_DETECTED";
  const improvedCount =
    comparison?.comparisons.filter((c) => c.status === "improved").length ?? 0;

  return (
    <div className="space-y-6">
      {/* Release selector */}
      <div className="apie-card overflow-visible p-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex items-end gap-3 flex-wrap">
          <div className="w-9 h-9 rounded-xl bg-apie-soft dark:bg-apie-soft-dark text-violet-600 dark:text-violet-300 border border-violet-200/60 dark:border-violet-500/30 flex items-center justify-center shrink-0">
            <GitCompare className="w-4 h-4" />
          </div>

          <ReleaseSelect
            label="Baseline release"
            value={baseline}
            onChange={setBaseline}
            releases={releases}
          />

          <button
            type="button"
            onClick={swapReleases}
            title="Swap baseline and target"
            className="mb-0.5 p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 hover:border-sky-400"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>

          <ReleaseSelect
            label="Target deploy"
            value={target}
            onChange={setTarget}
            releases={releases}
          />
        </div>

        <button
          type="button"
          onClick={() => runComparison(true)}
          disabled={notifying || !baseline || !target}
          className="apie-btn inline-flex items-center gap-2 text-xs font-semibold px-4 py-2.5 rounded-xl disabled:opacity-50"
        >
          {notifying ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Send className="w-3.5 h-3.5" />
          )}
          Test &amp; Send Regression Alert
        </button>
      </div>

      {/* Verdict: "Did my last deploy break anything?" */}
      {loading ? (
        <div className="apie-card p-10 flex items-center justify-center gap-2.5">
          <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
          <span className="apie-label">Comparing endpoint percentiles</span>
        </div>
      ) : comparison ? (
        <>
          <div
            className={`apie-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              isRegressed
                ? "bg-rose-50/85 dark:bg-rose-950/35 border-rose-200 dark:border-rose-500/40"
                : "bg-emerald-50/75 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-500/40"
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                  isRegressed
                    ? "bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400"
                    : "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {isRegressed ? (
                  <AlertOctagon className="w-5 h-5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
              </div>
              <div>
                <h2
                  className={`text-lg font-bold ${
                    isRegressed
                      ? "text-rose-950 dark:text-rose-200"
                      : "text-emerald-950 dark:text-emerald-200"
                  }`}
                >
                  {isRegressed
                    ? `Regression detected in ${comparison.target}`
                    : `Deploy ${comparison.target} looks healthy`}
                </h2>
                <p
                  className={`text-xs mt-1 ${
                    isRegressed
                      ? "text-rose-800 dark:text-rose-300"
                      : "text-emerald-800 dark:text-emerald-300"
                  }`}
                >
                  {isRegressed
                    ? `${comparison.summary.regressedRoutes} of ${comparison.summary.totalRoutesCompared} endpoint(s) degraded compared to ${comparison.baseline}.`
                    : `All ${comparison.summary.totalRoutesCompared} monitored endpoint(s) are within healthy latency and error thresholds relative to ${comparison.baseline}.`}
                </p>
              </div>
            </div>

            <span
              className={`self-start sm:self-center font-mono text-xs font-bold px-3 py-1 rounded-full bg-white dark:bg-slate-900 border ${
                isRegressed
                  ? "text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/40"
                  : "text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/40"
              }`}
            >
              {comparison.baseline} → {comparison.target}
            </span>
          </div>

          {/* Quick summary counters */}
          <div className="grid grid-cols-3 gap-4">
            {[
              {
                label: "Compared",
                value: comparison.summary.totalRoutesCompared,
                tone: "text-slate-900 dark:text-slate-100",
              },
              {
                label: "Regressed",
                value: comparison.summary.regressedRoutes,
                tone:
                  comparison.summary.regressedRoutes > 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-slate-900 dark:text-slate-100",
              },
              {
                label: "Improved",
                value: improvedCount,
                tone:
                  improvedCount > 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-900 dark:text-slate-100",
              },
            ].map((stat) => (
              <div key={stat.label} className="apie-card px-5 py-4">
                <div className="apie-label">{stat.label}</div>
                <div className={`apie-metric text-2xl mt-1 ${stat.tone}`}>
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          {/* Route-by-route diff cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {comparison.comparisons.map((item) => {
              const regressed = item.status === "regressed";
              const improved = item.status === "improved";
              const maxP95 = Math.max(
                item.baseline ? item.baseline.p95 : 0,
                item.target.p95,
                1,
              );
              const targetFill = regressed
                ? "bg-rose-400"
                : improved
                  ? "bg-emerald-400"
                  : "bg-apie-gradient";

              return (
                <div
                  key={item.route}
                  className={`apie-card p-5 space-y-4 ${
                    regressed
                      ? "border-rose-300 dark:border-rose-500/50 ring-1 ring-rose-100 dark:ring-rose-500/20"
                      : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 pr-6">
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 break-all">
                      {item.route}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full capitalize shrink-0 ${
                        regressed
                          ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30"
                          : improved
                            ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                            : "bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          regressed
                            ? "bg-rose-500"
                            : improved
                              ? "bg-emerald-500"
                              : "bg-sky-500"
                        }`}
                      />
                      {item.status}
                    </span>
                  </div>

                  <div className="bg-slate-50/80 dark:bg-slate-900/65 rounded-xl p-3.5 border border-slate-200/80 dark:border-slate-800 space-y-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="apie-label">P95 latency</span>
                        {item.baseline && item.p95DiffMs !== 0 && (
                          <span
                            className={`inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold ${
                              item.p95DiffMs > 0
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-emerald-600 dark:text-emerald-400"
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
                      <div className="mt-2 space-y-1.5">
                        <LatencyBar
                          label="base"
                          value={item.baseline ? item.baseline.p95 : null}
                          max={maxP95}
                          fill="bg-slate-400 dark:bg-slate-600"
                        />
                        <LatencyBar
                          label="target"
                          value={item.target.p95}
                          max={maxP95}
                          fill={targetFill}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="apie-label">5xx error rate</span>
                      <div className="flex items-center gap-1.5 font-mono text-xs">
                        <span className="text-slate-600 dark:text-slate-300">
                          {item.baseline ? `${item.baseline.errorRate}%` : "—"}
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-500" />
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {item.target.errorRate}%
                        </span>
                        {item.errorRateDiff !== 0 && (
                          <span
                            className={`text-[11px] font-semibold ml-1 ${
                              item.errorRateDiff > 0
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            {item.errorRateDiff > 0
                              ? `+${item.errorRateDiff}%`
                              : `${item.errorRateDiff}%`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {item.reasons.length > 0 && (
                    <ul className="space-y-1 text-xs text-rose-800 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-500/10 rounded-lg px-3 py-2 border border-rose-200/80 dark:border-rose-500/25">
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
        <div className="apie-card border-dashed p-10 text-center">
          <div className="apie-gradient-text font-display text-4xl font-bold mb-2">
            π
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Tag requests with at least two release versions (e.g.,{" "}
            <code>v1.0.0</code> and <code>v1.0.1</code>) to compare deploy
            health.
          </p>
        </div>
      )}

      {/* Webhook alert settings */}
      <form
        onSubmit={handleSaveWebhook}
        className="apie-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-200/60 dark:border-sky-500/30 flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              Discord / Slack regression webhook
              <Sparkles className="w-3 h-3 text-violet-500" />
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              Automatically posts an alert when a deploy regresses
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-lg">
          <input
            type="url"
            placeholder="https://discord.com/api/webhooks/..."
            value={webhookInput}
            onChange={(e) => setWebhookInput(e.target.value)}
            className="flex-1 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 hover:border-sky-400 focus:outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            disabled={savingWebhook}
            className="text-xs font-semibold px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white shrink-0 disabled:opacity-60"
          >
            {savingWebhook ? "Saving..." : "Save"}
          </button>
        </div>
      </form>

      {webhookStatus && (
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 rounded-xl px-4 py-2.5">
          <span className="apie-live-dot" />
          {webhookStatus}
        </div>
      )}
    </div>
  );
}
