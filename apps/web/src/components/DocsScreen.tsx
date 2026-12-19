"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { SOCIAL_LINKS } from "@/components/OverviewScreen";
import {
  BookOpen,
  ShieldCheck,
  Route,
  Bug,
  GitCompare,
  Bell,
  Copy,
  Check,
  Terminal,
  Users,
  Crown,
  Clock,
  Lock,
  ExternalLink,
} from "lucide-react";

interface DocsScreenProps {
  keyPrefix?: string;
}

const SDK_OPTIONS = [
  {
    option: "apiKey",
    type: "string (required)",
    defaultVal: "—",
    desc: "Service API key from the header (+) button. Stored only as a SHA-256 hash.",
  },
  {
    option: "release",
    type: "string",
    defaultVal: "GIT_SHA || 'unknown'",
    desc: "Git SHA or version tag (e.g. v1.0.1) to group metrics per deploy.",
  },
  {
    option: "apiUrl",
    type: "string",
    defaultVal: ".../api/v1/telemetry",
    desc: "Ingestion endpoint of your APie server.",
  },
  {
    option: "flushIntervalMs",
    type: "number",
    defaultVal: "2000",
    desc: "Background interval (ms) to flush buffered events.",
  },
  {
    option: "maxBatchSize",
    type: "number",
    defaultVal: "50",
    desc: "Max buffered events before an immediate flush.",
  },
  {
    option: "ignoreRoutes",
    type: "string[]",
    defaultVal: '["/health", "/favicon.ico"]',
    desc: "Paths excluded from telemetry capture.",
  },
];

const WORKSPACE_MODES = [
  {
    badge: "NO LOGIN",
    badgeClass:
      "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30",
    title: "Guest Sandbox",
    icon: <Clock className="w-4 h-4 text-amber-500 shrink-0" />,
    desc: "Browser-isolated testing via local guestToken. Auto-expires in 24h and migrates if you sign up.",
  },
  {
    badge: "VERIFIED EMAIL",
    badgeClass:
      "bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30",
    title: "Personal Cloud",
    icon: <Lock className="w-4 h-4 text-sky-500 shrink-0" />,
    desc: "Permanent MongoDB storage locked to your 6-digit OTP verified account.",
  },
  {
    badge: "REAL-TIME",
    badgeClass:
      "bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-500/30",
    title: "Team Workspaces",
    icon: <Users className="w-4 h-4 text-violet-500 shrink-0" />,
    desc: "Share via ?invite= links with Leader/Member RBAC and 4s automatic sync.",
  },
];

const RBAC_ROWS = [
  {
    action: "View Overview, Endpoints, Logs & AI Diagnosis",
    leader: true,
    member: true,
  },
  {
    action: "Compare releases & create team services",
    leader: true,
    member: true,
  },
  {
    action: "Configure Discord / Slack regression webhook",
    leader: true,
    member: false,
  },
  {
    action: "Delete services, members, or the Team workspace",
    leader: true,
    member: false,
  },
  {
    action: "Voluntarily leave the Team workspace",
    leader: false,
    member: true,
  },
];

