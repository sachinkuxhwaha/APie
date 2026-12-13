"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  LayoutDashboard,
  Route,
  GitCompare,
  RefreshCw,
  Plus,
  KeyRound,
  Copy,
  Check,
} from "lucide-react";
import { ApieLogo } from "@/components/ApieLogo";
import { OverviewScreen } from "@/components/OverviewScreen";
import { EndpointsScreen } from "@/components/EndpointsScreen";
import { DeployCompareScreen } from "@/components/DeployCompareScreen";
import {
  Project,
  OverviewMetrics,
  EndpointMetric,
  ErrorGroup,
  RequestLog,
  fetchProjects,
  createProject,
  fetchOverview,
  fetchEndpoints,
} from "@/lib/api";

type TabKey = "overview" | "endpoints" | "compare";

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [selectedRelease, setSelectedRelease] = useState<string>("all");
  const [releases, setReleases] = useState<string[]>([]);

  // Screen data states
  const [overview, setOverview] = useState<OverviewMetrics>({
    totalRequests: 0,
    errorCount: 0,
    errorRate: 0,
    latency: { avg: 0, p50: 0, p95: 0, p99: 0 },
  });
  const [endpoints, setEndpoints] = useState<EndpointMetric[]>([]);
  const [errorGroups, setErrorGroups] = useState<ErrorGroup[]>([]);
  const [recentLogs, setRecentLogs] = useState<RequestLog[]>([]);
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [refreshing, setRefreshing] = useState(false);

  // New project modal state
  const [showNewModal, setShowNewModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [createdApiKey, setCreatedApiKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const loadProjects = useCallback(async () => {
    const list = await fetchProjects();
    setProjects(list);
    if (list.length > 0 && !selectedProjectId) {
      setSelectedProjectId(list[0]._id);
    }
  }, [selectedProjectId]);

  const loadDashboardData = useCallback(async () => {
    if (!selectedProjectId) return;
    setRefreshing(true);
    try {
      const [ovRes, epRes] = await Promise.all([
        fetchOverview(selectedProjectId, selectedRelease),
        fetchEndpoints(selectedProjectId, {
          release: selectedRelease,
          method: methodFilter,
          status: statusFilter,
        }),
      ]);

      if (ovRes.overview) setOverview(ovRes.overview);
      if (ovRes.releases) setReleases(ovRes.releases);
      if (epRes.endpoints) setEndpoints(epRes.endpoints);
      if (epRes.errorGroups) setErrorGroups(epRes.errorGroups);
      if (epRes.recentLogs) setRecentLogs(epRes.recentLogs);
    } catch (err) {
      console.error("Dashboard load error:", err);
    } finally {
      setRefreshing(false);
    }
  }, [selectedProjectId, selectedRelease, methodFilter, statusFilter]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    const res = await createProject(newProjectName.trim());
    if (res.project) {
      setCreatedApiKey(res.project.apiKey);
      setNewProjectName("");
      await loadProjects();
      setSelectedProjectId(res.project.id);
    }
  };

  const activeProject = projects.find((p) => p._id === selectedProjectId);

  const navTabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    {
      key: "overview",
      label: "Overview",
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      key: "endpoints",
      label: "Endpoints & Errors",
      icon: <Route className="w-4 h-4" />,
    },
    {
      key: "compare",
      label: "Deploy Comparison",
      icon: <GitCompare className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-5">
            <ApieLogo />

            {/* Project Selector */}
            <div className="flex items-center gap-2">
              <select
                value={selectedProjectId}
                onChange={(e) => {
                  setSelectedProjectId(e.target.value);
                  setSelectedRelease("all");
                }}
                className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700 focus:outline-none focus:border-sky-400"
              >
                {projects.map((proj) => (
                  <option key={proj._id} value={proj._id}>
                    {proj.name} ({proj.keyPrefix})
                  </option>
                ))}
                {projects.length === 0 && (
                  <option value="">No projects yet</option>
                )}
              </select>

              <button
                onClick={() => {
                  setCreatedApiKey(null);
                  setShowNewModal(true);
                }}
                title="Create New Project"
                className="p-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-600 border border-sky-200/70 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Controls: Release Scope + Refresh */}
          <div className="flex items-center gap-2.5">
            {activeTab !== "compare" && (
              <select
                value={selectedRelease}
                onChange={(e) => setSelectedRelease(e.target.value)}
                className="text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700 focus:outline-none focus:border-violet-400"
              >
                <option value="all">Release: All</option>
                {releases.map((rel) => (
                  <option key={rel} value={rel}>
                    Release: {rel}
                  </option>
                ))}
              </select>
            )}

            <button
              onClick={loadDashboardData}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-sky-500" : ""}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 overflow-x-auto pb-2.5 pt-1">
          {navTabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 text-xs font-semibold px-3.5 py-2 rounded-xl transition-all whitespace-nowrap ${
                  active
                    ? "bg-apie-soft text-slate-900 border border-violet-200/80 shadow-xs"
                    : "text-slate-500 hover:text-slate-800 hover:bg-slate-100/70"
                }`}
              >
                <span className={active ? "text-violet-600" : "text-slate-400"}>
                  {tab.icon}
                </span>
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {!selectedProjectId ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-md mx-auto mt-10 shadow-sm">
            <h2 className="text-base font-bold text-slate-800">
              Create your first APie Project
            </h2>
            <p className="text-xs text-slate-500 mt-1.5 mb-5">
              Generate a hashed API key and start monitoring endpoint latencies
              and deploy regressions.
            </p>
            <button
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2.5 rounded-xl text-white bg-apie-gradient shadow-sm"
            >
              <Plus className="w-4 h-4" />
              New Project
            </button>
          </div>
        ) : (
          <>
            {activeTab === "overview" && (
              <OverviewScreen
                overview={overview}
                releases={releases}
                selectedRelease={selectedRelease}
                keyPrefix={activeProject?.keyPrefix}
              />
            )}

            {activeTab === "endpoints" && (
              <EndpointsScreen
                projectId={selectedProjectId}
                endpoints={endpoints}
                errorGroups={errorGroups}
                recentLogs={recentLogs}
                methodFilter={methodFilter}
                statusFilter={statusFilter}
                onMethodFilterChange={setMethodFilter}
                onStatusFilterChange={setStatusFilter}
              />
            )}

            {activeTab === "compare" && (
              <DeployCompareScreen
                projectId={selectedProjectId}
                releases={releases}
                currentWebhookUrl={activeProject?.webhookUrl || null}
                onWebhookUpdated={(url) => {
                  setProjects((prev) =>
                    prev.map((p) =>
                      p._id === selectedProjectId
                        ? { ...p, webhookUrl: url }
                        : p,
                    ),
                  );
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Create Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/25 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <KeyRound className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">
                Create Monitored Service
              </h3>
            </div>

            {!createdApiKey ? (
              <form onSubmit={handleCreateProject} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Service Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Payments API"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-800 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewModal(false)}
                    className="text-xs font-medium px-3.5 py-2 rounded-xl text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="text-xs font-semibold px-4 py-2 rounded-xl text-white bg-apie-gradient"
                  >
                    Generate API Key
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-slate-600">
                  Copy your API key now. For security, APie only stores a
                  SHA-256 hash and cannot show this key again.
                </p>
                <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <code className="text-xs font-mono text-slate-800 break-all">
                    {createdApiKey}
                  </code>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(createdApiKey);
                      setCopiedKey(true);
                    }}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 shrink-0"
                  >
                    {copiedKey ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => setShowNewModal(false)}
                    className="text-xs font-semibold px-4 py-2 rounded-xl bg-slate-800 text-white"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
