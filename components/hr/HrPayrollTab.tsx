"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileText,
  Calculator,
  Edit2,
  Lock,
  Banknote,
  Download,
  Mail,
  Loader2,
  RefreshCw,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { useToast } from "@/contexts/ToastContext";
import HrService, { getCurrentPeriod } from "@/services/hr.service";
import { HrPaymentMethod, Payslip } from "@/types/hr.types";
import {
  fmtXof,
  getApiErrorMessage,
  PAYMENT_METHOD_LABELS,
  PAYSLIP_STATUS_META,
} from "./hr-ui-helpers";

interface HrPayrollTabProps {
  shopId: string;
}

export function HrPayrollTab({ shopId }: HrPayrollTabProps) {
  const { showToast } = useToast();
  const [period, setPeriod] = useState(getCurrentPeriod());
  const [payslips, setPayslips] = useState<Payslip[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modale Ajustement DRAFT
  const [editTarget, setEditTarget] = useState<Payslip | null>(null);
  const [editForm, setEditForm] = useState({
    bonusAmount: 0,
    overtimeAmount: 0,
    absenceDeduction: 0,
    otherDeduction: 0,
    notes: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Modale Marquer Payé
  const [payTarget, setPayTarget] = useState<Payslip | null>(null);
  const [payMethod, setPayMethod] = useState<HrPaymentMethod>("CASH");
  const [payNotes, setPayNotes] = useState("");
  const [paying, setPaying] = useState(false);

  // Modale Envoi Email
  const [emailTarget, setEmailTarget] = useState<Payslip | null>(null);
  const [emailTo, setEmailTo] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);

  const loadPayslips = useCallback(async () => {
    if (!shopId) return;
    setLoading(true);
    try {
      const list = await HrService.getShopPayslips(shopId, period);
      setPayslips(list);
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Impossible de charger les bulletins de paie."),
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [shopId, period, showToast]);

  useEffect(() => {
    void loadPayslips();
  }, [loadPayslips]);

  const totals = useMemo(() => {
    return payslips.reduce(
      (acc, p) => ({
        gross: acc.gross + Number(p.grossSalary || 0),
        advances: acc.advances + Number(p.advancesDeducted || 0),
        net: acc.net + Number(p.netSalary || 0),
      }),
      { gross: 0, advances: 0, net: 0 }
    );
  }, [payslips]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await HrService.generatePayroll({ shopId, period });
      showToast(
        `${res.count} bulletin(s) généré(s) pour ${period} (Net total : ${fmtXof(res.totalNet)}).`,
        "success"
      );
      await loadPayslips();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Impossible de générer la paie pour ce mois."),
        "error"
      );
    } finally {
      setGenerating(false);
    }
  };

  const openEdit = (p: Payslip) => {
    setEditTarget(p);
    setEditForm({
      bonusAmount: Number(p.bonusAmount || 0),
      overtimeAmount: Number(p.overtimeAmount || 0),
      absenceDeduction: Number(p.absenceDeduction || 0),
      otherDeduction: Number(p.otherDeduction || 0),
      notes: p.notes || "",
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await HrService.updatePayslip(editTarget.id, {
        bonusAmount: Number(editForm.bonusAmount || 0),
        overtimeAmount: Number(editForm.overtimeAmount || 0),
        absenceDeduction: Number(editForm.absenceDeduction || 0),
        otherDeduction: Number(editForm.otherDeduction || 0),
        notes: editForm.notes.trim() || undefined,
      });
      showToast("Bulletin ajusté avec succès.", "success");
      setEditTarget(null);
      await loadPayslips();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Erreur lors de l'ajustement du bulletin."),
        "error"
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleValidate = async (p: Payslip) => {
    setBusyId(p.id);
    try {
      await HrService.validatePayslip(p.id);
      showToast(`Bulletin de ${p.employee?.fullName || "l'employé"} validé et verrouillé.`, "success");
      await loadPayslips();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Erreur lors de la validation du bulletin."),
        "error"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setPaying(true);
    try {
      await HrService.payPayslip(payTarget.id, {
        paymentMethod: payMethod,
        notes: payNotes.trim() || undefined,
      });
      showToast(
        `Salaire payé (${fmtXof(payTarget.netSalary)}) — dépense SALARY enregistrée automatiquement.`,
        "success"
      );
      setPayTarget(null);
      setPayNotes("");
      await loadPayslips();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Erreur lors du paiement du bulletin."),
        "error"
      );
    } finally {
      setPaying(false);
    }
  };

  const handleDownloadPdf = async (p: Payslip) => {
    setBusyId(p.id);
    try {
      await HrService.downloadPayslipPdf(
        p.id,
        `bulletin-${p.period}-${(p.employee?.fullName || "employe").replace(/\s+/g, "-")}.pdf`
      );
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Erreur lors du téléchargement du PDF."),
        "error"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailTarget) return;
    setSendingEmail(true);
    try {
      const res = await HrService.sendPayslipEmail(emailTarget.id, {
        email: emailTo.trim() || undefined,
      });
      showToast(res?.message || "Bulletin PDF envoyé par email !", "success");
      setEmailTarget(null);
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Impossible d'envoyer le bulletin par email."),
        "error"
      );
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-muted-foreground">Mois de paie :</span>
          <input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="h-10 px-3 rounded-xl border border-input bg-background text-xs font-bold"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadPayslips}
            disabled={loading}
            className="h-10 px-3 rounded-xl border border-border bg-card text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualiser
          </button>
          <Button
            variant="primary"
            className="h-10 text-xs font-bold"
            loading={generating}
            onClick={handleGenerate}
          >
            <Calculator className="h-4 w-4 mr-1.5" />
            Générer / Recalculer la paie
          </Button>
        </div>
      </div>

      {/* KPIs Paie */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl border border-border bg-card p-4">
          <span className="text-xs font-semibold text-muted-foreground">Masse salariale brute</span>
          <p className="text-xl font-black text-foreground mt-1">{fmtXof(totals.gross)}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <span className="text-xs font-semibold text-muted-foreground">Total avances déduites</span>
          <p className="text-xl font-black text-amber-600 mt-1">-{fmtXof(totals.advances)}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 p-4">
          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Total Net à payer</span>
          <p className="text-xl font-black text-emerald-700 dark:text-emerald-300 mt-1">
            {fmtXof(totals.net)}
          </p>
        </div>
      </div>

      {/* Tableau Bulletins */}
      {loading ? (
        <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Chargement des bulletins...
        </div>
      ) : payslips.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center space-y-2">
          <FileText className="h-9 w-9 mx-auto text-zinc-300 dark:text-zinc-600" />
          <p className="text-sm font-bold text-foreground">
            Aucun bulletin généré pour {period}
          </p>
          <p className="text-xs text-muted-foreground">
            Cliquez sur « Générer / Recalculer la paie » pour créer les brouillons de l&apos;équipe.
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
                    <th className="py-3 px-4 text-right font-bold">Brut</th>
                    <th className="py-3 px-4 text-right font-bold">Avances / Ret.</th>
                    <th className="py-3 px-4 text-right font-bold">Net à payer</th>
                    <th className="py-3 px-4 font-bold">Statut</th>
                    <th className="py-3 px-4 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {payslips.map((p) => {
                    const meta = PAYSLIP_STATUS_META[p.status] || PAYSLIP_STATUS_META.DRAFT;
                    const totalDed =
                      Number(p.advancesDeducted || 0) +
                      Number(p.absenceDeduction || 0) +
                      Number(p.otherDeduction || 0);
                    const isBusy = busyId === p.id;

                    return (
                      <tr key={p.id} className="hover:bg-muted/20">
                        <td className="py-3.5 px-4">
                          <p className="font-black text-foreground">
                            {p.employee?.fullName || "Employé"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {p.employee?.jobTitle || "Collaborateur"}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold whitespace-nowrap">
                          {fmtXof(p.grossSalary)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-amber-600 font-bold whitespace-nowrap">
                          -{fmtXof(totalDed)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-black text-emerald-600 whitespace-nowrap">
                          {fmtXof(p.netSalary)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${meta.className}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            {p.status === "DRAFT" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEdit(p)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border text-xs font-bold hover:border-primary cursor-pointer"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                  Ajuster
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleValidate(p)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-white text-xs font-bold hover:bg-primary/90 cursor-pointer disabled:opacity-50"
                                >
                                  <Lock className="h-3.5 w-3.5" />
                                  Valider
                                </button>
                              </>
                            )}
                            {p.status === "VALIDATED" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPayTarget(p);
                                  setPayMethod("CASH");
                                  setPayNotes("");
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                              >
                                <Banknote className="h-3.5 w-3.5" />
                                Marquer Payé
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDownloadPdf(p)}
                              title="Télécharger PDF A4"
                              className="p-2 rounded-lg border border-border text-foreground hover:border-primary cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEmailTarget(p);
                                setEmailTo(p.employee?.email || "");
                              }}
                              title="Envoyer le bulletin par email"
                              className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 hover:bg-blue-100 cursor-pointer"
                            >
                              <Mail className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Vue Mobile & Tablette (< lg) : Cartes Bulletin */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:hidden gap-3">
            {payslips.map((p) => {
              const meta = PAYSLIP_STATUS_META[p.status] || PAYSLIP_STATUS_META.DRAFT;
              const totalDed =
                Number(p.advancesDeducted || 0) +
                Number(p.absenceDeduction || 0) +
                Number(p.otherDeduction || 0);
              const isBusy = busyId === p.id;

              return (
                <div
                  key={p.id}
                  className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm flex flex-col justify-between"
                >
                  <div className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-black text-sm text-foreground truncate">
                          {p.employee?.fullName || "Employé"}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {p.employee?.jobTitle || "Collaborateur"} · {p.period}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-muted/40 border border-border text-xs">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                          Brut
                        </span>
                        <span className="font-bold text-foreground">
                          {fmtXof(p.grossSalary)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                          Retenues
                        </span>
                        <span className="font-bold text-amber-600">
                          -{fmtXof(totalDed)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                          Net à payer
                        </span>
                        <span className="font-black text-emerald-600">
                          {fmtXof(p.netSalary)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-3.5 py-2.5 bg-muted/30 border-t border-border flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {p.status === "DRAFT" && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="h-9 px-3 rounded-xl border border-border bg-background text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            Ajuster
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleValidate(p)}
                            className="h-9 px-3 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Valider
                          </button>
                        </>
                      )}
                      {p.status === "VALIDATED" && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayTarget(p);
                            setPayMethod("CASH");
                            setPayNotes("");
                          }}
                          className="h-9 px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Banknote className="h-4 w-4" />
                          Marquer Payé
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDownloadPdf(p)}
                        className="h-9 px-2.5 rounded-xl border border-border bg-background text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEmailTarget(p);
                          setEmailTo(p.employee?.email || "");
                        }}
                        className="h-9 px-2.5 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Email
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Modale Ajustement Brouillon */}
      <Modal
        isOpen={!!editTarget}
        onClose={() => setEditTarget(null)}
        title={`Ajuster le bulletin — ${editTarget?.employee?.fullName || ""}`}
        subtitle={`Période ${editTarget?.period || ""}`}
        size="md"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Primes (XOF)</label>
              <input
                type="number"
                min={0}
                value={editForm.bonusAmount}
                onChange={(e) =>
                  setEditForm({ ...editForm, bonusAmount: Number(e.target.value) || 0 })
                }
                className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Heures sup. (XOF)</label>
              <input
                type="number"
                min={0}
                value={editForm.overtimeAmount}
                onChange={(e) =>
                  setEditForm({ ...editForm, overtimeAmount: Number(e.target.value) || 0 })
                }
                className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Retenue absences (XOF)</label>
              <input
                type="number"
                min={0}
                value={editForm.absenceDeduction}
                onChange={(e) =>
                  setEditForm({ ...editForm, absenceDeduction: Number(e.target.value) || 0 })
                }
                className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Autres retenues (XOF)</label>
              <input
                type="number"
                min={0}
                value={editForm.otherDeduction}
                onChange={(e) =>
                  setEditForm({ ...editForm, otherDeduction: Number(e.target.value) || 0 })
                }
                className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-bold"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Notes</label>
            <textarea
              rows={2}
              value={editForm.notes}
              onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              className="w-full p-3 rounded-xl border border-input bg-background text-sm resize-none"
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" className="h-11" onClick={() => setEditTarget(null)}>
              Annuler
            </Button>
            <Button type="submit" variant="primary" className="h-11" loading={savingEdit}>
              Enregistrer l&apos;ajustement
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modale Marquer Payé */}
      <Modal
        isOpen={!!payTarget}
        onClose={() => setPayTarget(null)}
        title={`Payer le salaire — ${payTarget?.employee?.fullName || ""}`}
        subtitle={
          payTarget
            ? `Net à payer : ${fmtXof(payTarget.netSalary)} · La dépense SALARY sera créée automatiquement.`
            : undefined
        }
        size="sm"
      >
        <form onSubmit={handlePay} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Mode de règlement</label>
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as HrPaymentMethod)}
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
            <label className="text-xs font-bold block">Notes / Référence</label>
            <input
              type="text"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder="Ex: Virement Wave confirmé"
              className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm"
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" className="h-11" onClick={() => setPayTarget(null)}>
              Annuler
            </Button>
            <Button type="submit" variant="primary" className="h-11" loading={paying}>
              Confirmer le paiement
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modale Envoi Email Bulletin */}
      <Modal
        isOpen={!!emailTarget}
        onClose={() => setEmailTarget(null)}
        title="Envoyer le bulletin PDF par email"
        subtitle={emailTarget?.employee?.fullName || ""}
        size="sm"
      >
        <form onSubmit={handleSendEmail} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Email du destinataire *</label>
            <input
              type="email"
              required
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              placeholder="employe@boutique.com"
              className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm"
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" className="h-11" onClick={() => setEmailTarget(null)}>
              Annuler
            </Button>
            <Button type="submit" variant="primary" className="h-11" loading={sendingEmail}>
              Envoyer le PDF
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