export const DocsScreen = React.memo(function DocsScreen({
  keyPrefix,
}: DocsScreenProps) {
  const [copiedBlock, setCopiedBlock] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const copyCode = useCallback((id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedBlock(id);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setCopiedBlock(null);
      timerRef.current = null;
    }, 1800);
  }, []);

  const installCmd = `npm install apie-node`;

  const integrationCode = `import express from "express";
import { apieMiddleware, apieErrorHandler } from "apie-node";

const app = express();
app.use(express.json());

app.use(
  apieMiddleware({
    apiKey: process.env.APIE_KEY, // ${keyPrefix || "apie_live_..."}
    release: process.env.GIT_SHA || "v1.0.0",
    apiUrl: "https://apie-v0oo.onrender.com/api/v1/telemetry",
    flushIntervalMs: 2000,
  })
);

app.get("/api/orders/:id", (req, res) => {
  res.json({ orderId: req.params.id });
});

app.use(apieErrorHandler);
app.listen(5000);`;

  const ciCompareCmd = `curl -X GET "https://apie-v0oo.onrender.com/api/v1/projects/<PROJECT_ID>/compare?baseline=v1.0.0&target=v1.0.1&notify=true" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>"`;

  return (
    <div className="space-y-6 pb-8">
      <footer className="rounded-xl bg-white/95 dark:bg-apie-panel/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-700/80 px-3 sm:px-4 py-2 shadow-sm flex flex-row items-center justify-between gap-2 text-[11px]">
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

      <div className="apie-card p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl min-w-0">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] sm:text-xs font-semibold px-3 py-1 rounded-full bg-apie-soft dark:bg-apie-soft-dark text-violet-700 dark:text-violet-300 border border-violet-200/80 dark:border-violet-500/30">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              DOCUMENTATION
            </div>
            <h1 className="text-[15px] sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight whitespace-nowrap">
              API observability that&apos;s{" "}
              <span className="apie-gradient-text">easy</span> as pie.
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Attach one Express middleware to track P95 latency, normalize
              dynamic routes, group 5xx crashes with AI, compare deploys, and
              send Discord/Slack alerts.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0 w-full sm:w-auto">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4">
              <div className="apie-label">SDK Overhead</div>
              <div className="apie-metric text-lg sm:text-xl text-sky-600 dark:text-sky-400 mt-1">
                ~0.002 ms
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4">
              <div className="apie-label">Team Sync</div>
              <div className="apie-metric text-lg sm:text-xl text-violet-600 dark:text-violet-400 mt-1">
                Live 4s
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        <div className="lg:col-span-6 apie-card p-5 sm:p-6 space-y-4 min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-500/30 flex items-center justify-center shrink-0">
              <Terminal className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Express Quickstart
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Create a service key with <strong>+</strong> in the header
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="apie-label">1. Install</span>
              <button
                type="button"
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
            <pre className="text-xs font-mono bg-slate-900 text-slate-100 rounded-xl px-3.5 py-2.5 border border-slate-800 overflow-x-auto">
              {installCmd}
            </pre>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="apie-label">2. Register Middleware</span>
              <button
                type="button"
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
            <pre className="text-[11px] leading-relaxed font-mono bg-slate-900 text-slate-100 rounded-xl p-3.5 sm:p-4 border border-slate-800 overflow-x-auto">
              {integrationCode}
            </pre>
          </div>
        </div>

        <div className="lg:col-span-6 apie-card p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-500/30 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  SDK Options
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Passed to <code>apieMiddleware(options)</code>
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full min-w-[420px] text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Option
                    </th>
                    <th className="py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Default
                    </th>
                    <th className="py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Purpose
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {SDK_OPTIONS.map((row) => (
                    <tr
                      key={row.option}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-2 px-3 font-mono font-semibold text-sky-700 dark:text-sky-300 align-top whitespace-nowrap">
                        {row.option}
                        <span className="block text-[10px] font-normal text-slate-500 dark:text-slate-400">
                          {row.type}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 align-top whitespace-nowrap">
                        {row.defaultVal}
                      </td>
                      <td className="py-2 px-3 text-slate-700 dark:text-slate-200 align-top leading-relaxed">
                        {row.desc}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl bg-sky-50/80 dark:bg-sky-500/10 border border-sky-200/80 dark:border-sky-500/30 p-3 text-xs text-slate-700 dark:text-slate-200">
            <strong className="font-semibold text-sky-800 dark:text-sky-300">
              Security:
            </strong>{" "}
            Raw API keys are never stored—only their SHA-256 hash is kept in
            MongoDB.
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {WORKSPACE_MODES.map((mode) => (
          <div key={mode.title} className="apie-card p-5 space-y-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2 pr-6">
              <span
                className={`font-mono text-[10px] font-semibold px-2 py-0.5 rounded-full border ${mode.badgeClass}`}
              >
                {mode.badge}
              </span>
              {mode.icon}
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {mode.title}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {mode.desc}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        <div className="lg:col-span-7 apie-card p-5 sm:p-6 space-y-4 min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center shrink-0">
              <Crown className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Team Permissions (RBAC)
            </h2>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[360px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Action
                  </th>
                  <th className="py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-amber-700 dark:text-amber-300 text-center">
                    Leader
                  </th>
                  <th className="py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300 text-center">
                    Member
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {RBAC_ROWS.map((row) => (
                  <tr
                    key={row.action}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-2 px-3 text-slate-700 dark:text-slate-200">
                      {row.action}
                    </td>
                    <td className="py-2 px-3 text-center">
                      {row.leader ? (
                        <Check className="w-4 h-4 text-emerald-500 mx-auto" />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-center">
                      {row.member ? (
                        <Check className="w-4 h-4 text-emerald-500 mx-auto" />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 apie-card p-5 sm:p-6 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2 pr-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                CI/CD Webhook Trigger
              </h2>
            </div>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Save a Discord or Slack webhook URL in{" "}
            <strong>Deploy Comparison</strong> (Team Leader only), then trigger
            alerts from your pipeline with <code>notify=true</code>.
          </p>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="apie-label">cURL Example</span>
              <button
                type="button"
                onClick={() => copyCode("ci", ciCompareCmd)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline"
              >
                {copiedBlock === "ci" ? (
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
            <pre className="text-[11px] font-mono bg-slate-900 text-slate-100 rounded-xl p-3.5 border border-slate-800 overflow-x-auto">
              {ciCompareCmd}
            </pre>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            icon: <Route className="w-4 h-4" />,
            tone: "bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400",
            title: "Route Normalization",
            desc: "Collapses numeric IDs, ObjectIds, and UUIDs into :id automatically.",
          },
          {
            icon: <Bug className="w-4 h-4" />,
            tone: "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400",
            title: "AI Error Grouping",
            desc: "Hashes 5xx stack frames into groups with one-click AI root-cause diagnosis.",
          },
          {
            icon: <GitCompare className="w-4 h-4" />,
            tone: "bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400",
            title: "Regression Rules",
            desc: "Flags routes if P95 jumps >50% (+50ms), 5xx rises >5%, or new routes fail >10%.",
          },
          {
            icon: <Bell className="w-4 h-4" />,
            tone: "bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400",
            title: "Channel Alerts",
            desc: "Posts degraded endpoints and latency deltas straight to Discord or Slack.",
          },
        ].map((card) => (
          <div key={card.title} className="apie-card p-5 space-y-2 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${card.tone}`}
            >
              {card.icon}
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {card.title}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {card.desc}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
});
