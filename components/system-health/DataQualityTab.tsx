"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Store,
} from "lucide-react";
import ShopService, { Shop } from "@/services/shop.service";
import SystemHealthService from "@/services/system-health.service";
import { useToast } from "@/contexts/ToastContext";
import type {
  DataQualityAuditResponse,
  DataQualityCheckItem,
  DataQualityCheckSeverity,
} from "@/types/system-health.types";

const CHECK_LABELS: Record<string, string> = {
  NEGATIVE_STOCK_PRODUCTS: "Produits avec stock négatif",
  INVALID_PRICE_OR_MARGIN: "Prix ou marges incohérents",
  NEGATIVE_CUSTOMER_DEBT: "Dettes clients négatives",
  DEBT_VS_SALES_MISMATCH: "Écart dettes clients vs ventes à crédit",
  SALES_WITHOUT_ITEMS: "Ventes sans lignes d'articles",
  DUPLICATE_CUSTOMER_PHONES: "Numéros de téléphone clients en doublon",
  STALE_OPEN_CASH_SESSIONS: "Sessions de caisse ouvertes trop longtemps",
};

function getScoreStrokeColor(score: number): string {
  if (score >= 85) return "#10b981"; // emerald
  if (score >= 60) return "#f59e0b"; // amber
  return "#e11d48"; // rose
}

function getSeverityBadge(sev: DataQualityCheckSeverity) {
  switch (sev) {
    case "CRITICAL":
      return {
        cls: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300",
        Icon: AlertCircle,
        label: "CRITIQUE",
      };
    case "WARNING":
      return {
        cls: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300",
        Icon: AlertTriangle,
        label: "ATTENTION",
      };
    case "INFO":
      return {
        cls: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300",
        Icon: Info,
        label: "INFO",
      };
    default:
      return {
        cls: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300",
        Icon: CheckCircle2,
        label: "OK",
      };
  }
}

