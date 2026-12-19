"use client";

import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from "react";
import {
  Route,
  Bug,
  Sparkles,
  Loader2,
  CheckCircle2,
  XCircle,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Copy,
  Check,
  X,
  SlidersHorizontal,
  Terminal,
  Clock,
} from "lucide-react";
import {
  EndpointMetric,
  ErrorGroup,
  RequestLog,
  AiExplanation,
  explainErrorGroup,
} from "@/lib/api";
import { CustomSelect } from "@/components/CustomSelect";

interface EndpointsScreenProps {
  projectId: string;
  endpoints: EndpointMetric[];
  errorGroups: ErrorGroup[];
  recentLogs: RequestLog[];
  methodFilter: string;
  statusFilter: string;
  onMethodFilterChange: (m: string) => void;
  onStatusFilterChange: (s: string) => void;
  isLive?: boolean;
  onToggleLive?: () => void;
}

const METHOD_STYLES: Record<string, string> = {
  GET: "bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30",
  POST: "bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-500/30",
  PUT: "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30",
  PATCH:
    "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30",
  DELETE:
    "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30",
};

const TH =
  "font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300";

const METHODS = ["ALL", "GET", "POST", "PUT", "DELETE"] as const;

export const EndpointsScreen = React.memo(function EndpointsScreen({
  projectId,
  endpoints,
  errorGroups,
  recentLogs,
  methodFilter,
  statusFilter,
  onMethodFilterChange,
  onStatusFilterChange,
  isLive = false,
  onToggleLive,
}: EndpointsScreenProps) {
  const [loadingFingerprint, setLoadingFingerprint] = useState<string | null>(
    null,
  );
  const [explanations, setExplanations] = useState<
    Record<string, AiExplanation>
  >({});

  const [showFilters, setShowFilters] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRoute, setSelectedRoute] = useState<string>("ALL");
  const [minLatency, setMinLatency] = useState<number>(0);
  const [inspectedLog, setInspectedLog] = useState<RequestLog | null>(null);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setInspectedLog(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleExplainError = useCallback(
    async (fingerprint: string) => {
      if (explanations[fingerprint] || loadingFingerprint === fingerprint) {
        return;
      }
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
        setLoadingFingerprint((prev) => (prev === fingerprint ? null : prev));
      }
    },
    [explanations, loadingFingerprint, projectId],
  );

  const uniqueRoutes = useMemo(
    () => Array.from(new Set(endpoints.map((ep) => ep.normalizedRoute))),
    [endpoints],
  );

  const routeSelectOptions = useMemo(
    () => [
      { value: "ALL", label: `All routes (${uniqueRoutes.length})` },
      ...uniqueRoutes.map((route) => ({
        value: route,
        label: route,
      })),
    ],
    [uniqueRoutes],
  );

  const statusCounts = useMemo(() => {
    let ok = 0;
    let warn = 0;
    let err = 0;
    for (const log of recentLogs) {
      if (log.statusCode >= 500) err++;
      else if (log.statusCode >= 400) warn++;
      else ok++;
    }
    return { ok, warn, err };
  }, [recentLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recentLogs.filter((log) => {
      if (selectedRoute !== "ALL" && log.normalizedRoute !== selectedRoute) {
        return false;
      }
      if (minLatency > 0 && log.responseTime < minLatency) {
        return false;
      }
      if (q) {
        const haystack =
          `${log.method} ${log.rawPath} ${log.normalizedRoute} ${log.release} ${log.statusCode}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [recentLogs, selectedRoute, minLatency, searchQuery]);

  const histogramBuckets = useMemo(() => {
    const bucketCount = 24;
    if (filteredLogs.length === 0) {
      return Array.from({ length: bucketCount }, () => ({
        ok: 0,
        warn: 0,
        err: 0,
        total: 0,
        label: "",
      }));
    }

    const chronological = [...filteredLogs].reverse();
    const chunkSize = Math.max(
      1,
      Math.ceil(chronological.length / bucketCount),
    );
    const buckets: {
      ok: number;
      warn: number;
      err: number;
      total: number;
      label: string;
    }[] = [];

    for (let i = 0; i < bucketCount; i++) {
      const slice = chronological.slice(i * chunkSize, (i + 1) * chunkSize);
      let ok = 0;
      let warn = 0;
      let err = 0;
      for (const item of slice) {
        if (item.statusCode >= 500) err++;
        else if (item.statusCode >= 400) warn++;
        else ok++;
      }
      const firstTs = slice[0]?.timestamp
        ? new Date(slice[0].timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        : "";
      buckets.push({ ok, warn, err, total: slice.length, label: firstTs });
    }
    return buckets;
  }, [filteredLogs]);

  const maxBucketTotal = useMemo(
    () => Math.max(...histogramBuckets.map((b) => b.total), 1),
    [histogramBuckets],
  );
  const maxP95 = useMemo(
    () => Math.max(...endpoints.map((e) => e.p95), 1),
    [endpoints],
  );

  const buildCurlCommand = useCallback(
    (log: RequestLog) =>
      `curl -i -X ${log.method} "http://localhost:3001${log.rawPath}" \\\n  -H "Content-Type: application/json" \\\n  -H "x-release: ${log.release}"`,
    [],
  );

  const handleCopyCurl = useCallback(
    (log: RequestLog) => {
      navigator.clipboard?.writeText(buildCurlCommand(log));
      setCopiedCurl(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedCurl(false);
        copyTimerRef.current = null;
      }, 1800);
    },
    [buildCurlCommand],
  );

  const resetAllFilters = useCallback(() => {
    onMethodFilterChange("ALL");
    onStatusFilterChange("ALL");
    setSelectedRoute("ALL");
    setMinLatency(0);
    setSearchQuery("");
  }, [onMethodFilterChange, onStatusFilterChange]);

  const hasActiveFilters =
    methodFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    selectedRoute !== "ALL" ||
    minLatency > 0 ||
    searchQuery.trim() !== "";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        <div className="lg:col-span-7 apie-card overflow-hidden min-w-0">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 pr-11 sm:pr-12">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-200/60 dark:border-sky-500/30 flex items-center justify-center shrink-0">
                <Route className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  Normalized Endpoints
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  Click a route to filter • IDs collapsed to{" "}
                  <code className="text-slate-800 dark:text-slate-200">
                    :id
                  </code>
                </p>
              </div>
            </div>
            <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full shrink-0">
              {endpoints.length} routes
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60">
                  <th className={`py-3 px-4 sm:px-5 ${TH}`}>Endpoint</th>
                  <th className={`py-3 px-3 text-right ${TH}`}>Reqs</th>
                  <th className={`py-3 px-3 text-right ${TH}`}>P50</th>
                  <th className={`py-3 px-3 text-right ${TH}`}>P95 / Tail</th>
                  <th className={`py-3 px-4 sm:px-5 text-right ${TH}`}>
                    Error %
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80 text-sm">
                {endpoints.map((ep) => {
                  const isSelected = selectedRoute === ep.normalizedRoute;
                  const p50Share =
                    ep.p95 > 0 ? Math.min(100, (ep.p50 / ep.p95) * 100) : 50;

                  return (
                    <tr
                      key={`${ep.method}-${ep.normalizedRoute}`}
                      onClick={() =>
                        setSelectedRoute(
                          isSelected ? "ALL" : ep.normalizedRoute,
                        )
                      }
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-sky-50/90 dark:bg-sky-500/15"
                          : "hover:bg-sky-50/40 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <td className="py-3 px-4 sm:px-5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${
                              METHOD_STYLES[ep.method] ||
                              "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                            }`}
                          >
                            {ep.method}
                          </span>
                          <span className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100 truncate max-w-[14rem] sm:max-w-none">
                            {ep.normalizedRoute}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs text-slate-700 dark:text-slate-300">
                        {ep.totalRequests}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {ep.p50}ms
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center justify-end gap-2.5">
                          <div
                            title={`P50: ${ep.p50}ms | Tail delta: ${Math.max(0, ep.p95 - ep.p50)}ms`}
                            className="hidden sm:flex w-16 h-2 rounded-sm bg-slate-200/80 dark:bg-slate-800 overflow-hidden shrink-0"
                          >
                            <div
                              style={{ width: `${p50Share}%` }}
                              className="h-full bg-apie-cyan"
                            />
                            <div
                              style={{
                                width: `${Math.max(0, 100 - p50Share)}%`,
                              }}
                              className="h-full bg-apie-violet"
                            />
                          </div>
                          <span
                            style={{
                              minWidth: maxP95 >= 1000 ? "3.8rem" : "3.2rem",
                            }}
                            className="font-mono text-xs font-semibold text-right text-slate-900 dark:text-slate-100 whitespace-nowrap"
                          >
                            {ep.p95}ms
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 sm:px-5 text-right">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full font-mono text-xs font-semibold ${
                            ep.errorRate > 0
                              ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-500/30"
                              : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/30"
                          }`}
                        >
                          {ep.errorRate}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {endpoints.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 text-center text-sm text-slate-600 dark:text-slate-300"
                    >
                      No endpoint telemetry recorded for this filter yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 apie-card p-4 sm:p-6 flex flex-col min-w-0">
          <div className="flex items-center justify-between gap-3 mb-4 pr-6">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-200/60 dark:border-rose-500/30 flex items-center justify-center shrink-0">
                <Bug className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  Fingerprinted Error Groups
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  Identical stack traces grouped by hash
                </p>
              </div>
            </div>
            <span className="font-mono text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 px-2.5 py-1 rounded-full shrink-0">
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
                  className="rounded-xl border border-rose-200/90 dark:border-rose-500/35 bg-rose-50/40 dark:bg-rose-500/10 p-3.5 sm:p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 font-semibold">
                          #{group.fingerprint}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-100 break-all">
                          {group.method} {group.normalizedRoute}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-rose-950 dark:text-rose-200 mt-1.5 break-words">
                        {group.errorMessage}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-rose-100 dark:bg-rose-500/25 text-rose-800 dark:text-rose-200">
                      {group.count}x
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-slate-600 dark:text-slate-300">
                      Seen in:
                    </span>
                    {group.releases.map((rel) => (
                      <span
                        key={rel}
                        className="text-[11px] font-mono px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        {rel}
                      </span>
                    ))}
                  </div>

                  {!aiData ? (
                    <button
                      type="button"
                      onClick={() => handleExplainError(group.fingerprint)}
                      disabled={isLoading}
                      className="apie-btn w-full inline-flex items-center justify-center gap-2 text-xs font-semibold py-2 px-3.5 rounded-xl disabled:opacity-60"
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
                    <div className="bg-white dark:bg-slate-900/95 rounded-xl border border-violet-200/90 dark:border-violet-500/35 p-3.5 space-y-2.5 shadow-sm">
                      <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        AI root-cause diagnosis
                      </div>
                      <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                        {aiData.rootCause}
                      </p>
                      <div className="space-y-1 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                        <span className="font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-[0.1em]">
                          Recommended fixes
                        </span>
                        <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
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
              <div className="h-40 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 flex flex-col items-center justify-center text-center p-4">
                <CheckCircle2 className="w-6 h-6 text-emerald-500 mb-1.5" />
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Zero error groups
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  No 5xx failures captured in this release
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="apie-card overflow-visible">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {showFilters && (
            <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/45 p-4 space-y-5 rounded-t-2xl lg:rounded-tr-none lg:rounded-l-2xl min-w-0">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-sky-500" />
                  Filters
                </span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="font-mono text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    Reset all
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <div className="apie-label">Level</div>
                <div className="grid grid-cols-3 lg:grid-cols-1 gap-1.5 lg:gap-1">
                  {[
                    {
                      key: "2xx",
                      label: "Success",
                      code: "2xx",
                      dot: "bg-emerald-500",
                      count: statusCounts.ok,
                    },
                    {
                      key: "4xx",
                      label: "Warning",
                      code: "4xx",
                      dot: "bg-amber-500",
                      count: statusCounts.warn,
                    },
                    {
                      key: "5xx",
                      label: "Error",
                      code: "5xx",
                      dot: "bg-rose-500",
                      count: statusCounts.err,
                    },
                  ].map((lvl) => {
                    const active = statusFilter === lvl.key;
                    return (
                      <button
                        key={lvl.key}
                        type="button"
                        onClick={() =>
                          onStatusFilterChange(active ? "ALL" : lvl.key)
                        }
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs border transition-colors ${
                          active
                            ? "bg-white dark:bg-slate-800 border-violet-300 dark:border-violet-500/50 text-slate-900 dark:text-slate-100 font-semibold shadow-2xs"
                            : "border-transparent hover:bg-white/80 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        <span className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-xs shrink-0 ${lvl.dot}`}
                          />
                          <span className="hidden sm:inline truncate">
                            {lvl.label}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            {lvl.code}
                          </span>
                        </span>
                        <span className="font-mono text-[11px] font-medium text-slate-600 dark:text-slate-300 shrink-0">
                          {lvl.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <div className="apie-label">Method</div>
                <div className="flex flex-wrap gap-1.5">
                  {METHODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onMethodFilterChange(m)}
                      className={`font-mono text-[11px] px-2 py-1 rounded-md border ${
                        methodFilter === m
                          ? "bg-sky-50 dark:bg-sky-500/20 border-sky-300 dark:border-sky-500/50 text-sky-700 dark:text-sky-300 font-semibold"
                          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="apie-label">Latency</span>
                  <span className="font-mono text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                    {minLatency === 0 ? "Any" : `≥ ${minLatency}ms`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={500}
                  step={25}
                  value={minLatency}
                  onChange={(e) => setMinLatency(Number(e.target.value))}
                  className="w-full accent-violet-500 cursor-pointer"
                />
                <div className="flex justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  <span>0ms</span>
                  <span>250ms</span>
                  <span>500ms+</span>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <div className="apie-label">Pathname</div>
                <CustomSelect
                  value={selectedRoute}
                  onChange={setSelectedRoute}
                  options={routeSelectOptions}
                  className="w-full"
                  buttonClassName="font-mono"
                />
              </div>
            </aside>
          )}

          <div
            className={`${
              showFilters ? "lg:col-span-9" : "lg:col-span-12"
            } flex flex-col min-w-0`}
          >
            <div className="p-3.5 sm:p-4 border-b border-slate-200/80 dark:border-slate-800 space-y-3">
              <div className="relative flex items-center pr-8 sm:pr-9">
                <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search requests by path, status, method, or release..."
                  className="w-full text-xs font-mono bg-slate-50/90 dark:bg-slate-900/85 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-3 sm:pr-14 py-2.5 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400"
                />
                <kbd className="hidden sm:inline-block absolute right-12 font-mono text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                  ⌘K
                </kbd>
              </div>

              <div className="flex items-center justify-between gap-2 sm:gap-3 flex-wrap">
                <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setShowFilters((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-400"
                  >
                    {showFilters ? (
                      <>
                        <PanelLeftClose className="w-3.5 h-3.5 text-slate-500" />
                        Hide Controls
                      </>
                    ) : (
                      <>
                        <PanelLeftOpen className="w-3.5 h-3.5 text-sky-500" />
                        Show Controls
                      </>
                    )}
                  </button>
                  <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
                    {filteredLogs.length} of {recentLogs.length} row(s)
                  </span>
                </div>

                {onToggleLive && (
                  <button
                    type="button"
                    onClick={onToggleLive}
                    className={`inline-flex items-center gap-1.5 font-mono text-xs font-semibold px-3 py-1 rounded-lg border transition-colors ${
                      isLive
                        ? "bg-sky-50 dark:bg-sky-500/20 border-sky-300 dark:border-sky-500/50 text-sky-700 dark:text-sky-300"
                        : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <Radio
                      className={`w-3.5 h-3.5 ${
                        isLive ? "text-sky-500 animate-pulse" : "text-slate-500"
                      }`}
                    />
                    Live
                  </button>
                )}
              </div>

              <div className="pt-2">
                <div className="h-14 sm:h-16 flex items-end gap-0.5 sm:gap-1 px-0.5 sm:px-1">
                  {histogramBuckets.map((bucket, i) => {
                    const totalHeightPct =
                      bucket.total === 0
                        ? 6
                        : Math.max(14, (bucket.total / maxBucketTotal) * 100);
                    const errPct =
                      bucket.total > 0 ? (bucket.err / bucket.total) * 100 : 0;
                    const warnPct =
                      bucket.total > 0 ? (bucket.warn / bucket.total) * 100 : 0;
                    const okPct = Math.max(0, 100 - errPct - warnPct);

                    return (
                      <div
                        key={i}
                        title={
                          bucket.total > 0
                            ? `${bucket.label} — ${bucket.total} reqs (${bucket.ok} ok, ${bucket.warn} warn, ${bucket.err} err)`
                            : "No traffic"
                        }
                        className="flex-1 h-full flex flex-col justify-end group cursor-pointer"
                      >
                        <div
                          style={{ height: `${totalHeightPct}%` }}
                          className="w-full rounded-t-xs overflow-hidden flex flex-col justify-end transition-all duration-300 group-hover:opacity-85"
                        >
                          {bucket.total === 0 ? (
                            <div className="w-full h-full bg-slate-200/70 dark:bg-slate-800/80" />
                          ) : (
                            <>
                              {bucket.err > 0 && (
                                <div
                                  style={{ height: `${errPct}%` }}
                                  className="w-full bg-rose-500"
                                />
                              )}
                              {bucket.warn > 0 && (
                                <div
                                  style={{ height: `${warnPct}%` }}
                                  className="w-full bg-amber-400"
                                />
                              )}
                              {bucket.ok > 0 && (
                                <div
                                  style={{ height: `${okPct}%` }}
                                  className="w-full bg-apie-cyan"
                                />
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between gap-2 mt-1.5 pt-1 border-t border-slate-200/80 dark:border-slate-800 font-mono text-[10px] text-slate-600 dark:text-slate-300">
                  <span>Older</span>
                  <span className="hidden sm:inline">
                    Click any row below to inspect &amp; copy cURL
                  </span>
                  <span>Latest</span>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60">
                    <th className={`py-2.5 px-4 ${TH}`}>Status</th>
                    <th className={`py-2.5 px-3 ${TH}`}>Method</th>
                    <th className={`py-2.5 px-3 ${TH}`}>Pathname</th>
                    <th className={`py-2.5 px-3 ${TH}`}>Release</th>
                    <th className={`py-2.5 px-4 text-right ${TH}`}>Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80 text-xs">
                  {filteredLogs.map((log) => {
                    const isErr = log.statusCode >= 500;
                    const isWarn =
                      log.statusCode >= 400 && log.statusCode < 500;
                    const latencyShare = Math.min(
                      100,
                      Math.max(
                        8,
                        (log.responseTime / Math.max(maxP95, 250)) * 100,
                      ),
                    );

                    return (
                      <tr
                        key={log._id}
                        onClick={() => setInspectedLog(log)}
                        className="cursor-pointer hover:bg-sky-50/50 dark:hover:bg-slate-800/60 transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 font-mono font-semibold px-2 py-0.5 rounded-md ${
                              isErr
                                ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                : isWarn
                                  ? "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                  : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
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
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-800 dark:text-slate-100">
                          {log.method}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-800 dark:text-slate-200">
                          <span
                            className="inline-block max-w-[14rem] sm:max-w-[18rem] truncate align-bottom"
                            title={log.rawPath}
                          >
                            {log.rawPath}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                            {log.release}
                          </span>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center justify-end gap-2.5">
                            <div className="hidden sm:block w-14 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden shrink-0">
                              <div
                                style={{ width: `${latencyShare}%` }}
                                className={`h-full rounded-full ${
                                  isErr
                                    ? "bg-rose-500"
                                    : log.responseTime > 200
                                      ? "bg-amber-400"
                                      : "bg-apie-cyan"
                                }`}
                              />
                            </div>
                            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 w-16 text-right whitespace-nowrap">
                              {log.responseTime} ms
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredLogs.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-10 text-center text-sm text-slate-600 dark:text-slate-300"
                      >
                        No requests match the active filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {inspectedLog && (
        <div
          onClick={() => setInspectedLog(null)}
          className="fixed inset-0 z-50 bg-slate-900/40 dark:bg-black/65 backdrop-blur-xs flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white dark:bg-apie-panel border-l border-slate-200 dark:border-slate-800 h-full p-4 sm:p-6 overflow-y-auto shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="apie-label">Request Trace Inspector</span>
                <h3 className="font-mono text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 mt-1 break-all">
                  {inspectedLog.method} {inspectedLog.rawPath}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedLog(null)}
                aria-label="Close trace inspector"
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-3">
                <span className="apie-label block">Status</span>
                <span
                  className={`font-mono text-sm font-bold mt-1 inline-block ${
                    inspectedLog.statusCode >= 500
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  HTTP {inspectedLog.statusCode}
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-3">
                <span className="apie-label block">Latency</span>
                <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 mt-1 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-sky-500" />
                  {inspectedLog.responseTime} ms
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-3">
                <span className="apie-label block">Normalized Route</span>
                <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1 block break-all">
                  {inspectedLog.normalizedRoute}
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-3">
                <span className="apie-label block">Release Tag</span>
                <span className="font-mono text-xs font-semibold text-violet-700 dark:text-violet-300 mt-1 block">
                  {inspectedLog.release}
                </span>
              </div>
            </div>

            {inspectedLog.errorMessage && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50/80 dark:bg-rose-500/10 p-3.5 space-y-1">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                  Captured Exception
                </span>
                <p className="font-mono text-xs text-rose-950 dark:text-rose-200 break-words">
                  {inspectedLog.errorMessage}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-sky-500" />
                  Reproduce Locally (cURL)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyCurl(inspectedLog)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30"
                >
                  {copiedCurl ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copied cURL
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy as cURL
                    </>
                  )}
                </button>
              </div>
              <pre className="text-[11px] leading-relaxed font-mono bg-slate-900 text-slate-100 rounded-xl p-3.5 overflow-x-auto border border-slate-800">
                {buildCurlCommand(inspectedLog)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
