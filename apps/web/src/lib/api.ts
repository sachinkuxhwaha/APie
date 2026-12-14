const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";

export interface Project {
  _id: string;
  name: string;
  keyPrefix: string;
  webhookUrl: string | null;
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

export async function fetchProjects(): Promise<Project[]> {
  const res = await fetch(`${API_BASE}/projects`, { cache: "no-store" });
  const data = await res.json();
  return data.projects || [];
}

export async function createProject(name: string) {
  const res = await fetch(`${API_BASE}/projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  return res.json();
}

export async function deleteProject(projectId: string) {
  const res = await fetch(`${API_BASE}/projects/${projectId}`, {
    method: "DELETE",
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
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ webhookUrl }),
  });
  return res.json();
}

export async function fetchOverview(projectId: string, release = "all") {
  const res = await fetch(
    `${API_BASE}/projects/${projectId}/overview?release=${encodeURIComponent(release)}`,
    { cache: "no-store" },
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
    { cache: "no-store" },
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
    { cache: "no-store" },
  );
  return res.json() as Promise<DeployComparisonResponse>;
}

export async function explainErrorGroup(
  projectId: string,
  fingerprint: string,
) {
  const res = await fetch(
    `${API_BASE}/projects/${projectId}/errors/${encodeURIComponent(fingerprint)}/explain`,
    { method: "POST" },
  );
  return res.json() as Promise<{
    source: string;
    fingerprint: string;
    explanation: AiExplanation;
  }>;
}
