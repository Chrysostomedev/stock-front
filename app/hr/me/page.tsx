"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AppLayout from "@/components/layouts/AppLayout";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { BarcodeScannerModal } from "@/components/ui/BarcodeScannerModal";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/contexts/ToastContext";
import HrService, {
  getCurrentPeriod,
  getOrCreateDeviceId,
} from "@/services/hr.service";
import {
  AttendanceAction,
  HrEmployee,
  LeaveRequest,
  LeaveType,
  MyAttendanceResponse,
  Payslip,
  PerformanceRecord,
  SalaryAdvance,
} from "@/types/hr.types";
import {
  ADVANCE_STATUS_META,
  APPROVAL_STATUS_META,
  ATTENDANCE_STATUS_META,
  fmtDate,
  fmtTime,
  fmtXof,
  getApiErrorMessage,
  LEAVE_TYPE_LABELS,
  PAYSLIP_STATUS_META,
} from "@/components/hr/hr-ui-helpers";
import {
  QrCode,
  MapPin,
  Clock,
  CalendarDays,
  Wallet,
  Award,
  FileText,
  Download,
  CheckCircle2,
  AlertTriangle,
  Coffee,
  LogIn,
  LogOut,
  Plus,
  Loader2,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";

type MyHrTab = "attendance" | "requests" | "performance";

export default function HrMePage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<MyHrTab>("attendance");
  const [period, setPeriod] = useState<string>(getCurrentPeriod());
  const [loading, setLoading] = useState(true);

  const [employee, setEmployee] = useState<HrEmployee | null>(null);
  const [attendance, setAttendance] = useState<MyAttendanceResponse | null>(null);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [advances, setAdvances] = useState<SalaryAdvance[]>([]);
  const [performance, setPerformance] = useState<PerformanceRecord | null>(null);
  const [payslips, setPayslips] = useState<Payslip[]>([]);

  // Scanner QR & GPS state
  const [scanAction, setScanAction] = useState<AttendanceAction>("AUTO");
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isScanningSubmit, setIsScanningSubmit] = useState(false);
  const [lastScanResult, setLastScanResult] = useState<{
    ok: boolean;
    message: string;
    action?: string;
  } | null>(null);

  // Modales Demande de Congé & Demande d'Avance
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState<{
    type: LeaveType;
    startDate: string;
    endDate: string;
    reason: string;
  }>({
    type: "PAID_LEAVE",
    startDate: new Date().toISOString().split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
    reason: "",
  });
  const [submittingLeave, setSubmittingLeave] = useState(false);

  const [isAdvanceModalOpen, setIsAdvanceModalOpen] = useState(false);
  const [advanceForm, setAdvanceForm] = useState({
    amount: "",
    targetMonth: getCurrentPeriod(),
    reason: "",
  });
  const [submittingAdvance, setSubmittingAdvance] = useState(false);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, attRes, leavesRes, advRes, perfRes, payRes] =
        await Promise.all([
          HrService.getMyEmployee().catch(() => null),
          HrService.getMyAttendance().catch(() => null),
          HrService.getMyLeaves().catch(() => []),
          HrService.getMyAdvances().catch(() => []),
          HrService.getMyPerformance(period).catch(() => null),
          HrService.getMyPayslips().catch(() => []),
        ]);
      setEmployee(empRes);
      setAttendance(attRes);
      setLeaves(leavesRes);
      setAdvances(advRes);
      setPerformance(perfRes);
      setPayslips(payRes);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const getCurrentPosition = (): Promise<{ latitude: number; longitude: number } | null> => {
    return new Promise((resolve) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
      );
    });
  };

  const handleOpenScanner = (action: AttendanceAction = "AUTO") => {
    setScanAction(action);
    setLastScanResult(null);
    setIsScannerOpen(true);
  };

  const handleQrScanned = async (qrPayload: string) => {
    setIsScannerOpen(false);
    setIsScanningSubmit(true);
    try {
      const coords = await getCurrentPosition();
      const deviceId = getOrCreateDeviceId();

      const res = await HrService.scanAttendance({
        qrPayload: qrPayload.trim(),
        action: scanAction,
        ...(coords ? { latitude: coords.latitude, longitude: coords.longitude } : {}),
        deviceId,
      });

      setLastScanResult({
        ok: true,
        message: res.message || "Pointage enregistré avec succès !",
        action: String(res.action),
      });
      showToast(res.message || "Pointage enregistré !", "success");
      await loadAll();
    } catch (err: any) {
      const msg = getApiErrorMessage(
        err,
        "Pointage refusé : vérifiez votre position GPS ou que le QR Code n'est pas expiré."
      );
      setLastScanResult({ ok: false, message: msg });
      showToast(msg, "error");
    } finally {
      setIsScanningSubmit(false);
    }
  };

  const handleCreateLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingLeave(true);
    try {
      await HrService.createLeave({
        type: leaveForm.type,
        startDate: leaveForm.startDate,
        endDate: leaveForm.endDate,
        reason: leaveForm.reason.trim() || undefined,
      });
      showToast("Demande de congé envoyée pour validation.", "success");
      setIsLeaveModalOpen(false);
      setLeaveForm({
        type: "PAID_LEAVE",
        startDate: new Date().toISOString().split("T")[0],
        endDate: new Date().toISOString().split("T")[0],
        reason: "",
      });
      await loadAll();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Impossible d'envoyer la demande de congé."),
        "error"
      );
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleCreateAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(advanceForm.amount);
    if (!numeric || numeric <= 0) {
      showToast("Veuillez saisir un montant valide.", "error");
      return;
    }
    setSubmittingAdvance(true);
    try {
      await HrService.createAdvance({
        amount: numeric,
        targetMonth: advanceForm.targetMonth || getCurrentPeriod(),
        reason: advanceForm.reason.trim() || undefined,
      });
      showToast("Demande d'avance sur salaire envoyée.", "success");
      setIsAdvanceModalOpen(false);
      setAdvanceForm({ amount: "", targetMonth: getCurrentPeriod(), reason: "" });
      await loadAll();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(
          err,
          "Impossible d'envoyer la demande d'avance (vérifiez le plafond de 60%)."
        ),
        "error"
      );
    } finally {
      setSubmittingAdvance(false);
    }
  };

  const handleDownloadPdf = async (p: Payslip) => {
    setDownloadingPdfId(p.id);
    try {
      await HrService.downloadPayslipPdf(
        p.id,
        `bulletin-${p.period}-${(employee?.fullName || "employe").replace(/\s+/g, "-")}.pdf`
      );
      showToast("Bulletin PDF téléchargé.", "success");
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Impossible de télécharger le bulletin PDF."),
        "error"
      );
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const isAdminOrManager =
    user?.role === "ADMIN" ||
    user?.role === "SUPER_ADMIN" ||
    user?.role === "MANAGER";

  return (
    <AppLayout
      title="Mon Espace RH & Pointage"
      subtitle={
        employee
          ? `${employee.fullName} · ${employee.jobTitle || "Collaborateur"} · ${employee.shiftStart}–${employee.shiftEnd}`
          : "Pointez votre présence, suivez vos congés, avances et bulletins de paie"
      }
      rightElement={
        isAdminOrManager ? (
          <Link
            href="/hr/admin"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 transition-colors"
          >
            <ShieldCheck className="h-4 w-4" />
            Admin RH
          </Link>
        ) : undefined
      }
    >
      <div className="max-w-5xl mx-auto space-y-5 pb-24 md:pb-12">
        {/* ── HERO : CARTE DE POINTAGE ANTI-FRAUDE QR & GPS ── */}
        <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-gradient-to-br from-primary to-[#002868] text-white p-5 sm:p-6 shadow-lg space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold">
                <MapPin className="h-3.5 w-3.5" />
                Pointage de présence
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                {employee?.fullName || user?.name || "Bienvenue"}
              </h2>
              <p className="text-xs text-blue-100">
                {employee
                  ? `Horaires prévus : ${employee.shiftStart} – ${employee.shiftEnd} (tolérance ${employee.lateToleranceMinutes} min)`
                  : "Scannez le QR Code affiché en boutique ou sur l'écran de caisse."}
              </p>
            </div>

            <button
              type="button"
              disabled={isScanningSubmit}
              onClick={() => handleOpenScanner("AUTO")}
              className="inline-flex items-center justify-center gap-2.5 px-6 h-13 rounded-2xl bg-white text-primary font-black text-sm shadow-md hover:bg-blue-50 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 shrink-0"
            >
              {isScanningSubmit ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Validation GPS...
                </>
              ) : (
                <>
                  <QrCode className="h-5 w-5" />
                  Scanner pour Pointer
                </>
              )}
            </button>
          </div>

          {/* Boutons explicites Entrée / Pause / Sortie */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/15">
            {(
              [
                { action: "CHECK_IN" as const, label: "Pointer Entrée", Icon: LogIn },
                { action: "BREAK_START" as const, label: "Début Pause", Icon: Coffee },
                { action: "BREAK_END" as const, label: "Fin Pause", Icon: Clock },
                { action: "CHECK_OUT" as const, label: "Pointer Sortie", Icon: LogOut },
              ]
            ).map(({ action, label, Icon }) => (
              <button
                key={action}
                type="button"
                disabled={isScanningSubmit}
                onClick={() => handleOpenScanner(action)}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors cursor-pointer"
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {lastScanResult && (
            <div
              className={`rounded-xl p-3 text-xs font-bold flex items-start gap-2 ${
                lastScanResult.ok
                  ? "bg-emerald-500/20 border border-emerald-300/40 text-emerald-50"
                  : "bg-red-500/25 border border-red-300/40 text-red-50"
              }`}
            >
              {lastScanResult.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <span>{lastScanResult.message}</span>
            </div>
          )}
        </div>

        {/* Alerte si aucune fiche employé liée */}
        {!loading && !employee && (
          <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Aucune fiche employé n&apos;est encore associée à votre compte.</p>
              <p className="mt-0.5 opacity-90">
                Demandez à votre Administrateur ou Manager de lier votre compte utilisateur dans{" "}
                <strong>Admin RH → Équipe / Employés</strong> pour activer le pointage, les congés et les bulletins de paie.
              </p>
            </div>
          </div>
        )}

        {/* ── ONGLETS PERSONNELS (pilules tactiles mobile/tablette) ── */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 flex-1">
            {(
              [
                { id: "attendance" as const, label: "Mes Présences", Icon: Clock },
                { id: "requests" as const, label: "Congés & Avances", Icon: CalendarDays },
                { id: "performance" as const, label: "Performance & Bulletins", Icon: Award },
              ]
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 px-3.5 sm:px-4 h-10 sm:h-11 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 border ${
                  activeTab === id
                    ? "bg-primary text-white border-primary shadow-sm"
                    : "bg-card text-zinc-600 dark:text-zinc-300 border-border hover:border-primary/40"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="h-10 w-10 rounded-xl border border-border bg-card text-zinc-500 hover:bg-muted flex items-center justify-center cursor-pointer shrink-0"
            title="Actualiser"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        {/* ── ONGLET 1 : MES PRÉSENCES ── */}
        {activeTab === "attendance" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-border bg-card p-4">
                <span className="text-xs text-muted-foreground font-semibold">Jours présents</span>
                <p className="text-2xl font-black text-emerald-600 mt-1">
                  {attendance?.summary?.presentDays ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4">
                <span className="text-xs text-muted-foreground font-semibold">Retards</span>
                <p className="text-2xl font-black text-amber-600 mt-1">
                  {attendance?.summary?.lateDays ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4">
                <span className="text-xs text-muted-foreground font-semibold">Min. de retard</span>
                <p className="text-2xl font-black text-secondary mt-1">
                  {attendance?.summary?.totalLateMinutes ?? 0} min
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4">
                <span className="text-xs text-muted-foreground font-semibold">Heures travaillées</span>
                <p className="text-2xl font-black text-primary dark:text-blue-300 mt-1">
                  {Number(attendance?.summary?.totalWorkedHours ?? 0).toFixed(1)} h
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card overflow-hidden">
              <div className="px-4 py-3 border-b border-border bg-muted/30 text-xs font-black uppercase tracking-wider text-muted-foreground">
                Historique de mes pointages
              </div>
              {!attendance?.records?.length ? (
                <p className="p-8 text-center text-xs text-muted-foreground font-semibold">
                  Aucun pointage enregistré pour le moment.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {attendance.records.map((rec) => {
                    const meta = ATTENDANCE_STATUS_META[rec.status] || ATTENDANCE_STATUS_META.PRESENT;
                    return (
                      <div
                        key={rec.id}
                        className="p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-black text-foreground">{fmtDate(rec.date)}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.className}`}>
                            {meta.label}
                          </span>
                          {rec.isFlagged && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 dark:bg-red-950 text-secondary">
                              À vérifier
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-4 text-muted-foreground font-semibold">
                          <span>Entrée : <strong className="text-foreground">{fmtTime(rec.checkInAt)}</strong></span>
                          <span>Sortie : <strong className="text-foreground">{fmtTime(rec.checkOutAt)}</strong></span>
                          {rec.lateMinutes ? (
                            <span className="text-amber-600 font-bold">+{rec.lateMinutes}m retard</span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── ONGLET 2 : MES CONGÉS & AVANCES ── */}
        {activeTab === "requests" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 sm:max-w-lg gap-2.5">
              <Button
                variant="primary"
                className="h-11 text-xs sm:text-sm font-bold w-full"
                onClick={() => setIsLeaveModalOpen(true)}
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Demander un congé
              </Button>
              <Button
                variant="outline"
                className="h-11 text-xs sm:text-sm font-bold w-full"
                onClick={() => setIsAdvanceModalOpen(true)}
              >
                <Wallet className="h-4 w-4 mr-1.5 text-primary" />
                Demander une avance
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Mes congés */}
              <div className="rounded-2xl border border-border bg-card overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30 text-xs font-black uppercase tracking-wider text-muted-foreground">
                  Mes demandes de congés ({leaves.length})
                </div>
                {leaves.length === 0 ? (
                  <p className="p-8 text-center text-xs text-muted-foreground">
                    Aucune demande de congé.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {leaves.map((lv) => {
                      const meta = APPROVAL_STATUS_META[lv.status] || APPROVAL_STATUS_META.PENDING;
                      return (
                        <div key={lv.id} className="p-3.5 space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-foreground">
                              {LEAVE_TYPE_LABELS[lv.type] || lv.type}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.className}`}>
                              {meta.label}
                            </span>
                          </div>
                          <p className="text-muted-foreground">
                            Du {fmtDate(lv.startDate)} au {fmtDate(lv.endDate)} ({lv.daysCount} j)
                          </p>
                          {lv.reason && <p className="italic text-muted-foreground">{lv.reason}</p>}
                          {lv.reviewNote && (
                            <p className="text-[11px] font-semibold text-primary dark:text-blue-300">
                              Réponse : {lv.reviewNote}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Mes avances */}
              <div className="rounded-2xl border border-border bg-card overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30 text-xs font-black uppercase tracking-wider text-muted-foreground">
                  Mes avances sur salaire ({advances.length})
                </div>
                {advances.length === 0 ? (
                  <p className="p-8 text-center text-xs text-muted-foreground">
                    Aucune demande d&apos;avance.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {advances.map((adv) => {
                      const meta = ADVANCE_STATUS_META[adv.status] || ADVANCE_STATUS_META.PENDING;
                      return (
                        <div key={adv.id} className="p-3.5 space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-foreground">
                              {fmtXof(adv.amount)}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.className}`}>
                              {meta.label}
                            </span>
                          </div>
                          <p className="text-muted-foreground">
                            Mois imputé : <strong>{adv.targetMonth}</strong> · Demandé le {fmtDate(adv.createdAt)}
                          </p>
                          {adv.reason && <p className="italic text-muted-foreground">{adv.reason}</p>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── ONGLET 3 : MA PERFORMANCE & MES BULLETINS ── */}
        {activeTab === "performance" && (
          <div className="space-y-5">
            {/* Sélecteur mois performance */}
            <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 flex items-center justify-center">
                    <Award className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-foreground">Ma Performance Mensuelle</h3>
                    <p className="text-xs text-muted-foreground">Score global calculé sur 100 points</p>
                  </div>
                </div>
                <input
                  type="month"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-input bg-background text-xs font-bold"
                />
              </div>

              {performance ? (
                <div className="space-y-4">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-primary dark:text-blue-300">
                      {Math.round(performance.totalScore)}
                    </span>
                    <span className="text-sm font-bold text-muted-foreground">/ 100</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {[
                      { label: "Assiduité & Ponctualité", val: performance.attendanceScore, max: 25, color: "bg-emerald-500" },
                      { label: "Fiabilité de Caisse", val: performance.cashReliabilityScore, max: 30, color: "bg-primary" },
                      { label: "Productivité Ventes", val: performance.salesProductivityScore, max: 25, color: "bg-amber-500" },
                      { label: "Évaluation Manager", val: performance.managerScore, max: 20, color: "bg-purple-500" },
                    ].map((bar) => (
                      <div key={bar.label} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-foreground">{bar.label}</span>
                          <span className="text-muted-foreground">
                            {Number(bar.val || 0).toFixed(1)} / {bar.max}
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full ${bar.color} transition-all`}
                            style={{ width: `${Math.min(100, (Number(bar.val || 0) / bar.max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {performance.managerComment && (
                    <div className="rounded-xl bg-muted/40 border border-border p-3 text-xs">
                      <span className="font-bold text-foreground">Commentaire du manager : </span>
                      <span className="text-muted-foreground">{performance.managerComment}</span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  Aucune donnée de performance disponible pour la période {period}.
                </p>
              )}
            </div>

            {/* Mes bulletins de paie */}
            <div className="rounded-2xl border border-border bg-card overflow-hidden">
              <div className="px-4 py-3 border-b border-border bg-muted/30 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-muted-foreground">
                <FileText className="h-4 w-4 text-primary" />
                Mes bulletins de paie ({payslips.length})
              </div>
              {payslips.length === 0 ? (
                <p className="p-8 text-center text-xs text-muted-foreground">
                  Aucun bulletin validé ou payé disponible pour le moment.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {payslips.map((p) => {
                    const meta = PAYSLIP_STATUS_META[p.status] || PAYSLIP_STATUS_META.VALIDATED;
                    return (
                      <div
                        key={p.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-foreground">
                              Bulletin {p.period}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.className}`}>
                              {meta.label}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Brut : <strong>{fmtXof(p.grossSalary)}</strong> · Avances déduites :{" "}
                            <strong>{fmtXof(p.advancesDeducted)}</strong> · Net à payer :{" "}
                            <strong className="text-emerald-600">{fmtXof(p.netSalary)}</strong>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(p)}
                          disabled={downloadingPdfId === p.id}
                          className="inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          {downloadingPdfId === p.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                          Télécharger PDF
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Scanner QR Caméra */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={handleQrScanned}
        title="Scanner le QR Code de pointage"
        subtitle="Visez le QR Code affiché en boutique ou sur la borne de caisse"
      />

      {/* Modale Demande de Congé */}
      <Modal
        isOpen={isLeaveModalOpen}
        onClose={() => setIsLeaveModalOpen(false)}
        title="Demander un congé / une absence"
        size="md"
      >
        <form onSubmit={handleCreateLeave} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground block">Type d&apos;absence</label>
            <select
              value={leaveForm.type}
              onChange={(e) => setLeaveForm({ ...leaveForm, type: e.target.value as LeaveType })}
              className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-semibold"
            >
              {(Object.keys(LEAVE_TYPE_LABELS) as LeaveType[]).map((t) => (
                <option key={t} value={t}>
                  {LEAVE_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground block">Date début</label>
              <input
                type="date"
                required
                value={leaveForm.startDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-semibold"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground block">Date fin</label>
              <input
                type="date"
                required
                value={leaveForm.endDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-semibold"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground block">Motif (optionnel)</label>
            <textarea
              rows={3}
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
              placeholder="Précisez la raison de votre demande..."
              className="w-full p-3 rounded-xl border border-input bg-background text-sm resize-none"
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" className="h-11" onClick={() => setIsLeaveModalOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" variant="primary" className="h-11" loading={submittingLeave}>
              Envoyer la demande
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modale Demande d'Avance */}
      <Modal
        isOpen={isAdvanceModalOpen}
        onClose={() => setIsAdvanceModalOpen(false)}
        title="Demander une avance sur salaire"
        subtitle="Plafonnée à 60% de votre salaire mensuel"
        size="md"
      >
        <form onSubmit={handleCreateAdvance} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground block">Montant souhaité (XOF) *</label>
              <input
                type="number"
                min={1000}
                required
                value={advanceForm.amount}
                onChange={(e) => setAdvanceForm({ ...advanceForm, amount: e.target.value })}
                placeholder="Ex: 50000"
                className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground block">Mois d&apos;imputation</label>
              <input
                type="month"
                required
                value={advanceForm.targetMonth}
                onChange={(e) => setAdvanceForm({ ...advanceForm, targetMonth: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-semibold"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground block">Motif (optionnel)</label>
            <textarea
              rows={3}
              value={advanceForm.reason}
              onChange={(e) => setAdvanceForm({ ...advanceForm, reason: e.target.value })}
              placeholder="Ex: Frais de scolarité, urgence familiale..."
              className="w-full p-3 rounded-xl border border-input bg-background text-sm resize-none"
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" className="h-11" onClick={() => setIsAdvanceModalOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" variant="primary" className="h-11" loading={submittingAdvance}>
              Soumettre l&apos;avance
            </Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
