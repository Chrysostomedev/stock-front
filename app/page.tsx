"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Zap,
  FileText,
} from "lucide-react";

/* ─────────────── Contenu & Secteurs Métiers ─────────────── */

interface SectorItem {
  id: string;
  name: string;
  badge: string;
  headline: string;
  description: string;
  icon3D: string;
  fallbackIcon3D: string;
  metricLabel: string;
  metricValue: string;
  features: string[];
  mockup: {
    tag: string;
    title: string;
    badge: string;
    details: { label: string; val: string }[];
    statusText: string;
  };
}

const businessSectors: SectorItem[] = [
  {
    id: "superette",
    name: "Supérette & Épicerie",
    badge: "Encaissement Express",
    headline: "Scan ultra-rapide, vrac & suivi DLC",
    description:
      "Encaissez vos clients à la chaîne au code-barres, gérez le détail comme les packs et éliminez les pertes avec la traçabilité des dates limites de consommation (DLC).",
    icon3D: "/icons_3D/shopping-removebg-preview.png",
    fallbackIcon3D: "/icons_3d/shopping.jpg",
    metricLabel: "Vitesse moyenne de caisse",
    metricValue: "< 12 sec",
    features: [
      "Lecture code-barres instantanée (douchette ou caméra)",
      "Contrôle automatique des dates DLC & rotation FEFO",
      "Vente au détail, packs multiples et pesée au poids",
    ],
    mockup: {
      tag: "SESSION CAISSE EN COURS",
      title: "Riz parfumé 5 kg × 2",
      badge: "Pack Promo",
      details: [
        { label: "Code-barres", val: "EAN-13 874921" },
        { label: "Date DLC", val: "24/11/2026 (Conforme)" },
        { label: "Stock dispo", val: "48 sacs en rayon" },
      ],
      statusText: "Rotation FEFO active",
    },
  },
  {
    id: "quincaillerie",
    name: "Quincaillerie & BTP",
    badge: "Unités Multiples & Chantiers",
    headline: "Vente au mètre, devis proforma & multi-dépôts",
    description:
      "Bénéficiez d'une souplesse totale pour chiffrer vos devis chantiers (détail ou gros), générer le PDF A4 et convertir en vente réelle en 1 clic.",
    icon3D: "/icons_3D/entrepot-removebg-preview.png",
    fallbackIcon3D: "/icons_3d/entrepot.jpg",
    metricLabel: "Fiabilité stocks lourds",
    metricValue: "99.8%",
    features: [
      "Gestion des unités fractionnées (mètre, kg, sac, barre, palette)",
      "Devis Proforma PDF A4 convertis en vente en 1 clic",
      "Gestion multi-magasins, transferts et dépôts de stockage",
    ],
    mockup: {
      tag: "DEVIS CHANTIER #DEV-2026-084",
      title: "Fer à béton Ø12 & Ciment CPJ 42.5",
      badge: "Tarif Gros",
      details: [
        { label: "Format", val: "Facture Proforma PDF A4" },
        { label: "Impact stock", val: "0 (Réservé à la conversion)" },
        { label: "Sortie stock", val: "Dépôt BTP Principal" },
      ],
      statusText: "Prêt à convertir en vente",
    },
  },
  {
    id: "mode",
    name: "Commerce & Demi-Gros",
    badge: "Détail & Gros",
    headline: "Tarification dynamique & Fidélité clients",
    description:
      "Basculez instantanément entre prix détail et prix de gros, imprimez vos étiquettes code-barres en boutique et suivez les comptes clients VIP.",
    icon3D: "/icons_3D/caisse-removebg-preview.png",
    fallbackIcon3D: "/icons_3d/caisse.jpg",
    metricLabel: "Gain de temps inventaire",
    metricValue: "× 3 plus vite",
    features: [
      "Double grille tarifaire : Prix Détail & Prix de Gros automatique",
      "Génération et impression d'étiquettes code-barres GS1",
      "Fichier clients VIP, remises fidélité et relances WhatsApp",
    ],
    mockup: {
      tag: "CAISSE & PROFORMA #MD-402",
      title: "Commande Demi-Gros Assortie",
      badge: "Prix de Gros",
      details: [
        { label: "Grille active", val: "Tarif Grossiste (-15%)" },
        { label: "Code-barres", val: "GS1 2008491024" },
        { label: "Net à payer", val: "185 000 FCFA" },
      ],
      statusText: "Ticket & PDF disponibles",
    },
  },
  {
    id: "pharmacie",
    name: "Distribution & Lots",
    badge: "Traçabilité & Lots",
    headline: "Numéros de lot, FEFO & Alertes péremption",
    description:
      "Assurez une conformité sans faille : traçabilité stricte par numéro de lot, calcul FEFO (premier périmé, premier sorti) et suivi rigoureux des créances.",
    icon3D: "/icons_3D/product-removebg-preview.png",
    fallbackIcon3D: "/icons_3d/product.jpg",
    metricLabel: "Sécurité traçabilité",
    metricValue: "100% conforme",
    features: [
      "Traçabilité rigoureuse par numéro de lot et date d'expiration",
      "Alertes automatiques sur les produits proches de la péremption",
      "Historique complet des mouvements et audit trail certifié",
    ],
    mockup: {
      tag: "CONTRÔLE DE LOT & DLC",
      title: "Lot Produits Frais #LOT-2026-F98",
      badge: "Suivi Lot",
      details: [
        { label: "Lot entrant", val: "LOT-2026-F98" },
        { label: "Péremption", val: "10/2027 (Conforme)" },
        { label: "Valorisation", val: "PUMP Automatique" },
      ],
      statusText: "Contrôle lot certifié",
    },
  },
  {
    id: "electronique",
    name: "Équipements & Outillage",
    badge: "SKU & Garanties",
    headline: "Références SKU, Codes-barres & Devis Pro",
    description:
      "Identifiez chaque référence au scanner caméra ou douchette laser, éditez des devis proforma officiels et suivez l'historique complet par client.",
    icon3D: "/icons_3D/code_bar-removebg-preview.png",
    fallbackIcon3D: "/icons_3d/code_bar.jpg",
    metricLabel: "Précision de caisse",
    metricValue: "Zéro écart",
    features: [
      "Scan code-barres laser USB/Bluetooth ou caméra tablette",
      "Association instantanée des codes-barres inconnus en caisse",
      "Édition de factures proforma A4 et partage WhatsApp en 1 clic",
    ],
    mockup: {
      tag: "CATALOGUE CENTRALISÉ",
      title: "Perceuse Pro & Coffret Outillage",
      badge: "Garantie Pro",
      details: [
        { label: "Réf. SKU", val: "SP-OUT-98412" },
        { label: "Disponibilité", val: "Multi-dépôts synchronisé" },
        { label: "Reçu client", val: "WhatsApp & Ticket imprimé" },
      ],
      statusText: "Stock synchronisé",
    },
  },
  {
    id: "devis",
    name: "Devis & Facturation",
    badge: "Proforma & Crédits",
    headline: "Devis A4, Conversion 1-Clic & Recouvrement",
    description:
      "Établissez des devis sans impacter votre stock, envoyez-les sur WhatsApp ou en PDF A4, puis convertissez-les en vente réelle dès accord du client.",
    icon3D: "/icons_3D/invoice-removebg-preview.png",
    fallbackIcon3D: "/icons_3d/invoice.jpg",
    metricLabel: "Conversion en caisse",
    metricValue: "En 1 clic",
    features: [
      "Création de devis depuis la caisse POS ou l'espace Devis dédié",
      "Génération PDF A4 officiel et partage direct sur WhatsApp",
      "Conversion instantanée en vente (Espèces, Mobile Money, Crédit)",
    ],
    mockup: {
      tag: "FACTURE PROFORMA #DEV-20261126",
      title: "Devis Entreprise & Particulier",
      badge: "Validité 15j",
      details: [
        { label: "Document", val: "PDF A4 Officiel" },
        { label: "Partage", val: "Lien WhatsApp Direct" },
        { label: "Encaissement", val: "Conversion Vente 1-Clic" },
      ],
      statusText: "Module Devis actif",
    },
  },
];

