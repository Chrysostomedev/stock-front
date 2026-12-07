"use client";

import React, { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  MapPin,
  QrCode,
  Printer,
  Maximize2,
  X,
  RefreshCw,
  Save,
  ShieldAlert,
  Loader2,
  Crosshair,
  ScanLine,
} from "lucide-react";
import Button from "@/components/ui/Button";
import { useToast } from "@/contexts/ToastContext";
import HrService from "@/services/hr.service";
import { AttendanceMode, StaticQrResponse } from "@/types/hr.types";
import { getApiErrorMessage } from "./hr-ui-helpers";

interface HrQrAttendanceTabProps {
  shopId: string;
  shopName?: string;
}

const BRAND_BLUE = "#003b95";
const BRAND_RED = "#ef3340";

/** Composant visuel de carte QR façon Wave, en bleu pur officiel (#003b95) */
function BrandedQrCard({
  qrUrl,
  shopName,
  subtitle,
  badgeText,
  large = false,
}: {
  qrUrl: string;
  shopName?: string;
  subtitle: string;
  badgeText?: string;
  large?: boolean;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-[28px] text-white shadow-xl select-none flex flex-col items-center justify-between ${
        large ? "w-full max-w-[380px] p-7 gap-5" : "w-full max-w-[300px] p-5 gap-4"
      }`}
      style={{
        background: `linear-gradient(155deg, ${BRAND_BLUE} 0%, #002b6e 100%)`,
      }}
    >
      {/* Décor subtil en arrière-plan (cercles lumineux façon carte Wave) */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full"
        style={{ background: "rgba(255,255,255,0.08)" }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-20 -left-16 w-56 h-56 rounded-full"
        style={{ background: "rgba(255,255,255,0.06)" }}
      />

      {/* En-tête de la carte */}
      <div className="relative z-10 w-full flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center shrink-0">
            <ScanLine className="w-4 h-4 text-white" />
          </div>
          <div className="text-left min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-blue-200 leading-none">
              Pointage
            </p>
            <p className="text-xs sm:text-sm font-black text-white truncate mt-0.5">
              {shopName || "Ma Boutique"}
            </p>
          </div>
        </div>
        {badgeText && (
          <span
            className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0"
            style={{ background: "rgba(255,255,255,0.18)" }}
          >
            {badgeText}
          </span>
        )}
      </div>

      {/* Bloc blanc central contenant le QR Code haute précision + médaillon central */}
      <div className="relative z-10 bg-white rounded-2xl p-3.5 shadow-lg flex items-center justify-center">
        <img
          src={qrUrl}
          alt="QR Code de pointage"
          className={large ? "w-64 h-64 sm:w-72 sm:h-72 block" : "w-48 h-48 block"}
        />
        {/* Médaillon central (toléré grâce à errorCorrectionLevel: "H") */}
        <div
          className={`absolute rounded-xl bg-white p-1 shadow-md flex items-center justify-center ${
            large ? "w-12 h-12" : "w-10 h-10"
          }`}
        >
          <div
            className="w-full h-full rounded-lg flex items-center justify-center font-black text-white text-xs tracking-tighter"
            style={{ background: BRAND_BLUE }}
          >
            <span>SP</span>
            <span
              className="w-1.5 h-1.5 rounded-full ml-0.5"
              style={{ background: BRAND_RED }}
            />
          </div>
        </div>
      </div>

      {/* Pied de carte */}
      <div className="relative z-10 text-center space-y-0.5">
        <p className="text-xs font-black tracking-wide text-white">
          Scannez pour pointer
        </p>
        <p className="text-[11px] font-medium text-blue-100/90">{subtitle}</p>
      </div>
    </div>
  );
}

export function HrQrAttendanceTab({ shopId, shopName }: HrQrAttendanceTabProps) {
  const { showToast } = useToast();

  // Config GPS & Mode
  const [latitude, setLatitude] = useState<string>("");
  const [longitude, setLongitude] = useState<string>("");
  const [radius, setRadius] = useState<number>(100);
  const [mode, setMode] = useState<AttendanceMode>("BOTH");
  const [savingConfig, setSavingConfig] = useState(false);
  const [capturingGps, setCapturingGps] = useState(false);

  // Static QR
  const [staticData, setStaticData] = useState<StaticQrResponse | null>(null);
  const [staticQrUrl, setStaticQrUrl] = useState<string>("");
  const [loadingStatic, setLoadingStatic] = useState(true);

  // Dynamic QR & Fullscreen Kiosk
  const [kioskOpen, setKioskOpen] = useState(false);
  const [dynamicQrUrl, setDynamicQrUrl] = useState<string>("");
  const [countdown, setCountdown] = useState<number>(30);
  const [loadingDynamic, setLoadingDynamic] = useState(false);

  const loadStaticQr = useCallback(async () => {
    if (!shopId) return;
    setLoadingStatic(true);
    try {
      const res = await HrService.getStaticQr(shopId);
      setStaticData(res);
      if (res.geofenceRadiusMeters) setRadius(res.geofenceRadiusMeters);
      if (res.latitude != null) setLatitude(String(res.latitude));
      if (res.longitude != null) setLongitude(String(res.longitude));
      if (res.attendanceMode) setMode(res.attendanceMode);
      if (res.qrPayload) {
        const dataUrl = await QRCode.toDataURL(res.qrPayload, {
          width: 420,
          margin: 1,
          errorCorrectionLevel: "H",
          color: { dark: BRAND_BLUE, light: "#ffffff" },
        });
        setStaticQrUrl(dataUrl);
      }
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Impossible de charger le QR Code statique."),
        "error"
      );
    } finally {
      setLoadingStatic(false);
    }
  }, [shopId, showToast]);

  const fetchDynamicQr = useCallback(async () => {
    if (!shopId) return;
    setLoadingDynamic(true);
    try {
      const res = await HrService.getDynamicQr(shopId);
      if (res.qrPayload) {
        const dataUrl = await QRCode.toDataURL(res.qrPayload, {
          width: 420,
          margin: 1,
          errorCorrectionLevel: "H",
          color: { dark: BRAND_BLUE, light: "#ffffff" },
        });
        setDynamicQrUrl(dataUrl);
        setCountdown(res.expiresInSeconds || 30);
      }
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Impossible de charger le QR Code dynamique."),
        "error"
      );
    } finally {
      setLoadingDynamic(false);
    }
  }, [shopId, showToast]);

  useEffect(() => {
    void loadStaticQr();
    void fetchDynamicQr();
  }, [loadStaticQr, fetchDynamicQr]);

  // Auto-refresh QR dynamique toutes les ~25 secondes + compte à rebours visuel
  useEffect(() => {
    const tick = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          void fetchDynamicQr();
          return 30;
        }
        if (prev === 5) {
          void fetchDynamicQr();
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(tick);
  }, [fetchDynamicQr]);

  const handleCaptureGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      showToast("La géolocalisation n'est pas supportée sur cet appareil.", "error");
      return;
    }
    setCapturingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(7));
        setLongitude(pos.coords.longitude.toFixed(7));
        setCapturingGps(false);
        showToast("Position GPS actuelle capturée ! Pensez à enregistrer.", "success");
      },
      () => {
        setCapturingGps(false);
        showToast(
          "Impossible de récupérer votre position GPS. Autorisez la localisation.",
          "error"
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveConfig = async (regenerateQrSecret = false) => {
    setSavingConfig(true);
    try {
      await HrService.updateShopAttendanceConfig(shopId, {
        ...(latitude.trim() ? { latitude: Number(latitude) } : {}),
        ...(longitude.trim() ? { longitude: Number(longitude) } : {}),
        geofenceRadiusMeters: radius,
        attendanceMode: mode,
        regenerateQrSecret,
      });
      showToast(
        regenerateQrSecret
          ? "Secret QR révoqué et régénéré avec succès !"
          : "Configuration GPS & Pointage enregistrée !",
        "success"
      );
      await loadStaticQr();
      await fetchDynamicQr();
    } catch (err: any) {
      showToast(
        getApiErrorMessage(err, "Erreur lors de l'enregistrement de la configuration."),
        "error"
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const handlePrintA4Poster = () => {
    if (!staticQrUrl) return;
    const win = window.open("", "_blank", "width=820,height=960");
    if (!win) {
      showToast("Autorisez les popups pour imprimer l'affiche A4.", "error");
      return;
    }
    const safeShop = (shopName || "Votre Boutique")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    win.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
        <head>
          <meta charset="utf-8" />
          <title>Affiche Pointage QR — ${safeShop}</title>
          <style>
            @page { size: A4; margin: 14mm; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body {
              margin: 0;
              padding: 20px;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
              background: #ffffff;
              color: #0f172a;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              min-height: 92vh;
            }
            .wave-card {
              position: relative;
              overflow: hidden;
              width: 100%;
              max-width: 520px;
              border-radius: 36px;
              padding: 44px 40px 38px;
              background: linear-gradient(155deg, ${BRAND_BLUE} 0%, #002663 100%);
              color: #ffffff;
              text-align: center;
              box-shadow: 0 24px 60px rgba(0, 59, 149, 0.25);
            }
            .decor-1 {
              position: absolute;
              top: -70px;
              right: -70px;
              width: 220px;
              height: 220px;
              border-radius: 999px;
              background: rgba(255, 255, 255, 0.08);
            }
            .decor-2 {
              position: absolute;
              bottom: -90px;
              left: -80px;
              width: 260px;
              height: 260px;
              border-radius: 999px;
              background: rgba(255, 255, 255, 0.06);
            }
            .brand-row {
              position: relative;
              z-index: 2;
              display: inline-flex;
              align-items: center;
              gap: 8px;
              background: rgba(255, 255, 255, 0.14);
              padding: 7px 18px;
              border-radius: 999px;
              font-size: 12px;
              font-weight: 800;
              letter-spacing: 0.12em;
              text-transform: uppercase;
              margin-bottom: 14px;
            }
            .dot {
              width: 8px;
              height: 8px;
              border-radius: 999px;
              background: ${BRAND_RED};
              display: inline-block;
            }
            h1 {
              position: relative;
              z-index: 2;
              margin: 0;
              font-size: 32px;
              font-weight: 900;
              letter-spacing: -0.02em;
            }
            .shop-name {
              position: relative;
              z-index: 2;
              margin: 6px 0 28px;
              font-size: 18px;
              font-weight: 600;
              color: #dbeafe;
            }
            .qr-shell {
              position: relative;
              z-index: 2;
              display: inline-flex;
              align-items: center;
              justify-content: center;
              background: #ffffff;
              border-radius: 28px;
              padding: 22px;
              box-shadow: 0 18px 40px rgba(0, 0, 0, 0.18);
            }
            .qr-shell img {
              width: 310px;
              height: 310px;
              display: block;
            }
            .center-badge {
              position: absolute;
              width: 62px;
              height: 62px;
              border-radius: 16px;
              background: #ffffff;
              padding: 5px;
              display: flex;
              align-items: center;
              justify-content: center;
              box-shadow: 0 6px 16px rgba(0, 0, 0, 0.14);
            }
            .center-badge-inner {
              width: 100%;
              height: 100%;
              border-radius: 12px;
              background: ${BRAND_BLUE};
              color: #ffffff;
              font-weight: 900;
              font-size: 18px;
              display: flex;
              align-items: center;
              justify-content: center;
              letter-spacing: -0.04em;
            }
            .cta-label {
              position: relative;
              z-index: 2;
              margin: 26px 0 6px;
              font-size: 20px;
              font-weight: 800;
            }
            .cta-sub {
              position: relative;
              z-index: 2;
              margin: 0;
              font-size: 14px;
              color: #bfdbfe;
            }
            .steps {
              width: 100%;
              max-width: 520px;
              margin-top: 24px;
              padding: 18px 24px;
              border-radius: 20px;
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              font-size: 13px;
              line-height: 1.75;
              color: #334155;
            }
            .steps strong { color: ${BRAND_BLUE}; }
          </style>
        </head>
        <body>
          <div class="wave-card">
            <div class="decor-1"></div>
            <div class="decor-2"></div>
            <div class="brand-row"><span class="dot"></span> Pointage Officiel</div>
            <h1>Scannez pour pointer</h1>
            <div class="shop-name">${safeShop}</div>
            <div class="qr-shell">
              <img src="${staticQrUrl}" alt="QR Code Pointage" />
              <div class="center-badge">
                <div class="center-badge-inner">SP<span class="dot" style="margin-left:2px;"></span></div>
              </div>
            </div>
            <p class="cta-label">Arrivée · Pause · Départ</p>
            <p class="cta-sub">Ouvrez votre espace Mon Pointage sur votre téléphone</p>
          </div>

          <div class="steps">
            <strong>Mode d'emploi rapide :</strong><br/>
            1. Ouvrez <strong>Mon Pointage (/hr/me)</strong> dans votre application.<br/>
            2. Activez la <strong>localisation</strong> de votre appareil.<br/>
            3. Appuyez sur <strong>« Scanner pour Pointer »</strong> et visez ce QR Code.
          </div>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="space-y-5">
      {/* 1. Configuration GPS & Geofencing */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 flex items-center justify-center">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-foreground">
                Réglages GPS &amp; Zone de Pointage
              </h3>
              <p className="text-xs text-muted-foreground">
                Définissez la position de la boutique et le rayon autorisé pour les pointages.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            className="h-10 text-xs font-bold"
            onClick={handleCaptureGps}
            loading={capturingGps}
          >
            <Crosshair className="h-4 w-4 mr-1.5 text-primary" />
            Capturer ma position actuelle
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Latitude</label>
            <input
              type="number"
              step="any"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              placeholder="Ex: 5.3599517"
              className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Longitude</label>
            <input
              type="number"
              step="any"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              placeholder="Ex: -4.0082563"
              className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Mode de pointage</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as AttendanceMode)}
              className="w-full h-11 px-3 rounded-xl border border-input bg-background text-sm font-semibold"
            >
              <option value="BOTH">QR Statique + Dynamique (Recommandé)</option>
              <option value="STATIC_GPS">QR Statique + GPS uniquement</option>
              <option value="DYNAMIC_QR">Borne QR Dynamique 30s uniquement</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>Rayon de géolocalisation autorisé (Geofence)</span>
            <span className="text-primary dark:text-blue-300 font-black">{radius} mètres</span>
          </div>
          <input
            type="range"
            min={30}
            max={500}
            step={10}
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            className="w-full accent-primary cursor-pointer"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
          <button
            type="button"
            disabled={savingConfig}
            onClick={() => handleSaveConfig(true)}
            className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl border border-red-200 dark:border-red-900 bg-red-50/60 dark:bg-red-950/30 text-secondary text-xs font-bold hover:bg-red-100 cursor-pointer"
          >
            <ShieldAlert className="h-4 w-4" />
            Révoquer &amp; Régénérer le QR
          </button>

          <Button
            type="button"
            variant="primary"
            className="h-10 px-5 text-xs font-bold"
            loading={savingConfig}
            onClick={() => handleSaveConfig(false)}
          >
            <Save className="h-4 w-4 mr-1.5" />
            Enregistrer la configuration
          </Button>
        </div>
      </div>

      {/* 2. Cartes QR Bleu Pur façon Wave : Statique Imprimable & Borne Dynamique 30s */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* QR Statique */}
        <div className="rounded-2xl border border-border bg-card p-5 flex flex-col items-center text-center gap-4">
          <div className="space-y-1">
            <h4 className="text-sm font-black text-foreground flex items-center justify-center gap-2">
              <QrCode className="h-4 w-4 text-primary" />
              Carte QR Statique Imprimable
            </h4>
            <p className="text-xs text-muted-foreground">
              Design bleu pur prêt à imprimer et afficher dans votre boutique.
            </p>
          </div>

          {staticData?.warning && (
            <div className="w-full rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
              {staticData.warning}
            </div>
          )}

          {loadingStatic ? (
            <div className="h-72 w-64 rounded-[28px] bg-muted animate-pulse flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : staticQrUrl ? (
            <BrandedQrCard
              qrUrl={staticQrUrl}
              shopName={shopName}
              subtitle="Arrivée · Pause · Départ"
              badgeText="Affiche"
            />
          ) : null}

          <Button
            type="button"
            variant="primary"
            className="w-full max-w-[300px] h-11 text-xs font-bold"
            onClick={handlePrintA4Poster}
            disabled={!staticQrUrl}
          >
            <Printer className="h-4 w-4 mr-1.5" />
            Imprimer l&apos;affiche A4 du magasin
          </Button>
        </div>

        {/* QR Dynamique 30s */}
        <div className="rounded-2xl border border-border bg-card p-5 flex flex-col items-center text-center gap-4">
          <div className="space-y-1">
            <h4 className="text-sm font-black text-foreground flex items-center justify-center gap-2">
              <RefreshCw
                className={`h-4 w-4 text-primary ${loadingDynamic ? "animate-spin" : ""}`}
              />
              Borne QR Dynamique (30s)
            </h4>
            <p className="text-xs text-muted-foreground">
              Code renouvelé automatiquement toutes les 30 secondes pour écran de caisse.
            </p>
          </div>

          {dynamicQrUrl ? (
            <BrandedQrCard
              qrUrl={dynamicQrUrl}
              shopName={shopName}
              subtitle={`Renouvellement dans ${countdown}s`}
              badgeText="Live"
            />
          ) : (
            <div className="h-72 w-64 rounded-[28px] bg-muted animate-pulse" />
          )}

          <div className="w-full max-w-[300px] space-y-1.5">
            <div className="h-2 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-1000"
                style={{ width: `${(countdown / 30) * 100}%` }}
              />
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full max-w-[300px] h-11 text-xs font-bold"
            onClick={() => setKioskOpen(true)}
          >
            <Maximize2 className="h-4 w-4 mr-1.5 text-primary" />
            Ouvrir en Mode Borne Plein Écran
          </Button>
        </div>
      </div>

      {/* Mode Borne Plein Écran (Tablette / Caisse) */}
      {kioskOpen && (
        <div
          className="fixed inset-0 z-[200] text-white flex flex-col items-center justify-center p-6 gap-6"
          style={{
            background: "radial-gradient(circle at top, #003b95 0%, #061534 100%)",
          }}
        >
          <button
            type="button"
            onClick={() => setKioskOpen(false)}
            className="absolute top-5 right-5 p-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label="Quitter le mode borne"
          >
            <X className="h-6 w-6" />
          </button>

          {dynamicQrUrl && (
            <BrandedQrCard
              qrUrl={dynamicQrUrl}
              shopName={shopName}
              subtitle={`Nouveau code dans ${countdown}s`}
              badgeText="Borne"
              large
            />
          )}

          <div className="w-full max-w-[380px] space-y-2 text-center">
            <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-white transition-all duration-1000"
                style={{ width: `${(countdown / 30) * 100}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