function formatCellValue(val: unknown): string {
  if (val === null || val === undefined) return "—";
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

export default function DataQualityTab() {
  const { showToast } = useToast();

  const [shops, setShops] = useState<Shop[]>([]);
  const [shopId, setShopId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DataQualityAuditResponse | null>(null);
  const [expandedCodes, setExpandedCodes] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    ShopService.getAll()
      .then((res) => {
        if (cancelled) return;
        const list: Shop[] = Array.isArray(res) ? res : res?.data || [];
        setShops(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const runAudit = useCallback(async () => {
    setLoading(true);
    try {
      const res = await SystemHealthService.getDataQualityAudit(shopId || undefined);
      setData(res);
      // Ouvrir par défaut les contrôles critiques ou warning ayant des échantillons
      const autoOpen: Record<string, boolean> = {};
      (res.checks ?? []).forEach((c) => {
        if ((c.severity === "CRITICAL" || c.severity === "WARNING") && c.count > 0) {
          autoOpen[c.code] = true;
        }
      });
      setExpandedCodes(autoOpen);
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors de l'audit de qualité des données.";
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [shopId, showToast]);

  useEffect(() => {
    void runAudit();
  }, [runAudit]);

  const toggleExpand = (code: string) => {
    setExpandedCodes((prev) => ({ ...prev, [code]: !prev[code] }));
  };

  const score = Math.max(0, Math.min(100, Math.round(data?.qualityScore ?? 0)));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (score / 100) * circumference;
  const strokeColor = getScoreStrokeColor(score);

  const checks: DataQualityCheckItem[] = data?.checks ?? [];

  return (
    <div className="space-y-5">
      {/* Filtres & Relance */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex items-center">
            <Store className="h-3.5 w-3.5 text-primary absolute left-3 pointer-events-none" />
            <select
              value={shopId}
              onChange={(e) => setShopId(e.target.value)}
              className="h-9 pl-8 pr-3 rounded-xl border border-input bg-background text-xs font-bold text-foreground cursor-pointer"
            >
              <option value="">Toutes les boutiques</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          {data?.auditedAt && (
            <span className="text-xs text-muted-foreground">
              Audité le{" "}
              <strong className="text-foreground">
                {new Date(data.auditedAt).toLocaleString("fr-FR")}
              </strong>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => void runAudit()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-white px-4 h-9 text-xs font-bold transition disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          Relancer l&apos;audit
        </button>
      </div>

      {/* Jauge Circulaire + Synthèse des contrôles */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs flex flex-col md:flex-row items-center gap-6">
        <div className="relative flex items-center justify-center shrink-0">
          <svg width="116" height="116" className="-rotate-90">
            <circle
              cx="58"
              cy="58"
              r={radius}
              stroke="currentColor"
              strokeWidth="10"
              fill="none"
              className="text-muted/60"
            />
            <circle
              cx="58"
              cy="58"
              r={radius}
              stroke={strokeColor}
              strokeWidth="10"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={loading && !data ? circumference : dashOffset}
              style={{ transition: "stroke-dashoffset 0.5s ease" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-black text-foreground">
              {loading && !data ? "—" : score}
            </span>
            <span className="text-[10px] font-bold text-muted-foreground">/ 100</span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-3">
          <div>
            <h3 className="text-base font-black text-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Score Qualité &amp; Intégrité des Données
            </h3>
            <p className="text-xs text-muted-foreground">
              Détection automatique des anomalies de stock, prix, dettes clients, ventes et sessions de caisse.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 dark:bg-rose-950/30 p-2.5">
              <span className="text-[10px] font-bold text-rose-700 block">Critiques</span>
              <strong className="text-lg font-black text-rose-700">
                {data?.summary?.criticalChecks ?? 0}
              </strong>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 p-2.5">
              <span className="text-[10px] font-bold text-amber-700 block">Attention</span>
              <strong className="text-lg font-black text-amber-700">
                {data?.summary?.warningChecks ?? 0}
              </strong>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 dark:bg-blue-950/30 p-2.5">
              <span className="text-[10px] font-bold text-blue-700 block">Info</span>
              <strong className="text-lg font-black text-blue-700">
                {data?.summary?.infoChecks ?? 0}
              </strong>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 p-2.5">
              <span className="text-[10px] font-bold text-emerald-700 block">Conformes (OK)</span>
              <strong className="text-lg font-black text-emerald-700">
                {data?.summary?.okChecks ?? 0}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Cartes accordéon des contrôles */}
      {loading && checks.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" /> Exécution des 7 contrôles d&apos;intégrité...
        </div>
      ) : checks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-xs text-muted-foreground">
          Aucun contrôle retourné par le serveur.
        </div>
      ) : (
        <div className="space-y-3">
          {checks.map((chk) => {
            const meta = getSeverityBadge(chk.severity);
            const SevIcon = meta.Icon;
            const isOpen = !!expandedCodes[chk.code];
            const samples = Array.isArray(chk.samples) ? chk.samples : [];
            const sampleCols =
              samples.length > 0 && typeof samples[0] === "object" && samples[0] !== null
                ? Object.keys(samples[0]).slice(0, 6)
                : [];

            return (
              <div
                key={chk.code}
                className="rounded-2xl border border-border bg-card overflow-hidden shadow-2xs"
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(chk.code)}
                  className="w-full p-4 text-left flex items-start justify-between gap-3 hover:bg-muted/20 transition cursor-pointer"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black ${meta.cls}`}
                      >
                        <SevIcon className="h-3 w-3" />
                        {meta.label}
                      </span>
                      <span className="text-sm font-black text-foreground">
                        {CHECK_LABELS[chk.code] || chk.code}
                      </span>
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-mono font-bold text-foreground">
                        {chk.count} cas
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{chk.message}</p>
                    {chk.recommendation && (
                      <p className="text-xs text-primary font-medium">
                        Recommandation : {chk.recommendation}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 mt-1 text-muted-foreground">
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-border bg-muted/15 p-3.5">
                    {samples.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Aucun échantillon d&apos;anomalie pour ce contrôle.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-border bg-card">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-muted/50 text-[10px] uppercase text-muted-foreground">
                            <tr>
                              {sampleCols.map((col) => (
                                <th key={col} className="px-3 py-2 font-bold whitespace-nowrap">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {samples.map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-muted/20">
                                {sampleCols.map((col) => (
                                  <td
                                    key={col}
                                    className="px-3 py-2 font-mono text-[11px] text-foreground whitespace-nowrap max-w-[240px] truncate"
                                    title={formatCellValue(row[col])}
                                  >
                                    {formatCellValue(row[col])}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
