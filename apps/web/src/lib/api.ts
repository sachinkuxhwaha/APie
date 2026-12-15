const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";

const AUTH_TOKEN_KEY = "apie_auth_token";
const GUEST_TOKEN_KEY = "apie_guest_token";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface TeamMember {
  userId: string;
  name: string;
  email: string;
  role: "leader" | "member";
  joinedAt?: string;
}

export interface TeamWorkspace {
  _id: string;
  name: string;
  inviteCode: string;
  myRole: "leader" | "member";
  members: TeamMember[];
}

export interface Project {
  _id: string;
  name: string;
  keyPrefix: string;
  webhookUrl: string | null;
  teamId?: string | null;
  ownerId?: string | null;
  role?: "leader" | "member";
  isGuest?: boolean;
  expiresAt?: string | null;
  createdAt: string;
}

export interface OverviewMetrics {
  totalRequests: number;
  errorCount: number;
  errorRate: number;
  latency: {
    avg: number;
    p50: number;
    p95: number;
    p99: number;
  };
}

export interface EndpointMetric {
  method: string;
  normalizedRoute: string;
  totalRequests: number;
  errorCount: number;
  errorRate: number;
  avg: number;
  p50: number;
  p95: number;
  p99: number;
}

export interface ErrorGroup {
  fingerprint: string;
  method: string;
  normalizedRoute: string;
  errorMessage: string;
  errorStack: string | null;
  count: number;
  releases: string[];
  lastSeen: string;
}

export interface RequestLog {
  _id: string;
  release: string;
  method: string;
  rawPath: string;
  normalizedRoute: string;
  statusCode: number;
  responseTime: number;
  errorFingerprint: string | null;
  errorMessage: string | null;
  timestamp: string;
}

export interface RouteComparison {
  route: string;
  method: string;
  normalizedRoute: string;
  baseline: EndpointMetric | null;
  target: EndpointMetric;
  status: "regressed" | "improved" | "healthy" | "new";
  reasons: string[];
  p95DiffMs: number;
  p95ChangePct: number;
  errorRateDiff: number;
}

export interface DeployComparisonResponse {
  baseline: string;
  target: string;
  summary: {
    verdict: "REGRESSION_DETECTED" | "HEALTHY";
    regressedRoutes: number;
    totalRoutesCompared: number;
  };
  webhookResult?: { sent: boolean; reason?: string } | null;
  comparisons: RouteComparison[];
}

export interface AiExplanation {
  summary: string;
  rootCause: string;
  suggestedFix: string[];
}

// Token helpers for Dual-Mode (Guest localStorage token vs. Signed-in JWT)
export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function setAuthToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
  else localStorage.removeItem(AUTH_TOKEN_KEY);
}

export function getOrCreateGuestToken(): string {
  if (typeof window === "undefined") return "";
  let token = localStorage.getItem(GUEST_TOKEN_KEY);
  if (!token || token.length < 12) {
    const rand =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, "")
        : Math.random().toString(36).slice(2) + Date.now().toString(36);
    token = `guest_${rand}`;
    localStorage.setItem(GUEST_TOKEN_KEY, token);
  }
  return token;
}

function buildHeaders(
  extra: Record<string, string> = {},
): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  const authToken = getAuthToken();
  if (authToken) {
    headers["Authorization"] = `Bearer ${authToken}`;
  } else {
    const guestToken = getOrCreateGuestToken();
    if (guestToken) headers["x-guest-token"] = guestToken;
  }
  return headers;
}

// --- Auth & Verified Email OTP APIs ---

export async function registerUser(
  name: string,
  email: string,
  password: string,
) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  return res.json() as Promise<{
    success?: boolean;
    requiresVerification?: boolean;
    email?: string;
    devOtp?: string;
    error?: string;
  }>;
}

export async function verifyEmailOtp(email: string, code: string) {
  const guestToken = getOrCreateGuestToken();
  const res = await fetch(`${API_BASE}/auth/verify-email`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, code, guestToken }),
  });
  return res.json() as Promise<{
    success?: boolean;
    token?: string;
    migratedProjects?: number;
    user?: AuthUser;
    error?: string;
  }>;
}

export async function resendVerificationOtp(email: string) {
  const res = await fetch(`${API_BASE}/auth/resend-code`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  return res.json() as Promise<{
    success?: boolean;
    devOtp?: string;
    error?: string;
  }>;
}

export async function loginUser(email: string, password: string) {
  const guestToken = getOrCreateGuestToken();
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, guestToken }),
  });
  return res.json() as Promise<{
    success?: boolean;
    token?: string;
    migratedProjects?: number;
    user?: AuthUser;
    needsVerification?: boolean;
    email?: string;
    devOtp?: string;
    error?: string;
  }>;
}

export async function fetchSession() {
  const token = getAuthToken();
  if (!token) return { user: null, teams: [] as TeamWorkspace[] };
  const res = await fetch(`${API_BASE}/auth/me`, {
    headers: buildHeaders(),
    cache: "no-store",
  });
  if (!res.ok) {
    setAuthToken(null);
    return { user: null, teams: [] as TeamWorkspace[] };
  }
  const data = await res.json();
  return {
    user: (data.user as AuthUser) || null,
    teams: (data.teams as TeamWorkspace[]) || [],
  };
}

