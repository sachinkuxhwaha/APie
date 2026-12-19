"use client";

import React, {
  useState,
  useMemo,
  useCallback,
  useRef,
  useEffect,
} from "react";
import {
  Activity,
  AlertTriangle,
  Clock,
  GitCommit,
  Copy,
  Check,
  Terminal,
  Sparkles,
  Gauge,
  ExternalLink,
} from "lucide-react";
import { OverviewMetrics } from "@/lib/api";

interface OverviewScreenProps {
  overview: OverviewMetrics;
  releases: string[];
  selectedRelease: string;
  keyPrefix?: string;
}

const KpiCard = React.memo(function KpiCard({
  label,
  icon,
  iconTone,
  children,
  footer,
}: {
  label: string;
  icon: React.ReactNode;
  iconTone: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="apie-card p-4 sm:p-5 min-w-0">
      <div className="flex items-center gap-2.5 mb-3 pr-6">
        <div
          className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${iconTone}`}
        >
          {icon}
        </div>
        <span className="apie-label truncate">{label}</span>
      </div>
      {children}
      <div className="text-xs text-slate-600 dark:text-slate-300 mt-2 min-w-0">
        {footer}
      </div>
    </div>
  );
});

export const SOCIAL_LINKS = [
  {
    name: "GitHub",
    href: "https://github.com/sachinkuxhwaha",
    icon: (
      <svg
        className="w-3.5 h-3.5"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
      </svg>
    ),
  },
  {
    name: "X",
    href: "https://x.com/sachinkuxhwaha",
    icon: (
      <svg
        className="w-3.5 h-3.5"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    name: "LinkedIn",
    href: "https://linkedin.com/in/sachinkuxhwaha",
    icon: (
      <svg
        className="w-3.5 h-3.5"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
      </svg>
    ),
  },
  {
    name: "Instagram",
    href: "https://instagram.com/sachinkuxhwaha",
    icon: (
      <svg
        className="w-3.5 h-3.5"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
      </svg>
    ),
  },
];

export const OverviewScreen = React.memo(function OverviewScreen({
  overview,
  releases,
  selectedRelease,
  keyPrefix,
}: OverviewScreenProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const sdkSnippet = useMemo(
    () => `import express from "express";
import { apieMiddleware, apieErrorHandler } from "apie-node";

const app = express();
app.use(apieMiddleware({
  apiKey: process.env.APIE_KEY, // ${keyPrefix || "apie_..."}
  release: process.env.GIT_SHA || "v1.0.1",
  apiUrl: "https://apie-v0oo.onrender.com/api/v1/telemetry",
}));

// ... your routes ...
app.use(apieErrorHandler);`,
    [keyPrefix],
  );

  const handleCopy = useCallback(() => {
    navigator.clipboard?.writeText(sdkSnippet);
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 1800);
  }, [sdkSnippet]);

  const maxLatency = Math.max(overview.latency.p99, 100);
  const percentileRows = useMemo(
    () => [
      {
        label: "P50 (Median)",
        desc: "Typical user experience",
        value: overview.latency.p50,
        barColor: "bg-apie-cyan",
        badgeBg:
          "bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30",
      },
      {
        label: "P95 (Tail)",
        desc: "Slowest 5% of traffic",
        value: overview.latency.p95,
        barColor: "bg-apie-violet",
        badgeBg:
          "bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-500/30",
      },
      {
        label: "P99 (Worst)",
        desc: "Outlier spikes & cold starts",
        value: overview.latency.p99,
        barColor: "bg-apie-coral",
        badgeBg:
          "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30",
      },
    ],
    [overview.latency.p50, overview.latency.p95, overview.latency.p99],
  );

  const errorHigh = overview.errorRate > 5;
  const healthScore = useMemo(() => {
    if (overview.totalRequests === 0) return 100;
    const latencyPenalty = Math.max(
      0,
      Math.round((overview.latency.p95 - 150) / 10),
    );
    const errorPenalty = Math.round(overview.errorRate * 4);
    return Math.max(0, Math.min(100, 100 - latencyPenalty - errorPenalty));
  }, [overview.totalRequests, overview.latency.p95, overview.errorRate]);

  return (
    <div className="space-y-6 pb-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Requests"
          icon={<Activity className="w-4 h-4" />}
          iconTone="bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-200/60 dark:border-sky-500/30"
          footer={
            <span className="truncate block">
              Scope:{" "}
              <span className="font-mono font-medium text-slate-800 dark:text-slate-100">
                {selectedRelease === "all" ? "All releases" : selectedRelease}
              </span>
            </span>
          }
        >
          <div className="apie-metric text-2xl sm:text-3xl text-slate-900 dark:text-slate-50">
            {overview.totalRequests.toLocaleString()}
          </div>
        </KpiCard>

        <KpiCard
          label="5xx error rate"
          icon={<AlertTriangle className="w-4 h-4" />}
          iconTone={
            errorHigh
              ? "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-200/60 dark:border-rose-500/30"
              : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-500/30"
          }
          footer={
            errorHigh
              ? "Elevated server failures detected"
              : "Within healthy error budget"
          }
        >
          <div className="flex items-baseline gap-2 flex-wrap">
            <span
              className={`apie-metric text-2xl sm:text-3xl ${
                errorHigh
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-900 dark:text-slate-50"
              }`}
            >
              {overview.errorRate}%
            </span>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              ({overview.errorCount} failed)
            </span>
          </div>
        </KpiCard>

        <KpiCard
          label="P95 latency"
          icon={<Clock className="w-4 h-4" />}
          iconTone="bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-200/60 dark:border-violet-500/30"
          footer="95% of requests finish faster than this"
        >
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="apie-metric text-2xl sm:text-3xl text-slate-900 dark:text-slate-50">
              {overview.latency.p95}
              <span className="text-base font-medium text-slate-600 dark:text-slate-300 ml-0.5">
                ms
              </span>
            </span>
            <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
              avg {overview.latency.avg}ms
            </span>
          </div>
        </KpiCard>

        <KpiCard
          label="Tracked deploys"
          icon={<GitCommit className="w-4 h-4" />}
          iconTone="bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-200/60 dark:border-indigo-500/30"
          footer={
            <div className="flex items-center gap-1.5 flex-wrap overflow-hidden">
              {releases.slice(0, 3).map((rel) => (
                <span
                  key={rel}
                  className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  {rel}
                </span>
              ))}
              {releases.length === 0 && (
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  No release tags yet
                </span>
              )}
            </div>
          }
        >
          <div className="apie-metric text-2xl sm:text-3xl text-slate-900 dark:text-slate-50">
            {releases.length}
          </div>
        </KpiCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        <div className="lg:col-span-7 apie-card p-5 sm:p-6 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5 sm:mb-6 pr-6">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Latency Percentile Distribution
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Tail latency breakdown across normalized endpoints
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <span
                  className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                    healthScore >= 80
                      ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-500/30"
                      : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-500/30"
                  }`}
                >
                  <Gauge className="w-3.5 h-3.5" />
                  Health {healthScore}/100
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] font-medium px-2.5 py-1 rounded-full bg-apie-soft dark:bg-apie-soft-dark text-violet-700 dark:text-violet-300 border border-violet-200/60 dark:border-violet-500/30">
                  <Sparkles className="w-3.5 h-3.5" />
                  ~0.002ms SDK
                </span>
              </div>
            </div>

            <div className="space-y-5">
              {percentileRows.map((row) => {
                const widthPct = Math.min(
                  100,
                  Math.max(6, (row.value / maxLatency) * 100),
                );
                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ${row.badgeBg}`}
                        >
                          {row.label}
                        </span>
                        <span className="text-xs text-slate-600 dark:text-slate-300 hidden sm:inline truncate">
                          {row.desc}
                        </span>
                      </div>
                      <span className="apie-metric text-sm text-slate-900 dark:text-slate-100 shrink-0">
                        {row.value} ms
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${row.barColor}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-between mt-5 pt-2.5 border-t border-dashed border-slate-200 dark:border-slate-800 font-mono text-[10px] text-slate-600 dark:text-slate-300">
            <span>0 ms</span>
            <span>{Math.round(maxLatency / 2)} ms</span>
            <span>{Math.round(maxLatency)} ms</span>
          </div>
        </div>

        <div className="lg:col-span-5 apie-card p-5 sm:p-6 flex flex-col min-w-0">
          <div className="flex items-center justify-between mb-3 pr-6">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-200/60 dark:border-sky-500/30 flex items-center justify-center shrink-0">
                <Terminal className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                Drop-in Express middleware
              </h2>
            </div>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 mb-3">
            Batches telemetry asynchronously and tags every request with your
            release SHA.
          </p>

          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50 dark:bg-apie-dark/90 overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-apie-cyan" />
                <span className="w-2 h-2 rounded-full bg-apie-violet" />
                <span className="w-2 h-2 rounded-full bg-apie-coral" />
                <span className="ml-2 font-mono text-[10px] text-slate-600 dark:text-slate-300">
                  app.js
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-sky-400 text-slate-700 dark:text-slate-200 shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre className="text-[11px] leading-relaxed font-mono text-slate-800 dark:text-slate-200 p-3.5 overflow-x-auto">
              {sdkSnippet}
            </pre>
          </div>
        </div>
      </div>

      <footer className="sticky bottom-3 z-10 rounded-xl bg-white/95 dark:bg-apie-panel/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-700/80 px-3 sm:px-4 py-2 shadow-sm flex flex-row items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1 sm:gap-1.5 text-slate-700 dark:text-sky-100 whitespace-nowrap min-w-0">
          <span>Made by</span>
          <a
            href="https://sachinkuxhwaha.me"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono font-semibold text-sky-600 dark:text-sky-400 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            Sachin Kushwaha
            <ExternalLink className="w-2.5 h-2.5 opacity-80 shrink-0" />
          </a>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="hidden md:inline font-medium text-[11px] text-slate-600 dark:text-sky-100 whitespace-nowrap">
            API observability that&apos;s{" "}
            <span className="font-bold bg-gradient-to-r from-[#FF6B73] via-[#C06CF3] to-[#7C7CF2] dark:from-sky-300 dark:via-cyan-300 dark:to-rose-300 bg-clip-text text-transparent">
              easy
            </span>{" "}
            as pie.
          </span>
          <div className="flex items-center gap-0.5 sm:gap-1.5">
            {(SOCIAL_LINKS || []).map((item) => (
              <a
                key={item.name}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={item.name}
                title={item.name}
                className="p-1.5 rounded-lg text-slate-700 dark:text-sky-200 hover:text-sky-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-sky-500/15 transition-colors"
              >
                {item.icon}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
});
