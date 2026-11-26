"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "framer-motion";
import AuthService from "@/services/auth.service";
import { useAuth } from "@/hooks/useAuth";
import { UserRole } from "@/types/auth";
import {
  User,
  Phone,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  Store,
  ShieldCheck,
  Receipt,
  Boxes,
  LogIn,
  FileText,
  Briefcase,
} from "lucide-react";

/* ─────────────── Utilitaires visuels ─────────────── */

const ease = [0.22, 1, 0.36, 1] as const;

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const inputBase =
  "h-12 w-full rounded-lg border bg-card pl-11 text-sm text-foreground outline-none transition placeholder:text-foreground/40 focus:ring-4";

const formVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06, delayChildren: 0.1 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease } },
};

function normalizePhone(raw: string): string {
  return raw.replace(/[\s\-\.]/g, "");
}

/* ─────────────── Panneau produit & avantages (desktop) ─────────────── */

const benefits = [
  {
    icon: Receipt,
    title: "Caisse & Vente Tactile",
    desc: "Encaissement ultra-rapide, scan code-barres, tickets et calcul de monnaie.",
  },
  {
    icon: FileText,
    title: "Devis & Factures Proforma PDF",
    desc: "Établissez vos devis A4 (détail ou gros) et convertissez-les en vente en 1 clic.",
  },
  {
    icon: Boxes,
    title: "Gestion des Stocks & DLC",
    desc: "Alertes de rupture, dates limites de consommation et inventaires valorisés.",
  },
  {
    icon: ShieldCheck,
    title: "Mode Hors-Ligne & Multi-Boutiques",
    desc: "Supervisez vos points de vente et continuez à vendre même sans internet.",
  },
];

const modules = [
  "Caisse POS",
  "Devis Proforma",
  "Stock & FEFO",
  "Fidélité & Crédits",
  "Multi-Boutiques",
];

