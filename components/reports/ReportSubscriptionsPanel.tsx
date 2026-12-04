"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/contexts/ToastContext";
import { useDashboardShop } from "@/contexts/DashboardShopContext";
import ShopService, { Shop } from "@/services/shop.service";
import ReportSubscriptionService from "@/services/report-subscription.service";
import { ReportSubscription, ReportType } from "@/types/reports";
import {
  Mail,
  Send,
  Save,
  Clock,
  CalendarDays,
  CalendarRange,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  Trash2,
  Store,
  Search,
  LayoutGrid,
  ListFilter,
} from "lucide-react";

interface ReportCardConfig {
  type: ReportType;
  title: string;
  schedule: string;
  description: string;
  Icon: React.FC<{ className?: string }>;
  accentBg: string;
  accentText: string;
}

const REPORT_CARDS: ReportCardConfig[] = [
  {
    type: "DAILY",
    title: "Rapport Journalier",
    schedule: "Chaque soir à 22h00",
    description:
      "CA du jour, ventes comptant & crédit, marge brute, dépenses, top produits et stocks bas.",
    Icon: Clock,
    accentBg: "bg-emerald-50 dark:bg-emerald-950/50",
    accentText: "text-emerald-600 dark:text-emerald-400",
  },
  {
    type: "WEEKLY",
    title: "Rapport Hebdomadaire",
    schedule: "Chaque lundi à 08h00",
    description:
      "Synthèse de la semaine écoulée avec comparaison de croissance semaine N vs N-1.",
    Icon: CalendarDays,
    accentBg: "bg-blue-50 dark:bg-blue-950/50",
    accentText: "text-primary dark:text-blue-400",
  },
  {
    type: "MONTHLY",
    title: "Rapport Mensuel",
    schedule: "Le 1er du mois à 08h00",
    description:
      "Bilan mensuel complet : chiffre d'affaires, marges par catégorie, dépenses et évolution.",
    Icon: CalendarRange,
    accentBg: "bg-purple-50 dark:bg-purple-950/50",
    accentText: "text-purple-600 dark:text-purple-400",
  },
  {
    type: "LOW_STOCK",
    title: "Alerte Stock Bas",
    schedule: "Chaque matin à 07h00",
    description:
      "Envoyé uniquement si des produits passent sous leur seuil minimum de sécurité.",
    Icon: AlertTriangle,
    accentBg: "bg-amber-50 dark:bg-amber-950/50",
    accentText: "text-amber-600 dark:text-amber-400",
  },
];

interface CardDraft {
  email: string;
  isActive: boolean;
}

