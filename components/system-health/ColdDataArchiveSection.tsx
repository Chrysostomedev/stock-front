"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Archive,
  Download,
  FileArchive,
  FlaskConical,
  HardDrive,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import SystemHealthService from "@/services/system-health.service";
import { useToast } from "@/contexts/ToastContext";
import type {
  ColdArchiveRunResponse,
  ColdArchivesListResponse,
} from "@/types/system-health.types";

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

export default function ColdDataArchiveSection() {
  const { showToast } = useToast();

  const [auditDays, setAuditDays] = useState(90);
  const [changeLogDays, setChangeLogDays] = useState(30);
  const [syncDays, setSyncDays] = useState(14);

  const [simulating, setSimulating] = useState(false);
  const [purging, setPurging] = useState(false);
  const [confirmPurgeOpen, setConfirmPurgeOpen] = useState(false);
  const [lastRun, setLastRun] = useState<ColdArchiveRunResponse | null>(null);

  const [loadingFiles, setLoadingFiles] = useState(true);
  const [archives, setArchives] = useState<ColdArchivesListResponse | null>(null);
  const [downloadingFile, setDownloadingFile] = useState<string | null>(null);

  const loadArchives = useCallback(async () => {
    setLoadingFiles(true);
    try {
      const res = await SystemHealthService.listColdArchives();
      setArchives(res);
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Impossible de lister les archives Cold Data.";
      showToast(msg, "error");
    } finally {
      setLoadingFiles(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadArchives();
  }, [loadArchives]);

  const handleSimulate = async () => {
    setSimulating(true);
    try {
      const res = await SystemHealthService.runColdArchive({
        auditDays,
        changeLogDays,
        syncDays,
        dryRun: true,
      });
      setLastRun(res);
      showToast(
        `Simulation terminée : ${res.totalMatchedRows.toLocaleString("fr-FR")} ligne(s) éligible(s) à l'archivage.`,
        "info"
      );
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors de la simulation d'archivage.";
      showToast(msg, "error");
    } finally {
      setSimulating(false);
    }
  };

  const handleConfirmPurge = async () => {
    setPurging(true);
    try {
      const res = await SystemHealthService.runColdArchive({
        auditDays,
        changeLogDays,
        syncDays,
        dryRun: false,
      });
      setLastRun(res);
      setConfirmPurgeOpen(false);
      showToast(
        `Archivage terminé : ${res.totalArchivedRows.toLocaleString("fr-FR")} archivée(s), ${res.totalDeletedRows.toLocaleString("fr-FR")} purgée(s).`,
        "success"
      );
      await loadArchives();
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || "Erreur lors de l'archivage et purge.";
      showToast(msg, "error");
    } finally {
      setPurging(false);
    }
  };

  const handleDownload = async (filename: string) => {
    setDownloadingFile(filename);
    try {
      const blob = await SystemHealthService.downloadColdArchive(filename);
      triggerBlobDownload(blob, filename);
      showToast(`Téléchargement de ${filename} lancé.`, "success");
    } catch (err: unknown) {
      const rawMsg = (err as { response?: { data?: { message?: string | string[] } } })
        ?.response?.data?.message;
      const msg = Array.isArray(rawMsg)
        ? rawMsg.join(", ")
        : rawMsg || `Impossible de télécharger ${filename}.`;
      showToast(msg, "error");
    } finally {
      setDownloadingFile(null);
    }
  };

  const files = archives?.files ?? [];

  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-black text-foreground flex items-center gap-2">
            <Archive className="h-4 w-4 text-primary" />
            Archivage Cold Data (.jsonl.gz) — Super Admin
          </h3>
          <p className="text-xs text-muted-foreground">
            Simulez d&apos;abord (dry-run), puis compressez et purgez les anciens logs pour maîtriser la taille PostgreSQL.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSimulate}
            disabled={simulating || purging}
            className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 text-primary px-3.5 h-9 text-xs font-bold transition disabled:opacity-50 cursor-pointer"
          >
            {simulating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FlaskConical className="h-3.5 w-3.5" />
            )}
            Simuler (Dry-Run)
          </button>
          <button
            type="button"
            onClick={() => setConfirmPurgeOpen(true)}
            disabled={simulating || purging}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 h-9 text-xs font-bold shadow-xs transition disabled:opacity-50 cursor-pointer"
          >
            {purging ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            Archiver &amp; Purger
          </button>
        </div>
      </div>

      {/* Seuils de rétention */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="rounded-xl border border-border bg-muted/30 p-3 space-y-1">
          <span className="text-[11px] font-bold text-muted-foreground block">
            AuditLog (jours conservés)
          </span>
          <input
            type="number"
            min={7}
            max={3650}
            value={auditDays}
            onChange={(e) => setAuditDays(Math.max(7, Number(e.target.value) || 90))}
            className="w-full h-9 px-2.5 rounded-lg border border-input bg-background text-sm font-black text-foreground"
          />
        </label>
        <label className="rounded-xl border border-border bg-muted/30 p-3 space-y-1">
          <span className="text-[11px] font-bold text-muted-foreground block">
            ChangeLog (jours conservés)
          </span>
          <input
            type="number"
            min={3}
            max={3650}
            value={changeLogDays}
            onChange={(e) => setChangeLogDays(Math.max(3, Number(e.target.value) || 30))}
            className="w-full h-9 px-2.5 rounded-lg border border-input bg-background text-sm font-black text-foreground"
          />
        </label>
        <label className="rounded-xl border border-border bg-muted/30 p-3 space-y-1">
          <span className="text-[11px] font-bold text-muted-foreground block">
            SyncQueue (jours conservés)
          </span>
          <input
            type="number"
            min={1}
            max={3650}
            value={syncDays}
            onChange={(e) => setSyncDays(Math.max(1, Number(e.target.value) || 14))}
            className="w-full h-9 px-2.5 rounded-lg border border-input bg-background text-sm font-black text-foreground"
          />
        </label>
      </div>

      {/* Résultat dernière simulation / purge */}
      {lastRun && (
        <div
          className={`rounded-xl border p-3.5 space-y-2.5 ${
            lastRun.dryRun
              ? "border-blue-200 bg-blue-50/60 dark:bg-blue-950/30 dark:border-blue-800"
              : "border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/30 dark:border-emerald-800"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-black text-foreground">
              {lastRun.dryRun
                ? "Résultat de la simulation (aucune donnée supprimée)"
                : "Résultat de l'archivage & purge"}
            </span>
            <span className="font-semibold text-muted-foreground">
              Éligibles : <strong className="text-foreground">{lastRun.totalMatchedRows}</strong> ·
              Archivées : <strong className="text-primary">{lastRun.totalArchivedRows}</strong> ·
              Purgées : <strong className="text-rose-600">{lastRun.totalDeletedRows}</strong>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] uppercase text-muted-foreground border-b border-border">
                <tr>
                  <th className="py-1.5 pr-3 font-bold">Table</th>
                  <th className="py-1.5 px-2 font-bold text-right">Éligibles</th>
                  <th className="py-1.5 px-2 font-bold text-right">Archivées</th>
                  <th className="py-1.5 px-2 font-bold text-right">Purgées</th>
                  <th className="py-1.5 pl-2 font-bold">Fichier / SHA-256</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {lastRun.tables.map((t) => (
                  <tr key={t.table}>
                    <td className="py-1.5 pr-3 font-mono font-bold text-foreground">{t.table}</td>
                    <td className="py-1.5 px-2 text-right">{t.matchedRows}</td>
                    <td className="py-1.5 px-2 text-right font-semibold text-primary">
                      {t.archivedRows}
                    </td>
                    <td className="py-1.5 px-2 text-right font-semibold text-rose-600">
                      {t.deletedRows}
                    </td>
                    <td className="py-1.5 pl-2 font-mono text-[10px] text-muted-foreground">
                      {t.archiveFile ? (
                        <span>
                          {t.archiveFile}
                          {t.sha256 ? ` · ${t.sha256.slice(0, 12)}…` : ""}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Liste des archives .jsonl.gz */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="px-3.5 py-2.5 bg-muted/40 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-foreground">
            <HardDrive className="h-3.5 w-3.5 text-primary" />
            <span>
              Archives disponibles ({archives?.count ?? files.length}) ·{" "}
              {(archives?.totalSizeKb ?? 0).toFixed(1)} Ko
            </span>
          </div>
          <button
            type="button"
            onClick={() => void loadArchives()}
            disabled={loadingFiles}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            <RefreshCw className={`h-3 w-3 ${loadingFiles ? "animate-spin" : ""}`} />
            Actualiser
          </button>
        </div>

        {loadingFiles && files.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Chargement des archives...
          </div>
        ) : files.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            Aucune archive .jsonl.gz générée pour le moment.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {files.map((f) => (
              <div
                key={f.filename}
                className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-muted/20 transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileArchive className="h-4 w-4 text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-bold text-foreground truncate">
                      {f.filename}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {f.sizeKb.toFixed(1)} Ko ·{" "}
                      {new Date(f.createdAt).toLocaleString("fr-FR")}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDownload(f.filename)}
                  disabled={downloadingFile === f.filename}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background hover:border-primary/40 text-primary px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  {downloadingFile === f.filename ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Télécharger (.jsonl.gz)
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={confirmPurgeOpen}
        onClose={() => setConfirmPurgeOpen(false)}
        onConfirm={handleConfirmPurge}
        title="Confirmer l'archivage & la purge ?"
        message={`Les données plus anciennes que ${auditDays}j (AuditLog), ${changeLogDays}j (ChangeLog) et ${syncDays}j (SyncQueue) seront exportées dans une archive .jsonl.gz puis définitivement purgées de la base active.`}
        confirmLabel={purging ? "Archivage en cours..." : "Archiver & Purger"}
        variant="danger"
      />
    </div>
  );
}
