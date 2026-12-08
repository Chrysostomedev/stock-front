"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { useToast } from "@/contexts/ToastContext";
import HrService from "@/services/hr.service";
import { AttendanceRecord, AttendanceStatus } from "@/types/hr.types";
import {
  ATTENDANCE_STATUS_META,
  fmtDate,
  fmtTime,
  getApiErrorMessage,
} from "./hr-ui-helpers";

interface HrAttendanceSheetTabProps {
  shopId: string;
}

export function HrAttendanceSheetTab({ shopId }: HrAttendanceSheetTabProps) {
  const { showToast } = useToast();
  const [date, setDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [flaggedCount, setFlaggedCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [regTarget, setRegTarget] = useState<AttendanceRecord | null>(null);
  const [regStatus, setRegStatus] = useState<AttendanceStatus>("PRESENT");
  const [regNotes, setRegNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadAttendance = useCallback(async () => {
    if (!shopId) return;
    setLoading(true);
    try {
      const res = await HrService.getShopAttendance(shopId, {
        date: flaggedOnly ? undefined : date,
        flaggedOnly: flaggedOnly || undefined,
      });
      setRecords(res.records || []);
      setFlaggedCount(res.flaggedCount || 0);
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Impossible de charger la feuille de présence."),
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [shopId, date, flaggedOnly, showToast]);

  useEffect(() => {
    void loadAttendance();
  }, [loadAttendance]);

  const openRegularize = (rec: AttendanceRecord) => {
    setRegTarget(rec);
    setRegStatus(rec.status === "SUSPICIOUS" ? "PRESENT" : rec.status);
    setRegNotes(rec.notes || "");
  };

  const handleRegularize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regTarget) return;
    setSubmitting(true);
    try {
      await HrService.regularizeAttendance(regTarget.id, {
        status: regStatus,
        isFlagged: false,
        notes: regNotes.trim() || undefined,
      });
      showToast("Pointage régularisé et validé.", "success");
      setRegTarget(null);
      await loadAttendance();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Erreur lors de la régularisation du pointage."),
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            value={date}
            disabled={flaggedOnly}
            onChange={(e) => setDate(e.target.value)}
            className="h-10 px-3 rounded-xl border border-input bg-background text-xs font-bold disabled:opacity-50"
          />

          <label className="inline-flex items-center gap-2 px-3.5 h-10 rounded-xl border border-border bg-card text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={flaggedOnly}
              onChange={(e) => setFlaggedOnly(e.target.checked)}
              className="h-4 w-4 accent-secondary rounded"
            />
            <ShieldAlert className="h-4 w-4 text-secondary" />
            <span>Anomalies uniquement ({flaggedCount})</span>
          </label>
        </div>

        <button
          type="button"
          onClick={loadAttendance}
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
          Chargement des présences...
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center space-y-2">
          <Clock className="h-9 w-9 mx-auto text-zinc-300 dark:text-zinc-600" />
          <p className="text-sm font-bold text-foreground">
            {flaggedOnly
              ? "Aucune anomalie de pointage à traiter !"
              : `Aucun pointage enregistré pour le ${fmtDate(date)}.`}
          </p>
        </div>
      ) : (
        <>
          {/* Vue Desktop (lg+) : Tableau */}
          <div className="hidden lg:block rounded-2xl border border-border bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="py-3 px-4 font-bold">Employé</th>
                    <th className="py-3 px-4 font-bold">Date</th>
                    <th className="py-3 px-4 font-bold">Entrée / Sortie</th>
                    <th className="py-3 px-4 font-bold">Statut</th>
                    <th className="py-3 px-4 font-bold">Détail / Alerte</th>
                    <th className="py-3 px-4 text-right font-bold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {records.map((rec) => {
                    const meta =
                      ATTENDANCE_STATUS_META[rec.status] || ATTENDANCE_STATUS_META.PRESENT;
                    return (
                      <tr
                        key={rec.id}
                        className={
                          rec.isFlagged || rec.status === "SUSPICIOUS"
                            ? "bg-red-50/40 dark:bg-red-950/15"
                            : "hover:bg-muted/20"
                        }
                      >
                        <td className="py-3.5 px-4 font-bold text-foreground">
                          {rec.employee?.fullName || rec.employeeId.slice(0, 8)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-muted-foreground">
                          {fmtDate(rec.date)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap font-semibold">
                          {fmtTime(rec.checkInAt)} → {fmtTime(rec.checkOutAt)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${meta.className}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-muted-foreground">
                          {rec.isFlagged || rec.flagReason ? (
                            <span className="inline-flex items-center gap-1 text-secondary font-bold">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                              {rec.flagReason || "Pointage signalé"}
                            </span>
                          ) : rec.lateMinutes ? (
                            <span className="text-amber-600 font-semibold">
                              +{rec.lateMinutes} min de retard
                            </span>
                          ) : (
                            rec.notes || "RAS"
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openRegularize(rec)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold hover:bg-primary/90 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Régulariser
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Vue Mobile & Tablette (< lg) : Cartes */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:hidden gap-3">
            {records.map((rec) => {
              const meta =
                ATTENDANCE_STATUS_META[rec.status] || ATTENDANCE_STATUS_META.PRESENT;
              const isAlert = rec.isFlagged || rec.status === "SUSPICIOUS";
              return (
                <div
                  key={rec.id}
                  className={`rounded-2xl border bg-card overflow-hidden shadow-sm flex flex-col justify-between ${
                    isAlert
                      ? "border-red-300 dark:border-red-900"
                      : "border-border"
                  }`}
                >
                  <div className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-black text-sm text-foreground truncate">
                          {rec.employee?.fullName || rec.employeeId.slice(0, 8)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {fmtDate(rec.date)}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-muted/40 border border-border text-xs">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                          Entrée
                        </span>
                        <span className="font-black text-foreground">
                          {fmtTime(rec.checkInAt)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                          Sortie
                        </span>
                        <span className="font-black text-foreground">
                          {fmtTime(rec.checkOutAt)}
                        </span>
                      </div>
                    </div>

                    {(isAlert || rec.flagReason || rec.lateMinutes || rec.notes) && (
                      <div
                        className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-start gap-1.5 ${
                          isAlert
                            ? "bg-red-50 dark:bg-red-950/40 text-secondary"
                            : rec.lateMinutes
                            ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                            : "bg-muted/40 text-muted-foreground"
                        }`}
                      >
                        {isAlert && <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />}
                        <span>
                          {isAlert
                            ? rec.flagReason || "Anomalie de pointage à vérifier"
                            : rec.lateMinutes
                            ? `+${rec.lateMinutes} min de retard`
                            : rec.notes}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="px-3.5 py-2.5 bg-muted/30 border-t border-border">
                    <button
                      type="button"
                      onClick={() => openRegularize(rec)}
                      className="w-full h-10 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Régulariser / Valider
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Modale Régularisation */}
      <Modal
        isOpen={!!regTarget}
        onClose={() => setRegTarget(null)}
        title={`Régulariser — ${regTarget?.employee?.fullName || ""}`}
        subtitle={regTarget ? `Pointage du ${fmtDate(regTarget.date)}` : undefined}
        size="sm"
      >
        <form onSubmit={handleRegularize} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Nouveau statut</label>
            <select
              value={regStatus}
              onChange={(e) => setRegStatus(e.target.value as AttendanceStatus)}
              className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-semibold"
            >
              <option value="PRESENT">Présent (Validé)</option>
              <option value="LATE">En retard</option>
              <option value="HALF_DAY">Demi-journée</option>
              <option value="ON_LEAVE">En congé</option>
              <option value="ABSENT">Absent</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Note de régularisation</label>
            <textarea
              rows={3}
              value={regNotes}
              onChange={(e) => setRegNotes(e.target.value)}
              placeholder="Ex: Présence confirmée par le gérant, oubli de sortie..."
              className="w-full p-3 rounded-xl border border-input bg-background text-sm resize-none"
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setRegTarget(null)}
            >
              Annuler
            </Button>
            <Button type="submit" variant="primary" className="h-11" loading={submitting}>
              Valider &amp; Lever l&apos;anomalie
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