const features = [
  {
    title: "Caisse rapide & tactile",
    desc: "Encaissez en quelques secondes : scan code-barres, tickets imprimés, paniers en attente et paiements multiples.",
  },
  {
    title: "Devis & Factures Proforma PDF",
    desc: "Établissez des devis au prix détail ou gros sans toucher au stock, imprimez le PDF A4 et convertissez-les en vente en 1 clic.",
  },
  {
    title: "Gestion de stock & DLC",
    desc: "Suivez vos entrées, sorties, lots et recevez des alertes de rupture ou de péremption en temps réel.",
  },
  {
    title: "Multi-boutiques & Transferts",
    desc: "Créez et pilotez plusieurs points de vente, dépôts et transferts de stock depuis un seul tableau de bord centralisé.",
  },
  {
    title: "Crédits clients & Recouvrement",
    desc: "Gérez les ventes à crédit, les plafonds d'encours autorisés et les remboursements partiels ou totaux sans effort.",
  },
  {
    title: "Rapports & Statistiques",
    desc: "Analysez vos ventes, vos marges brutes et votre chiffre d'affaires journalier ou mensuel avec des graphiques clairs.",
  },
  {
    title: "Mode Hors-Ligne & Cloud Sécurisé",
    desc: "Continuez à travailler même en cas de coupure internet avec synchronisation automatique et accès sécurisé par rôle.",
  },
];

const ticketLines = [
  { name: "Riz parfumé 5 kg", qty: 1, amount: 4500 },
  { name: "Huile végétale 1 L", qty: 2, amount: 3000 },
  { name: "Sucre en poudre 1 kg", qty: 3, amount: 2250 },
  { name: "Savon de ménage", qty: 4, amount: 1000 },
];

/* ─────────────── Utilitaires ─────────────── */

const ease = [0.22, 1, 0.36, 1] as const;
const fmt = (n: number) => n.toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " ");
const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function SmartIcon3D({
  src,
  fallback,
  alt,
  className,
}: {
  src: string;
  fallback: string;
  alt: string;
  className?: string;
}) {
  const [imgSrc, setImgSrc] = useState(src);
  useEffect(() => {
    setImgSrc(src);
  }, [src]);
  return (
    <img
      src={imgSrc}
      alt={alt}
      onError={() => {
        if (imgSrc !== fallback) setImgSrc(fallback);
      }}
      className={className}
    />
  );
}

