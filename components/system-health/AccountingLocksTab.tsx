"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Archive,
  Calendar,
  Check,
  Copy,
  FileSpreadsheet,
  Loader2,
  Lock,
  RefreshCw,
  Store,
  Unlock,
} from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import ShopService, { Shop } from "@/services/shop.service";
import SystemHealthService from "@/services/system-health.service";
import { useToast } from "@/contexts/ToastContext";
import type { AccountingLockItem } from "@/types/system-health.types";

interface Props {
  isSuperAdmin: boolean;
}

function getPreviousMonthStr(): string {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeFilePart(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

export default function AccountingLocksTab({ isSuperAdmin }: Props) {
  const { showToast } = useToast();

  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string>("");
  const [selectedPeriod, setSelectedPeriod] = useState<string>(getPreviousMonthStr());
  const [notes, setNotes] = useState<string>("");

  const [filterShopId, setFilterShopId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [locks, setLocks] = useState<AccountingLockItem[]>([]);

  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [confirmLockOpen, setConfirmLockOpen] = useState(false);
  const [locking, setLocking] = useState(false);

  const [unlockTarget, setUnlockTarget] = useState<AccountingLockItem | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    ShopService.getAll()
      .then((res) => {
        if (cancelled) return;
        const list: Shop[] = Array.isArray(res) ? res : res?.data || [];
        setShops(list);
        if (list.length > 0) {
          setSelectedShopId((prev) => prev || list[0].id);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const loadLocks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await SystemHealthService.listAccountingLocks({
        shopId: filterShopId || undefined,
      });
      setLocks(res.items ?? []);
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors du chargement des périodes clôturées.";
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [filterShopId, showToast]);

  useEffect(() => {
    void loadLocks();
  }, [loadLocks]);

  const handleExportExcel = async (shopId: string, period: string, shopName?: string) => {
    if (!shopId || !period) {
      showToast("Sélectionnez une boutique et un mois (AAAA-MM).", "error");
      return;
    }
    const key = `${shopId}_${period}`;
    setExportingKey(key);
    try {
      const blob = await SystemHealthService.exportAccountingExcel(shopId, period);
      const namePart = sanitizeFilePart(
        shopName || shops.find((s) => s.id === shopId)?.name || shopId
      );
      const filename = `archive_comptable_${namePart}_${period}.xlsx`;
      triggerBlobDownload(blob, filename);
      showToast(`Export Excel « ${filename} » téléchargé.`, "success");
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors de l'export comptable Excel.";
      showToast(msg, "error");
    } finally {
      setExportingKey(null);
    }
  };

  const handleConfirmLock = async () => {
    if (!selectedShopId || !selectedPeriod) {
      showToast("Sélectionnez une boutique et un mois.", "error");
      return;
    }
    setLocking(true);
    try {
      const res = await SystemHealthService.lockAccountingPeriod({
        shopId: selectedShopId,
        period: selectedPeriod,
        notes: notes.trim() || undefined,
      });
      showToast(
        res?.message || `Période ${selectedPeriod} clôturée et verrouillée avec succès.`,
        "success"
      );
      setNotes("");
      setConfirmLockOpen(false);
      await loadLocks();
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Impossible de clôturer cette période.";
      showToast(msg, "error");
    } finally {
      setLocking(false);
    }
  };

  const handleConfirmUnlock = async () => {
    if (!unlockTarget) return;
    setUnlocking(true);
    try {
      const res = await SystemHealthService.unlockAccountingPeriod(
        unlockTarget.shopId,
        unlockTarget.period
      );
      showToast(
        res?.message || `Période ${unlockTarget.period} réouverte exceptionnellement.`,
        "success"
      );
      setUnlockTarget(null);
      await loadLocks();
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors de la réouverture du mois.";
      showToast(msg, "error");
    } finally {
      setUnlocking(false);
    }
  };

  const handleCopyHash = async (item: AccountingLockItem) => {
    try {
      await navigator.clipboard.writeText(item.snapshotHash);
      setCopiedId(item.id);
      showToast("Empreinte SHA-256 copiée.", "success");
      setTimeout(() => setCopiedId((cur) => (cur === item.id ? null : cur)), 2000);
    } catch {
      showToast("Impossible de copier dans le presse-papiers.", "error");
    }
  };

  const selectedShopName =
    shops.find((s) => s.id === selectedShopId)?.name || "la boutique";

  return (
    <div className="space-y-5">
      {/* Formulaire rapide Clôture & Export Excel */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-4">
        <div>
          <h3 className="text-sm sm:text-base font-black text-foreground flex items-center gap-2">
            <Archive className="h-4 w-4 text-primary" />
            Clôture Mensuelle &amp; Export Comptable (.xlsx)
          </h3>
          <p className="text-xs text-muted-foreground">
            Scellez un mois comptable pour empêcher toute annulation de vente ou modification/suppression de dépense rétroactive, et téléchargez son archive Excel officielle.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-muted-foreground block">
              Boutique *
            </label>
            <div className="relative flex items-center">
              <Store className="h-3.5 w-3.5 text-primary absolute left-3 pointer-events-none" />
              <select
                value={selectedShopId}
                onChange={(e) => setSelectedShopId(e.target.value)}
                className="w-full h-10 pl-8 pr-3 rounded-xl border border-input bg-background text-xs font-bold text-foreground cursor-pointer"
              >
                <option value="">Sélectionner une boutique</option>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-muted-foreground block">
              Mois comptable (AAAA-MM) *
            </label>
            <div className="relative flex items-center">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground absolute left-3 pointer-events-none" />
              <input
                type="month"
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-input bg-background text-xs font-bold text-foreground"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-muted-foreground block">
              Notes de clôture (optionnel)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex. Clôture validée avec le comptable"
              className="w-full h-10 px-3 rounded-xl border border-input bg-background text-xs font-medium text-foreground"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={() =>
              void handleExportExcel(selectedShopId, selectedPeriod, selectedShopName)
            }
            disabled={!selectedShopId || !selectedPeriod || exportingKey === `${selectedShopId}_${selectedPeriod}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 px-4 h-10 text-xs font-bold transition disabled:opacity-50 cursor-pointer"
          >
            {exportingKey === `${selectedShopId}_${selectedPeriod}` ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" />
            )}
            Exporter Excel (.xlsx)
          </button>

          <button
            type="button"
            onClick={() => {
              if (!selectedShopId || !selectedPeriod) {
                showToast("Sélectionnez une boutique et un mois.", "error");
                return;
              }
              setConfirmLockOpen(true);
            }}
            disabled={!selectedShopId || !selectedPeriod || locking}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-white px-4 h-10 text-xs font-bold shadow-xs transition disabled:opacity-50 cursor-pointer"
          >
            <Lock className="h-4 w-4" />
            Clôturer le mois
          </button>
        </div>
      </div>

      {/* Liste des mois clôturés */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-2xs">
        <div className="px-4 py-3.5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h3 className="text-sm font-black text-foreground flex items-center gap-2">
            <Lock className="h-4 w-4 text-primary" />
            Périodes Comptables Clôturées ({locks.length})
          </h3>
          <div className="flex items-center gap-2">
            <select
              value={filterShopId}
              onChange={(e) => setFilterShopId(e.target.value)}
              className="h-8 px-2.5 rounded-lg border border-input bg-background text-xs font-semibold text-foreground"
            >
              <option value="">Toutes les boutiques</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void loadLocks()}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 h-8 text-xs font-bold text-foreground hover:bg-muted cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {loading && locks.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Chargement des clôtures...
          </div>
        ) : locks.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            Aucune période comptable clôturée pour le moment.
          </div>
        ) : (
          <>
            {/* Mobile / Tablette : Cartes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 lg:hidden">
              {locks.map((lk) => {
                const expKey = `${lk.shopId}_${lk.period}`;
                return (
                  <div
                    key={lk.id}
                    className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-black text-primary">
                          {lk.period}
                        </span>
                        <p className="text-sm font-bold text-foreground">
                          {lk.shop?.name || "Boutique"}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 text-primary px-2 py-0.5 text-[10px] font-black">
                        <Lock className="h-3 w-3" /> Scellé
                      </span>
                    </div>

                    <div className="text-[11px] text-muted-foreground space-y-1">
                      <p>
                        Clôturé le :{" "}
                        <strong className="text-foreground">
                          {new Date(lk.lockedAt).toLocaleString("fr-FR")}
                        </strong>
                      </p>
                      <div className="flex items-center gap-1.5">
                        <span>SHA-256 :</span>
                        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                          {lk.snapshotHash?.slice(0, 14)}…
                        </code>
                        <button
                          type="button"
                          onClick={() => void handleCopyHash(lk)}
                          className="text-primary hover:underline cursor-pointer"
                          title="Copier l'empreinte complète"
                        >
                          {copiedId === lk.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                      {lk.notes && <p className="italic">« {lk.notes} »</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-border">
                      <button
                        type="button"
                        onClick={() =>
                          void handleExportExcel(lk.shopId, lk.period, lk.shop?.name)
                        }
                        disabled={exportingKey === expKey}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 py-1.5 text-xs font-bold cursor-pointer"
                      >
                        {exportingKey === expKey ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <FileSpreadsheet className="h-3.5 w-3.5" />
                        )}
                        Excel
                      </button>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => setUnlockTarget(lk)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1.5 text-xs font-bold cursor-pointer"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                          Réouvrir
                        </button>
                      )}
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
                    <th className="px-4 py-3 font-bold">Boutique</th>
                    <th className="px-4 py-3 font-bold">Période</th>
                    <th className="px-4 py-3 font-bold">Date de clôture</th>
                    <th className="px-4 py-3 font-bold">Empreinte SHA-256</th>
                    <th className="px-4 py-3 font-bold">Notes</th>
                    <th className="px-4 py-3 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {locks.map((lk) => {
                    const expKey = `${lk.shopId}_${lk.period}`;
                    return (
                      <tr key={lk.id} className="hover:bg-muted/30 transition">
                        <td className="px-4 py-3 font-bold text-foreground">
                          {lk.shop?.name || "—"}
                        </td>
                        <td className="px-4 py-3 font-mono font-black text-primary">
                          {lk.period}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {new Date(lk.lockedAt).toLocaleString("fr-FR")}
                        </td>
                        <td className="px-4 py-3">
                          <div className="inline-flex items-center gap-1.5 rounded-lg bg-muted/60 px-2 py-1 font-mono text-[11px]">
                            <span title={lk.snapshotHash}>
                              {lk.snapshotHash?.slice(0, 14)}…
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyHash(lk)}
                              className="text-primary hover:opacity-80 cursor-pointer"
                              title="Copier l'empreinte SHA-256"
                            >
                              {copiedId === lk.id ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground max-w-[200px] truncate">
                          {lk.notes || "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void handleExportExcel(lk.shopId, lk.period, lk.shop?.name)
                              }
                              disabled={exportingKey === expKey}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-2.5 py-1.5 text-xs font-bold transition cursor-pointer"
                            >
                              {exportingKey === expKey ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <FileSpreadsheet className="h-3.5 w-3.5" />
                              )}
                              Excel
                            </button>
                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => setUnlockTarget(lk)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 px-2.5 py-1.5 text-xs font-bold transition cursor-pointer"
                              >
                                <Unlock className="h-3.5 w-3.5" />
                                Réouvrir
                              </button>
                            )}
                          </div>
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

      {/* Confirmation clôture comptable */}
      <ConfirmModal
        isOpen={confirmLockOpen}
        onClose={() => setConfirmLockOpen(false)}
        onConfirm={handleConfirmLock}
        title={`Clôturer le mois ${selectedPeriod} ?`}
        message={`Une fois clôturé pour « ${selectedShopName} », le mois ${selectedPeriod} sera verrouillé contre toute modification rétroactive (annulation de vente, ajout/modification/suppression de dépense). Un hash d'intégrité SHA-256 sera généré.`}
        confirmLabel={locking ? "Clôture en cours..." : "Clôturer définitivement"}
        variant="primary"
      />

      {/* Confirmation réouverture exceptionnelle (SUPER_ADMIN) */}
      <ConfirmModal
        isOpen={!!unlockTarget}
        onClose={() => setUnlockTarget(null)}
        onConfirm={handleConfirmUnlock}
        title="Réouvrir exceptionnellement ce mois ?"
        message={`Attention : vous êtes sur le point de lever le verrou comptable de « ${unlockTarget?.shop?.name ?? ""} » pour la période ${unlockTarget?.period ?? ""}. Des modifications rétroactives redeviendront possibles.`}
        confirmLabel={unlocking ? "Réouverture..." : "Réouvrir exceptionnellement"}
        variant="danger"
      />
    </div>
  );
}