export async function deleteMyAccount() {
  const res = await fetch(`${API_BASE}/auth/me`, {
    method: "DELETE",
    headers: buildHeaders(),
  });
  return res.json() as Promise<{ success?: boolean; error?: string }>;
}

// --- Team Management APIs ---

export async function createTeam(name: string) {
  const res = await fetch(`${API_BASE}/teams`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ name }),
  });
  return res.json() as Promise<{
    success?: boolean;
    team?: TeamWorkspace;
    error?: string;
  }>;
}

export async function joinTeamByInvite(inviteCode: string) {
  const res = await fetch(`${API_BASE}/teams/join`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ inviteCode }),
  });
  return res.json() as Promise<{
    success?: boolean;
    teamId?: string;
    teamName?: string;
    error?: string;
  }>;
}

export async function leaveTeam(teamId: string) {
  const res = await fetch(`${API_BASE}/teams/${teamId}/leave`, {
    method: "POST",
    headers: buildHeaders(),
  });
  return res.json() as Promise<{
    success?: boolean;
    teamName?: string;
    error?: string;
  }>;
}

export async function deleteTeam(teamId: string) {
  const res = await fetch(`${API_BASE}/teams/${teamId}`, {
    method: "DELETE",
    headers: buildHeaders(),
  });
  return res.json() as Promise<{
    success?: boolean;
    deletedTeamId?: string;
    error?: string;
  }>;
}

export async function rotateTeamInvite(teamId: string) {
  const res = await fetch(`${API_BASE}/teams/${teamId}/rotate-invite`, {
    method: "POST",
    headers: buildHeaders(),
  });
  return res.json() as Promise<{
    success?: boolean;
    inviteCode?: string;
    error?: string;
  }>;
}

export async function removeTeamMember(teamId: string, memberId: string) {
  const res = await fetch(`${API_BASE}/teams/${teamId}/members/${memberId}`, {
    method: "DELETE",
    headers: buildHeaders(),
  });
  return res.json() as Promise<{ success?: boolean; error?: string }>;
}

// --- Scoped Projects & Observability APIs ---

export async function fetchProjects(teamId?: string): Promise<Project[]> {
  const query = new URLSearchParams();
  if (teamId && teamId !== "personal") {
    query.set("teamId", teamId);
  }
  const qs = query.toString();
  const res = await fetch(`${API_BASE}/projects${qs ? `?${qs}` : ""}`, {
    headers: buildHeaders(),
    cache: "no-store",
  });
  const data = await res.json();
  return data.projects || [];
}

export async function createProject(name: string, teamId?: string) {
  const payload: { name: string; teamId?: string } = { name };
  if (teamId && teamId !== "personal") {
    payload.teamId = teamId;
  }
  const res = await fetch(`${API_BASE}/projects`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function deleteProject(projectId: string) {
  const res = await fetch(`${API_BASE}/projects/${projectId}`, {
    method: "DELETE",
    headers: buildHeaders(),
  });
  return res.json() as Promise<{
    success: boolean;
    deletedProjectId?: string;
    deletedEventsCount?: number;
    error?: string;
  }>;
}

export async function updateProjectWebhook(
  projectId: string,
  webhookUrl: string,
) {
  const res = await fetch(`${API_BASE}/projects/${projectId}/webhook`, {
    method: "PATCH",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ webhookUrl }),
  });
  return res.json();
}

export async function fetchOverview(projectId: string, release = "all") {
  const res = await fetch(
    `${API_BASE}/projects/${projectId}/overview?release=${encodeURIComponent(release)}`,
    { headers: buildHeaders(), cache: "no-store" },
  );
  return res.json() as Promise<{
    releases: string[];
    overview: OverviewMetrics;
  }>;
}

export async function fetchEndpoints(
  projectId: string,
  params: { release?: string; method?: string; status?: string } = {},
) {
  const query = new URLSearchParams();
  if (params.release && params.release !== "all")
    query.set("release", params.release);
  if (params.method && params.method !== "ALL")
    query.set("method", params.method);
  if (params.status && params.status !== "ALL")
    query.set("status", params.status);

  const res = await fetch(
    `${API_BASE}/projects/${projectId}/endpoints?${query.toString()}`,
    { headers: buildHeaders(), cache: "no-store" },
  );
  return res.json() as Promise<{
    endpoints: EndpointMetric[];
    errorGroups: ErrorGroup[];
    recentLogs: RequestLog[];
  }>;
}

export async function fetchDeployComparison(
  projectId: string,
  baseline: string,
  target: string,
  notify = false,
) {
  const query = new URLSearchParams({
    baseline,
    target,
    notify: notify ? "true" : "false",
  });
  const res = await fetch(
    `${API_BASE}/projects/${projectId}/compare?${query.toString()}`,
    { headers: buildHeaders(), cache: "no-store" },
  );
  return res.json() as Promise<DeployComparisonResponse>;
}

export async function explainErrorGroup(
  projectId: string,
  fingerprint: string,
) {
  const res = await fetch(
    `${API_BASE}/projects/${projectId}/errors/${encodeURIComponent(fingerprint)}/explain`,
    { method: "POST", headers: buildHeaders() },
  );
  return res.json() as Promise<{
    source: string;
    fingerprint: string;
    explanation: AiExplanation;
  }>;
}
