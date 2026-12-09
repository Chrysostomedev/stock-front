"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageCircle,
  Percent,
  Phone,
  Receipt,
  RefreshCw,
  ShieldAlert,
  TrendingDown,
  Users,
} from "lucide-react";
import SaleService, { DiscountAuditResponse } from "@/services/sale.service";
import { useToast } from "@/contexts/ToastContext";
import { fmtXof as formatMoney } from "./hr-ui-helpers";

interface Props {
  shopId: string;
}

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildWhatsAppUrl(phone: string, beneficiaryName: string, receiptNumber?: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  const text = encodeURIComponent(
    `Bonjour ${beneficiaryName}, nous effectuons un rapide contrôle qualité suite à votre passage en boutique${
      receiptNumber ? ` (reçu ${receiptNumber})` : ""
    }. Tout s'est-il bien passé ?`
  );
  return `https://wa.me/${digits}?text=${text}`;
}

export default function HrDiscountAuditTab({ shopId }: Props) {
  const { showToast } = useToast();

  const today = useMemo(() => new Date(), []);
  const defaultFrom = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    return toLocalIsoDate(d);
  }, []);

  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(toLocalIsoDate(today));
  const [selectedUserId, setSelectedUserId] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<DiscountAuditResponse | null>(null);
  const [expandedSaleId, setExpandedSaleId] = useState<string | null>(null);

  const loadAudit = useCallback(async () => {
    if (!shopId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const rawRes = await SaleService.getDiscountAudit({
        shopId,
        fromDate: fromDate ? new Date(`${fromDate}T00:00:00.000Z`).toISOString() : undefined,
        toDate: toDate ? new Date(`${toDate}T23:59:59.999Z`).toISOString() : undefined,
        userId: selectedUserId || undefined,
      });
      const unwrapped =
        rawRes && typeof rawRes === "object" && "summary" in rawRes
          ? rawRes
          : ((rawRes as unknown as { data?: DiscountAuditResponse })?.data ?? rawRes);
      setData(unwrapped);
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors du chargement de l'audit des remises.";
      setErrorMsg(msg);
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [shopId, fromDate, toDate, selectedUserId, showToast]);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  const applyPreset = (days: number | "month") => {
    const end = new Date();
    const start = new Date();
    if (days === "month") {
      start.setDate(1);
    } else if (days === 0) {
      // Aujourd'hui
    } else {
      start.setDate(end.getDate() - days);
    }
    setFromDate(toLocalIsoDate(start));
    setToDate(toLocalIsoDate(end));
  };

  const sortedCashiers = useMemo(() => {
    if (!data?.byCashier) return [];
    return [...data.byCashier].sort((a, b) => b.totalDiscounts - a.totalDiscounts);
  }, [data]);

  const summary = data?.summary;
  const suspicious = data?.suspiciousBeneficiaries ?? [];
  const details = data?.details ?? [];

  return (
    <div className="space-y-5">
      {/* Filtres période & caissière */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-500 mr-1">Période :</span>
            {[
              { label: "Aujourd'hui", val: 0 as const },
              { label: "7 jours", val: 7 as const },
              { label: "30 jours", val: 30 as const },
              { label: "Ce mois", val: "month" as const },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p.val)}
                className="rounded-full border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 hover:text-[#003b95] px-3 py-1 text-xs font-semibold text-slate-700 transition"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-700 outline-none"
              />
              <span className="text-slate-400 text-xs">→</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-700 outline-none"
              />
            </div>

            {sortedCashiers.length > 0 && (
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#003b95]"
              >
                <option value="">Toutes les caissières</option>
                {sortedCashiers.map((c) => (
                  <option key={c.userId} value={c.userId}>
                    {c.cashierName}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={loadAudit}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#003b95] hover:bg-[#002d73] text-white px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-60"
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

      {/* Erreur éventuelle */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 4 KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Total remises</span>
            <TrendingDown className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-lg sm:text-xl font-extrabold text-slate-900">
            {formatMoney(summary?.totalDiscounts ?? 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Sur {formatMoney(summary?.totalRevenue ?? 0)} de CA
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Ventes remisées</span>
            <Receipt className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-lg sm:text-xl font-extrabold text-slate-900">
            {summary?.discountedSalesCount ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Sur {summary?.totalSales ?? 0} ventes totales
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Taux de remise global</span>
            <Percent className="h-4 w-4 text-amber-500" />
          </div>
          <p
            className={`mt-2 text-lg sm:text-xl font-extrabold ${
              (summary?.discountRatePct ?? 0) > 5 ? "text-rose-600" : "text-slate-900"
            }`}
          >
            {(summary?.discountRatePct ?? 0).toFixed(2)} %
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Part du chiffre d&apos;affaires</p>
        </div>

        <div
          className={`rounded-2xl border p-4 shadow-2xs ${
            suspicious.length > 0
              ? "border-rose-200 bg-rose-50/70"
              : "border-slate-200 bg-white"
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600 font-medium">
            <span>Bénéficiaires à vérifier</span>
            <ShieldAlert
              className={`h-4 w-4 ${
                suspicious.length > 0 ? "text-rose-600" : "text-emerald-600"
              }`}
            />
          </div>
          <p
            className={`mt-2 text-lg sm:text-xl font-extrabold ${
              suspicious.length > 0 ? "text-rose-700" : "text-emerald-700"
            }`}
          >
            {suspicious.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Clients ayant reçu ≥ 3 remises
          </p>
        </div>
      </div>

      {/* Bloc alerte bénéficiaires récurrents */}
      {suspicious.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 space-y-3">
          <div className="flex items-center gap-2 text-rose-800">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <div>
              <h3 className="text-sm font-bold">
                Bénéficiaires récurrents à vérifier ({suspicious.length})
              </h3>
              <p className="text-xs text-rose-700">
                Ces clients ou numéros ont bénéficié d&apos;au moins 3 remises sur la période.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {suspicious.map((b, idx) => (
              <div
                key={`${b.beneficiaryName}-${b.beneficiaryPhone ?? idx}`}
                className="rounded-xl border border-rose-200 bg-white p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{b.beneficiaryName}</p>
                    <p className="text-xs font-mono text-slate-500">
                      {b.beneficiaryPhone || "Téléphone non renseigné"}
                    </p>
                  </div>
                  <span className="rounded-full bg-rose-100 text-rose-700 px-2.5 py-0.5 text-xs font-bold">
                    {b.discountCount} remises
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-rose-700">
                    Total : {formatMoney(b.totalDiscount)}
                  </span>
                  <span className="text-slate-500">
                    Caissière(s) : <strong className="text-slate-700">{b.cashiers.join(", ")}</strong>
                  </span>
                </div>

                {b.beneficiaryPhone && (
                  <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                    <a
                      href={`tel:${b.beneficiaryPhone}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 text-[#003b95] hover:bg-blue-100 px-2.5 py-1.5 text-xs font-semibold transition"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>Appeler</span>
                    </a>
                    <a
                      href={buildWhatsAppUrl(b.beneficiaryPhone, b.beneficiaryName)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2.5 py-1.5 text-xs font-semibold transition"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Contrôle WhatsApp</span>
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Comparaison par Caissière */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#003b95]" />
            <h3 className="text-sm font-bold text-slate-900">
              Comparaison par Caissière
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Classé par montant de remises décroissant
          </span>
        </div>

        {loading && !data ? (
          <div className="p-8 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Chargement...
          </div>
        ) : sortedCashiers.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            Aucune vente enregistrée sur cette période.
          </div>
        ) : (
          <>
            {/* Mobile & Tablette : Cartes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 lg:hidden">
              {sortedCashiers.map((c) => {
                const highRate = c.discountRatePct > 5;
                return (
                  <div
                    key={c.userId}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      highRate ? "border-rose-200 bg-rose-50/40" : "border-slate-200 bg-slate-50/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{c.cashierName}</p>
                        <p className="text-[11px] text-slate-500">{c.role}</p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          highRate
                            ? "bg-rose-100 text-rose-700"
                            : "bg-blue-100 text-[#003b95]"
                        }`}
                      >
                        {c.discountRatePct.toFixed(2)} %
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-200/70">
                      <div>
                        <span className="text-slate-500 block">Remises</span>
                        <span className="font-bold text-rose-700">{formatMoney(c.totalDiscounts)}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Ventes remisées</span>
                        <span className="font-semibold text-slate-800">
                          {c.discountedSalesCount} / {c.totalSales}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop : Tableau */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Caissière</th>
                    <th className="px-4 py-3 font-semibold text-right">Ventes</th>
                    <th className="px-4 py-3 font-semibold text-right">Chiffre d&apos;affaires</th>
                    <th className="px-4 py-3 font-semibold text-right">Ventes remisées</th>
                    <th className="px-4 py-3 font-semibold text-right">Total remises</th>
                    <th className="px-4 py-3 font-semibold text-right">Taux de remise</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedCashiers.map((c) => {
                    const highRate = c.discountRatePct > 5;
                    return (
                      <tr key={c.userId} className="hover:bg-slate-50/70 transition">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{c.cashierName}</p>
                          <p className="text-xs text-slate-500">{c.role}</p>
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-slate-700">
                          {c.totalSales}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-slate-700">
                          {formatMoney(c.totalRevenue)}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-slate-700">
                          {c.discountedSalesCount}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-rose-700">
                          {formatMoney(c.totalDiscounts)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              highRate
                                ? "bg-rose-100 text-rose-700"
                                : "bg-emerald-100 text-emerald-700"
                            }`}
                          >
                            {highRate && <AlertTriangle className="h-3 w-3" />}
                            {c.discountRatePct.toFixed(2)} %
                          </span>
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

      {/* Journal détaillé des remises */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[#003b95]" />
            <h3 className="text-sm font-bold text-slate-900">
              Journal détaillé des remises ({details.length})
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Cliquez sur le téléphone pour un appel de contrôle rapide
          </span>
        </div>

        {details.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Aucune vente remisée sur cette période.
          </div>
        ) : (
          <>
            {/* Mobile & Tablette : Cartes */}
            <div className="space-y-3 p-3 lg:hidden">
              {details.map((d) => {
                const isExpanded = expandedSaleId === d.saleId;
                return (
                  <div
                    key={d.saleId}
                    className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-mono font-bold text-[#003b95]">
                          {d.receiptNumber}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {new Date(d.createdAt).toLocaleString("fr-FR")} • {d.cashierName}
                        </p>
                      </div>
                      <span className="rounded-full bg-rose-100 text-rose-700 px-2.5 py-0.5 text-xs font-bold">
                        -{formatMoney(d.totalDiscount)} ({d.discountPct.toFixed(1)}%)
                      </span>
                    </div>

                    <div className="rounded-lg bg-white border border-slate-200/80 p-2.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {d.beneficiaryName || "Non renseigné"}
                        </span>
                        <span className="text-slate-600">
                          Net : <strong>{formatMoney(d.totalAmount)}</strong>
                        </span>
                      </div>
                      {d.discountReason && (
                        <p className="text-slate-600">
                          Motif : <span className="font-medium text-slate-800">{d.discountReason}</span>
                        </p>
                      )}
                      {d.beneficiaryPhone && (
                        <div className="flex items-center gap-2 pt-1">
                          <a
                            href={`tel:${d.beneficiaryPhone}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-50 text-[#003b95] px-2.5 py-1 font-semibold"
                          >
                            <Phone className="h-3 w-3" />
                            <span>{d.beneficiaryPhone}</span>
                          </a>
                          <a
                            href={buildWhatsAppUrl(
                              d.beneficiaryPhone,
                              d.beneficiaryName,
                              d.receiptNumber
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 text-emerald-700 px-2.5 py-1 font-semibold"
                          >
                            <MessageCircle className="h-3 w-3" />
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      )}
                    </div>

                    {d.items && d.items.length > 0 && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setExpandedSaleId(isExpanded ? null : d.saleId)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#003b95]"
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {isExpanded ? "Masquer" : "Voir"} les articles ({d.items.length})
                          </span>
                        </button>
                        {isExpanded && (
                          <div className="mt-2 space-y-1 text-xs bg-white rounded-lg border border-slate-100 p-2">
                            {d.items.map((it, idx) => (
                              <div key={idx} className="flex items-center justify-between gap-2">
                                <span className="text-slate-700 truncate">
                                  {it.quantity}× {it.productName}
                                </span>
                                <span className="font-mono text-slate-600 shrink-0">
                                  {formatMoney(it.unitPrice)}
                                  {it.discount > 0 && (
                                    <span className="text-rose-600 ml-1">
                                      (-{formatMoney(it.discount)})
                                    </span>
                                  )}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop : Tableau */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Date &amp; Reçu</th>
                    <th className="px-4 py-3 font-semibold">Caissière</th>
                    <th className="px-4 py-3 font-semibold">Bénéficiaire &amp; Contrôle</th>
                    <th className="px-4 py-3 font-semibold">Motif</th>
                    <th className="px-4 py-3 font-semibold text-right">Remise</th>
                    <th className="px-4 py-3 font-semibold text-right">Net encaissé</th>
                    <th className="px-4 py-3 font-semibold text-center">Articles</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {details.map((d) => {
                    const isExpanded = expandedSaleId === d.saleId;
                    return (
                      <React.Fragment key={d.saleId}>
                        <tr className="hover:bg-slate-50/70 transition">
                          <td className="px-4 py-3">
                            <p className="font-mono text-xs font-bold text-[#003b95]">
                              {d.receiptNumber}
                            </p>
                            <p className="text-xs text-slate-500">
                              {new Date(d.createdAt).toLocaleString("fr-FR")}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-800">
                            {d.cashierName}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">
                              {d.beneficiaryName || "Non renseigné"}
                            </p>
                            {d.beneficiaryPhone ? (
                              <div className="mt-1 flex items-center gap-2">
                                <a
                                  href={`tel:${d.beneficiaryPhone}`}
                                  className="inline-flex items-center gap-1 text-xs font-mono text-[#003b95] hover:underline"
                                >
                                  <Phone className="h-3 w-3" />
                                  {d.beneficiaryPhone}
                                </a>
                                <a
                                  href={buildWhatsAppUrl(
                                    d.beneficiaryPhone,
                                    d.beneficiaryName,
                                    d.receiptNumber
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Envoyer un message WhatsApp de contrôle"
                                  className="inline-flex items-center gap-1 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-1.5 py-0.5 text-[11px] font-semibold transition"
                                >
                                  <MessageCircle className="h-3 w-3" />
                                  WhatsApp
                                </a>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">Aucun téléphone</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700 max-w-[200px]">
                            {d.discountReason ? (
                              <span className="inline-block rounded-lg bg-slate-100 px-2 py-1 font-medium">
                                {d.discountReason}
                              </span>
                            ) : (
                              <span className="text-slate-400 italic">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <p className="font-bold text-rose-700">
                              -{formatMoney(d.totalDiscount)}
                            </p>
                            <p className="text-xs text-rose-500">
                              {d.discountPct.toFixed(1)} %
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900">
                            {formatMoney(d.totalAmount)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSaleId(isExpanded ? null : d.saleId)
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:text-[#003b95] hover:border-blue-300 transition"
                            >
                              <span>{d.items?.length ?? 0}</span>
                              {isExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </td>
                        </tr>
                        {isExpanded && d.items && d.items.length > 0 && (
                          <tr className="bg-blue-50/40">
                            <td colSpan={7} className="px-6 py-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {d.items.map((it, idx) => (
                                  <div
                                    key={idx}
                                    className="rounded-lg bg-white border border-blue-100 px-3 py-2 text-xs flex items-center justify-between gap-2"
                                  >
                                    <span className="font-medium text-slate-800 truncate">
                                      {it.quantity}× {it.productName}
                                    </span>
                                    <span className="font-mono text-slate-600 shrink-0">
                                      {formatMoney(it.unitPrice)}
                                      {it.discount > 0 && (
                                        <span className="text-rose-600 font-semibold ml-1">
                                          (-{formatMoney(it.discount)})
                                        </span>
                                      )}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