function RegisterProductPanel({ reduce }: { reduce: boolean }) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setTick((v) => v + 1), 2600);
    return () => clearInterval(t);
  }, [reduce]);

  const activeModule = tick % modules.length;
  const activeBenefit = tick % benefits.length;

  return (
    <div className="relative hidden overflow-hidden bg-primary text-white lg:flex lg:flex-col lg:justify-between lg:px-14 lg:py-14">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.07)_1px,transparent_1px)] bg-[size:72px_72px] [mask-image:linear-gradient(to_bottom,black_20%,transparent_95%)]"
      />

      <motion.div
        initial={{ opacity: 0, x: 30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.9, delay: 0.2, ease }}
        aria-hidden
        className="relative"
      >
        <div className="flex items-center justify-between text-sm text-white/70">
          <span className="flex items-center gap-2 text-xs font-bold text-white/80">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-secondary opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-secondary" />
            </span>
            Activation instantanée
          </span>
        </div>

        <h2 className="mt-6 text-4xl xl:text-5xl font-black tracking-tight text-white leading-tight">
          Votre commerce sous contrôle. Partout, tout le temps.
        </h2>

        <p className="mt-4 text-sm text-white/75 font-medium leading-relaxed max-w-lg">
          Rejoignez les boutiques, supérettes et quincailleries qui pilotent
          leurs encaissements, leurs devis proforma et leurs stocks avec SP
          Services.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-3.5">
          {benefits.map((b, i) => {
            const Icon = b.icon;
            const isHighlight = activeBenefit === i;
            return (
              <motion.div
                key={b.title}
                className={`flex items-start gap-3.5 p-4 rounded-2xl border transition-all duration-500 ${
                  isHighlight
                    ? "bg-white/15 border-white/40 shadow-lg shadow-black/20"
                    : "bg-white/5 border-white/10 opacity-75"
                }`}
              >
                <div
                  className={`p-2.5 rounded-xl shrink-0 ${
                    isHighlight
                      ? "bg-secondary text-white"
                      : "bg-white/10 text-white/80"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white">{b.title}</h4>
                  <p className="text-xs text-white/70 font-medium mt-0.5">
                    {b.desc}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.div>

      <div className="relative mt-8 flex items-center gap-6 text-sm" aria-hidden>
        {modules.map((m, i) => (
          <span
            key={m}
            className={`relative pb-2 transition-colors duration-500 text-xs font-bold ${
              activeModule === i ? "text-white font-black" : "text-white/45"
            }`}
          >
            {m}
            <motion.span
              className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-secondary"
              animate={{ scaleX: activeModule === i ? 1 : 0 }}
              transition={{ duration: 0.5, ease }}
            />
          </span>
        ))}
      </div>
    </div>
  );
}

/* ─────────────── Page d'Inscription ─────────────── */

export default function RegisterPage() {
  const { login } = useAuth();
  const reduce = !!useReducedMotion();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("ADMIN");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim() || !phone.trim() || !password) {
      setError("Veuillez remplir tous les champs obligatoires.");
      return;
    }

    if (password.length < 6) {
      setError("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    const normalizedPhone = normalizePhone(phone.trim());
    if (normalizedPhone.replace(/\D/g, "").length < 8) {
      setError("Numéro de téléphone invalide (au moins 8 chiffres requis).");
      return;
    }

    setLoading(true);
    try {
      await AuthService.register({
        name: name.trim(),
        phone: normalizedPhone,
        password,
        role,
      });

      // Connexion automatique après création du compte
      await login({ phone: normalizedPhone, password });
    } catch (err: any) {
      const status = err.response?.status;
      const data = err.response?.data;
      const backendMessage = Array.isArray(data?.message)
        ? data.message.join("\n")
        : data?.message;

      if (status === 409) {
        setError(
          backendMessage || "Ce numéro de téléphone est déjà associé à un compte."
        );
      } else {
        setError(
          backendMessage ||
            err.message ||
            "Une erreur est survenue lors de l'inscription. Veuillez réessayer."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid min-h-screen bg-background text-foreground font-sans antialiased lg:grid-cols-2">
        {/* ── Colonne Formulaire (gauche, Fond Blanc / Clair) ── */}
        <div className="flex min-h-screen flex-col overflow-y-auto">
          <header className="flex h-16 items-center justify-between px-4 sm:px-10 shrink-0">
            <Link
              href="/"
              className={`flex items-center gap-2.5 rounded-md ${focusRing}`}
            >
              <img
                src="/img/logo.png"
                alt="SP Services"
                className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg object-contain"
              />
              <span className="text-sm sm:text-base font-bold tracking-tight">
                <span className="text-primary">SP</span>
                <span className="text-secondary">Services</span>
              </span>
            </Link>
            <Link
              href="/login"
              className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs sm:text-sm text-foreground/70 hover:text-foreground transition-colors shrink-0 ${focusRing}`}
            >
              <LogIn className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
              <span className="hidden sm:inline text-foreground/60">
                Déjà un compte ?
              </span>
              <span className="font-bold text-primary">Se connecter</span>
            </Link>
          </header>

          <main className="flex flex-1 items-center px-5 pb-16 pt-4 sm:px-10">
            <motion.div
              variants={formVariants}
              initial="hidden"
              animate="visible"
              className="mx-auto w-full max-w-md"
            >
              <motion.div variants={itemVariants}>
                <h1 className="text-4xl sm:text-5xl text-center font-semibold leading-tight tracking-tight text-primary">
                  Inscription
                </h1>
                <p className="mt-2 text-center text-sm text-foreground/60 font-medium">
                  Créez votre compte SP Services et démarrez immédiatement.
                </p>
              </motion.div>

              <form
                onSubmit={handleSubmit}
                className="mt-8 flex flex-col gap-3.5"
              >
                {/* Nom complet */}
                <motion.div
                  variants={itemVariants}
                  className="relative flex items-center"
                >
                  <label htmlFor="name" className="sr-only">
                    Nom complet ou Entreprise
                  </label>
                  <span className="pointer-events-none absolute left-4 text-foreground/40">
                    <User className="h-4 w-4" />
                  </span>
                  <input
                    id="name"
                    type="text"
                    required
                    placeholder="Nom complet ou Responsable *"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={`${inputBase} pr-4 border-border focus:border-primary focus:ring-primary/15`}
                  />
                </motion.div>

                {/* Téléphone */}
                <motion.div
                  variants={itemVariants}
                  className="relative flex items-center"
                >
                  <label htmlFor="phone" className="sr-only">
                    Numéro de téléphone
                  </label>
                  <span className="pointer-events-none absolute left-4 text-foreground/40">
                    <Phone className="h-4 w-4" />
                  </span>
                  <input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    required
                    placeholder="Numéro de téléphone mobile *"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`${inputBase} pr-4 border-border focus:border-primary focus:ring-primary/15`}
                  />
                </motion.div>

                {/* Rôle / Profil */}
                <motion.div
                  variants={itemVariants}
                  className="relative flex items-center"
                >
                  <label htmlFor="role" className="sr-only">
                    Profil d&apos;accès
                  </label>
                  <span className="pointer-events-none absolute left-4 text-foreground/40">
                    <Briefcase className="h-4 w-4" />
                  </span>
                  <select
                    id="role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className={`${inputBase} pr-4 border-border focus:border-primary focus:ring-primary/15 cursor-pointer`}
                  >
                    <option value="ADMIN">
                      Administrateur / Propriétaire de boutique
                    </option>
                    <option value="MANAGER">
                      Gérant (Quincaillerie & Stocks)
                    </option>
                    <option value="CASHIER">
                      Caissier (Supérette & Point de Vente)
                    </option>
                  </select>
                </motion.div>

                {/* Mot de passe & Confirmation */}
                <motion.div
                  variants={itemVariants}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
                  <div className="relative flex items-center">
                    <label htmlFor="password" className="sr-only">
                      Mot de passe
                    </label>
                    <span className="pointer-events-none absolute left-4 text-foreground/40">
                      <Lock className="h-4 w-4" />
                    </span>
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder="Mot de passe *"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`${inputBase} pr-11 border-border focus:border-primary focus:ring-primary/15`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={
                        showPassword
                          ? "Masquer le mot de passe"
                          : "Afficher le mot de passe"
                      }
                      className={`absolute right-2 cursor-pointer rounded-md p-2 text-foreground/40 transition-colors hover:text-foreground ${focusRing}`}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <div className="relative flex items-center">
                    <label htmlFor="confirmPassword" className="sr-only">
                      Confirmer le mot de passe
                    </label>
                    <span className="pointer-events-none absolute left-4 text-foreground/40">
                      <Lock className="h-4 w-4" />
                    </span>
                    <input
                      id="confirmPassword"
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder="Confirmer *"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={`${inputBase} pr-4 border-border focus:border-primary focus:ring-primary/15`}
                    />
                  </div>
                </motion.div>

                {/* Message d'erreur dynamique */}
                <AnimatePresence initial={false}>
                  {error && (
                    <motion.div
                      key="error"
                      role="alert"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3, ease }}
                      className="overflow-hidden"
                    >
                      <div className="flex items-start gap-2.5 rounded-lg border border-secondary/30 bg-secondary/5 p-3.5 text-xs text-secondary font-medium">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                        <span className="leading-relaxed whitespace-pre-line">
                          {error}
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Boutons d'action */}
                <motion.div
                  variants={itemVariants}
                  className="mt-2 flex flex-col gap-2.5"
                >
                  <button
                    type="submit"
                    disabled={loading}
                    className={`group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-white shadow-[0_10px_25px_-10px_rgba(0,59,149,0.7)] transition-all hover:-translate-y-0.5 hover:bg-primary/90 active:translate-y-0 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`}
                  >
                    {loading
                      ? "Création de votre compte..."
                      : "Créer mon compte"}
                    {!loading && (
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    )}
                  </button>

                  <Link
                    href="/login"
                    className={`flex h-12 w-full items-center justify-center rounded-lg border border-border bg-card text-sm font-medium transition-colors hover:border-primary hover:text-primary ${focusRing}`}
                  >
                    Déjà inscrit ? Se connecter
                  </Link>
                </motion.div>

                <p className="text-[11px] text-center text-foreground/50 mt-1">
                  En créant un compte, vous accédez immédiatement à la
                  plateforme SP Services.
                </p>
              </form>
            </motion.div>
          </main>
        </div>

        {/* ── Colonne Visuelle & Avantages (droite, desktop) ── */}
        <RegisterProductPanel reduce={reduce} />
      </div>
    </MotionConfig>
  );
}
