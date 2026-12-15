"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  LayoutDashboard,
  Route,
  GitCompare,
  BookOpen,
  RefreshCw,
  Plus,
  Trash2,
  KeyRound,
  Copy,
  Check,
  AlertTriangle,
  FolderKanban,
  Tag,
  Users,
  Shield,
  Sparkles,
} from "lucide-react";
import { ApieLogo } from "@/components/ApieLogo";
import { ThemeToggle } from "@/components/ThemeProvider";
import { CustomSelect } from "@/components/CustomSelect";
import { ProfileMenu } from "@/components/ProfileMenu";
import { OverviewScreen } from "@/components/OverviewScreen";
import { EndpointsScreen } from "@/components/EndpointsScreen";
import { DeployCompareScreen } from "@/components/DeployCompareScreen";
import { DocsScreen } from "@/components/DocsScreen";
import { AuthModal, TeamModal } from "@/components/WorkspaceModals";
import {
  AuthUser,
  TeamWorkspace,
  Project,
  OverviewMetrics,
  EndpointMetric,
  ErrorGroup,
  RequestLog,
  fetchSession,
  setAuthToken,
  deleteMyAccount,
  joinTeamByInvite,
  leaveTeam,
  deleteTeam,
  fetchProjects,
  createProject,
  deleteProject,
  fetchOverview,
  fetchEndpoints,
} from "@/lib/api";

type TabKey = "overview" | "endpoints" | "compare" | "docs";

