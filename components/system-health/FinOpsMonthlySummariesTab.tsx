"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Calculator,
  Calendar,
  CreditCard,
  Eye,
  History,
  Loader2,
  Package,
  Percent,
  RefreshCw,
  Store,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import ColdDataArchiveSection from "./ColdDataArchiveSection";
import ShopService, { Shop } from "@/services/shop.service";
import SystemHealthService from "@/services/system-health.service";
import { useToast } from "@/contexts/ToastContext";
import type {
  MonthlyShopSummaryItem,
  MonthlySummariesResponse,
} from "@/types/system-health.types";

interface Props {
  isSuperAdmin: boolean;
}

function fmtMoney(n?: number | null, currency = "XOF"): string {
  return `${new Intl.NumberFormat("fr-FR").format(Math.round(Number(n) || 0))} ${currency}`;
}

function getCurrentMonthStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function formatPaymentMethodLabel(method: string): string {
  const map: Record<string, string> = {
    CASH: "Espèces",
    MOBILE_MONEY: "Mobile Money",
    BANK_CARD: "Carte bancaire",
    CREDIT: "Crédit client",
    MIXED: "Mixte",
  };
  return map[method] || method;
}

export default function FinOpsMonthlySummariesTab({ isSuperAdmin }: Props) {
  const { showToast } = useToast();

  const [shops, setShops] = useState<Shop[]>([]);
  const [shopId, setShopId] = useState<string>("");
  const [fromPeriod, setFromPeriod] = useState<string>("");
  const [toPeriod, setToPeriod] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<MonthlySummariesResponse | null>(null);
  const [detailItem, setDetailItem] = useState<MonthlyShopSummaryItem | null>(null);

  // Actions Super Admin
  const [backfilling, setBackfilling] = useState(false);
  const [computeModalOpen, setComputeModalOpen] = useState(false);
  const [computePeriod, setComputePeriod] = useState<string>(getCurrentMonthStr());
  const [computeShopId, setComputeShopId] = useState<string>("");
  const [computing, setComputing] = useState(false);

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

  const loadSummaries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await SystemHealthService.getMonthlySummaries({
        shopId: shopId || undefined,
        fromPeriod: fromPeriod || undefined,
        toPeriod: toPeriod || undefined,
        limit: 36,
      });
      setData(res);
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors du chargement des résumés mensuels FinOps.";
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [shopId, fromPeriod, toPeriod, showToast]);

  useEffect(() => {
    void loadSummaries();
  }, [loadSummaries]);

  const handleBackfill = async () => {
    setBackfilling(true);
    try {
      const res = await SystemHealthService.backfillMonthlySummaries({
        monthsBack: 6,
        shopId: shopId || undefined,
      });
      showToast(
        res?.message || "Rattrapage des 6 derniers mois effectué avec succès.",
        "success"
      );
      await loadSummaries();
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Impossible de lancer le rattrapage mensuel.";
      showToast(msg, "error");
    } finally {
      setBackfilling(false);
    }
  };

  const handleComputeMonth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!computePeriod) {
      showToast("Veuillez sélectionner un mois (AAAA-MM).", "error");
      return;
    }
    setComputing(true);
    try {
      const res = await SystemHealthService.computeMonthlySummary({
        period: computePeriod,
        shopId: computeShopId || undefined,
      });
      showToast(
        res?.message || `Résumé du mois ${computePeriod} recalculé avec succès.`,
        "success"
      );
      setComputeModalOpen(false);
      await loadSummaries();
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors du recalcul du mois.";
      showToast(msg, "error");
    } finally {
      setComputing(false);
    }
  };

  const items = data?.items ?? [];
  const totals = data?.totals;

  // Données agrégées par période (ordre chronologique croissant) pour le graphique
  const chartSeries = useMemo(() => {
    const map = new Map<
      string,
      { period: string; netRevenue: number; totalExpenses: number; netProfitEstimate: number }
    >();
    items.forEach((it) => {
      const cur = map.get(it.period) || {
        period: it.period,
        netRevenue: 0,
        totalExpenses: 0,
        netProfitEstimate: 0,
      };
      cur.netRevenue += Number(it.netRevenue) || 0;
      cur.totalExpenses += Number(it.totalExpenses) || 0;
      cur.netProfitEstimate += Number(it.netProfitEstimate) || 0;
      map.set(it.period, cur);
    });
    return Array.from(map.values()).sort((a, b) => a.period.localeCompare(b.period));
  }, [items]);

  const maxChartValue = useMemo(() => {
    const vals = chartSeries.flatMap((c) => [
      Math.abs(c.netRevenue),
      Math.abs(c.totalExpenses),
      Math.abs(c.netProfitEstimate),
    ]);
    return Math.max(1, ...vals);
  }, [chartSeries]);

  return (
    <div className="space-y-5">
      {/* Barre de filtres & actions Super Admin */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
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

            <div className="flex items-center gap-1.5 rounded-xl border border-input bg-background px-2.5 h-9">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="month"
                value={fromPeriod}
                onChange={(e) => setFromPeriod(e.target.value)}
                title="Période de début"
                className="bg-transparent text-xs font-semibold text-foreground outline-none"
              />
              <span className="text-muted-foreground text-xs">→</span>
              <input
                type="month"
                value={toPeriod}
                onChange={(e) => setToPeriod(e.target.value)}
                title="Période de fin"
                className="bg-transparent text-xs font-semibold text-foreground outline-none"
              />
            </div>

            {(shopId || fromPeriod || toPeriod) && (
              <button
                type="button"
                onClick={() => {
                  setShopId("");
                  setFromPeriod("");
                  setToPeriod("");
                }}
                className="h-9 px-2.5 rounded-xl border border-border text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Réinitialiser
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && (
              <>
                <button
                  type="button"
                  onClick={handleBackfill}
                  disabled={backfilling}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background hover:bg-muted px-3 h-9 text-xs font-bold text-foreground transition disabled:opacity-50 cursor-pointer"
                >
                  {backfilling ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <History className="h-3.5 w-3.5 text-primary" />
                  )}
                  <span>Rattraper 6 derniers mois</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setComputeShopId(shopId);
                    setComputePeriod(getCurrentMonthStr());
                    setComputeModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 text-primary px-3 h-9 text-xs font-bold transition cursor-pointer"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  <span>Recalculer un mois</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void loadSummaries()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-white px-3.5 h-9 text-xs font-bold transition disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Actualiser</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPIs Agrégés */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>CA Net Agrégé</span>
            <TrendingUp className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 text-lg sm:text-xl font-black text-foreground">
            {fmtMoney(totals?.netRevenue)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {Number(totals?.totalSalesCount || 0).toLocaleString("fr-FR")} vente(s)
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>Total Dépenses</span>
            <TrendingDown className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-lg sm:text-xl font-black text-rose-600 dark:text-rose-400">
            {fmtMoney(totals?.totalExpenses)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Charges &amp; salaires cumulés
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>Résultat Net Estimé</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <p
            className={`mt-2 text-lg sm:text-xl font-black ${
              (totals?.netProfitEstimate ?? 0) < 0
                ? "text-rose-600"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {fmtMoney(totals?.netProfitEstimate)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            CA Net moins Dépenses
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>Total Remises</span>
            <Percent className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-lg sm:text-xl font-black text-amber-600 dark:text-amber-400">
            {fmtMoney(totals?.totalDiscount)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Sur {data?.count ?? items.length} résumé(s) mensuel(s)
          </p>
        </div>
      </div>

      {/* Graphique d'évolution mensuelle */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-black text-foreground">
              Évolution Mensuelle : CA Net vs Dépenses vs Résultat Net
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-primary" /> CA Net
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Dépenses
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Résultat Net
            </span>
          </div>
        </div>

        {chartSeries.length === 0 ? (
          <div className="py-10 text-center text-xs text-muted-foreground">
            Aucune donnée mensuelle à afficher. Utilisez « Rattraper 6 derniers mois » pour calculer l&apos;historique.
          </div>
        ) : (
          <div className="overflow-x-auto pb-2">
            <div className="flex items-end gap-4 min-w-[460px] h-52 pt-4 px-2 border-b border-border">
              {chartSeries.map((c) => {
                const revH = Math.max(4, Math.round((Math.abs(c.netRevenue) / maxChartValue) * 100));
                const expH = Math.max(4, Math.round((Math.abs(c.totalExpenses) / maxChartValue) * 100));
                const profH = Math.max(
                  4,
                  Math.round((Math.abs(c.netProfitEstimate) / maxChartValue) * 100)
                );
                return (
                  <div
                    key={c.period}
                    className="flex-1 min-w-[68px] flex flex-col items-center gap-2 h-full justify-end"
                  >
                    <div className="w-full flex items-end justify-center gap-1.5 h-40">
                      <div
                        className="w-3.5 sm:w-4 rounded-t-md bg-primary transition-all hover:opacity-80"
                        style={{ height: `${revH}%` }}
                        title={`CA Net (${c.period}) : ${fmtMoney(c.netRevenue)}`}
                      />
                      <div
                        className="w-3.5 sm:w-4 rounded-t-md bg-rose-500 transition-all hover:opacity-80"
                        style={{ height: `${expH}%` }}
                        title={`Dépenses (${c.period}) : ${fmtMoney(c.totalExpenses)}`}
                      />
                      <div
                        className={`w-3.5 sm:w-4 rounded-t-md transition-all hover:opacity-80 ${
                          c.netProfitEstimate < 0 ? "bg-amber-500" : "bg-emerald-500"
                        }`}
                        style={{ height: `${profH}%` }}
                        title={`Résultat Net (${c.period}) : ${fmtMoney(c.netProfitEstimate)}`}
                      />
                    </div>
                    <span className="text-[11px] font-mono font-bold text-muted-foreground">
                      {c.period}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Tableau / Cartes des périodes */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-2xs">
        <div className="px-4 py-3.5 border-b border-border flex items-center justify-between">
          <h3 className="text-sm font-black text-foreground">
            Résumés Mensuels Pré-Agrégés ({items.length})
          </h3>
          <span className="text-xs text-muted-foreground">
            Cliquez sur « Détails » pour voir paiements et Top 10 produits
          </span>
        </div>

        {loading && items.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Chargement des résumés...
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            Aucun résumé mensuel trouvé pour ces critères.
          </div>
        ) : (
          <>
            {/* Mobile / Tablette : Cartes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 lg:hidden">
              {items.map((it) => {
                const cur = it.shop?.currency || "XOF";
                return (
                  <div
                    key={it.id}
                    className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-black text-primary">
                          {it.period}
                        </span>
                        <p className="text-sm font-bold text-foreground">
                          {it.shop?.name || "Boutique"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDetailItem(it)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 dark:bg-blue-950 text-primary px-2.5 py-1 text-xs font-bold cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" /> Détails
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-border">
                      <div>
                        <span className="text-[10px] text-muted-foreground block">CA Net</span>
                        <strong className="text-foreground">{fmtMoney(it.netRevenue, cur)}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Dépenses</span>
                        <strong className="text-rose-600">{fmtMoney(it.totalExpenses, cur)}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Résultat Net</span>
                        <strong
                          className={
                            it.netProfitEstimate < 0 ? "text-rose-600" : "text-emerald-600"
                          }
                        >
                          {fmtMoney(it.netProfitEstimate, cur)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Ventes</span>
                        <strong className="text-foreground">{it.totalSalesCount}</strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop : Tableau */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/50 text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-bold">Période</th>
                    <th className="px-4 py-3 font-bold">Boutique</th>
                    <th className="px-4 py-3 font-bold text-right">Ventes</th>
                    <th className="px-4 py-3 font-bold text-right">CA Net</th>
                    <th className="px-4 py-3 font-bold text-right">Remises</th>
                    <th className="px-4 py-3 font-bold text-right">Dépenses</th>
                    <th className="px-4 py-3 font-bold text-right">Résultat Net</th>
                    <th className="px-4 py-3 font-bold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((it) => {
                    const cur = it.shop?.currency || "XOF";
                    return (
                      <tr key={it.id} className="hover:bg-muted/30 transition">
                        <td className="px-4 py-3 font-mono font-black text-primary">
                          {it.period}
                        </td>
                        <td className="px-4 py-3 font-semibold text-foreground">
                          {it.shop?.name || "—"}
                        </td>
                        <td className="px-4 py-3 text-right text-xs">
                          <strong className="text-foreground">{it.totalSalesCount}</strong>
                          {it.voidedSalesCount > 0 && (
                            <span className="text-rose-500 ml-1">
                              ({it.voidedSalesCount} ann.)
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-foreground">
                          {fmtMoney(it.netRevenue, cur)}
                        </td>
                        <td className="px-4 py-3 text-right text-amber-600 font-semibold">
                          {fmtMoney(it.totalDiscount, cur)}
                        </td>
                        <td className="px-4 py-3 text-right text-rose-600 font-semibold">
                          {fmtMoney(it.totalExpenses, cur)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-black ${
                            it.netProfitEstimate < 0 ? "text-rose-600" : "text-emerald-600"
                          }`}
                        >
                          {fmtMoney(it.netProfitEstimate, cur)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setDetailItem(it)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border hover:border-primary/40 bg-background px-2.5 py-1.5 text-xs font-bold text-primary transition cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Détails
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Section 3B : Archivage Cold Data (.jsonl.gz) — SUPER_ADMIN uniquement */}
      {isSuperAdmin && <ColdDataArchiveSection />}

      {/* Modale Recalculer un mois (SUPER_ADMIN) */}
      <Modal
        isOpen={computeModalOpen}
        onClose={() => setComputeModalOpen(false)}
        title="Recalculer un résumé mensuel"
        subtitle="Force le recalcul FinOps pré-agrégé pour la période choisie"
        size="sm"
      >
        <form onSubmit={handleComputeMonth} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Mois à recalculer (AAAA-MM) *</label>
            <input
              type="month"
              required
              value={computePeriod}
              onChange={(e) => setComputePeriod(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-bold"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Boutique (optionnel)</label>
            <select
              value={computeShopId}
              onChange={(e) => setComputeShopId(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-semibold"
            >
              <option value="">Toutes les boutiques</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setComputeModalOpen(false)}
            >
              Annuler
            </Button>
            <Button type="submit" variant="primary" loading={computing}>
              Recalculer maintenant
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modale Détail d'une période (Paiements & Top 10 Produits) */}
      <Modal
        isOpen={!!detailItem}
        onClose={() => setDetailItem(null)}
        title={`Détail FinOps — ${detailItem?.period || ""}`}
        subtitle={`${detailItem?.shop?.name || "Boutique"} · Calculé le ${
          detailItem?.computedAt
            ? new Date(detailItem.computedAt).toLocaleString("fr-FR")
            : "—"
        }`}
        size="lg"
      >
        {detailItem && (() => {
          const cur = detailItem.shop?.currency || "XOF";
          const breakdownEntries = Object.entries(detailItem.paymentBreakdown || {});
          const totalPay = Math.max(
            1,
            breakdownEntries.reduce((s, [, v]) => s + (Number(v) || 0), 0)
          );
          return (
            <div className="space-y-5">
              {/* Indicateurs clés */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                {[
                  { label: "CA Brut", val: fmtMoney(detailItem.grossRevenue, cur) },
                  { label: "CA Net", val: fmtMoney(detailItem.netRevenue, cur) },
                  { label: "Panier moyen", val: fmtMoney(detailItem.averageBasket, cur) },
                  { label: "Espèces encaissées", val: fmtMoney(detailItem.cashCollected, cur) },
                  { label: "Crédits accordés", val: fmtMoney(detailItem.creditIssued, cur) },
                  { label: "Crédits recouvrés", val: fmtMoney(detailItem.creditCollected, cur) },
                  { label: "Dépenses totales", val: fmtMoney(detailItem.totalExpenses, cur) },
                  { label: "Masse salariale", val: fmtMoney(detailItem.payrollExpenses, cur) },
                  { label: "Résultat Net Estimé", val: fmtMoney(detailItem.netProfitEstimate, cur) },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-xl border border-border bg-muted/30 px-3 py-2"
                  >
                    <span className="text-[10px] text-muted-foreground block">{m.label}</span>
                    <strong className="text-xs sm:text-sm font-black text-foreground">
                      {m.val}
                    </strong>
                  </div>
                ))}
              </div>

              {/* Répartition des paiements */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-black uppercase text-foreground flex items-center gap-1.5">
                  <CreditCard className="h-4 w-4 text-primary" />
                  Répartition des paiements
                </h4>
                {breakdownEntries.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Aucune donnée de paiement.</p>
                ) : (
                  <div className="space-y-2">
                    {breakdownEntries.map(([method, amount]) => {
                      const pct = Math.round(((Number(amount) || 0) / totalPay) * 100);
                      return (
                        <div key={method} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-foreground">
                              {formatPaymentMethodLabel(method)}
                            </span>
                            <span className="font-bold text-primary">
                              {fmtMoney(amount, cur)} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Top 10 Produits */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-black uppercase text-foreground flex items-center gap-1.5">
                  <Package className="h-4 w-4 text-primary" />
                  Top 10 Produits ({detailItem.topProducts?.length ?? 0})
                </h4>
                {!detailItem.topProducts?.length ? (
                  <p className="text-xs text-muted-foreground">Aucun produit enregistré.</p>
                ) : (
                  <div className="rounded-xl border border-border overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/50 text-[10px] uppercase text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2 font-bold">#</th>
                          <th className="px-3 py-2 font-bold">Produit</th>
                          <th className="px-3 py-2 font-bold text-right">Qté</th>
                          <th className="px-3 py-2 font-bold text-right">CA Généré</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {detailItem.topProducts.slice(0, 10).map((p, idx) => (
                          <tr key={p.productId || idx}>
                            <td className="px-3 py-2 font-bold text-muted-foreground">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2 font-semibold text-foreground">
                              {p.productName}
                            </td>
                            <td className="px-3 py-2 text-right font-mono">
                              {p.quantity}
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-primary">
                              {fmtMoney(p.revenue, cur)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
