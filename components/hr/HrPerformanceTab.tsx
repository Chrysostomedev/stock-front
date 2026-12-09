"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Award, Star, Loader2, RefreshCw, Trophy } from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { useToast } from "@/contexts/ToastContext";
import HrService, { getCurrentPeriod } from "@/services/hr.service";
import { PerformanceRecord } from "@/types/hr.types";
import { fmtXof, getApiErrorMessage } from "./hr-ui-helpers";

interface HrPerformanceTabProps {
  shopId: string;
}

export function HrPerformanceTab({ shopId }: HrPerformanceTabProps) {
  const { showToast } = useToast();
  const [period, setPeriod] = useState(getCurrentPeriod());
  const [records, setRecords] = useState<PerformanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [rateTarget, setRateTarget] = useState<PerformanceRecord | null>(null);
  const [managerScore, setManagerScore] = useState<number>(15);
  const [managerComment, setManagerComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadPerformance = useCallback(async () => {
    if (!shopId) return;
    setLoading(true);
    try {
      const list = await HrService.getShopPerformance(shopId, period);
      const sorted = [...list].sort(
        (a, b) => Number(b.totalScore || 0) - Number(a.totalScore || 0)
      );
      setRecords(sorted);
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Impossible de charger le classement de performance."),
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [shopId, period, showToast]);

  useEffect(() => {
    void loadPerformance();
  }, [loadPerformance]);

  const openRateModal = (rec: PerformanceRecord) => {
    setRateTarget(rec);
    setManagerScore(Math.round(Number(rec.managerScore ?? 15)));
    setManagerComment(rec.managerComment || "");
  };

  const handleRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rateTarget) return;
    setSubmitting(true);
    try {
      await HrService.rateEmployee(rateTarget.employeeId, {
        period,
        managerScore: Math.max(0, Math.min(20, Number(managerScore) || 0)),
        managerComment: managerComment.trim() || undefined,
      });
      showToast(`Note manager enregistrée pour ${rateTarget.fullName}.`, "success");
      setRateTarget(null);
      await loadPerformance();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Erreur lors de l'enregistrement de la note."),
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-muted-foreground">Période :</span>
          <input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="h-10 px-3 rounded-xl border border-input bg-background text-xs font-bold"
          />
        </div>
        <button
          type="button"
          onClick={loadPerformance}
          disabled={loading}
          className="h-10 px-3.5 rounded-xl border border-border bg-card text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Recalculer
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Calcul des scores de performance...
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center space-y-2">
          <Award className="h-9 w-9 mx-auto text-zinc-300 dark:text-zinc-600" />
          <p className="text-sm font-bold text-foreground">
            Aucune donnée de performance pour {period}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {records.map((rec, idx) => (
            <div
              key={rec.employeeId}
              className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3.5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${
                      idx === 0
                        ? "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300"
                        : "bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300"
                    }`}
                  >
                    {idx === 0 ? <Trophy className="h-5 w-5" /> : `#${idx + 1}`}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-black text-foreground truncate">
                      {rec.fullName}
                    </h4>
                    <p className="text-xs text-muted-foreground truncate">
                      {rec.jobTitle || "Collaborateur"}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-2xl font-black text-primary dark:text-blue-300">
                    {Math.round(Number(rec.totalScore || 0))}
                  </span>
                  <span className="text-xs font-bold text-muted-foreground">/100</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {[
                  { label: "Assiduité", val: rec.attendanceScore, max: 25, bg: "bg-emerald-500" },
                  { label: "Caisse", val: rec.cashReliabilityScore, max: 30, bg: "bg-primary" },
                  { label: "Ventes", val: rec.salesProductivityScore, max: 25, bg: "bg-amber-500" },
                  { label: "Manager", val: rec.managerScore, max: 20, bg: "bg-purple-500" },
                ].map((s) => (
                  <div key={s.label} className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="text-muted-foreground">{s.label}</span>
                      <span className="font-bold text-foreground">
                        {Number(s.val || 0).toFixed(1)}/{s.max}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full ${s.bg}`}
                        style={{
                          width: `${Math.min(100, (Number(s.val || 0) / s.max) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {rec.metrics && (
                <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground pt-1 border-t border-border">
                  {rec.metrics.salesTotal !== undefined && (
                    <span>
                      CA : <strong className="text-foreground">{fmtXof(rec.metrics.salesTotal)}</strong>
                    </span>
                  )}
                  {rec.metrics.cashDiscrepancy !== undefined && (
                    <span>
                      Écart caisse :{" "}
                      <strong className="text-foreground">{fmtXof(rec.metrics.cashDiscrepancy)}</strong>
                    </span>
                  )}
                  {rec.metrics.lateDays !== undefined && (
                    <span>
                      Retards : <strong className="text-foreground">{rec.metrics.lateDays}j</strong>
                    </span>
                  )}
                  {rec.metrics.totalDiscounts !== undefined && (
                    <span>
                      Remises :{" "}
                      <strong
                        className={
                          Number(rec.metrics.discountRatePct || 0) > 5
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-foreground"
                        }
                      >
                        {fmtXof(rec.metrics.totalDiscounts)}
                        {rec.metrics.discountRatePct !== undefined &&
                          ` (${Number(rec.metrics.discountRatePct).toFixed(1)}%)`}
                      </strong>
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <p className="text-[11px] italic text-muted-foreground truncate">
                  {rec.managerComment || "Aucun commentaire manager"}
                </p>
                <button
                  type="button"
                  onClick={() => openRateModal(rec)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 text-xs font-bold hover:bg-blue-100 cursor-pointer shrink-0"
                >
                  <Star className="h-3.5 w-3.5" />
                  Noter (/20)
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modale Notation Manager /20 */}
      <Modal
        isOpen={!!rateTarget}
        onClose={() => setRateTarget(null)}
        title={`Noter — ${rateTarget?.fullName || ""}`}
        subtitle={`Évaluation manager pour la période ${period}`}
        size="sm"
      >
        <form onSubmit={handleRate} className="space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-bold">
              <span>Note manager (0 à 20)</span>
              <span className="text-primary dark:text-blue-300 text-base font-black">
                {managerScore} / 20
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              step={1}
              value={managerScore}
              onChange={(e) => setManagerScore(Number(e.target.value))}
              className="w-full accent-primary cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Commentaire (optionnel)</label>
            <textarea
              rows={3}
              value={managerComment}
              onChange={(e) => setManagerComment(e.target.value)}
              placeholder="Ex: Très bon accueil client, excellente rigueur en caisse..."
              className="w-full p-3 rounded-xl border border-input bg-background text-sm resize-none"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setRateTarget(null)}
            >
              Annuler
            </Button>
            <Button type="submit" variant="primary" className="h-11" loading={submitting}>
              Enregistrer la note
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
