"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  ChevronDown,
  Check,
  Cloud,
  Users,
  UserPlus,
  DoorOpen,
  Trash2,
  UserX,
  LogOut,
  Crown,
} from "lucide-react";
import { AuthUser, TeamWorkspace } from "@/lib/api";

interface ProfileMenuProps {
  user: AuthUser;
  teams: TeamWorkspace[];
  activeWorkspaceId: string;
  onSelectWorkspace: (wsId: string) => void;
  onOpenTeamModal: () => void;
  onLeaveTeam: (team: TeamWorkspace) => Promise<void> | void;
  onDeleteTeam: (team: TeamWorkspace) => Promise<void> | void;
  onOpenDeleteAccount: () => void;
  onSignOut: () => void;
}

export function ProfileMenu({
  user,
  teams,
  activeWorkspaceId,
  onSelectWorkspace,
  onOpenTeamModal,
  onLeaveTeam,
  onDeleteTeam,
  onOpenDeleteAccount,
  onSignOut,
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const initials = (user.name || user.email || "U")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-apie-surface/95 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300/90 dark:border-slate-700/90 transition-colors"
      >
        <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-sky-500 to-violet-600 text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
          {initials}
        </span>
        <span className="hidden sm:inline text-xs font-semibold text-slate-800 dark:text-slate-100 max-w-[7.5rem] truncate">
          {user.name}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white dark:bg-apie-panel border border-slate-200 dark:border-slate-800 shadow-2xl z-50 overflow-hidden">
          {/* User Identity Header */}
          <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {user.name}
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
              {user.email}
            </div>
          </div>

          {/* Workspaces Switcher */}
          <div className="p-2 border-b border-slate-200/80 dark:border-slate-800 space-y-1">
            <div className="px-2 pt-1 pb-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-400">
              Workspaces
            </div>

            <button
              type="button"
              onClick={() => {
                onSelectWorkspace("personal");
                setOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                activeWorkspaceId === "personal"
                  ? "bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-200 font-semibold"
                  : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Cloud className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span className="truncate">Personal Cloud</span>
              </span>
              {activeWorkspaceId === "personal" && (
                <Check className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              )}
            </button>

            {teams.map((team) => {
              const isSelected = activeWorkspaceId === team._id;
              return (
                <div
                  key={team._id}
                  className={`flex items-center justify-between gap-1 rounded-xl px-2.5 py-1.5 text-xs transition-colors ${
                    isSelected
                      ? "bg-violet-50 dark:bg-violet-500/15 text-violet-900 dark:text-violet-200 font-semibold"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectWorkspace(team._id);
                      setOpen(false);
                    }}
                    className="flex-1 flex items-center gap-2 min-w-0 text-left py-0.5"
                  >
                    <Users className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                    <span className="truncate">{team.name}</span>
                    {team.myRole === "leader" && (
                      <Crown className="w-3 h-3 text-amber-500 shrink-0" />
                    )}
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-violet-500" />
                    )}
                    {team.myRole === "leader" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onDeleteTeam(team);
                        }}
                        title={`Delete team "${team.name}"`}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onLeaveTeam(team);
                        }}
                        title={`Leave team "${team.name}"`}
                        className="p-1 rounded-lg text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15"
                      >
                        <DoorOpen className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenTeamModal();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-500/15 transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Create or Join Team
            </button>
          </div>

          {/* Account Actions */}
          <div className="p-2 space-y-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenDeleteAccount();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors"
            >
              <UserX className="w-3.5 h-3.5" />
              Delete My Profile
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