function AnimatedNumber({ value, reduce }: { value: number; reduce: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduce) {
      node.textContent = fmt(value);
      prev.current = value;
      return;
    }
    const controls = animate(prev.current, value, {
      duration: 0.6,
      ease: "easeOut",
      onUpdate: (v) => {
        node.textContent = fmt(Math.round(v));
      },
    });
    prev.current = value;
    return () => controls.stop();
  }, [value, reduce]);
  return <span ref={ref}>{fmt(0)}</span>;
}

function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.7, delay, ease }}
    >
      {children}
    </motion.div>
  );
}

/* ─────────────── Caisse animée (hero) ─────────────── */

function CashierDemo({ reduce }: { reduce: boolean }) {
  const [step, setStep] = useState(reduce ? 4 : 0);

  useEffect(() => {
    if (reduce) {
      setStep(4);
      return;
    }
    const delay =
      step === 0 ? 1000 : step < 4 ? 1000 : step === 4 ? 1800 : 2400;
    const t = setTimeout(() => setStep((s) => (s >= 5 ? 0 : s + 1)), delay);
    return () => clearTimeout(t);
  }, [step, reduce]);

  const shown = ticketLines.slice(0, Math.min(step, 4));
  const total = shown.reduce((s, l) => s + l.amount, 0);
  const paid = step === 5;

  return (
    <div className="relative">
      <div
        aria-hidden
        className="rounded-2xl border border-border bg-card shadow-[0_30px_60px_-30px_rgba(0,59,149,0.35)] overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3 text-xs text-foreground/60">
          <span className="font-medium text-foreground">
            Caisse 1 · Boutique Principale
          </span>
          <span className="flex items-center gap-2">
            {!paid && step < 4 && (
              <span className="flex items-center gap-1.5 text-primary">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-70" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
                </span>
                Scan
              </span>
            )}
            Ticket n° 0148
          </span>
        </div>

        <div className="grid sm:grid-cols-[1.35fr_1fr]">
          <div className="px-4 py-4 sm:border-r border-border">
            <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 pb-2 text-xs text-foreground/50">
              <span>Article</span>
              <span className="text-right">Qté</span>
              <span className="text-right w-20">Montant</span>
            </div>
            <div className="min-h-[188px] tabular-nums">
              <AnimatePresence initial={false}>
                {shown.map((l) => (
                  <motion.div
                    key={l.name}
                    initial={{
                      opacity: 0,
                      x: -14,
                      backgroundColor: "rgba(0,163,224,0.16)",
                    }}
                    animate={{
                      opacity: 1,
                      x: 0,
                      backgroundColor: "rgba(0,163,224,0)",
                    }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.5, ease }}
                    className="grid grid-cols-[1fr_auto_auto] gap-x-4 border-t border-border py-3 text-sm"
                  >
                    <span>{l.name}</span>
                    <span className="text-right text-foreground/50">
                      {l.qty}
                    </span>
                    <span className="text-right w-20">{fmt(l.amount)} F</span>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-6 border-t sm:border-t-0 border-border bg-input/60 px-4 py-4">
            <div>
              <p className="text-xs text-foreground/60">Total à payer</p>
              <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums text-primary">
                <AnimatedNumber value={total} reduce={reduce} />{" "}
                <span className="text-xl">F</span>
              </p>
              <p className="mt-3 text-xs text-foreground/60">
                Espèces · Mobile money · Devis Proforma
              </p>
            </div>
            <motion.div
              animate={{
                backgroundColor: paid ? "#059669" : "#003b95",
                scale: step === 4 ? [1, 0.97, 1] : 1,
              }}
              transition={{ duration: 0.4 }}
              className="flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-white"
            >
              {paid ? (
                <>
                  <CheckCircle2 className="h-4 w-4" /> Paiement reçu
                </>
              ) : (
                "Encaisser"
              )}
            </motion.div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {step >= 2 && step < 5 && (
          <motion.div
            key="alert"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.4, ease }}
            className="absolute -bottom-5 left-4 sm:-left-6 flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs shadow-lg"
          >
            <span className="h-2 w-2 rounded-full bg-secondary" />
            <span>
              <span className="font-medium">Stock bas</span> · Huile végétale 1 L
            </span>
          </motion.div>
        )}
        {paid && (
          <motion.div
            key="ticket"
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease }}
            className="absolute -top-4 right-4 sm:-right-4 flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs shadow-lg"
          >
            <CheckCircle2 className="h-4 w-4 text-accent" />
            <span className="font-medium">Ticket imprimé</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─────────────── Aperçus produit (fonctionnalités) ─────────────── */

function Panel({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-4 py-3 text-xs text-foreground/60">
        <span className="font-medium text-foreground">{label}</span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" /> En direct
        </span>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  );
}

function Bar({
  pct,
  delay = 0,
  tone = "bg-primary",
}: {
  pct: number;
  delay?: number;
  tone?: string;
}) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-input">
      <motion.div
        className={`h-full origin-left rounded-full ${tone}`}
        style={{ width: `${pct}%` }}
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, delay, ease }}
      />
    </div>
  );
}