export default function ReportSubscriptionsPanel() {
  const { user } = useAuth();
  const {
    shopId: dashboardShopId,
    currentShop,
    shopName,
    fullShops,
    shops: accessShops,
    setActiveShopId,
  } = useDashboardShop();
  const { showToast } = useToast();

  // Liste complète des boutiques accessibles (avec fallback API si fullShops vide)
  const [loadedShops, setLoadedShops] = useState<Shop[]>([]);
  const [viewMode, setViewMode] = useState<"single" | "overview">("single");
  const [shopSearch, setShopSearch] = useState("");
  const [allMySubs, setAllMySubs] = useState<ReportSubscription[]>([]);
  const [loadingOverview, setLoadingOverview] = useState(false);

  useEffect(() => {
    if (fullShops && fullShops.length > 0) {
      setLoadedShops(fullShops);
      return;
    }
    let cancelled = false;
    ShopService.getAll()
      .then((res) => {
        if (cancelled) return;
        const list: Shop[] = Array.isArray(res) ? res : res?.data || [];
        if (list.length > 0) setLoadedShops(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [fullShops]);

  const availableShops = useMemo(() => {
    if (loadedShops.length > 0) {
      return loadedShops.map((s) => ({ id: s.id, name: s.name }));
    }
    if (accessShops.length > 0) {
      return accessShops.map((s: any) => ({
        id: s.shopId || s.id,
        name: s.shop?.name || s.name || "Boutique",
      }));
    }
    return [];
  }, [loadedShops, accessShops]);

  const [localShopId, setLocalShopId] = useState<string>("");

  const activeShopId = useMemo(
    () =>
      localShopId ||
      dashboardShopId ||
      currentShop?.id ||
      user?.shopId ||
      availableShops[0]?.id ||
      "",
    [localShopId, dashboardShopId, currentShop?.id, user?.shopId, availableShops]
  );

  const activeShopLabel = useMemo(() => {
    const found = availableShops.find((s) => s.id === activeShopId);
    return found?.name || shopName || currentShop?.name || "Ma boutique";
  }, [availableShops, activeShopId, shopName, currentShop?.name]);

  const handleSelectShop = (nextId: string) => {
    setLocalShopId(nextId);
    setActiveShopId(nextId);
    setViewMode("single");
  };

  const [subscriptions, setSubscriptions] = useState<ReportSubscription[]>([]);
  const [drafts, setDrafts] = useState<Record<ReportType, CardDraft>>({
    DAILY: { email: user?.email || "", isActive: false },
    WEEKLY: { email: user?.email || "", isActive: false },
    MONTHLY: { email: user?.email || "", isActive: false },
    LOW_STOCK: { email: user?.email || "", isActive: false },
  });
  const [loading, setLoading] = useState(true);
  const [savingType, setSavingType] = useState<ReportType | null>(null);
  const [sendingType, setSendingType] = useState<ReportType | null>(null);
  const [deletingType, setDeletingType] = useState<ReportType | null>(null);

  const syncDraftsFromSubs = useCallback(
    (subs: ReportSubscription[], defaultEmail: string) => {
      const next: Record<ReportType, CardDraft> = {
        DAILY: { email: defaultEmail, isActive: false },
        WEEKLY: { email: defaultEmail, isActive: false },
        MONTHLY: { email: defaultEmail, isActive: false },
        LOW_STOCK: { email: defaultEmail, isActive: false },
      };
      for (const cfg of REPORT_CARDS) {
        const match = subs.find((s) => s.reportType === cfg.type);
        if (match) {
          next[cfg.type] = {
            email: match.email || defaultEmail,
            isActive: Boolean(match.isActive),
          };
        }
      }
      setDrafts(next);
    },
    []
  );

  const loadSubscriptions = useCallback(async () => {
    if (!activeShopId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      let data: ReportSubscription[] = [];
      try {
        data = await ReportSubscriptionService.getByShop(activeShopId);
      } catch {
        const my = await ReportSubscriptionService.getMy();
        data = my.filter((s) => s.shopId === activeShopId);
      }
      setSubscriptions(data);
      syncDraftsFromSubs(data, user?.email || "");
    } catch (err: any) {
      showToast(
        err?.response?.data?.message ||
          "Impossible de charger les abonnements aux rapports.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [activeShopId, user?.email, syncDraftsFromSubs, showToast]);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const my = await ReportSubscriptionService.getMy();
      setAllMySubs(Array.isArray(my) ? my : []);
    } catch {
      setAllMySubs([]);
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    if (viewMode === "overview") {
      void loadOverview();
    }
  }, [viewMode, loadOverview]);

  const filteredOverviewShops = useMemo(() => {
    const q = shopSearch.trim().toLowerCase();
    if (!q) return availableShops;
    return availableShops.filter((s) => s.name.toLowerCase().includes(q));
  }, [availableShops, shopSearch]);

  useEffect(() => {
    void loadSubscriptions();
  }, [loadSubscriptions]);

  const getSubForType = (type: ReportType) =>
    subscriptions.find((s) => s.reportType === type);

  const handleSaveCard = async (type: ReportType) => {
    if (!activeShopId) {
      showToast("Aucune boutique sélectionnée.", "error");
      return;
    }
    const draft = drafts[type];
    const cleanEmail = draft.email.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      showToast("Veuillez saisir une adresse email valide.", "error");
      return;
    }

    setSavingType(type);
    try {
      const existing = getSubForType(type);
      let saved: ReportSubscription;

      if (existing) {
        saved = await ReportSubscriptionService.update(existing.id, {
          email: cleanEmail,
          isActive: draft.isActive,
        });
      } else {
        saved = await ReportSubscriptionService.upsert({
          shopId: activeShopId,
          email: cleanEmail,
          reportType: type,
        });
        if (!draft.isActive && saved.isActive) {
          saved = await ReportSubscriptionService.update(saved.id, {
            isActive: false,
          });
        }
      }

      setSubscriptions((prev) => {
        const exists = prev.some((s) => s.id === saved.id || s.reportType === type);
        return exists
          ? prev.map((s) => (s.id === saved.id || s.reportType === type ? saved : s))
          : [...prev, saved];
      });
      setDrafts((prev) => ({
        ...prev,
        [type]: { email: saved.email, isActive: Boolean(saved.isActive) },
      }));
      showToast("Abonnement enregistré avec succès !", "success");
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      showToast(
        Array.isArray(msg) ? msg.join(", ") : msg || "Erreur lors de l'enregistrement.",
        "error"
      );
    } finally {
      setSavingType(null);
    }
  };

  const handleToggleSwitch = async (type: ReportType) => {
    const existing = getSubForType(type);
    const nextActive = !drafts[type].isActive;

    setDrafts((prev) => ({
      ...prev,
      [type]: { ...prev[type], isActive: nextActive },
    }));

    if (existing) {
      setSavingType(type);
      try {
        const updated = await ReportSubscriptionService.update(existing.id, {
          isActive: nextActive,
        });
        setSubscriptions((prev) =>
          prev.map((s) => (s.id === existing.id ? updated : s))
        );
        showToast(
          nextActive ? "Rapport automatique activé." : "Rapport automatique désactivé.",
          "success"
        );
      } catch (err: any) {
        setDrafts((prev) => ({
          ...prev,
          [type]: { ...prev[type], isActive: !nextActive },
        }));
        showToast(
          err?.response?.data?.message || "Impossible de modifier le statut.",
          "error"
        );
      } finally {
        setSavingType(null);
      }
    }
  };

  const handleSendNow = async (type: ReportType) => {
    if (!activeShopId) return;
    let sub = getSubForType(type);
    const cleanEmail = drafts[type].email.trim();

    setSendingType(type);
    try {
      if (!sub) {
        if (!cleanEmail || !cleanEmail.includes("@")) {
          showToast("Saisissez d'abord un email valide avant l'envoi.", "error");
          setSendingType(null);
          return;
        }
        sub = await ReportSubscriptionService.upsert({
          shopId: activeShopId,
          email: cleanEmail,
          reportType: type,
        });
        setSubscriptions((prev) => [...prev, sub!]);
        setDrafts((prev) => ({
          ...prev,
          [type]: { email: sub!.email, isActive: Boolean(sub!.isActive) },
        }));
      }

      const res = await ReportSubscriptionService.sendNow(sub.id);
      showToast(res?.message || `Rapport envoyé à ${sub.email}`, "success");
      await loadSubscriptions();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      showToast(
        Array.isArray(msg) ? msg.join(", ") : msg || "Échec de l'envoi du rapport.",
        "error"
      );
    } finally {
      setSendingType(null);
    }
  };

  const handleDelete = async (type: ReportType) => {
    const sub = getSubForType(type);
    if (!sub) return;
    setDeletingType(type);
    try {
      await ReportSubscriptionService.delete(sub.id);
      setSubscriptions((prev) => prev.filter((s) => s.id !== sub.id));
      setDrafts((prev) => ({
        ...prev,
        [type]: { email: user?.email || "", isActive: false },
      }));
      showToast("Abonnement supprimé.", "success");
    } catch (err: any) {
      showToast(
        err?.response?.data?.message || "Impossible de supprimer l'abonnement.",
        "error"
      );
    } finally {
      setDeletingType(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-400">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-foreground">
              Rapports &amp; Emails Automatiques
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Boutique sélectionnée :{" "}
              <strong className="text-foreground">{activeShopLabel}</strong>
              {availableShops.length > 1 && (
                <span className="ml-1.5 text-[11px] opacity-75">
                  ({availableShops.length} boutiques)
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sélecteur direct de boutique (indispensable sur /admin/settings) */}
          {availableShops.length > 1 && (
            <div className="relative flex items-center">
              <Store className="h-3.5 w-3.5 text-primary dark:text-blue-400 absolute left-3 pointer-events-none" />
              <select
                value={activeShopId}
                onChange={(e) => handleSelectShop(e.target.value)}
                className="pl-8 pr-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs font-bold text-foreground outline-none focus:border-primary cursor-pointer max-w-[220px] truncate"
                aria-label="Choisir la boutique à configurer"
              >
                {availableShops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Bascule Vue par boutique / Vue globale multi-boutiques */}
          {availableShops.length > 1 && (
            <button
              type="button"
              onClick={() =>
                setViewMode((prev) => (prev === "single" ? "overview" : "single"))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                viewMode === "overview"
                  ? "border-primary bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300"
                  : "border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              {viewMode === "overview" ? (
                <>
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Configurer la boutique
                </>
              ) : (
                <>
                  <ListFilter className="h-3.5 w-3.5" />
                  Vue toutes les boutiques
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              viewMode === "overview" ? loadOverview() : loadSubscriptions()
            }
            disabled={loading || loadingOverview}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                loading || loadingOverview ? "animate-spin" : ""
              }`}
            />
            Actualiser
          </button>
        </div>
      </div>

      {viewMode === "overview" && availableShops.length > 1 ? (
        <div className="space-y-3 pt-1">
          <div className="relative max-w-md">
            <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={shopSearch}
              onChange={(e) => setShopSearch(e.target.value)}
              placeholder={`Rechercher parmi vos ${availableShops.length} boutiques...`}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-bold text-foreground outline-none focus:border-primary"
            />
          </div>

          {loadingOverview ? (
            <div className="py-8 text-center text-xs font-bold text-zinc-400">
              Chargement du récapitulatif multi-boutiques...
            </div>
          ) : filteredOverviewShops.length === 0 ? (
            <div className="py-8 text-center text-xs font-bold text-zinc-400">
              Aucune boutique trouvée pour « {shopSearch} ».
            </div>
          ) : (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800 bg-white dark:bg-zinc-900">
              {filteredOverviewShops.map((shop) => {
                const shopSubs = allMySubs.filter(
                  (s) => s.shopId === shop.id && s.isActive
                );
                const emails = Array.from(
                  new Set(shopSubs.map((s) => s.email).filter(Boolean))
                );
                const isSelected = shop.id === activeShopId;

                return (
                  <div
                    key={shop.id}
                    className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isSelected
                        ? "bg-blue-50/50 dark:bg-blue-950/20"
                        : "hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <Store className="h-4 w-4 text-primary dark:text-blue-400 shrink-0" />
                        <span className="text-xs font-black text-foreground truncate">
                          {shop.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            shopSubs.length > 0
                              ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                              : "bg-zinc-100 dark:bg-zinc-800 text-zinc-500"
                          }`}
                        >
                          {shopSubs.length}/4 actif{shopSubs.length > 1 ? "s" : ""}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {REPORT_CARDS.map((cfg) => {
                          const active = shopSubs.some(
                            (s) => s.reportType === cfg.type
                          );
                          return (
                            <span
                              key={cfg.type}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                active
                                  ? "bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                                  : "bg-zinc-100/70 dark:bg-zinc-800/60 text-zinc-400"
                              }`}
                            >
                              {cfg.title.replace("Rapport ", "")}
                            </span>
                          );
                        })}
                      </div>

                      {emails.length > 0 && (
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          Destinataire : <strong>{emails.join(", ")}</strong>
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectShop(shop.id)}
                      className="px-3.5 py-2 rounded-xl bg-primary hover:bg-[#002f77] text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
                    >
                      Configurer / Modifier
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : !activeShopId ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center text-xs font-bold text-zinc-400">
          Sélectionnez une boutique pour configurer ses rapports automatiques par email.
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-52 rounded-2xl bg-zinc-100 dark:bg-zinc-800/50 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {REPORT_CARDS.map((card) => {
            const Icon = card.Icon;
            const sub = getSubForType(card.type);
            const draft = drafts[card.type];
            const isSaving = savingType === card.type;
            const isSending = sendingType === card.type;
            const isDeleting = deletingType === card.type;

            return (
              <div
                key={card.type}
                className={`rounded-2xl border p-5 bg-white dark:bg-zinc-900 transition-all flex flex-col justify-between gap-4 shadow-sm ${
                  draft.isActive
                    ? "border-primary/40 ring-1 ring-primary/10"
                    : "border-zinc-200/80 dark:border-zinc-800"
                }`}
              >
                {/* En-tête carte + Switch */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`p-2.5 rounded-xl shrink-0 ${card.accentBg} ${card.accentText}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-50">
                          {card.title}
                        </h4>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mt-0.5">
                          <Clock className="h-3 w-3" />
                          {card.schedule}
                        </span>
                      </div>
                    </div>

                    {/* Switch Activer / Désactiver */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={draft.isActive}
                      onClick={() => handleToggleSwitch(card.type)}
                      disabled={isSaving}
                      title={draft.isActive ? "Désactiver" : "Activer"}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        draft.isActive
                          ? "bg-primary"
                          : "bg-zinc-300 dark:bg-zinc-700"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          draft.isActive ? "translate-x-6" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>

                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    {card.description}
                  </p>

                  {/* Champ Email */}
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-zinc-400 mb-1">
                      Email de réception
                    </label>
                    <input
                      type="email"
                      value={draft.email}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [card.type]: { ...prev[card.type], email: e.target.value },
                        }))
                      }
                      placeholder="gerant@boutique.com"
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3.5 py-2 text-xs font-bold text-foreground outline-none focus:border-primary"
                    />
                  </div>

                  {/* Dernier envoi */}
                  <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-400">
                    <span className="flex items-center gap-1">
                      {sub?.lastSentAt ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                          Dernier envoi :{" "}
                          {new Date(sub.lastSentAt).toLocaleString("fr-FR", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </>
                      ) : (
                        <span>Aucun envoi effectué pour le moment</span>
                      )}
                    </span>
                    {sub && (
                      <button
                        type="button"
                        onClick={() => handleDelete(card.type)}
                        disabled={isDeleting}
                        title="Supprimer cet abonnement"
                        className="p-1 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Actions Enregistrer + Envoyer maintenant */}
                <div className="flex items-center gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => handleSaveCard(card.type)}
                    disabled={isSaving || isSending}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-primary hover:bg-[#002f77] text-white text-xs font-black transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>{isSaving ? "Enregistrement..." : "Enregistrer"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSendNow(card.type)}
                    disabled={isSending || isSaving}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 text-xs font-black transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isSending ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5 text-primary dark:text-blue-400" />
                    )}
                    <span>{isSending ? "Envoi..." : "Envoyer maintenant"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
