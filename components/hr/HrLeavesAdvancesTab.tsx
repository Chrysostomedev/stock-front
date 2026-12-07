"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  Wallet,
  CheckCircle2,
  XCircle,
  Banknote,
  Loader2,
  RefreshCw,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { useToast } from "@/contexts/ToastContext";
import HrService, { getCurrentPeriod } from "@/services/hr.service";
import {
  HrPaymentMethod,
  LeaveRequest,
  SalaryAdvance,
} from "@/types/hr.types";
import {
  ADVANCE_STATUS_META,
  APPROVAL_STATUS_META,
  fmtDate,
  fmtXof,
  getApiErrorMessage,
  LEAVE_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
} from "./hr-ui-helpers";

interface HrLeavesAdvancesTabProps {
  shopId: string;
  isAdmin: boolean;
}

export function HrLeavesAdvancesTab({
  shopId,
  isAdmin,
}: HrLeavesAdvancesTabProps) {
  const { showToast } = useToast();
  const [targetMonth, setTargetMonth] = useState(getCurrentPeriod());
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [advances, setAdvances] = useState<SalaryAdvance[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modale Décaissement Avance
  const [disburseTarget, setDisburseTarget] = useState<SalaryAdvance | null>(null);
  const [disburseMethod, setDisburseMethod] = useState<HrPaymentMethod>("CASH");
  const [disburseNotes, setDisburseNotes] = useState("");
  const [disbursing, setDisbursing] = useState(false);

  const loadData = useCallback(async () => {
    if (!shopId) return;
    setLoading(true);
    try {
      const [lvList, advList] = await Promise.all([
        HrService.getShopLeaves(shopId).catch(() => []),
        HrService.getShopAdvances(shopId, { targetMonth }).catch(() => []),
      ]);
      setLeaves(lvList);
      setAdvances(advList);
    } finally {
      setLoading(false);
    }
  }, [shopId, targetMonth]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleReviewLeave = async (
    id: string,
    status: "APPROVED" | "REJECTED"
  ) => {
    setBusyId(id);
    try {
      await HrService.reviewLeave(id, { status });
      showToast(
        status === "APPROVED" ? "Demande de congé approuvée." : "Demande de congé refusée.",
        "success"
      );
      await loadData();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Erreur lors de la validation du congé."),
        "error"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewAdvance = async (
    id: string,
    status: "APPROVED" | "REJECTED"
  ) => {
    setBusyId(id);
    try {
      await HrService.reviewAdvance(id, { status });
      showToast(
        status === "APPROVED"
          ? "Avance approuvée. Vous pouvez maintenant la décaisser."
          : "Demande d'avance refusée.",
        "success"
      );
      await loadData();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Erreur lors de la validation de l'avance."),
        "error"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDisburse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disburseTarget) return;
    setDisbursing(true);
    try {
      await HrService.disburseAdvance(disburseTarget.id, {
        paymentMethod: disburseMethod,
        notes: disburseNotes.trim() || undefined,
      });
      showToast(
        `Avance de ${fmtXof(disburseTarget.amount)} décaissée (dépense SALARY créée automatiquement).`,
        "success"
      );
      setDisburseTarget(null);
      setDisburseNotes("");
      await loadData();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Impossible de décaisser cette avance."),
        "error"
      );
    } finally {
      setDisbursing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-muted-foreground">Mois avances :</span>
          <input
            type="month"
            value={targetMonth}
            onChange={(e) => setTargetMonth(e.target.value)}
            className="h-10 px-3 rounded-xl border border-input bg-background text-xs font-bold"
          />
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="h-10 px-3.5 rounded-xl border border-border bg-card text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Actualiser
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Chargement des demandes...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Congés & Absences */}
          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            <div className="px-4 py-3.5 border-b border-border bg-muted/30 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-muted-foreground">
              <CalendarDays className="h-4 w-4 text-primary" />
              Congés &amp; Absences ({leaves.length})
            </div>
            {leaves.length === 0 ? (
              <p className="p-8 text-center text-xs text-muted-foreground">
                Aucune demande de congé pour cette boutique.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {leaves.map((lv) => {
                  const meta = APPROVAL_STATUS_META[lv.status] || APPROVAL_STATUS_META.PENDING;
                  const isBusy = busyId === lv.id;
                  return (
                    <div key={lv.id} className="p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-black text-sm text-foreground">
                            {lv.employee?.fullName || "Employé"}
                          </p>
                          <p className="text-muted-foreground font-semibold">
                            {LEAVE_TYPE_LABELS[lv.type] || lv.type} · Du {fmtDate(lv.startDate)} au{" "}
                            {fmtDate(lv.endDate)} ({lv.daysCount} j)
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${meta.className}`}>
                          {meta.label}
                        </span>
                      </div>
                      {lv.reason && (
                        <p className="text-muted-foreground italic">{lv.reason}</p>
                      )}
                      {lv.status === "PENDING" && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReviewLeave(lv.id, "APPROVED")}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approuver
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReviewLeave(lv.id, "REJECTED")}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-secondary hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Refuser
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Avances sur salaire */}
          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            <div className="px-4 py-3.5 border-b border-border bg-muted/30 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-muted-foreground">
              <Wallet className="h-4 w-4 text-primary" />
              Avances sur Salaire — {targetMonth} ({advances.length})
            </div>
            {advances.length === 0 ? (
              <p className="p-8 text-center text-xs text-muted-foreground">
                Aucune demande d&apos;avance pour {targetMonth}.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {advances.map((adv) => {
                  const meta = ADVANCE_STATUS_META[adv.status] || ADVANCE_STATUS_META.PENDING;
                  const isBusy = busyId === adv.id;
                  return (
                    <div key={adv.id} className="p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-black text-sm text-foreground">
                            {adv.employee?.fullName || "Employé"} ·{" "}
                            <span className="text-primary dark:text-blue-300">
                              {fmtXof(adv.amount)}
                            </span>
                          </p>
                          <p className="text-muted-foreground">
                            Mois imputé : <strong>{adv.targetMonth}</strong> · Demandé le{" "}
                            {fmtDate(adv.createdAt)}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${meta.className}`}>
                          {meta.label}
                        </span>
                      </div>
                      {adv.reason && (
                        <p className="text-muted-foreground italic">{adv.reason}</p>
                      )}
                      {isAdmin && adv.status === "PENDING" && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReviewAdvance(adv.id, "APPROVED")}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approuver
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReviewAdvance(adv.id, "REJECTED")}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-secondary hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Refuser
                          </button>
                        </div>
                      )}
                      {isAdmin && adv.status === "APPROVED" && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setDisburseTarget(adv);
                              setDisburseMethod("CASH");
                              setDisburseNotes("");
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                          >
                            <Banknote className="h-4 w-4" />
                            Décaisser maintenant
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modale Décaissement Avance */}
      <Modal
        isOpen={!!disburseTarget}
        onClose={() => setDisburseTarget(null)}
        title={`Décaisser l'avance — ${disburseTarget?.employee?.fullName || ""}`}
        subtitle={
          disburseTarget
            ? `Montant : ${fmtXof(disburseTarget.amount)} · Crée automatiquement la dépense SALARY`
            : undefined
        }
        size="sm"
      >
        <form onSubmit={handleDisburse} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Mode de décaissement</label>
            <select
              value={disburseMethod}
              onChange={(e) => setDisburseMethod(e.target.value as HrPaymentMethod)}
              className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-semibold"
            >
              {(Object.keys(PAYMENT_METHOD_LABELS) as HrPaymentMethod[]).map((pm) => (
                <option key={pm} value={pm}>
                  {PAYMENT_METHOD_LABELS[pm]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Notes / Référence (optionnel)</label>
            <input
              type="text"
              value={disburseNotes}
              onChange={(e) => setDisburseNotes(e.target.value)}
              placeholder="Ex: Remis en espèces au comptoir"
              className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm"
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setDisburseTarget(null)}
            >
              Annuler
            </Button>
            <Button type="submit" variant="primary" className="h-11" loading={disbursing}>
              Confirmer le décaissement
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
