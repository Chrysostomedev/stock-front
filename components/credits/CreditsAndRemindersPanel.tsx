"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Wallet,
  Mail,
  Send,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  MessageCircle,
  Banknote,
  Smartphone,
  CreditCard,
  Loader2,
  X,
  History,
} from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { useAuth } from "@/hooks/useAuth";
import DebtReminderService, {
  DebtReminderCandidate,
  SendAllDebtRemindersResponse,
} from "@/services/debt-reminder.service";
import CreditPaymentService from "@/services/credit-payment.service";
import CustomerService from "@/services/customer.service";
import ShopService, { Shop } from "@/services/shop.service";
import CashSessionService from "@/services/super/cashSession.service";
import QuincCashSessionService from "@/services/quinc/cashSession.service";
import { CreditPayment, PaymentMethod } from "@/types/super";
import { Store } from "lucide-react";

const fmt = (n: number) =>
  new Intl.NumberFormat("fr-FR").format(Math.round(Number(n) || 0));

interface CreditsAndRemindersPanelProps {
  shopId: string;
  shopName?: string;
  allowAllShops?: boolean;
  initialPayCustomerId?: string | null;
  onInitialPayHandled?: () => void;
  onPaymentRecorded?: () => void;
}

export function CreditsAndRemindersPanel({
  shopId,
  shopName,
  allowAllShops = false,
  initialPayCustomerId,
  onInitialPayHandled,
  onPaymentRecorded,
}: CreditsAndRemindersPanelProps) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShopFilter, setSelectedShopFilter] = useState<string>(
    allowAllShops ? "ALL" : shopId
  );
  const [candidates, setCandidates] = useState<DebtReminderCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [activeCashSessionId, setActiveCashSessionId] = useState<string | undefined>(
    undefined
  );

  // Sync selectedShopFilter when prop changes (for single-shop views)
  useEffect(() => {
    if (!allowAllShops && shopId) {
      setSelectedShopFilter(shopId);
    }
  }, [allowAllShops, shopId]);

  // Charger les boutiques disponibles pour le sélecteur Admin
  useEffect(() => {
    if (!allowAllShops) return;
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
  }, [allowAllShops]);

  const effectiveShopId =
    selectedShopFilter && selectedShopFilter !== "ALL"
      ? selectedShopFilter
      : shopId || user?.shopId || shops[0]?.id || "";

  // Payment modal state
  const [payTarget, setPayTarget] = useState<DebtReminderCandidate | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
  const [payReference, setPayReference] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);

  // History modal state
  const [historyTarget, setHistoryTarget] = useState<DebtReminderCandidate | null>(null);
  const [historyPayments, setHistoryPayments] = useState<CreditPayment[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Single reminder modal state
  const [remindTarget, setRemindTarget] = useState<DebtReminderCandidate | null>(null);
  const [remindEmail, setRemindEmail] = useState("");
  const [remindMessage, setRemindMessage] = useState("");
  const [sendingSingle, setSendingSingle] = useState(false);

  // Bulk reminder modal state
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkMinDebt, setBulkMinDebt] = useState("1");
  const [bulkMessage, setBulkMessage] = useState("");
  const [sendingBulk, setSendingBulk] = useState(false);
  const [bulkResult, setBulkResult] = useState<SendAllDebtRemindersResponse | null>(null);

  const loadCandidates = useCallback(async () => {
    setLoading(true);
    try {
      let list: DebtReminderCandidate[] = [];

      if (selectedShopFilter === "ALL" || !effectiveShopId) {
        // Vue globale Admin : charger tous les clients endettés toutes boutiques confondues
        const custRes = await CustomerService.getAll();
        const raw = custRes?.data && Array.isArray(custRes.data)
          ? custRes.data
          : Array.isArray(custRes)
          ? custRes
          : [];
        list = raw
          .filter((c: any) => Number(c.totalDebt || 0) > 0)
          .map((c: any) => ({
            id: c.id,
            name: c.name,
            phone: c.phone || null,
            email: c.email || null,
            totalDebt: Number(c.totalDebt || 0),
            hasEmail: Boolean(c.email),
          }))
          .sort((a: DebtReminderCandidate, b: DebtReminderCandidate) => b.totalDebt - a.totalDebt);
      } else {
        try {
          list = await DebtReminderService.getCandidates(effectiveShopId, 0);
        } catch {
          list = [];
        }
        // Si la route boutique renvoie vide alors que des clients ont une dette directe, fallback global
        if (list.length === 0 && allowAllShops) {
          const custRes = await CustomerService.getAll();
          const raw = custRes?.data && Array.isArray(custRes.data)
            ? custRes.data
            : Array.isArray(custRes)
            ? custRes
            : [];
          list = raw
            .filter((c: any) => Number(c.totalDebt || 0) > 0)
            .map((c: any) => ({
              id: c.id,
              name: c.name,
              phone: c.phone || null,
              email: c.email || null,
              totalDebt: Number(c.totalDebt || 0),
              hasEmail: Boolean(c.email),
            }))
            .sort((a: DebtReminderCandidate, b: DebtReminderCandidate) => b.totalDebt - a.totalDebt);
        }
      }

      setCandidates(list);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      showToast(
        Array.isArray(msg)
          ? msg.join(", ")
          : msg || "Impossible de charger la liste des créances clients.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [selectedShopFilter, effectiveShopId, allowAllShops, showToast]);

  const loadActiveCashSession = useCallback(async () => {
    if (!user?.id) return;
    try {
      const sess = await CashSessionService.getActive(user.id).catch(() => null);
      if (sess?.id) {
        setActiveCashSessionId(sess.id);
        return;
      }
      if (effectiveShopId) {
        const qSess = await QuincCashSessionService.getActive(effectiveShopId, user.id).catch(
          () => null
        );
        setActiveCashSessionId(qSess?.id);
      }
    } catch {
      setActiveCashSessionId(undefined);
    }
  }, [effectiveShopId, user?.id]);

  useEffect(() => {
    loadCandidates();
    loadActiveCashSession();
  }, [loadCandidates, loadActiveCashSession]);

  // Ouvrir automatiquement la modale d'encaissement si déclenchée depuis l'Annuaire
  useEffect(() => {
    if (!initialPayCustomerId || candidates.length === 0) return;
    const match = candidates.find((c) => c.id === initialPayCustomerId);
    if (match) {
      openPayModal(match);
      onInitialPayHandled?.();
    }
  }, [initialPayCustomerId, candidates, onInitialPayHandled]);

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q))
    );
  }, [candidates, search]);

  const totalDebtSum = useMemo(
    () => candidates.reduce((acc, c) => acc + Number(c.totalDebt || 0), 0),
    [candidates]
  );

  const emailableCount = useMemo(
    () => candidates.filter((c) => c.hasEmail).length,
    [candidates]
  );

  const bulkEligibleCount = useMemo(() => {
    const min = Math.max(0, Number(bulkMinDebt) || 0);
    return candidates.filter((c) => c.hasEmail && Number(c.totalDebt) >= min).length;
  }, [candidates, bulkMinDebt]);

  const openPayModal = (candidate: DebtReminderCandidate) => {
    setPayTarget(candidate);
    setPayAmount(String(Math.round(Number(candidate.totalDebt) || 0)));
    setPayMethod(PaymentMethod.CASH);
    setPayReference("");
    setPayNotes("");
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const numericAmount = Number(payAmount);
    if (!numericAmount || numericAmount <= 0) {
      showToast("Veuillez saisir un montant valide supérieur à 0.", "error");
      return;
    }
    setSubmittingPay(true);
    try {
      await CreditPaymentService.create({
        customerId: payTarget.id,
        amount: numericAmount,
        method: payMethod,
        ...(effectiveShopId ? { shopId: effectiveShopId } : {}),
        ...(user?.id ? { userId: user.id } : {}),
        ...(activeCashSessionId ? { cashSessionId: activeCashSessionId } : {}),
        ...(payReference.trim() ? { reference: payReference.trim() } : {}),
        ...(payNotes.trim() ? { notes: payNotes.trim() } : {}),
      });
      showToast(
        `Versement de ${fmt(numericAmount)} FCFA enregistré pour ${payTarget.name}.`,
        "success"
      );
      setPayTarget(null);
      await loadCandidates();
      onPaymentRecorded?.();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      showToast(
        Array.isArray(msg)
          ? msg.join(", ")
          : msg || "Erreur lors de l'enregistrement du remboursement.",
        "error"
      );
    } finally {
      setSubmittingPay(false);
    }
  };

  const openHistoryModal = async (candidate: DebtReminderCandidate) => {
    setHistoryTarget(candidate);
    setHistoryPayments([]);
    setLoadingHistory(true);
    try {
      const list = await CreditPaymentService.getByCustomer(candidate.id);
      setHistoryPayments(Array.isArray(list) ? list : []);
    } catch {
      showToast("Impossible de charger l'historique des versements.", "error");
    } finally {
      setLoadingHistory(false);
    }
  };

  const openRemindModal = (candidate: DebtReminderCandidate) => {
    setRemindTarget(candidate);
    setRemindEmail(candidate.email || "");
    setRemindMessage("");
  };

  const handleSendSingleReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remindTarget) return;
    const trimmedEmail = remindEmail.trim();
    if (!trimmedEmail) {
      showToast("Veuillez renseigner une adresse email pour ce client.", "error");
      return;
    }
    setSendingSingle(true);
    try {
      const res = await DebtReminderService.sendToCustomer(remindTarget.id, {
        email: trimmedEmail,
        ...(effectiveShopId ? { shopId: effectiveShopId } : {}),
        message: remindMessage.trim() || undefined,
      });
      showToast(
        res?.message || `Rappel de paiement envoyé à ${res?.sentTo || trimmedEmail}.`,
        "success"
      );
      setRemindTarget(null);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      showToast(
        Array.isArray(msg)
          ? msg.join(", ")
          : msg || "Impossible d'envoyer le rappel par email.",
        "error"
      );
    } finally {
      setSendingSingle(false);
    }
  };

  const handleSendBulkReminders = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveShopId) {
      showToast("Veuillez sélectionner une boutique spécifique pour la relance groupée.", "error");
      return;
    }
    setSendingBulk(true);
    setBulkResult(null);
    try {
      const res = await DebtReminderService.sendAll(effectiveShopId, {
        minDebt: Math.max(0, Number(bulkMinDebt) || 1),
        message: bulkMessage.trim() || undefined,
      });
      setBulkResult(res);
      showToast(
        `Relance terminée : ${res.sent} envoyé(s), ${res.skippedNoEmail} sans email, ${res.failed} échec(s).`,
        "success"
      );
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      showToast(
        Array.isArray(msg)
          ? msg.join(", ")
          : msg || "Erreur lors de la relance groupée.",
        "error"
      );
    } finally {
      setSendingBulk(false);
    }
  };

  const openWhatsAppReminder = (candidate: DebtReminderCandidate) => {
    if (!candidate.phone) {
      showToast("Aucun numéro de téléphone enregistré pour ce client.", "error");
      return;
    }
    const cleanPhone = candidate.phone.replace(/[^\d]/g, "");
    const text = encodeURIComponent(
      `Bonjour ${candidate.name}, sauf erreur de notre part, votre solde de crédit actuel chez ${
        shopName || "notre boutique"
      } s'élève à ${fmt(candidate.totalDebt)} FCFA. Merci de bien vouloir procéder au règlement. Cordialement.`
    );
    window.open(`https://wa.me/${cleanPhone}?text=${text}`, "_blank", "noopener,noreferrer");
  };

  if (!allowAllShops && !shopId) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        Veuillez sélectionner une boutique pour consulter les crédits clients et les relances.
      </div>
    );
  }

  const payNumeric = Number(payAmount) || 0;
  const exceedsDisplayedDebt = !!payTarget && payNumeric > Number(payTarget.totalDebt || 0);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Clients endettés</p>
            <p className="text-2xl font-black text-foreground">{candidates.length}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-red-50 dark:bg-red-950 text-secondary dark:text-red-300 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Total des créances</p>
            <p className="text-2xl font-black text-secondary">
              {fmt(totalDebtSum)}{" "}
              <span className="text-xs font-bold text-muted-foreground">FCFA</span>
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Relançables par email</p>
            <p className="text-2xl font-black text-foreground">
              {emailableCount}{" "}
              <span className="text-xs font-medium text-muted-foreground">
                / {candidates.length}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un client par nom, téléphone ou email..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
          </div>

          {allowAllShops && shops.length > 0 && (
            <div className="relative flex items-center">
              <Store className="w-4 h-4 text-primary absolute left-3 pointer-events-none" />
              <select
                value={selectedShopFilter}
                onChange={(e) => setSelectedShopFilter(e.target.value)}
                className="h-10 pl-9 pr-3 rounded-xl border border-input bg-background text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
                aria-label="Filtrer par boutique"
              >
                <option value="ALL">Toutes les boutiques ({shops.length})</option>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={loadCandidates}
            disabled={loading}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualiser
          </button>

          <button
            type="button"
            onClick={() => {
              setBulkResult(null);
              setShowBulkModal(true);
            }}
            disabled={candidates.length === 0}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            Relancer tous les clients par email
          </button>
        </div>
      </div>

      {/* Liste des créances */}
      {loading ? (
        <div className="rounded-2xl border border-border bg-card p-12 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          Chargement des créances clients...
        </div>
      ) : filteredCandidates.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-12 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <p className="text-sm font-bold text-foreground">
            {candidates.length === 0
              ? "Aucune créance en cours !"
              : "Aucun client ne correspond à votre recherche."}
          </p>
          <p className="text-xs text-muted-foreground">
            {candidates.length === 0
              ? "Tous vos clients sont à jour de leurs paiements pour cette boutique."
              : "Essayez avec un autre nom, numéro ou email."}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 px-4 font-semibold">Client</th>
                  <th className="py-3 px-4 font-semibold">Téléphone</th>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 text-right font-semibold">Dette actuelle</th>
                  <th className="py-3 px-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredCandidates.map((c) => (
                  <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-foreground">{c.name}</td>
                    <td className="py-3.5 px-4 text-muted-foreground">
                      {c.phone || <span className="text-xs italic opacity-60">Non renseigné</span>}
                    </td>
                    <td className="py-3.5 px-4">
                      {c.email ? (
                        <span className="text-foreground">{c.email}</span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                          Sans email
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-black text-secondary">
                      {fmt(c.totalDebt)} FCFA
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openPayModal(c)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          Encaisser
                        </button>
                        <button
                          type="button"
                          onClick={() => openRemindModal(c)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-900 transition-colors"
                          title="Relancer par email"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          Email
                        </button>
                        {c.phone && (
                          <button
                            type="button"
                            onClick={() => openWhatsAppReminder(c)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors"
                            title="Relancer sur WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openHistoryModal(c)}
                          className="p-1.5 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                          title="Historique des versements"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-border">
            {filteredCandidates.map((c) => (
              <div key={c.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-foreground">{c.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.phone || "Sans téléphone"} · {c.email || "Sans email"}
                    </p>
                  </div>
                  <span className="font-black text-secondary text-sm shrink-0">
                    {fmt(c.totalDebt)} FCFA
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => openPayModal(c)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    Encaisser
                  </button>
                  <button
                    type="button"
                    onClick={() => openRemindModal(c)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 text-xs font-bold"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Email
                  </button>
                  {c.phone && (
                    <button
                      type="button"
                      onClick={() => openWhatsAppReminder(c)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openHistoryModal(c)}
                    className="p-2 rounded-xl border border-border text-muted-foreground"
                    title="Historique"
                  >
                    <History className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ═══ MODAL : ENCAISSER UN REMBOURSEMENT ═══ */}
      {payTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setPayTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/30">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Encaisser un remboursement
                </h3>
                <p className="text-xs text-muted-foreground">
                  {payTarget.name} · Dette : {fmt(payTarget.totalDebt)} FCFA
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPayment} className="p-5 space-y-4">
              {activeCashSessionId ? (
                <div className="flex items-center gap-2 text-xs bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 px-3 py-2 rounded-xl">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Session de caisse active détectée — le versement y sera rattaché.</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 px-3 py-2 rounded-xl">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Aucune session de caisse ouverte (le versement sera enregistré hors session).</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground block">
                  Montant encaissé (FCFA)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  autoFocus
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
                {exceedsDisplayedDebt && (
                  <div className="flex items-start gap-2 text-xs bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 p-2.5 rounded-xl border border-amber-300 dark:border-amber-800">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Le montant saisi ({fmt(payNumeric)} FCFA) dépasse la dette affichée (
                      {fmt(payTarget.totalDebt)} FCFA). Vous pouvez tout de même valider si la dette réelle est supérieure.
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground block">
                  Mode de règlement
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: PaymentMethod.CASH, label: "Espèces", Icon: Banknote },
                      { id: PaymentMethod.MOBILE_MONEY, label: "Mobile Money", Icon: Smartphone },
                      { id: PaymentMethod.BANK_CARD, label: "Carte", Icon: CreditCard },
                    ] as const
                  ).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPayMethod(id)}
                      className={`flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-semibold transition-all ${
                        payMethod === id
                          ? "border-primary bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300"
                          : "border-border bg-background text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground block">
                    Référence (optionnel)
                  </label>
                  <input
                    type="text"
                    value={payReference}
                    onChange={(e) => setPayReference(e.target.value)}
                    placeholder="Ex: WAVE-1234"
                    className="w-full h-9 px-3 rounded-xl border border-input bg-background text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground block">
                    Notes (optionnel)
                  </label>
                  <input
                    type="text"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Ex: Acompte du mois"
                    className="w-full h-9 px-3 rounded-xl border border-input bg-background text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  disabled={submittingPay}
                  className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-muted"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submittingPay || !payAmount || Number(payAmount) <= 0}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
                >
                  {submittingPay ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Enregistrement...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Valider le versement
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══ MODAL : HISTORIQUE DES VERSEMENTS ═══ */}
      {historyTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setHistoryTarget(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/30">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Historique des versements — {historyTarget.name}
                </h3>
                <p className="text-xs text-muted-foreground">
                  Dette actuelle : {fmt(historyTarget.totalDebt)} FCFA
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 max-h-[60vh] overflow-y-auto space-y-2.5">
              {loadingHistory ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Chargement...
                </div>
              ) : historyPayments.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Aucun versement enregistré pour ce client.
                </p>
              ) : (
                historyPayments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-border bg-muted/20 text-xs"
                  >
                    <div>
                      <p className="font-bold text-emerald-600">
                        +{fmt(Number(p.amount))} FCFA
                      </p>
                      <p className="text-muted-foreground">
                        {new Date(p.createdAt).toLocaleDateString("fr-FR")} à{" "}
                        {new Date(p.createdAt).toLocaleTimeString("fr-FR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        · {p.method}
                      </p>
                      {p.notes && (
                        <p className="text-[11px] italic text-muted-foreground mt-0.5">
                          {p.notes}
                        </p>
                      )}
                    </div>
                    {p.reference && (
                      <span className="px-2 py-0.5 rounded-md bg-muted text-[11px] font-mono text-muted-foreground">
                        {p.reference}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══ MODAL : RELANCER UN CLIENT PAR EMAIL ═══ */}
      {remindTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setRemindTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/30">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Relancer {remindTarget.name} par email
                </h3>
                <p className="text-xs text-muted-foreground">
                  Solde dû : {fmt(remindTarget.totalDebt)} FCFA
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRemindTarget(null)}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendSingleReminder} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground block">
                  Adresse email du client
                </label>
                <input
                  type="email"
                  required
                  value={remindEmail}
                  onChange={(e) => setRemindEmail(e.target.value)}
                  placeholder="client@exemple.com"
                  className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-foreground">
                    Message personnalisé (optionnel)
                  </label>
                  <span className="text-[11px] text-muted-foreground">
                    {remindMessage.length}/1000
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={remindMessage}
                  onChange={(e) => setRemindMessage(e.target.value)}
                  placeholder="Ex: Bonjour, merci de bien vouloir régulariser votre solde avant la fin du mois."
                  className="w-full p-3 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRemindTarget(null)}
                  disabled={sendingSingle}
                  className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-muted"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={sendingSingle || !remindEmail.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 disabled:opacity-50"
                >
                  {sendingSingle ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Envoi...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      Envoyer le rappel
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══ MODAL : RELANCE GROUPÉE PAR EMAIL ═══ */}
      {showBulkModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setShowBulkModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/30">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Relancer tous les clients par email
                </h3>
                <p className="text-xs text-muted-foreground">
                  Envoi groupé des rappels de paiement
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendBulkReminders} className="p-5 space-y-4">
              <div className="rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 p-3 text-xs font-medium">
                <strong>{bulkEligibleCount}</strong> client(s) possédant une adresse email
                et une dette supérieure ou égale à <strong>{fmt(Number(bulkMinDebt) || 0)} FCFA</strong>{" "}
                recevront un rappel.
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground block">
                  Seuil minimum de dette (FCFA)
                </label>
                <input
                  type="number"
                  min={1}
                  value={bulkMinDebt}
                  onChange={(e) => setBulkMinDebt(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-foreground">
                    Message personnalisé (optionnel)
                  </label>
                  <span className="text-[11px] text-muted-foreground">
                    {bulkMessage.length}/1000
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={bulkMessage}
                  onChange={(e) => setBulkMessage(e.target.value)}
                  placeholder="Ex: Merci de bien vouloir régulariser votre solde avant la fin du mois."
                  className="w-full p-3 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary resize-none"
                />
              </div>

              {bulkResult && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 p-3 text-xs space-y-1">
                  <p className="font-bold text-emerald-700 dark:text-emerald-300">
                    Bilan de la relance groupée :
                  </p>
                  <p className="text-foreground">
                    • <strong>{bulkResult.sent}</strong> email(s) envoyé(s)
                  </p>
                  <p className="text-muted-foreground">
                    • <strong>{bulkResult.skippedNoEmail}</strong> client(s) ignoré(s) (sans email)
                  </p>
                  {bulkResult.failed > 0 && (
                    <p className="text-secondary font-semibold">
                      • <strong>{bulkResult.failed}</strong> échec(s) d&apos;envoi
                    </p>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBulkModal(false)}
                  disabled={sendingBulk}
                  className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-muted"
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  disabled={sendingBulk || bulkEligibleCount === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 disabled:opacity-50"
                >
                  {sendingBulk ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Envoi en cours...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      Lancer la relance ({bulkEligibleCount})
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
