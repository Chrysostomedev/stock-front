"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AppLayout from "@/components/layouts/AppLayout";
import ConfirmModal from "@/components/ui/ConfirmModal";
import FinOpsMonthlySummariesTab from "@/components/system-health/FinOpsMonthlySummariesTab";
import DataQualityTab from "@/components/system-health/DataQualityTab";
import AccountingLocksTab from "@/components/system-health/AccountingLocksTab";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/contexts/ToastContext";
import SystemHealthService from "@/services/system-health.service";
import type {
  HealthAlertSeverity,
  OnlineUserItem,
  OnlineUsersResponse,
  OverallHealthStatus,
  SystemHealthOverviewResponse,
} from "@/types/system-health.types";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Archive,
  BarChart3,
  BellRing,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Globe,
  HardDrive,
  Info,
  Laptop,
  Loader2,
  LogOut,
  Mail,
  Monitor,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Store,
  Trash2,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";

type SystemHealthTab = "overview" | "finops" | "dataQuality" | "accountingClose";
type PresenceFilter = "ALL" | "ONLINE" | "IDLE_OR_CASH" | "OFFLINE";

const SEVERITY_ORDER: Record<HealthAlertSeverity, number> = {
  CRITICAL: 0,
  WARNING: 1,
  INFO: 2,
};

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "Jamais";
  const diffMs = Date.now() - new Date(iso).getTime();
  if (isNaN(diffMs) || diffMs < 0) return "À l'instant";
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return `Il y a ${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `Il y a ${min} min`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `Il y a ${hrs}h ${min % 60}m`;
  const days = Math.floor(hrs / 24);
  return `Il y a ${days}j`;
}

function formatTimeShort(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

function getStatusColors(status: OverallHealthStatus) {
  if (status === "CRITICAL") {
    return {
      ring: "border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800",
      badge: "bg-rose-600 text-white",
      text: "text-rose-700 dark:text-rose-300",
      label: "Critique",
    };
  }
  if (status === "WARNING") {
    return {
      ring: "border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800",
      badge: "bg-amber-500 text-white",
      text: "text-amber-700 dark:text-amber-300",
      label: "Attention",
    };
  }
  return {
    ring: "border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800",
    badge: "bg-emerald-600 text-white",
    text: "text-emerald-700 dark:text-emerald-300",
    label: "Sain",
  };
}

function PlatformBadge({ platform }: { platform: OnlineUserItem["platform"] }) {
  if (!platform) return <span className="text-xs text-muted-foreground">—</span>;
  const Icon =
    platform === "Mobile"
      ? Smartphone
      : platform === "Electron"
      ? Monitor
      : platform === "Web"
      ? Globe
      : Laptop;
  return (
    <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-semibold text-foreground">
      <Icon className="h-3 w-3 text-primary" />
      {platform}
    </span>
  );
}

export default function SystemHealthPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isAdmin = user?.role === "ADMIN" || isSuperAdmin;

  const [activeTab, setActiveTab] = useState<SystemHealthTab>("overview");
  const [overview, setOverview] = useState<SystemHealthOverviewResponse | null>(null);
  const [onlineData, setOnlineData] = useState<OnlineUsersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null);

  // Alerte Proactive Brevo (SUPER_ADMIN)
  const [forceAlertEmail, setForceAlertEmail] = useState(false);
  const [checkingAlerts, setCheckingAlerts] = useState(false);

  // Filtres utilisateurs en ligne
  const [presenceFilter, setPresenceFilter] = useState<PresenceFilter>("ALL");
  const [userSearch, setUserSearch] = useState("");

  // Actions Super Admin
  const [logoutTarget, setLogoutTarget] = useState<OnlineUserItem | null>(null);
  const [forcingLogout, setForcingLogout] = useState(false);
  const [confirmCleanupOpen, setConfirmCleanupOpen] = useState(false);
  const [runningCleanup, setRunningCleanup] = useState(false);
  const [runningRetrySync, setRunningRetrySync] = useState(false);

  const loadAll = useCallback(
    async (silent = false) => {
      if (!isAdmin) return;
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);
      try {
        const [ov, ou] = await Promise.all([
          SystemHealthService.getOverview(),
          SystemHealthService.getOnlineUsers(),
        ]);
        setOverview(ov);
        setOnlineData(ou);
        setLastFetchedAt(new Date().toISOString());
      } catch (err: unknown) {
        const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
          ?.response?.data?.message;
        const msg = Array.isArray(rawMsg)
          ? rawMsg.join(", ")
          : rawMsg || "Impossible de charger les métriques de santé système.";
        setErrorMsg(msg);
        if (!silent) showToast(msg, "error");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAdmin, showToast]
  );

  // Chargement initial
  useEffect(() => {
    if (isAdmin) {
      void loadAll(false);
    }
  }, [isAdmin, loadAll]);

  // Auto-actualisation toutes les 30s avec nettoyage propre
  useEffect(() => {
    if (!isAdmin || !autoRefresh) return;
    const id = setInterval(() => {
      void loadAll(true);
    }, 30_000);
    return () => clearInterval(id);
  }, [isAdmin, autoRefresh, loadAll]);

  const sortedAlerts = useMemo(() => {
    if (!overview?.alerts) return [];
    return [...overview.alerts].sort(
      (a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9)
    );
  }, [overview]);

  const filteredUsers = useMemo(() => {
    const list = onlineData?.users ?? [];
    const q = userSearch.trim().toLowerCase();
    return list.filter((u) => {
      if (presenceFilter === "ONLINE" && u.presence !== "ONLINE") return false;
      if (
        presenceFilter === "IDLE_OR_CASH" &&
        u.presence !== "IDLE" &&
        !u.hasOpenCashSession
      ) {
        return false;
      }
      if (presenceFilter === "OFFLINE" && u.presence !== "OFFLINE") return false;

      if (q) {
        const haystack = [u.name, u.username, u.shopName, u.role, u.phone]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [onlineData, presenceFilter, userSearch]);

  const maxTableSizeMb = useMemo(() => {
    const tables = overview?.database?.topTables ?? [];
    return Math.max(0.01, ...tables.map((t) => Number(t.sizeMb) || 0));
  }, [overview]);

  const handleConfirmForceLogout = async () => {
    if (!logoutTarget) return;
    setForcingLogout(true);
    try {
      const res = await SystemHealthService.forceLogoutUser(logoutTarget.userId);
      showToast(res.message || `Session de ${logoutTarget.name} révoquée.`, "success");
      setLogoutTarget(null);
      await loadAll(true);
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors de la déconnexion forcée.";
      showToast(msg, "error");
    } finally {
      setForcingLogout(false);
    }
  };

  const handleRunCleanup = async () => {
    setRunningCleanup(true);
    try {
      const res = await SystemHealthService.runCleanup();
      const d = res.deleted;
      const detail = d
        ? `SyncQueue: ${d.syncQueueSyncedOlderThan7d}, ChangeLog: ${d.changeLogOlderThan14d}, AuditLog: ${d.auditLogOlderThan30d}`
        : "";
      showToast(
        `${res.message || "Nettoyage terminé."}${detail ? ` (${detail})` : ""}`,
        "success"
      );
      setConfirmCleanupOpen(false);
      await loadAll(true);
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors du nettoyage des anciens logs.";
      showToast(msg, "error");
    } finally {
      setRunningCleanup(false);
    }
  };

  const handleCheckAlertsNow = async () => {
    setCheckingAlerts(true);
    try {
      const res = await SystemHealthService.checkAlertsNow(forceAlertEmail);
      if (res.notified) {
        const recipients = res.sentTo?.length ? res.sentTo.join(", ") : "destinataires configurés";
        showToast(
          `Alerte Brevo envoyée à : ${recipients} (Score ${res.healthScore}/100 · ${res.alertsCount} alerte(s))`,
          "success"
        );
      } else {
        showToast(
          `Aucun email envoyé : ${res.reason || "Aucune alerte critique"} (Score ${res.healthScore}/100)`,
          "info"
        );
      }
      await loadAll(true);
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors du contrôle des alertes par email.";
      showToast(msg, "error");
    } finally {
      setCheckingAlerts(false);
    }
  };

  const handleRetrySync = async () => {
    setRunningRetrySync(true);
    try {
      const res = await SystemHealthService.retrySyncErrors();
      showToast(
        `${res.message || "Synchronisation relancée."} (${res.resetToPending ?? 0} élément(s) remis en PENDING)`,
        "success"
      );
      await loadAll(true);
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors de la relance de la synchronisation.";
      showToast(msg, "error");
    } finally {
      setRunningRetrySync(false);
    }
  };

  if (user && !isAdmin) {
    return (
      <AppLayout title="Accès réservé" subtitle="Santé Système">
        <div className="max-w-lg mx-auto my-12 rounded-2xl border border-border bg-card p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-black text-foreground">
            Espace réservé aux Administrateurs
          </h2>
          <p className="text-xs text-muted-foreground">
            Le tableau de bord de monitoring système, base de données et utilisateurs connectés est réservé aux rôles SUPER_ADMIN et ADMIN.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-5 h-11 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90"
          >
            Retour à l&apos;accueil
          </Link>
        </div>
      </AppLayout>
    );
  }

  const statusMeta = getStatusColors(overview?.overallStatus ?? "HEALTHY");
  const ramMb = overview?.server?.memory?.rssMb ?? 0;
  const ramPct = Math.min(100, Math.round((ramMb / 512) * 100));
  const dbConn = overview?.database?.connections;
  const syncQ = overview?.operational?.syncQueue;

  return (
    <AppLayout
      title="Santé Système & Monitoring"
      subtitle="Base de données PostgreSQL, Serveur API, Synchronisation & Utilisateurs connectés en temps réel"
      rightElement={
        <div className="flex items-center gap-2">
          <label className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 h-9 text-xs font-semibold text-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="h-3.5 w-3.5 accent-primary cursor-pointer"
            />
            <span>Auto (30s)</span>
          </label>
          <button
            type="button"
            onClick={() => void loadAll(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-white px-3.5 h-9 text-xs font-bold shadow-xs transition disabled:opacity-60 cursor-pointer"
          >
            {loading || refreshing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">Actualiser maintenant</span>
          </button>
        </div>
      }
    >
      <div className="max-w-7xl mx-auto space-y-5 pb-24 md:pb-12">
        {/* Navigation 4 Onglets Cockpit Super Admin */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1.5 -mx-1 px-1">
          {(
            [
              {
                id: "overview",
                label: "Vue Globale & Utilisateurs",
                Icon: Activity,
                badge: sortedAlerts.length > 0 ? String(sortedAlerts.length) : undefined,
              },
              {
                id: "finops",
                label: "FinOps & Résumés Mensuels",
                Icon: BarChart3,
              },
              {
                id: "dataQuality",
                label: "Qualité de Données",
                Icon: ShieldCheck,
              },
              {
                id: "accountingClose",
                label: "Clôture & Archives Comptables",
                Icon: Archive,
              },
            ] as {
              id: SystemHealthTab;
              label: string;
              Icon: React.FC<{ className?: string }>;
              badge?: string;
            }[]
          ).map(({ id, label, Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 px-3.5 sm:px-4 h-10 sm:h-11 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 border ${
                  active
                    ? "bg-primary text-white border-primary shadow-sm"
                    : "bg-card text-zinc-600 dark:text-zinc-300 border-border hover:border-primary/40"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
                {badge && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none ${
                      active ? "bg-white/20 text-white" : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeTab === "finops" && (
          <FinOpsMonthlySummariesTab isSuperAdmin={isSuperAdmin} />
        )}

        {activeTab === "dataQuality" && <DataQualityTab />}

        {activeTab === "accountingClose" && (
          <AccountingLocksTab isSuperAdmin={isSuperAdmin} />
        )}

        {activeTab === "overview" && (
          <>
        {/* Contrôle auto-refresh mobile + Score Global */}
        <div className={`rounded-2xl border p-4 sm:p-5 ${statusMeta.ring} transition-colors`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl shadow-sm ${statusMeta.badge}`}
              >
                <span className="text-2xl font-black leading-none">
                  {overview ? Math.round(overview.healthScore) : "—"}
                </span>
                <span className="text-[10px] font-bold opacity-85">/ 100</span>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base sm:text-lg font-black text-foreground">
                    Score de Santé Global
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${statusMeta.badge}`}
                  >
                    {overview ? statusMeta.label : "Chargement..."}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    Dernière mesure :{" "}
                    <strong className="text-foreground">
                      {formatDateTime(overview?.timestamp ?? lastFetchedAt)}
                    </strong>
                  </span>
                  {overview?.server?.environment && (
                    <span className="rounded bg-black/5 dark:bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">
                      {overview.server.environment} · Node {overview.server.nodeVersion}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <label className="sm:hidden inline-flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-bold text-foreground cursor-pointer">
              <span>Auto-actualisation (30s)</span>
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
            </label>

            {isSuperAdmin && (
              <div className="flex flex-wrap items-center gap-2.5 pt-2 sm:pt-0 border-t sm:border-t-0 border-black/10 dark:border-white/10">
                <label className="inline-flex items-center gap-2 rounded-xl border border-border bg-card/90 px-3 h-9 text-xs font-semibold text-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={forceAlertEmail}
                    onChange={(e) => setForceAlertEmail(e.target.checked)}
                    className="h-3.5 w-3.5 accent-primary cursor-pointer"
                  />
                  <span>Forcer l&apos;envoi même si tout est OK</span>
                </label>
                <button
                  type="button"
                  onClick={handleCheckAlertsNow}
                  disabled={checkingAlerts}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#003b95] hover:bg-[#002d73] text-white px-3.5 h-9 text-xs font-bold shadow-xs transition disabled:opacity-60 cursor-pointer"
                >
                  {checkingAlerts ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <BellRing className="h-3.5 w-3.5" />
                  )}
                  <span>Contrôler &amp; Alerter par Email</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Erreur réseau éventuelle */}
        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Bandeau d'alertes triées CRITICAL -> WARNING -> INFO */}
        {sortedAlerts.length > 0 && (
          <div className="space-y-2">
            {sortedAlerts.map((al, idx) => {
              const isCrit = al.severity === "CRITICAL";
              const isWarn = al.severity === "WARNING";
              return (
                <div
                  key={`${al.code}-${idx}`}
                  className={`rounded-xl border px-4 py-3 flex items-start gap-3 ${
                    isCrit
                      ? "border-rose-300 bg-rose-50/90 dark:bg-rose-950/40 dark:border-rose-800 text-rose-900 dark:text-rose-200"
                      : isWarn
                      ? "border-amber-300 bg-amber-50/90 dark:bg-amber-950/40 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                      : "border-blue-200 bg-blue-50/80 dark:bg-blue-950/40 dark:border-blue-800 text-blue-900 dark:text-blue-200"
                  }`}
                >
                  {isCrit ? (
                    <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
                  ) : isWarn ? (
                    <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                  ) : (
                    <Info className="h-5 w-5 shrink-0 text-blue-600 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/10">
                        {al.severity}
                      </span>
                      <span className="text-xs font-bold">{al.message}</span>
                    </div>
                    {al.recommendation && (
                      <p className="text-xs opacity-85">
                        <strong>Recommandation :</strong> {al.recommendation}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 4 Cartes KPIs Principales */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* KPI 1 : Base de données */}
          <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950 text-primary">
                  <Database className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-muted-foreground">Base de données</p>
                  <p className="text-[11px] font-mono uppercase text-muted-foreground">
                    {overview?.database?.provider ?? "postgresql"}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                  overview?.database?.status === "DOWN"
                    ? "bg-rose-100 text-rose-700"
                    : overview?.database?.status === "DEGRADED"
                    ? "bg-amber-100 text-amber-700"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {overview?.database?.status ?? "—"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-muted/50 px-2.5 py-2">
                <span className="text-[10px] text-muted-foreground block">Latence</span>
                <strong className="text-sm font-black text-foreground">
                  {overview ? `${overview.database.latencyMs} ms` : "—"}
                </strong>
              </div>
              <div className="rounded-xl bg-muted/50 px-2.5 py-2">
                <span className="text-[10px] text-muted-foreground block">Taille totale</span>
                <strong className="text-sm font-black text-foreground">
                  {overview?.database?.sizeMb != null
                    ? `${overview.database.sizeMb.toFixed(1)} Mo`
                    : "—"}
                </strong>
              </div>
            </div>

            {dbConn && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground font-medium">
                    Pool connexions ({dbConn.total}/{dbConn.maxConnections})
                  </span>
                  <span
                    className={`font-bold ${
                      dbConn.usagePct > 80
                        ? "text-rose-600"
                        : dbConn.usagePct > 60
                        ? "text-amber-600"
                        : "text-emerald-600"
                    }`}
                  >
                    {dbConn.usagePct.toFixed(0)}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      dbConn.usagePct > 80
                        ? "bg-rose-500"
                        : dbConn.usagePct > 60
                        ? "bg-amber-500"
                        : "bg-primary"
                    }`}
                    style={{ width: `${Math.min(100, dbConn.usagePct)}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* KPI 2 : Utilisateurs en ligne */}
          <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-muted-foreground">Utilisateurs en ligne</p>
                  <p className="text-[11px] text-muted-foreground">Temps réel</p>
                </div>
              </div>
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
                {overview?.onlineUsers?.onlineCount ?? onlineData?.onlineCount ?? 0}
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                en ligne maintenant
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-border">
              <div>
                <span className="text-[10px] text-muted-foreground block">Actifs récemment</span>
                <strong className="font-bold text-amber-600 dark:text-amber-400">
                  {overview?.onlineUsers?.idleCount ?? onlineData?.idleCount ?? 0} inactif(s)
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground block">Caisses ouvertes</span>
                <strong className="font-bold text-primary">
                  {overview?.onlineUsers?.openCashSessionsCount ??
                    onlineData?.openCashSessionsCount ??
                    0}{" "}
                  session(s)
                </strong>
              </div>
            </div>
          </div>

          {/* KPI 3 : Serveur API */}
          <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600">
                  <Server className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-muted-foreground">Serveur API</p>
                  <p className="text-[11px] text-muted-foreground">
                    Uptime : <strong className="text-foreground">{overview?.server?.uptimeFormatted ?? "—"}</strong>
                  </p>
                </div>
              </div>
              <Cpu className="h-4 w-4 text-muted-foreground" />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground font-medium">
                  Mémoire RAM ({ramMb.toFixed(0)} / 512 Mo)
                </span>
                <span
                  className={`font-bold ${
                    ramPct > 85
                      ? "text-rose-600"
                      : ramPct > 70
                      ? "text-amber-600"
                      : "text-emerald-600"
                  }`}
                >
                  {ramPct}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    ramPct > 85
                      ? "bg-rose-500"
                      : ramPct > 70
                      ? "bg-amber-500"
                      : "bg-indigo-500"
                  }`}
                  style={{ width: `${ramPct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-border">
              <div>
                <span className="text-[10px] text-muted-foreground block">Latence moy.</span>
                <strong className="font-bold text-foreground">
                  {overview?.server?.http ? `${overview.server.http.avgLatencyMs} ms` : "—"}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground block">
                  Erreurs 5xx ({overview?.server?.http?.windowMinutes ?? 60}m)
                </span>
                <strong
                  className={`font-bold ${
                    (overview?.server?.http?.errors5xx ?? 0) > 0
                      ? "text-rose-600"
                      : "text-emerald-600"
                  }`}
                >
                  {overview?.server?.http?.errors5xx ?? 0}
                </strong>
              </div>
            </div>
          </div>

          {/* KPI 4 : Flux & Synchronisation */}
          <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-600">
                  <Activity className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-muted-foreground">Flux &amp; Sync</p>
                  <p className="text-[11px] text-muted-foreground">File &amp; Emails</p>
                </div>
              </div>
              <Mail
                className={`h-4 w-4 ${
                  overview?.server?.services?.mailConfigured
                    ? "text-emerald-600"
                    : "text-rose-500"
                }`}
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
              <div className="rounded-lg bg-muted/50 py-1.5">
                <span className="text-[10px] text-muted-foreground block">Pending</span>
                <strong className="font-black text-foreground">{syncQ?.pending ?? 0}</strong>
              </div>
              <div className="rounded-lg bg-rose-50/70 dark:bg-rose-950/30 py-1.5">
                <span className="text-[10px] text-rose-600 block">Erreurs</span>
                <strong className="font-black text-rose-700 dark:text-rose-400">
                  {syncQ?.error ?? 0}
                </strong>
              </div>
              <div className="rounded-lg bg-amber-50/70 dark:bg-amber-950/30 py-1.5">
                <span className="text-[10px] text-amber-700 block">Conflits</span>
                <strong className="font-black text-amber-700 dark:text-amber-400">
                  {syncQ?.conflict ?? 0}
                </strong>
              </div>
            </div>

            <div className="text-[11px] space-y-1 pt-1 border-t border-border">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Email :</span>
                <span className="font-bold text-foreground">
                  {overview?.server?.services?.mailTransport === "BREVO_HTTP_API_443"
                    ? "Brevo API 443"
                    : overview?.server?.services?.mailTransport === "SMTP_NODEMAILER"
                    ? "SMTP"
                    : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Dernier rapport :</span>
                <span className="font-semibold text-foreground truncate">
                  {overview?.operational?.lastAutoReport?.lastSentAt
                    ? formatRelativeTime(overview.operational.lastAutoReport.lastSentAt)
                    : "Aucun"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Section 3 : Utilisateurs Connectés en Temps Réel */}
        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-2xs">
          <div className="p-4 border-b border-border space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-foreground flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  Utilisateurs Connectés en Temps Réel ({filteredUsers.length})
                </h3>
                <p className="text-xs text-muted-foreground">
                  Suivi des sessions actives, caisses ouvertes, appareils et dernières actions
                </p>
              </div>

              <div className="relative w-full md:w-64">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Rechercher nom, rôle, boutique..."
                  className="w-full h-9 rounded-xl border border-input bg-background pl-8 pr-3 text-xs font-medium outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "ALL", label: `Tous (${onlineData?.users?.length ?? 0})` },
                  {
                    id: "ONLINE",
                    label: `En ligne (${onlineData?.onlineCount ?? 0})`,
                    dot: "bg-emerald-500",
                  },
                  {
                    id: "IDLE_OR_CASH",
                    label: `Inactifs / Caisse ouverte (${
                      (onlineData?.users ?? []).filter(
                        (u) => u.presence === "IDLE" || u.hasOpenCashSession
                      ).length
                    })`,
                    dot: "bg-amber-500",
                  },
                  {
                    id: "OFFLINE",
                    label: `Hors ligne (${
                      (onlineData?.users ?? []).filter((u) => u.presence === "OFFLINE").length
                    })`,
                    dot: "bg-zinc-400",
                  },
                ] as { id: PresenceFilter; label: string; dot?: string }[]
              ).map((f) => {
                const active = presenceFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPresenceFilter(f.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                      active
                        ? "bg-primary text-white border-primary shadow-2xs"
                        : "bg-background text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                    }`}
                  >
                    {f.dot && (
                      <span
                        className={`h-2 w-2 rounded-full ${active ? "bg-white" : f.dot}`}
                      />
                    )}
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {loading && !onlineData ? (
            <div className="p-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Chargement des utilisateurs...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              Aucun utilisateur ne correspond à ce filtre.
            </div>
          ) : (
            <>
              {/* Mobile & Tablette : Cartes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 lg:hidden">
                {filteredUsers.map((u) => (
                  <div
                    key={u.userId}
                    className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="relative flex h-2.5 w-2.5 shrink-0">
                          {u.presence === "ONLINE" && (
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          )}
                          <span
                            className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                              u.presence === "ONLINE"
                                ? "bg-emerald-500"
                                : u.presence === "IDLE"
                                ? "bg-amber-500"
                                : "bg-zinc-400"
                            }`}
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-foreground truncate">{u.name}</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            @{u.username} · {u.role}
                          </p>
                        </div>
                      </div>
                      <PlatformBadge platform={u.platform} />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {u.shopName && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 dark:bg-blue-950/60 text-primary px-2 py-0.5 font-semibold">
                          <Store className="h-3 w-3" />
                          {u.shopName}
                        </span>
                      )}
                      {u.hasOpenCashSession && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 font-semibold">
                          <Wallet className="h-3 w-3" />
                          Caisse ouverte ({formatTimeShort(u.openCashSessionSince)})
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-muted-foreground space-y-0.5 pt-1 border-t border-border">
                      <p>
                        Vu : <strong className="text-foreground">{formatRelativeTime(u.lastSeenAt)}</strong>
                        {u.ip ? ` · IP ${u.ip}` : ""}
                      </p>
                      {u.lastEndpoint && (
                        <p className="font-mono text-[10px] truncate">{u.lastEndpoint}</p>
                      )}
                    </div>

                    {isSuperAdmin && (u.hasActiveRefreshToken || u.presence !== "OFFLINE") && (
                      <button
                        type="button"
                        onClick={() => setLogoutTarget(u)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 py-1.5 text-xs font-bold transition cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Déconnecter
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop : Tableau */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/50 text-[11px] uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-bold">Utilisateur</th>
                      <th className="px-4 py-3 font-bold">Rôle &amp; Boutique</th>
                      <th className="px-4 py-3 font-bold">Session Caisse</th>
                      <th className="px-4 py-3 font-bold">Appareil &amp; IP</th>
                      <th className="px-4 py-3 font-bold">Dernière activité</th>
                      {isSuperAdmin && (
                        <th className="px-4 py-3 font-bold text-right">Action</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredUsers.map((u) => (
                      <tr key={u.userId} className="hover:bg-muted/30 transition">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="relative flex h-2.5 w-2.5 shrink-0">
                              {u.presence === "ONLINE" && (
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                              )}
                              <span
                                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                                  u.presence === "ONLINE"
                                    ? "bg-emerald-500"
                                    : u.presence === "IDLE"
                                    ? "bg-amber-500"
                                    : "bg-zinc-400"
                                }`}
                              />
                            </span>
                            <div>
                              <p className="font-bold text-foreground">{u.name}</p>
                              <p className="text-xs text-muted-foreground">@{u.username}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-block rounded-md bg-muted px-2 py-0.5 text-[11px] font-bold text-foreground">
                            {u.role}
                          </span>
                          {u.shopName && (
                            <p className="text-xs text-muted-foreground mt-0.5">{u.shopName}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {u.hasOpenCashSession ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 text-xs font-bold">
                              <Wallet className="h-3.5 w-3.5" />
                              Caisse ouverte · {formatTimeShort(u.openCashSessionSince)}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <PlatformBadge platform={u.platform} />
                          {u.ip && (
                            <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                              {u.ip}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-xs font-semibold text-foreground">
                            {formatRelativeTime(u.lastSeenAt)}
                          </p>
                          {u.lastEndpoint && (
                            <p
                              className="text-[11px] font-mono text-muted-foreground max-w-[240px] truncate"
                              title={u.lastEndpoint}
                            >
                              {u.lastEndpoint}
                            </p>
                          )}
                        </td>
                        {isSuperAdmin && (
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setLogoutTarget(u)}
                              disabled={!u.hasActiveRefreshToken && u.presence === "OFFLINE"}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <LogOut className="h-3.5 w-3.5" />
                              Déconnecter
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Section 4 : Base de Données PostgreSQL */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Top 10 Tables */}
          <div className="lg:col-span-2 rounded-2xl border border-border bg-card overflow-hidden shadow-2xs">
            <div className="px-4 py-3.5 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-black text-foreground">
                  Top 10 des tables les plus volumineuses
                </h3>
              </div>
              {overview?.database?.sizeMb != null && (
                <span className="text-xs font-bold text-primary">
                  Total : {overview.database.sizeMb.toFixed(1)} Mo
                </span>
              )}
            </div>

            {!overview?.database?.topTables?.length ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                Aucune statistique de table disponible.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {overview.database.topTables.slice(0, 10).map((t) => {
                  const pct = Math.max(4, Math.round((t.sizeMb / maxTableSizeMb) * 100));
                  return (
                    <div key={t.table} className="px-4 py-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold text-foreground truncate">
                          {t.table}
                        </span>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-muted-foreground">
                            ~{Number(t.estimatedRows || 0).toLocaleString("fr-FR")} lignes
                          </span>
                          <span className="font-black text-primary w-20 text-right">
                            {Number(t.sizeMb || 0).toFixed(2)} Mo
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary/80"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Performance & Compteurs globaux */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3">
              <h3 className="text-sm font-black text-foreground flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Performance &amp; Volumétrie
              </h3>

              <div className="rounded-xl bg-muted/50 p-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Cache Hit Ratio PostgreSQL
                  </p>
                  <p className="text-xs text-muted-foreground">Objectif : &gt; 95 %</p>
                </div>
                <span
                  className={`text-xl font-black ${
                    (overview?.database?.cacheHitRatioPct ?? 100) < 90
                      ? "text-amber-600"
                      : "text-emerald-600"
                  }`}
                >
                  {overview?.database?.cacheHitRatioPct != null
                    ? `${overview.database.cacheHitRatioPct.toFixed(1)}%`
                    : "—"}
                </span>
              </div>

              {overview?.database?.counts && (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { label: "Boutiques actives", val: overview.database.counts.activeShops },
                    { label: "Utilisateurs actifs", val: overview.database.counts.activeUsers },
                    { label: "Produits actifs", val: overview.database.counts.activeProducts },
                    { label: "Ventes totales", val: overview.database.counts.sales },
                    { label: "Clients", val: overview.database.counts.customers },
                    { label: "Devis / Proformas", val: overview.database.counts.quotes },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-border bg-background px-3 py-2"
                    >
                      <span className="text-[10px] text-muted-foreground block">
                        {item.label}
                      </span>
                      <strong className="text-sm font-black text-foreground">
                        {Number(item.val || 0).toLocaleString("fr-FR")}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Requêtes lentes en cours */}
            {overview?.database?.slowQueries && overview.database.slowQueries.length > 0 && (
              <div className="rounded-2xl border border-rose-300 bg-rose-50/70 dark:bg-rose-950/40 dark:border-rose-800 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <h4 className="text-xs font-black uppercase">
                    Requêtes lentes en cours ({overview.database.slowQueries.length})
                  </h4>
                </div>
                <div className="space-y-2">
                  {overview.database.slowQueries.map((sq) => (
                    <div
                      key={sq.pid}
                      className="rounded-lg bg-white dark:bg-zinc-900 border border-rose-200 dark:border-rose-800 p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold text-rose-700 dark:text-rose-300">
                        <span>PID #{sq.pid} · {sq.state}</span>
                        <span>{sq.durationSec.toFixed(1)}s</span>
                      </div>
                      <p className="font-mono text-[10px] text-muted-foreground break-all line-clamp-3">
                        {sq.query}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Section 5 : Maintenance & Actions Rapides (SUPER_ADMIN uniquement) */}
        {isSuperAdmin && (
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-foreground flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-primary" />
                  Maintenance &amp; Actions Rapides (Super Admin)
                </h3>
                <p className="text-xs text-muted-foreground">
                  Purge des anciens journaux, relance de la file de synchronisation et surveillance des sessions de caisse prolongées
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmCleanupOpen(true)}
                  disabled={runningCleanup}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background hover:bg-muted px-3.5 h-10 text-xs font-bold text-foreground transition disabled:opacity-50 cursor-pointer"
                >
                  {runningCleanup ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  )}
                  Nettoyer les anciens logs
                </button>

                <button
                  type="button"
                  onClick={handleRetrySync}
                  disabled={runningRetrySync}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-white px-3.5 h-10 text-xs font-bold transition disabled:opacity-50 cursor-pointer"
                >
                  {runningRetrySync ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" />
                  )}
                  Relancer les erreurs de synchronisation
                </button>
              </div>
            </div>

            {overview?.operational?.staleCashSessions &&
              overview.operational.staleCashSessions.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-800 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-amber-200 dark:border-amber-800 flex items-center gap-2 text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span className="text-xs font-black">
                      Sessions de caisse ouvertes depuis plus de 16h (
                      {overview.operational.staleCashSessions.length})
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-amber-100/60 dark:bg-amber-900/30 text-amber-900 dark:text-amber-200">
                        <tr>
                          <th className="px-4 py-2 font-bold">Boutique</th>
                          <th className="px-4 py-2 font-bold">Caissier</th>
                          <th className="px-4 py-2 font-bold">Ouverte depuis</th>
                          <th className="px-4 py-2 font-bold text-right">Durée</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-amber-200/60 dark:divide-amber-800/50">
                        {overview.operational.staleCashSessions.map((s) => (
                          <tr key={s.sessionId}>
                            <td className="px-4 py-2 font-bold text-foreground">{s.shopName}</td>
                            <td className="px-4 py-2 text-foreground">{s.cashierName}</td>
                            <td className="px-4 py-2 text-muted-foreground">
                              {formatDateTime(s.openedAt)}
                            </td>
                            <td className="px-4 py-2 text-right font-black text-amber-700 dark:text-amber-300">
                              {s.openHours.toFixed(1)} h
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
          </div>
        )}
          </>
        )}
      </div>

      {/* Confirmation déconnexion forcée */}
      <ConfirmModal
        isOpen={!!logoutTarget}
        onClose={() => setLogoutTarget(null)}
        onConfirm={handleConfirmForceLogout}
        title="Déconnecter cet utilisateur ?"
        message={`Voulez-vous vraiment révoquer immédiatement la session de « ${logoutTarget?.name ?? ""} » (@${logoutTarget?.username ?? ""}) ?`}
        confirmLabel={forcingLogout ? "Déconnexion..." : "Déconnecter"}
        variant="danger"
      />

      {/* Confirmation nettoyage logs */}
      <ConfirmModal
        isOpen={confirmCleanupOpen}
        onClose={() => setConfirmCleanupOpen(false)}
        onConfirm={handleRunCleanup}
        title="Nettoyer les anciens logs ?"
        message="Cette action supprime les anciens journaux synchronisés (> 7j), ChangeLog (> 14j) et AuditLog (> 30j) afin d'alléger la base de données."
        confirmLabel={runningCleanup ? "Nettoyage..." : "Lancer le nettoyage"}
        variant="danger"
      />
    </AppLayout>
  );
}
