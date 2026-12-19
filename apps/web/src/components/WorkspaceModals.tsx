"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  ShieldCheck,
  Users,
  Copy,
  Check,
  RefreshCw,
  UserPlus,
  Trash2,
  X,
  Crown,
  Loader2,
  Link2,
  MailCheck,
  DoorOpen,
} from "lucide-react";
import {
  AuthUser,
  TeamWorkspace,
  loginUser,
  registerUser,
  verifyEmailOtp,
  resendVerificationOtp,
  setAuthToken,
  createTeam,
  joinTeamByInvite,
  leaveTeam,
  deleteTeam,
  rotateTeamInvite,
  removeTeamMember,
} from "@/lib/api";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  pendingInviteCode?: string | null;
  onAuthenticated: (user: AuthUser, migratedCount: number) => void;
}

export const AuthModal = React.memo(function AuthModal({
  open,
  onClose,
  pendingInviteCode,
  onAuthenticated,
}: AuthModalProps) {
  const [step, setStep] = useState<"credentials" | "verify">("credentials");
  const [mode, setMode] = useState<"login" | "register">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const resetForm = useCallback(() => {
    setStep("credentials");
    setOtpCode("");
    setDevOtpHint(null);
    setError(null);
    setInfo(null);
  }, []);

  if (!open) return null;

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      if (mode === "register") {
        const res = await registerUser(name.trim(), email.trim(), password);
        if (!res.success) {
          setError(res.error || "Registration failed");
          return;
        }
        setDevOtpHint(res.devOtp || null);
        setStep("verify");
        setInfo(`We sent a 6-digit verification code to ${email.trim()}.`);
      } else {
        const res = await loginUser(email.trim(), password);
        if (res.needsVerification) {
          setDevOtpHint(res.devOtp || null);
          setStep("verify");
          setInfo(
            `Your email isn't verified yet. Enter the 6-digit code sent to ${res.email || email.trim()}.`,
          );
          return;
        }
        if (!res.success || !res.token || !res.user) {
          setError(res.error || "Invalid email or password");
          return;
        }
        setAuthToken(res.token);
        resetForm();
        onAuthenticated(res.user, res.migratedProjects || 0);
        onClose();
      }
    } catch {
      setError("Network error while connecting to APie server");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await verifyEmailOtp(email.trim(), otpCode.trim());
      if (!res.success || !res.token || !res.user) {
        setError(res.error || "Invalid verification code");
        return;
      }
      setAuthToken(res.token);
      resetForm();
      onAuthenticated(res.user, res.migratedProjects || 0);
      onClose();
    } catch {
      setError("Failed to verify email");
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (resending) return;
    setResending(true);
    setError(null);
    try {
      const res = await resendVerificationOtp(email.trim());
      if (res.success) {
        setDevOtpHint(res.devOtp || null);
        setInfo("A fresh 6-digit verification code has been sent.");
      } else {
        setError(res.error || "Failed to resend code");
      }
    } catch {
      setError("Failed to resend code");
    } finally {
      setResending(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/45 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-apie-panel rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-4 sm:p-6 shadow-2xl space-y-5 max-h-[90dvh] overflow-y-auto overscroll-contain"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-200/70 dark:border-sky-500/30 flex items-center justify-center shrink-0">
              {step === "verify" ? (
                <MailCheck className="w-4 h-4" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {step === "verify"
                  ? "Verify Your Email Address"
                  : mode === "register"
                    ? "Create Cloud & Team Account"
                    : "Sign In to APie Cloud"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {step === "verify"
                  ? "Only verified emails can access Cloud & Team workspaces"
                  : "Optional — unlocks permanent MongoDB storage & team invites"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {pendingInviteCode && (
          <div className="rounded-xl bg-violet-50/90 dark:bg-violet-500/15 border border-violet-200 dark:border-violet-500/35 px-3.5 py-2.5 text-xs text-violet-900 dark:text-violet-200 break-words">
            Verify your account to accept your team invite (
            <code className="font-mono font-semibold">{pendingInviteCode}</code>
            ).
          </div>
        )}

        {step === "credentials" ? (
          <>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`text-xs font-semibold py-1.5 rounded-lg transition-colors ${
                  mode === "register"
                    ? "bg-white dark:bg-apie-surface text-slate-900 dark:text-white shadow-2xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`text-xs font-semibold py-1.5 rounded-lg transition-colors ${
                  mode === "login"
                    ? "bg-white dark:bg-apie-surface text-slate-900 dark:text-white shadow-2xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Sign In
              </button>
            </div>

            <form onSubmit={handleCredentialsSubmit} className="space-y-3.5">
              {mode === "register" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Sachin Kushwaha"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="you@domain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-400"
                />
              </div>

              {error && (
                <div className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl px-3 py-2">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="apie-btn w-full inline-flex items-center justify-center gap-2 text-xs font-semibold py-2.5 rounded-xl disabled:opacity-60"
              >
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {mode === "register" ? "Send Verification Code" : "Sign In"}
              </button>
            </form>
          </>
        ) : (
          <form onSubmit={handleVerifySubmit} className="space-y-4">
            {info && (
              <div className="text-xs text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 rounded-xl px-3.5 py-2.5">
                {info}
              </div>
            )}

            {devOtpHint && (
              <div className="text-[11px] font-mono text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 rounded-xl px-3.5 py-2 break-all">
                Dev Mode (SMTP not configured) — Code:{" "}
                <strong className="tracking-widest">{devOtpHint}</strong>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                6-Digit Verification Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                className="w-full text-center font-mono text-lg font-bold tracking-[0.35em] sm:tracking-[0.4em] bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-900 dark:text-white focus:outline-none focus:border-sky-400"
              />
            </div>

            {error && (
              <div className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || otpCode.length !== 6}
              className="apie-btn w-full inline-flex items-center justify-center gap-2 text-xs font-semibold py-2.5 rounded-xl disabled:opacity-60"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Verify Email &amp; Activate Account
            </button>

            <div className="flex items-center justify-between gap-2 text-xs pt-1">
              <button
                type="button"
                onClick={resetForm}
                className="text-slate-600 dark:text-slate-400 hover:underline"
              >
                ← Change email
              </button>
              <button
                type="button"
                disabled={resending}
                onClick={handleResendCode}
                className="font-semibold text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50"
              >
                {resending ? "Sending..." : "Resend code"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
});

interface TeamModalProps {
  open: boolean;
  onClose: () => void;
  activeTeam: TeamWorkspace | null;
  currentUserId: string;
  onTeamChanged: (selectTeamId?: string) => Promise<void>;
}

export const TeamModal = React.memo(function TeamModal({
  open,
  onClose,
  activeTeam,
  currentUserId,
  onTeamChanged,
}: TeamModalProps) {
  const [newTeamName, setNewTeamName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, [open, onClose]);

  if (!open) return null;

  const inviteUrl =
    activeTeam && typeof window !== "undefined"
      ? `${window.location.origin}/?invite=${activeTeam.inviteCode}`
      : "";

  const handleCopyInvite = () => {
    if (!inviteUrl) return;
    navigator.clipboard?.writeText(inviteUrl);
    setCopiedInvite(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopiedInvite(false);
      copyTimerRef.current = null;
    }, 1800);
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !newTeamName.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await createTeam(newTeamName.trim());
      if (res.success && res.team) {
        setNewTeamName("");
        await onTeamChanged(res.team._id);
        setFeedback(`Team "${res.team.name}" created!`);
      } else {
        setFeedback(res.error || "Could not create team");
      }
    } catch {
      setFeedback("Network error while creating team");
    } finally {
      setBusy(false);
    }
  };

  const handleJoinTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !joinCode.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await joinTeamByInvite(joinCode.trim());
      if (res.success && res.teamId) {
        setJoinCode("");
        await onTeamChanged(res.teamId);
        setFeedback(`Joined "${res.teamName}"!`);
      } else {
        setFeedback(res.error || "Invalid invite code");
      }
    } catch {
      setFeedback("Network error while joining team");
    } finally {
      setBusy(false);
    }
  };

  const handleRotateInvite = async () => {
    if (!activeTeam || busy) return;
    setBusy(true);
    try {
      await rotateTeamInvite(activeTeam._id);
      await onTeamChanged(activeTeam._id);
      setFeedback("Generated a fresh invite link.");
    } catch {
      setFeedback("Failed to reset invite link.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (memberId: string, memberName: string) => {
    if (!activeTeam || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await removeTeamMember(activeTeam._id, memberId);
      if (res.success) {
        await onTeamChanged(activeTeam._id);
        setFeedback(`Removed ${memberName} from ${activeTeam.name}.`);
      } else {
        setFeedback(res.error || "Failed to remove member");
      }
    } catch {
      setFeedback("Failed to remove member.");
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveCurrentTeam = async () => {
    if (!activeTeam || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await leaveTeam(activeTeam._id);
      if (res.success) {
        await onTeamChanged("personal");
        onClose();
      } else {
        setFeedback(res.error || "Failed to leave team");
      }
    } catch {
      setFeedback("Failed to leave team.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCurrentTeam = async () => {
    if (!activeTeam || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await deleteTeam(activeTeam._id);
      if (res.success) {
        await onTeamChanged("personal");
        onClose();
      } else {
        setFeedback(res.error || "Failed to delete team");
      }
    } catch {
      setFeedback("Failed to delete team.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/45 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-apie-panel rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-5 max-h-[90dvh] overflow-y-auto overscroll-contain"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300 border border-violet-200/70 dark:border-violet-500/30 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {activeTeam
                  ? `${activeTeam.name} — Team Workspace`
                  : "Team Workspaces & Invites"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Real-time synced services, deploy alerts, and AI debugging
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close team modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {activeTeam && (
          <div className="rounded-xl bg-slate-50/90 dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="apie-label flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                  Team Invite Link
                </span>
                {activeTeam.myRole === "leader" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRotateInvite}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Reset link
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={inviteUrl}
                  className="flex-1 min-w-0 text-[11px] font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white shrink-0"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Link
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <span className="apie-label">
                Members ({activeTeam.members.length})
              </span>
              <div className="space-y-1.5 max-h-44 overflow-y-auto overscroll-contain">
                {activeTeam.members.map((m) => (
                  <div
                    key={m.userId}
                    className="flex items-center justify-between gap-2 bg-white dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 rounded-xl px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {m.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {m.email}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      {m.role === "leader" ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                          <Crown className="w-3 h-3" />
                          Leader
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          Member
                        </span>
                      )}

                      {activeTeam.myRole === "leader" &&
                        String(m.userId) !== String(currentUserId) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRemoveMember(m.userId, m.name)}
                            title={`Remove ${m.name} from team`}
                            aria-label={`Remove ${m.name} from team`}
                            className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Remove</span>
                          </button>
                        )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
              {activeTeam.myRole === "member" ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleLeaveCurrentTeam}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 hover:bg-amber-100 disabled:opacity-50"
                >
                  <DoorOpen className="w-3.5 h-3.5" />
                  Leave Team
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDeleteCurrentTeam}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Team &amp; Services
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
          <form
            onSubmit={handleCreateTeam}
            className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5"
          >
            <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-violet-500 shrink-0" />
              Create New Team
            </div>
            <input
              type="text"
              placeholder="e.g., Backend Squad"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              className="w-full text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={busy || !newTeamName.trim()}
              className="apie-btn w-full text-xs font-semibold py-2 rounded-xl disabled:opacity-50"
            >
              Create Team
            </button>
          </form>

          <form
            onSubmit={handleJoinTeam}
            className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5"
          >
            <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              Join via Invite Link
            </div>
            <input
              type="text"
              placeholder="Paste invite link or inv_..."
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              className="w-full text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={busy || !joinCode.trim()}
              className="w-full text-xs font-semibold py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white disabled:opacity-50"
            >
              Join Team
            </button>
          </form>
        </div>

        {feedback && (
          <div className="text-xs font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 rounded-xl px-3.5 py-2 break-words">
            {feedback}
          </div>
        )}
      </div>
    </div>
  );
});