export default function DashboardPage() {
  // Dual-Mode Identity & Workspace State
  const [user, setUser] = useState<AuthUser | null>(null);
  const [teams, setTeams] = useState<TeamWorkspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] =
    useState<string>("personal");
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(
    null,
  );
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  // Project & Dashboard State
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
  const [isLive, setIsLive] = useState(false);

  // New project modal state
  const [showNewModal, setShowNewModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [createdApiKey, setCreatedApiKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Delete project modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const showToast = useCallback((msg: string) => {
    setBannerNotice(msg);
    setTimeout(() => setBannerNotice(null), 4500);
  }, []);

  const refreshSessionAndWorkspaces = useCallback(
    async (preferredTeamId?: string) => {
      const session = await fetchSession();
      setUser(session.user);
      setTeams(session.teams);
      if (preferredTeamId) {
        setActiveWorkspaceId(preferredTeamId);
      } else if (
        activeWorkspaceId !== "personal" &&
        !session.teams.some((t) => t._id === activeWorkspaceId)
      ) {
        // Fallback to personal workspace if user left or was removed from active team
        setActiveWorkspaceId("personal");
      }
      return session;
    },
    [activeWorkspaceId],
  );

  // Initial load: check session + handle ?invite=inv_... query param
  useEffect(() => {
    const init = async () => {
      const params = new URLSearchParams(window.location.search);
      const inviteFromUrl = params.get("invite");

      const session = await refreshSessionAndWorkspaces();

      if (inviteFromUrl) {
        window.history.replaceState({}, "", window.location.pathname);

        if (session.user) {
          const joined = await joinTeamByInvite(inviteFromUrl);
          if (joined.success && joined.teamId) {
            await refreshSessionAndWorkspaces(joined.teamId);
            showToast(`Joined team "${joined.teamName}"!`);
          } else {
            showToast(joined.error || "Could not join team invite.");
          }
        } else {
          setPendingInviteCode(inviteFromUrl);
          setShowAuthModal(true);
        }
      }
    };

    init();
  }, [refreshSessionAndWorkspaces, showToast]);

  const loadProjects = useCallback(async () => {
    const list = await fetchProjects(user ? activeWorkspaceId : undefined);
    setProjects(list);
    if (list.length > 0) {
      setSelectedProjectId((prev) =>
        list.some((p) => p._id === prev) ? prev : list[0]._id,
      );
    } else {
      setSelectedProjectId("");
    }
  }, [user, activeWorkspaceId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const loadDashboardData = useCallback(
    async (silent = false) => {
      if (!selectedProjectId) return;
      if (!silent) setRefreshing(true);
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
        if (!silent) setRefreshing(false);
      }
    },
    [selectedProjectId, selectedRelease, methodFilter, statusFilter],
  );

  useEffect(() => {
    loadDashboardData(false);
  }, [loadDashboardData]);

  // Real-time Team & Workspace Synchronization (zero manual page refresh needed)
  useEffect(() => {
    if (!user) return;

    const syncWorkspaceState = async () => {
      await refreshSessionAndWorkspaces();
      await loadProjects();
      if (selectedProjectId) {
        await loadDashboardData(true);
      }
    };

    const interval = setInterval(syncWorkspaceState, 4000);
    window.addEventListener("focus", syncWorkspaceState);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", syncWorkspaceState);
    };
  }, [
    user,
    selectedProjectId,
    refreshSessionAndWorkspaces,
    loadProjects,
    loadDashboardData,
  ]);

  // Live auto-refresh every 3 seconds when enabled in Endpoints tab
  useEffect(() => {
    if (!isLive || !selectedProjectId) return;
    const interval = setInterval(() => loadDashboardData(true), 3000);
    return () => clearInterval(interval);
  }, [isLive, selectedProjectId, loadDashboardData]);

  const handleAuthenticated = async (
    authedUser: AuthUser,
    migratedCount: number,
  ) => {
    setUser(authedUser);
    const session = await refreshSessionAndWorkspaces("personal");

    if (pendingInviteCode) {
      const joined = await joinTeamByInvite(pendingInviteCode);
      setPendingInviteCode(null);
      if (joined.success && joined.teamId) {
        await refreshSessionAndWorkspaces(joined.teamId);
        showToast(`Welcome ${authedUser.name}! Joined "${joined.teamName}".`);
        return;
      }
    }

    if (migratedCount > 0) {
      showToast(
        `Verified & signed in as ${authedUser.name} • ${migratedCount} sandbox service(s) moved to your cloud.`,
      );
    } else if (session.user) {
      showToast(`Signed in as ${authedUser.name}`);
    }
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setUser(null);
    setTeams([]);
    setActiveWorkspaceId("personal");
    setSelectedProjectId("");
    showToast("Signed out to local Guest Sandbox mode.");
  };

  const handleDeleteMyProfile = async () => {
    setDeletingAccount(true);
    try {
      const res = await deleteMyAccount();
      if (res.success) {
        setAuthToken(null);
        setUser(null);
        setTeams([]);
        setActiveWorkspaceId("personal");
        setSelectedProjectId("");
        setShowDeleteAccountModal(false);
        showToast("Your profile and personal cloud data have been deleted.");
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleLeaveTeamFromMenu = async (team: TeamWorkspace) => {
    const res = await leaveTeam(team._id);
    if (res.success) {
      await refreshSessionAndWorkspaces("personal");
      showToast(`You left "${team.name}".`);
    } else {
      showToast(res.error || "Unable to leave team.");
    }
  };

  const handleDeleteTeamFromMenu = async (team: TeamWorkspace) => {
    const res = await deleteTeam(team._id);
    if (res.success) {
      await refreshSessionAndWorkspaces("personal");
      showToast(`Deleted team "${team.name}".`);
    } else {
      showToast(res.error || "Unable to delete team.");
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    const res = await createProject(
      newProjectName.trim(),
      user ? activeWorkspaceId : undefined,
    );
    if (res.project) {
      setCreatedApiKey(res.project.apiKey);
      setNewProjectName("");
      const updated = await fetchProjects(user ? activeWorkspaceId : undefined);
      setProjects(updated);
      setSelectedProjectId(res.project.id);
      setSelectedRelease("all");
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedProjectId) return;
    setDeleting(true);
    try {
      const res = await deleteProject(selectedProjectId);
      if (res.success) {
        const remaining = projects.filter((p) => p._id !== selectedProjectId);
        setProjects(remaining);
        setSelectedProjectId(remaining.length > 0 ? remaining[0]._id : "");
        setSelectedRelease("all");
        setShowDeleteModal(false);
      }
    } catch (err) {
      console.error("Delete project failed:", err);
    } finally {
      setDeleting(false);
    }
  };

  const activeProject = projects.find((p) => p._id === selectedProjectId);
  const activeTeam =
    user && activeWorkspaceId !== "personal"
      ? teams.find((t) => t._id === activeWorkspaceId) || null
      : null;

  const canDeleteActiveProject =
    activeProject && (activeProject.role || "leader") === "leader";

  const workspaceOptions = useMemo(() => {
    if (!user) return [];
    return [
      { value: "personal", label: "Personal Cloud", sublabel: user.email },
      ...teams.map((t) => ({
        value: t._id,
        label: `Team: ${t.name}`,
        sublabel: `${t.members.length} member${t.members.length === 1 ? "" : "s"}`,
      })),
    ];
  }, [user, teams]);

  const projectOptions = useMemo(
    () =>
      projects.map((proj) => ({
        value: proj._id,
        label: proj.name,
        sublabel: proj.keyPrefix,
      })),
    [projects],
  );

  const releaseOptions = useMemo(
    () => [
      { value: "all", label: "Release: All" },
      ...releases.map((rel) => ({
        value: rel,
        label: `Release: ${rel}`,
      })),
    ],
    [releases],
  );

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
    {
      key: "docs",
      label: "Docs & Guide",
      icon: <BookOpen className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-20 bg-white/90 dark:bg-apie-panel/90 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left: Logo + Workspace Switcher + Service Selector */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <ApieLogo />

            {user ? (
              <div className="hidden md:flex items-center gap-1.5">
                <CustomSelect
                  value={activeWorkspaceId}
                  onChange={(val) => {
                    setActiveWorkspaceId(val);
                    setSelectedRelease("all");
                  }}
                  options={workspaceOptions}
                  icon={<Users className="w-3.5 h-3.5" />}
                  className="w-44"
                />
                <button
                  type="button"
                  onClick={() => setShowTeamModal(true)}
                  title="Manage Teams & Invite Members"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-2 rounded-xl bg-violet-50 dark:bg-violet-500/15 hover:bg-violet-100 dark:hover:bg-violet-500/25 text-violet-700 dark:text-violet-300 border border-violet-200/80 dark:border-violet-500/30 transition-colors shrink-0"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">
                    {activeTeam ? "Invite" : "Teams"}
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                title="Local browser sandbox (24h TTL). Click to sign in for permanent Cloud & Team storage."
                className="hidden lg:inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold px-2.5 py-1.5 rounded-xl bg-amber-50/90 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/30 hover:border-amber-400 transition-colors shrink-0"
              >
                <Sparkles className="w-3 h-3" />
                Guest Sandbox
              </button>
            )}

            {/* Custom Project Selector + Create (+) + Delete (Trash) */}
            <div className="flex items-center gap-1.5 min-w-0">
              <CustomSelect
                value={selectedProjectId}
                onChange={(val) => {
                  setSelectedProjectId(val);
                  setSelectedRelease("all");
                }}
                options={projectOptions}
                placeholder={
                  activeTeam
                    ? `No services in ${activeTeam.name}`
                    : "No services yet"
                }
                icon={<FolderKanban className="w-3.5 h-3.5" />}
                className="w-44 sm:w-56"
              />

              <button
                type="button"
                onClick={() => {
                  setCreatedApiKey(null);
                  setCopiedKey(false);
                  setShowNewModal(true);
                }}
                title="Create New Service"
                className="p-2 rounded-xl bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 text-sky-600 dark:text-sky-400 border border-sky-200/80 dark:border-sky-500/30 transition-colors shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>

              {canDeleteActiveProject && (
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  title={`Delete ${activeProject.name}`}
                  className="p-2 rounded-xl bg-white dark:bg-apie-surface hover:bg-rose-50 dark:hover:bg-rose-500/15 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 border border-slate-200/90 dark:border-slate-700/80 hover:border-rose-200 dark:hover:border-rose-500/40 transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Right Controls: Release Scope + Refresh + Profile Avatar Menu + Theme */}
          <div className="flex items-center gap-2 shrink-0">
            {activeTab !== "compare" &&
              activeTab !== "docs" &&
              selectedProjectId && (
                <CustomSelect
                  value={selectedRelease}
                  onChange={setSelectedRelease}
                  options={releaseOptions}
                  icon={<Tag className="w-3.5 h-3.5" />}
                  align="right"
                  buttonClassName="font-mono"
                  className="hidden xl:inline-block min-w-[10rem]"
                />
              )}

            {selectedProjectId && activeTab !== "docs" && (
              <button
                type="button"
                onClick={() => loadDashboardData(false)}
                title="Refresh telemetry"
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-white/95 dark:bg-apie-surface/95 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300/90 dark:border-slate-700/90 text-slate-700 dark:text-slate-200"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-sky-500" : ""}`}
                />
                <span className="hidden 2xl:inline">Refresh</span>
              </button>
            )}

            {!user ? (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="apie-btn inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Sign In / Team</span>
              </button>
            ) : (
              <ProfileMenu
                user={user}
                teams={teams}
                activeWorkspaceId={activeWorkspaceId}
                onSelectWorkspace={(wsId) => {
                  setActiveWorkspaceId(wsId);
                  setSelectedRelease("all");
                }}
                onOpenTeamModal={() => setShowTeamModal(true)}
                onLeaveTeam={handleLeaveTeamFromMenu}
                onDeleteTeam={handleDeleteTeamFromMenu}
                onOpenDeleteAccount={() => setShowDeleteAccountModal(true)}
                onSignOut={handleSignOut}
              />
            )}

            <ThemeToggle />
          </div>
        </div>

        {/* Sub-navigation Tabs (3 Core Tabs on Left, Docs & Guide on Right) */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 overflow-x-auto pb-2.5 pt-1">
          <div className="flex items-center gap-2">
            {navTabs
              .filter((tab) => tab.key !== "docs")
              .map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`inline-flex items-center gap-2 text-xs font-semibold px-3.5 py-2 rounded-xl transition-all whitespace-nowrap ${
                      active
                        ? "bg-apie-soft dark:bg-apie-soft-dark text-slate-900 dark:text-white border border-violet-300/80 dark:border-violet-500/40 shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <span
                      className={
                        active
                          ? "text-violet-600 dark:text-violet-400"
                          : "text-slate-500 dark:text-slate-400"
                      }
                    >
                      {tab.icon}
                    </span>
                    {tab.label}
                  </button>
                );
              })}
          </div>

          <button
            type="button"
            onClick={() => setActiveTab("docs")}
            className={`inline-flex items-center gap-2 text-xs font-semibold px-3.5 py-2 rounded-xl transition-all whitespace-nowrap shrink-0 ${
              activeTab === "docs"
                ? "bg-apie-soft dark:bg-apie-soft-dark text-slate-900 dark:text-white border border-violet-300/80 dark:border-violet-500/40 shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/60"
            }`}
          >
            <BookOpen
              className={`w-4 h-4 ${
                activeTab === "docs"
                  ? "text-violet-600 dark:text-violet-400"
                  : "text-sky-600 dark:text-sky-400"
              }`}
            />
            Docs &amp; Guide
          </button>
        </div>
      </header>

      {/* Status Toast Banner */}
      {bannerNotice && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-900 dark:text-sky-100 bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/35 rounded-xl px-4 py-2">
            <span className="apie-live-dot" />
            {bannerNotice}
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7">
        {activeTab === "docs" ? (
          <DocsScreen keyPrefix={activeProject?.keyPrefix} />
        ) : !selectedProjectId ? (
          <div className="apie-card p-10 sm:p-12 text-center max-w-lg mx-auto mt-10 space-y-4">
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold px-3 py-1 rounded-full bg-apie-soft dark:bg-apie-soft-dark text-violet-700 dark:text-violet-300 border border-violet-200/70 dark:border-violet-500/30">
              {user
                ? activeTeam
                  ? `TEAM WORKSPACE: ${activeTeam.name.toUpperCase()}`
                  : "PERSONAL CLOUD WORKSPACE"
                : "PRIVATE GUEST SANDBOX (24H)"}
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {activeTeam
                ? `Add a service to ${activeTeam.name}`
                : "Create your first APie Service"}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {user
                ? "Services created here are stored permanently in MongoDB and synced in real time across your workspace."
                : "Start monitoring immediately with zero signup—your sandbox is isolated to this browser. Sign in anytime to save permanently or invite teammates."}
            </p>
            <div className="flex items-center justify-center gap-3 pt-1 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setCreatedApiKey(null);
                  setShowNewModal(true);
                }}
                className="apie-btn inline-flex items-center gap-2 text-xs font-semibold px-4 py-2.5 rounded-xl"
              >
                <Plus className="w-4 h-4" />
                New Service
              </button>
              {!user && (
                <button
                  type="button"
                  onClick={() => setShowAuthModal(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-400"
                >
                  <Shield className="w-4 h-4 text-sky-500" />
                  Sign In / Create Team
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab("docs")}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-400"
              >
                <BookOpen className="w-4 h-4 text-violet-500" />
                Read Docs
              </button>
            </div>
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
                isLive={isLive}
                onToggleLive={() => setIsLive((prev) => !prev)}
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

      {/* Auth Modal (Verified Email OTP Registration & Sign-In) */}
      <AuthModal
        open={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        pendingInviteCode={pendingInviteCode}
        onAuthenticated={handleAuthenticated}
      />

      {/* Team Workspace & Invite Link Modal */}
      {user && (
        <TeamModal
          open={showTeamModal}
          onClose={() => setShowTeamModal(false)}
          activeTeam={activeTeam}
          currentUserId={user.id}
          onTeamChanged={async (selectTeamId) => {
            await refreshSessionAndWorkspaces(selectTeamId);
          }}
        />
      )}

      {/* Delete My Account Confirmation Modal */}
      {showDeleteAccountModal && user && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-apie-panel rounded-2xl border border-rose-200 dark:border-rose-500/40 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Delete your profile ({user.email})?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  This will permanently delete your account, all personal cloud
                  services and telemetry logs, any teams you lead, and remove
                  you from joined teams. This cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setShowDeleteAccountModal(false)}
                className="text-xs font-semibold px-3.5 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={handleDeleteMyProfile}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deletingAccount ? "Deleting Profile..." : "Delete My Profile"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Service Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-apie-panel rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Create Monitored Service
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeTeam
                    ? `Shared inside Team "${activeTeam.name}"`
                    : user
                      ? "Stored permanently in your Personal Cloud"
                      : "Private Guest Sandbox (24h browser session)"}
                </p>
              </div>
            </div>

            {!createdApiKey ? (
              <form onSubmit={handleCreateProject} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Service Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., SecondLock Backend"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewModal(false)}
                    className="text-xs font-semibold px-3.5 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="apie-btn text-xs font-semibold px-4 py-2 rounded-xl"
                  >
                    Generate API Key
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Copy your API key now. For security, APie only stores a
                  SHA-256 hash and cannot show this key again.
                </p>
                <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-3">
                  <code className="text-xs font-mono text-slate-900 dark:text-slate-100 break-all">
                    {createdApiKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(createdApiKey);
                      setCopiedKey(true);
                    }}
                    className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shrink-0"
                  >
                    {copiedKey ? (
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowNewModal(false)}
                    className="text-xs font-semibold px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Service Confirmation Modal */}
      {showDeleteModal && activeProject && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-apie-panel rounded-2xl border border-rose-200 dark:border-rose-500/40 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Delete &ldquo;{activeProject.name}&rdquo;?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  This will permanently remove{" "}
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                    {activeProject.name} ({activeProject.keyPrefix})
                  </span>{" "}
                  and all captured request logs, error groups, and release
                  metrics from MongoDB. This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setShowDeleteModal(false)}
                className="text-xs font-semibold px-3.5 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deleting ? "Deleting..." : "Delete Service"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