function FeatureVisual({ i }: { i: number }) {
  if (i === 0) {
    const bars = [2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 1, 2, 3, 1, 2, 1, 3];
    return (
      <Panel label="Caisse · Scan code-barres">
        <div className="relative flex h-28 items-center justify-center gap-[3px] overflow-hidden rounded-lg bg-input px-6">
          {bars.map((w, k) => (
            <span
              key={k}
              className="h-14 bg-foreground/80"
              style={{ width: w * 2 }}
            />
          ))}
          <motion.span
            className="absolute inset-x-4 h-0.5 bg-secondary"
            animate={{ y: [-40, 40, -40] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-accent" /> Riz parfumé 5 kg
          </span>
          <span className="tabular-nums">4 500 F</span>
        </div>
      </Panel>
    );
  }
  if (i === 1) {
    return (
      <Panel label="Devis / Facture Proforma · Conversion 1-Clic">
        <div className="flex items-center justify-between pb-3 border-b border-border text-xs">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <span className="font-semibold text-foreground">
              DEV-20261126-0001 · Entreprise BTP
            </span>
          </div>
          <span className="rounded-full bg-emerald-500/10 text-emerald-700 px-2.5 py-0.5 font-medium text-[11px]">
            Accepté
          </span>
        </div>
        <div className="mt-3 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-foreground/70">Ciment CPJ 42.5 × 20 sacs</span>
            <span className="font-semibold">96 000 F</span>
          </div>
          <div className="flex justify-between">
            <span className="text-foreground/70">Fer à béton Ø12 × 25 barres</span>
            <span className="font-semibold">125 000 F</span>
          </div>
        </div>
        <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs">
          <span className="font-semibold text-primary">PDF A4 & WhatsApp</span>
          <span className="rounded-lg bg-primary text-white px-3 py-1.5 font-medium">
            Convertir en vente →
          </span>
        </div>
      </Panel>
    );
  }
  if (i === 2) {
    const rows = [
      { n: "Riz parfumé 5 kg", q: 126, p: 72, low: false },
      { n: "Sucre en poudre 1 kg", q: 48, p: 40, low: false },
      { n: "Savon de ménage", q: 212, p: 90, low: false },
      { n: "Huile végétale 1 L", q: 4, p: 8, low: true },
    ];
    return (
      <Panel label="Stock · Niveaux & Alertes">
        <div className="flex flex-col gap-4">
          {rows.map((r, k) => (
            <div key={r.n} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-sm">
                <span>{r.n}</span>
                <span
                  className={`tabular-nums ${
                    r.low ? "font-medium text-secondary" : "text-foreground/60"
                  }`}
                >
                  {r.low ? `Rupture proche · ${r.q}` : r.q}
                </span>
              </div>
              <Bar
                pct={r.p}
                delay={k * 0.1}
                tone={r.low ? "bg-secondary" : "bg-primary"}
              />
            </div>
          ))}
        </div>
      </Panel>
    );
  }
  if (i === 3) {
    const rows = [
      { n: "Boutique Principale", v: "1 240 000 F", p: 100 },
      { n: "Quincaillerie Nord", v: "968 000 F", p: 78 },
      { n: "Supérette Sud", v: "794 000 F", p: 64 },
    ];
    return (
      <Panel label="Multi-boutiques · Ventes du jour">
        <div className="flex flex-col gap-4">
          {rows.map((r, k) => (
            <div key={r.n} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-sm">
                <span>{r.n}</span>
                <span className="tabular-nums text-foreground/60">{r.v}</span>
              </div>
              <Bar
                pct={r.p}
                delay={k * 0.12}
                tone={k === 0 ? "bg-primary" : "bg-accent"}
              />
            </div>
          ))}
        </div>
      </Panel>
    );
  }
  if (i === 4) {
    const rows = [
      { n: "Awa K.", due: "85 000 F", p: 42, hot: false },
      { n: "Entreprise BTP", due: "190 000 F", p: 94, hot: true },
      { n: "Fatou S.", due: "34 500 F", p: 18, hot: false },
    ];
    return (
      <Panel label="Crédits clients · Limites">
        <div className="flex flex-col gap-4">
          {rows.map((r, k) => (
            <div key={r.n} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-sm">
                <span>{r.n}</span>
                <span
                  className={`tabular-nums ${
                    r.hot ? "font-medium text-secondary" : "text-foreground/60"
                  }`}
                >
                  {r.due}
                </span>
              </div>
              <Bar
                pct={r.p}
                delay={k * 0.12}
                tone={r.hot ? "bg-secondary" : "bg-primary"}
              />
            </div>
          ))}
        </div>
      </Panel>
    );
  }
  if (i === 5) {
    const h = [40, 55, 48, 70, 62, 85, 100];
    const d = ["L", "M", "M", "J", "V", "S", "D"];
    return (
      <Panel label="Rapports · 7 derniers jours">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs text-foreground/60">Chiffre d&apos;affaires</p>
            <p className="text-2xl font-semibold tracking-tight tabular-nums">
              8 420 000 F
            </p>
          </div>
          <span className="text-sm font-medium text-accent">+14 %</span>
        </div>
        <div className="mt-5 flex h-28 items-end gap-2">
          {h.map((v, k) => (
            <motion.div
              key={k}
              className={`flex-1 origin-bottom rounded-t ${
                k === 6 ? "bg-primary" : "bg-primary/20"
              }`}
              style={{ height: `${v}%` }}
              initial={{ scaleY: 0 }}
              whileInView={{ scaleY: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: k * 0.07, ease }}
            />
          ))}
        </div>
        <div className="mt-2 flex justify-between gap-2 text-xs text-foreground/50">
          {d.map((x, k) => (
            <span key={k} className="flex-1 text-center">
              {x}
            </span>
          ))}
        </div>
      </Panel>
    );
  }
  const items = [
    "Synchronisation hors-ligne automatique",
    "Données chiffrées de bout en bout (JWT)",
    "Accès granulaire par rôle et par boutique",
  ];
  return (
    <Panel label="Sécurité · Offline-First & Cloud">
      <ul className="flex flex-col gap-4">
        {items.map((t, k) => (
          <motion.li
            key={t}
            className="flex items-center gap-3 text-sm"
            initial={{ opacity: 0, x: -12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: k * 0.15, ease }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" /> {t}
          </motion.li>
        ))}
      </ul>
    </Panel>
  );
}

/* ─────────────── Vitrine Métiers Interactive (Showcase 3D) ─────────────── */

function BusinessSectorShowcase({ reduce }: { reduce: boolean }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (reduce || isPaused) return;
    const timer = setInterval(() => {
      setSelectedIndex((prev) => (prev + 1) % businessSectors.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [reduce, isPaused]);

  const activeSector = businessSectors[selectedIndex];

  return (
    <div
      className="mx-auto w-full max-w-6xl px-5 pb-16 pt-6 sm:px-8 sm:pb-24"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
    >
      {/* ── Sélecteur d'onglets (Pills élégants & tactiles) ── */}
      <div className="mb-8 flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none sm:flex-wrap sm:justify-center">
        {businessSectors.map((sector, idx) => {
          const isCurrent = idx === selectedIndex;
          return (
            <button
              key={sector.id}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className={`group relative flex shrink-0 items-center gap-2.5 rounded-full px-4 py-2.5 text-xs sm:text-sm font-medium transition-all duration-300 cursor-pointer ${
                isCurrent
                  ? "bg-white text-primary shadow-xl shadow-black/20 ring-2 ring-white/70 scale-[1.02]"
                  : "bg-white/10 text-white/85 hover:bg-white/20 hover:text-white border border-white/10"
              }`}
            >
              <SmartIcon3D
                src={sector.icon3D}
                fallback={sector.fallbackIcon3D}
                alt=""
                className={`h-5 w-5 rounded object-contain transition-transform duration-300 ${
                  isCurrent ? "scale-110" : "opacity-80 group-hover:scale-105"
                }`}
              />
              <span>{sector.name}</span>
              {isCurrent && (
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              )}
            </button>
          );
        })}
      </div>

      {/* ── Vitrine Interactive (Spotlight Card en verre dépoli) ── */}
      <div className="relative overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-br from-white/[0.12] via-white/[0.07] to-white/[0.03] p-6 backdrop-blur-xl shadow-2xl sm:p-10 lg:p-12">
        <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-accent/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-16 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl" />

        <AnimatePresence mode="wait">
          <motion.div
            key={activeSector.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.35, ease }}
            className="relative z-10 grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-12 items-center"
          >
            {/* Colonne gauche : Fonctionnalités & Piliers métiers */}
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white border border-white/20">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  {activeSector.badge}
                </span>
                <span className="text-xs text-white/70">
                  Configuration sectorielle instantanée
                </span>
              </div>

              <h3 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-4xl">
                {activeSector.headline}
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-base">
                {activeSector.description}
              </p>

              {/* 3 piliers opérationnels */}
              <div className="mt-6 space-y-3">
                {activeSector.features.map((feature, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </div>
                    <span className="text-xs sm:text-sm font-medium text-white/90">
                      {feature}
                    </span>
                  </div>
                ))}
              </div>

              {/* KPI Métier */}
              <div className="mt-8 flex flex-wrap items-center gap-4 rounded-2xl bg-white/10 p-4 border border-white/15 backdrop-blur-md">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/25 text-white">
                  <Zap className="h-5 w-5 text-accent" />
                </div>
                <div>
                  <div className="text-xs font-medium text-white/70">
                    {activeSector.metricLabel}
                  </div>
                  <div className="text-lg sm:text-xl font-bold text-white tracking-tight">
                    {activeSector.metricValue}
                  </div>
                </div>
              </div>
            </div>

            {/* Colonne droite : Icône 3D en lévitation + Carte document métier */}
            <div className="relative flex flex-col items-center">
              <div className="relative mb-5 flex justify-center">
                <motion.div
                  animate={reduce ? undefined : { y: [0, -8, 0] }}
                  transition={{
                    duration: 4,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="relative flex items-center justify-center"
                >
                  <SmartIcon3D
                    src={activeSector.icon3D}
                    fallback={activeSector.fallbackIcon3D}
                    alt={activeSector.name}
                    className="h-28 w-28 sm:h-36 sm:w-36 rounded-2xl object-contain drop-shadow-[0_20px_35px_rgba(0,0,0,0.45)]"
                  />
                </motion.div>
              </div>

              {/* Carte simulation document métier */}
              <div className="w-full max-w-md rounded-2xl bg-white p-5 text-slate-900 shadow-2xl ring-1 ring-black/10">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                      {activeSector.mockup.tag}
                    </span>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {activeSector.mockup.badge}
                  </span>
                </div>

                <div className="mt-3">
                  <div className="text-base font-bold text-slate-900">
                    {activeSector.mockup.title}
                  </div>
                </div>

                <div className="mt-3 divide-y divide-slate-100 rounded-xl bg-slate-50/80 px-3.5 py-1 border border-slate-200/60">
                  {activeSector.mockup.details.map((row, r) => (
                    <div
                      key={r}
                      className="flex items-center justify-between py-2 text-xs"
                    >
                      <span className="text-slate-500 font-normal">
                        {row.label}
                      </span>
                      <span className="font-semibold text-slate-800">
                        {row.val}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between pt-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                    {activeSector.mockup.statusText}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">
                    SP Services POS Engine
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* ── 6 Cartes Bento d'accès rapide ── */}
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 sm:gap-4">
        {businessSectors.map((sec, i) => {
          const isSelected = i === selectedIndex;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setSelectedIndex(i)}
              className={`group flex flex-col items-center justify-center rounded-2xl p-4 text-center transition-all duration-300 cursor-pointer ${
                isSelected
                  ? "bg-white text-primary shadow-xl ring-2 ring-white scale-[1.03]"
                  : "bg-white/[0.08] hover:bg-white/[0.16] text-white border border-white/10 hover:border-white/20"
              }`}
            >
              <SmartIcon3D
                src={sec.icon3D}
                fallback={sec.fallbackIcon3D}
                alt=""
                className={`h-11 w-11 rounded-xl object-contain transition-transform duration-300 ${
                  isSelected
                    ? "scale-110"
                    : "group-hover:scale-110 opacity-90"
                }`}
              />
              <span className="mt-2.5 text-xs sm:text-sm font-semibold line-clamp-1">
                {sec.name}
              </span>
              <span
                className={`mt-1 text-[10px] font-medium transition-colors ${
                  isSelected ? "text-primary/70" : "text-white/60"
                }`}
              >
                {sec.badge}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────── Titre Hero SP Services avec Animation Infinie ─────────────── */

function HeroAnimatedTitle({ reduce }: { reduce: boolean }) {
  const [isEntered, setIsEntered] = useState(false);
  const letters = "SPServices".split("");

  useEffect(() => {
    const timer = setTimeout(() => setIsEntered(true), 1300);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="relative mt-6 inline-block select-none overflow-visible">
      {!reduce && (
        <motion.div
          aria-hidden
          animate={{
            opacity: [0.25, 0.55, 0.25],
            scale: [0.95, 1.05, 0.95],
          }}
          transition={{
            duration: 4.2,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="pointer-events-none absolute -inset-x-8 -inset-y-4 -z-10 rounded-full bg-gradient-to-r from-primary/25 via-accent/35 to-blue-500/25 blur-3xl"
        />
      )}

      <h1
        aria-label="SP Services"
        className="relative text-[clamp(2.65rem,5.2vw,4.9rem)] font-extrabold leading-[1.08] tracking-tight overflow-visible flex items-baseline max-w-full"
      >
        {letters.map((l, i) => {
          const isAccentPart = i >= 2;
          const letterColor = isAccentPart
            ? "text-accent dark:text-sky-400"
            : "text-primary dark:text-blue-400";

          return (
            <span
              key={i}
              aria-hidden
              className={`inline-block ${
                isEntered ? "overflow-visible" : "overflow-hidden"
              } pb-[0.08em] align-bottom ${
                i === letters.length - 1 ? "pr-[0.08em]" : "pr-[0.02em]"
              }`}
            >
              <motion.span
                className={`inline-block ${letterColor} transition-colors duration-300`}
                initial={{ y: "105%", opacity: 0 }}
                animate={
                  reduce
                    ? { y: 0, opacity: 1 }
                    : isEntered
                    ? {
                        y: [0, -5, 0],
                        filter: [
                          "drop-shadow(0 0 0px rgba(0, 163, 224, 0))",
                          "drop-shadow(0 4px 12px rgba(0, 163, 224, 0.45))",
                          "drop-shadow(0 0 0px rgba(0, 163, 224, 0))",
                        ],
                      }
                    : { y: 0, opacity: 1 }
                }
                transition={
                  isEntered && !reduce
                    ? {
                        duration: 2.8,
                        repeat: Infinity,
                        ease: "easeInOut",
                        delay: i * 0.11,
                      }
                    : {
                        duration: 0.8,
                        delay: 0.1 + i * 0.05,
                        ease,
                      }
                }
              >
                {l}
              </motion.span>
            </span>
          );
        })}

        {!reduce && (
          <motion.span
            aria-hidden
            animate={{
              scale: [0.85, 1.25, 0.85],
              opacity: [0.55, 1, 0.55],
              rotate: [0, 90, 180, 270, 360],
            }}
            transition={{
              duration: 5,
              repeat: Infinity,
              ease: "linear",
            }}
            className="absolute -top-2 sm:-top-3 right-0 select-none pointer-events-none text-accent text-base sm:text-2xl font-normal drop-shadow-[0_0_10px_rgba(0,163,224,0.8)]"
          >
            ✦
          </motion.span>
        )}
      </h1>
    </div>
  );
}

/* ─────────────── Page d'Accueil ─────────────── */

export default function Home() {
  const reduce = !!useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState(0);

  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 28,
    mass: 0.3,
  });
  useMotionValueEvent(scrollY, "change", (v) => setScrolled(v > 8));

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen flex-col overflow-x-clip bg-background text-foreground font-sans antialiased">
        <motion.div
          aria-hidden
          style={{ scaleX: progress }}
          className="fixed inset-x-0 top-0 z-[60] h-0.5 origin-left bg-accent"
        />

        {/* ── Barre du haut (Fond Blanc / Clair) ── */}
        <div
          className={`sticky top-0 z-50 border-b bg-background/95 backdrop-blur-md transition-colors duration-300 ${
            scrolled ? "border-border shadow-xs" : "border-transparent"
          }`}
        >
          <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-5 sm:h-20 sm:px-8">
            <Link
              href="/"
              className={`group flex shrink-0 items-center gap-2.5 rounded-md ${focusRing}`}
            >
              <img
                src="/img/logo.png"
                alt="SP Services"
                className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl object-contain shadow-xs transition-transform duration-300 group-hover:scale-105"
              />
              <span className="text-base sm:text-xl font-bold tracking-tight text-foreground flex items-center">
                <span className="text-primary">SP</span>
                <span className="text-accent group-hover:text-primary transition-colors">
                  Services
                </span>
              </span>
            </Link>
            <nav className="flex shrink-0 items-center gap-2 sm:gap-5">
              <Link
                href="/login"
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-foreground/75 transition-colors hover:text-foreground ${focusRing}`}
              >
                Connexion
              </Link>
              <Link
                href="/register"
                className={`whitespace-nowrap rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-primary/90 hover:-translate-y-0.5 ${focusRing}`}
              >
                Créer un compte
              </Link>
            </nav>
          </header>
        </div>

        <main className="flex-1">
          {/* ── Hero ── */}
          <section className="relative">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:72px_72px] opacity-60 [mask-image:linear-gradient(to_bottom,black_10%,transparent_85%)]"
            />
            <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 sm:gap-16 px-5 pb-20 pt-10 sm:px-8 sm:pt-16 lg:grid-cols-[1.12fr_0.88fr] lg:gap-12 xl:gap-16 lg:pb-32">
              <div className="min-w-0 z-10">
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.6 }}
                  className="inline-flex items-center gap-2 text-sm font-medium text-primary"
                >
                  <span className="h-px w-8 bg-primary" /> Plateforme SaaS
                  multi-commerces & stocks
                </motion.p>

                <HeroAnimatedTitle reduce={reduce} />

                <motion.p
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.6, ease }}
                  className="mt-7 max-w-lg text-lg leading-relaxed text-foreground/70 sm:text-xl"
                >
                  La plateforme tout-en-un pour piloter vos boutiques, vos
                  caisses, vos devis proforma et vos stocks — avec une fluidité
                  et une précision absolues.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.75, ease }}
                  className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"
                >
                  <Link
                    href="/register"
                    className={`group inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-7 py-3.5 text-sm font-medium text-white shadow-[0_10px_25px_-10px_rgba(0,59,149,0.7)] transition-all hover:-translate-y-0.5 hover:bg-primary/90 ${focusRing}`}
                  >
                    <span>Démarrer gratuitement</span>
                    <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1" />
                  </Link>
                  <Link
                    href="/login"
                    className={`inline-flex items-center justify-center rounded-lg border border-border bg-card px-7 py-3.5 text-sm font-medium transition-colors hover:border-primary hover:text-primary ${focusRing}`}
                  >
                    Se connecter
                  </Link>
                </motion.div>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1, duration: 0.6 }}
                  className="mt-5 text-sm text-foreground/50"
                >
                  Mode Hors-Ligne inclus · Caisse POS · Devis PDF A4 en 1 clic
                </motion.p>
              </div>

              <motion.div
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.9, delay: 0.4, ease }}
                className="min-w-0"
              >
                <CashierDemo reduce={reduce} />
              </motion.div>
            </div>
          </section>

          {/* ── Secteurs d'activité ── */}
          <section className="relative overflow-hidden bg-primary text-white">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(255,255,255,0.18),transparent_75%)]" />
            <div className="pointer-events-none absolute -bottom-36 left-1/2 -translate-x-1/2 h-72 w-[850px] rounded-full bg-accent/20 blur-3xl" />

            <div className="relative mx-auto w-full max-w-6xl px-5 pb-4 pt-16 sm:px-8 sm:pt-24 text-center">
              <Reveal>
                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold tracking-wide uppercase text-white/90 border border-white/20 backdrop-blur-md">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                  Adaptabilité Métier 100%
                </div>
                <h2 className="mx-auto mt-4 max-w-3xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
                  Conçu pour l&apos;ADN de chaque commerce
                </h2>
                <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-white/80">
                  Supérette, quincaillerie, demi-gros, équipements ou négoce :
                  SP Services adapte ses unités, ses devis proforma et son
                  écran de caisse selon votre activité.
                </p>
              </Reveal>
            </div>

            <BusinessSectorShowcase reduce={reduce} />

            <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 border-t border-white/15 px-5 py-6 text-xs text-white/70 sm:flex-row sm:px-8">
              <span>
                Personnalisez vos rayons, catégories et droits d&apos;accès en
                quelques clics
              </span>
              <span className="font-medium text-white/90">
                Multi-établissements & multi-caisses inclus
              </span>
            </div>
          </section>

          {/* ── Fonctionnalités (Scroll interactif style NovaKash) ── */}
          <section className="border-b border-border bg-card">
            <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
              <div className="self-start lg:sticky lg:top-28">
                <Reveal>
                  <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
                    Tout ce qu&apos;il faut pour tenir votre commerce
                  </h2>
                </Reveal>
                <div className="mt-10 hidden lg:block" aria-hidden>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={active}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.35, ease }}
                    >
                      <FeatureVisual i={active} />
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              <div className="border-t border-border">
                {features.map(({ title, desc }, i) => (
                  <motion.div
                    key={title}
                    tabIndex={0}
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onViewportEnter={() => setActive(i)}
                    viewport={{ margin: "-45% 0px -45% 0px" }}
                    className="relative border-b border-border py-8 outline-none lg:py-14"
                  >
                    <motion.span
                      aria-hidden
                      className="absolute left-0 top-0 hidden h-full w-0.5 origin-top bg-primary lg:block"
                      animate={{ scaleY: active === i ? 1 : 0 }}
                      transition={{ duration: 0.4, ease }}
                    />
                    <div className="lg:pl-6">
                      <h3
                        className={`text-xl font-semibold tracking-tight transition-colors duration-300 sm:text-2xl ${
                          active === i ? "text-primary" : "text-foreground"
                        }`}
                      >
                        {title}
                      </h3>
                      <p className="mt-2 max-w-md text-base leading-relaxed text-foreground/65">
                        {desc}
                      </p>
                      <div className="mt-6 lg:hidden" aria-hidden>
                        <FeatureVisual i={i} />
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>

          {/* ── Bandeau CTA ── */}
          <section className="bg-slate-900 text-white">
            <div className="mx-auto grid w-full max-w-6xl items-end gap-10 px-5 py-16 sm:px-8 sm:py-28 lg:grid-cols-[1.3fr_1fr] lg:gap-20">
              <Reveal>
                <h2 className="max-w-2xl text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
                  Prêt à moderniser la gestion de votre commerce ?
                </h2>
                <p className="mt-6 max-w-md text-base leading-relaxed text-white/65">
                  Créez votre compte ou connectez-vous en quelques secondes et
                  pilotez votre boutique dès aujourd&apos;hui.
                </p>
              </Reveal>

              <div className="flex flex-col gap-7">
                <motion.ul
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.6 }}
                  transition={{ staggerChildren: 0.12 }}
                  className="flex flex-col gap-3 text-sm text-white/80"
                >
                  {[
                    "Encaissement rapide & Devis Proforma PDF A4",
                    "Configuration immédiate sur PC, Tablette et Mobile",
                    "Mode Hors-Ligne & Support réactif",
                  ].map((t) => (
                    <motion.li
                      key={t}
                      variants={{
                        hidden: { opacity: 0, x: -14 },
                        visible: { opacity: 1, x: 0 },
                      }}
                      transition={{ duration: 0.5, ease }}
                      className="flex items-center gap-2.5 border-b border-white/10 pb-3"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />{" "}
                      {t}
                    </motion.li>
                  ))}
                </motion.ul>
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/register"
                    className="group inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-7 py-4 text-sm font-semibold text-slate-900 transition-all hover:-translate-y-0.5 hover:brightness-110 sm:w-fit"
                  >
                    <span>Créer mon compte gratuitement</span>
                    <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex w-full items-center justify-center rounded-lg border border-white/20 bg-white/10 px-6 py-4 text-sm font-semibold text-white transition-all hover:bg-white/20 sm:w-fit"
                  >
                    Se connecter
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </main>

        {/* ── Footer ── */}
        <footer className="border-t border-border/80 bg-background/80 backdrop-blur-xs">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-5 px-5 py-7 text-center sm:text-left sm:flex-row sm:px-8">
            <div className="flex flex-col items-center sm:items-start gap-1.5 text-xs sm:text-sm text-foreground/60">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-1">
                <span className="font-semibold text-foreground">
                  SP Services
                </span>
                <span className="text-foreground/30">•</span>
                <span>© {new Date().getFullYear()} Tous droits réservés.</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Chiffrement de bout en bout</span>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-mono font-medium text-foreground/70 shadow-2xs">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                <span>v2.5.0</span>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
