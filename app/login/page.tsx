"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useReducedMotion,
} from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import {
  Lock,
  Eye,
  EyeOff,
  Phone,
  AlertCircle,
  ArrowRight,
  MessageCircle,
} from "lucide-react";

/* ─────────────── Utilitaires visuels ─────────────── */

const ease = [0.22, 1, 0.36, 1] as const;
const fmt = (n: number) =>
  n.toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " ");

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const inputBase =
  "h-12 w-full rounded-lg border bg-card pl-11 text-sm text-foreground outline-none transition placeholder:text-foreground/40 focus:ring-4";

const formVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07, delayChildren: 0.15 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease } },
};

function AnimatedNumber({ value, reduce }: { value: number; reduce: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduce) {
      node.textContent = fmt(value);
      prev.current = value;
      return;
    }
    const controls = animate(prev.current, value, {
      duration: 0.7,
      ease: "easeOut",
      onUpdate: (v) => {
        node.textContent = fmt(Math.round(v));
      },
    });
    prev.current = value;
    return () => controls.stop();
  }, [value, reduce]);
  return <span ref={ref}>{fmt(value)}</span>;
}

/* ─────────────── Panneau produit animé (desktop) ─────────────── */

const sales = [
  { n: "Riz parfumé 5 kg", a: 4500 },
  { n: "Huile végétale 1 L", a: 3000 },
  { n: "Sucre en poudre 1 kg", a: 2250 },
  { n: "Ciment CPJ 42.5 (Sac 50 kg)", a: 4800 },
  { n: "Eau minérale 6 × 1,5 L", a: 2400 },
];
const modules = ["Caisse POS", "Devis Proforma", "Stock & DLC", "Rapports"];
const bars = [38, 52, 44, 66, 58, 74, 62, 81, 70, 90, 78, 100];

function ProductPanel({ reduce }: { reduce: boolean }) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setTick((v) => v + 1), 2200);
    return () => clearInterval(t);
  }, [reduce]);

  const total =
    1240000 +
    Array.from({ length: tick }).reduce<number>(
      (s, _, i) => s + sales[i % sales.length].a,
      0
    );
  const recent = Array.from({ length: Math.min(tick + 1, 3) }).map((_, k) => {
    const idx = tick - k;
    return {
      id: idx,
      ...sales[((idx % sales.length) + sales.length) % sales.length],
    };
  });
  const activeModule = tick % modules.length;

  return (
    <div className="relative hidden overflow-hidden bg-primary text-white lg:flex lg:flex-col lg:justify-between lg:px-14 lg:py-14">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.07)_1px,transparent_1px)] bg-[size:72px_72px] [mask-image:linear-gradient(to_bottom,black_20%,transparent_95%)]"
      />

      <motion.div
        initial={{ opacity: 0, x: 30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.9, delay: 0.3, ease }}
        aria-hidden
        className="relative"
      >
        <div className="flex items-center justify-between text-sm text-white/70">
          <span>Ventes du jour · Boutique Principale</span>
          <span className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-secondary opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-secondary" />
            </span>
            En direct
          </span>
        </div>

        <p className="mt-4 text-6xl font-semibold tracking-tight tabular-nums xl:text-7xl">
          <AnimatedNumber value={total} reduce={reduce} />{" "}
          <span className="text-3xl text-white/70">F</span>
        </p>

        <div className="mt-10 flex h-32 items-end gap-2">
          {bars.map((h, k) => (
            <motion.div
              key={k}
              className={`flex-1 origin-bottom rounded-t ${
                k === bars.length - 1 ? "bg-secondary" : "bg-white/25"
              }`}
              style={{ height: `${h}%` }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.8, delay: 0.5 + k * 0.05, ease }}
            />
          ))}
        </div>

        <ul className="mt-10 border-t border-white/20">
          <AnimatePresence initial={false} mode="popLayout">
            {recent.map((s) => (
              <motion.li
                key={s.id}
                layout
                initial={{ opacity: 0, y: -16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease }}
                className="flex items-center justify-between border-b border-white/20 py-3.5 text-sm"
              >
                <span>{s.n}</span>
                <span className="tabular-nums text-white/70">
                  + {fmt(s.a)} F
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </motion.div>

      <div className="relative mt-10 flex items-center gap-6 text-sm" aria-hidden>
        {modules.map((m, i) => (
          <span
            key={m}
            className={`relative pb-2 transition-colors duration-500 ${
              activeModule === i ? "text-white font-semibold" : "text-white/45"
            }`}
          >
            {m}
            <motion.span
              className="absolute inset-x-0 bottom-0 h-px origin-left bg-secondary"
              animate={{ scaleX: activeModule === i ? 1 : 0 }}
              transition={{ duration: 0.5, ease }}
            />
          </span>
        ))}
      </div>
    </div>
  );
}

/* ─────────────── Page de Connexion ─────────────── */

export default function LoginPage() {
  const { login } = useAuth();
  const reduce = !!useReducedMotion();

  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedPhone = localStorage.getItem("remembered_login_phone");
      if (savedPhone) {
        setPhone(savedPhone);
      }
    }
  }, []);

  const normalizePhone = (raw: string): string => {
    return raw.replace(/[\s\-\.]/g, "");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (!phone || !password) {
      setError(
        "Veuillez renseigner votre numéro de téléphone et votre mot de passe."
      );
      setLoading(false);
      return;
    }

    const normalizedPhone = normalizePhone(phone.trim());
    if (normalizedPhone.replace(/\D/g, "").length < 8) {
      setError("Numéro de téléphone invalide (au moins 8 chiffres requis).");
      setLoading(false);
      return;
    }

    try {
      if (typeof window !== "undefined") {
        if (rememberMe) {
          localStorage.setItem("remembered_login_phone", phone.trim());
        } else {
          localStorage.removeItem("remembered_login_phone");
        }
      }

      await login({ phone: normalizedPhone, password });
    } catch (err: any) {
      const status = err.response?.status;
      const backendMessage = err.response?.data?.message;

      if (status === 404) {
        setError("Aucun compte trouvé avec ce numéro de téléphone.");
      } else if (status === 401) {
        setError("Mot de passe incorrect. Veuillez vérifier votre saisie.");
      } else if (status === 400) {
        const raw = Array.isArray(backendMessage)
          ? backendMessage.join(", ")
          : backendMessage || "";
        const translated = raw
          .replace(
            /phone must be a valid phone number/gi,
            "Format de numéro de téléphone invalide."
          )
          .replace(/password must be/gi, "Mot de passe invalide.")
          .replace(/must be a string/gi, "Champ invalide.")
          .replace(/should not be empty/gi, "Ce champ est obligatoire.");
        setError(translated || "Données de connexion invalides.");
      } else {
        setError(
          backendMessage ||
            err.message ||
            "Erreur de connexion au serveur. Vérifiez votre réseau."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid min-h-screen bg-background text-foreground font-sans antialiased lg:grid-cols-2">
        {/* ── Colonne formulaire (Fond Blanc / Clair) ── */}
        <div className="flex min-h-screen flex-col">
          <header className="flex h-16 items-center justify-between px-5 sm:h-20 sm:px-10">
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
              href="/"
              className={`rounded-md px-2 py-1 text-sm text-foreground/60 transition-colors hover:text-foreground ${focusRing}`}
            >
              Retour à l&apos;accueil
            </Link>
          </header>

          <main className="flex flex-1 items-center px-5 pb-16 pt-6 sm:px-10">
            <motion.div
              variants={formVariants}
              initial="hidden"
              animate="visible"
              className="mx-auto w-full max-w-md"
            >
              <motion.h1
                variants={itemVariants}
                className="text-5xl font-semibold text-center leading-none tracking-tight text-primary sm:text-6xl"
              >
                Connexion
              </motion.h1>
              <motion.p
                variants={itemVariants}
                className="mt-3 text-center text-sm text-foreground/60"
              >
                Accédez à votre espace caisse, stock et administration.
              </motion.p>

              <form
                onSubmit={handleLogin}
                className="mt-9 flex flex-col gap-4"
              >
                {/* Champ téléphone */}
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
                    autoComplete="tel"
                    placeholder="Numéro de téléphone (ex: 07 01 02 03 04)"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={loading}
                    className={`${inputBase} pr-4 border-border focus:border-primary focus:ring-primary/15`}
                  />
                </motion.div>

                {/* Champ mot de passe */}
                <motion.div
                  variants={itemVariants}
                  className="relative flex items-center"
                >
                  <label htmlFor="password" className="sr-only">
                    Mot de passe
                  </label>
                  <span className="pointer-events-none absolute left-4 text-foreground/40">
                    <Lock className="h-4 w-4" />
                  </span>
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Mot de passe"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    className={`${inputBase} pr-12 border-border focus:border-primary focus:ring-primary/15`}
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
                </motion.div>

                {/* Se souvenir de moi & Mot de passe oublié */}
                <motion.div
                  variants={itemVariants}
                  className="flex items-center justify-between pt-0.5 gap-2 flex-wrap"
                >
                  <label
                    htmlFor="rememberMe"
                    className="flex items-center gap-2.5 cursor-pointer select-none text-xs text-foreground/75 hover:text-foreground transition-colors"
                  >
                    <input
                      id="rememberMe"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-border text-primary focus:ring-primary/25 cursor-pointer accent-primary"
                    />
                    <span className="font-semibold">Se souvenir de moi</span>
                  </label>

                  <div className="flex items-center gap-3">
                    <Link
                      href="/forgot-password"
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      Mot de passe oublié ?
                    </Link>
                    <a
                      href="https://wa.me/2250506832678?text=Bonjour%20administrateur,%20j'ai%20besoin%20d'aide%20pour%20me%20connecter%20sur%20SPSERVICE."
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-foreground/65 hover:text-primary"
                      title="Assistance WhatsApp"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-500" />
                    </a>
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
                      <div className="flex items-start gap-2.5 rounded-lg border border-secondary/30 bg-secondary/5 p-3.5 text-sm text-secondary">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                        <span className="leading-relaxed">{error}</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Boutons */}
                <motion.div
                  variants={itemVariants}
                  className="mt-2 flex flex-col gap-3"
                >
                  <button
                    type="submit"
                    disabled={loading}
                    className={`group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-white shadow-[0_10px_25px_-10px_rgba(0,59,149,0.7)] transition-all hover:-translate-y-0.5 hover:bg-primary/90 active:translate-y-0 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`}
                  >
                    {loading ? "Connexion..." : "Se connecter"}
                    {!loading && (
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    )}
                  </button>
                  <Link
                    href="/register"
                    className={`flex h-12 w-full items-center justify-center rounded-lg border border-border bg-card text-sm font-medium transition-colors hover:border-primary hover:text-primary ${focusRing}`}
                  >
                    Créer un compte
                  </Link>
                </motion.div>
              </form>
            </motion.div>
          </main>
        </div>

        {/* ── Colonne visuelle (desktop) ── */}
        <ProductPanel reduce={reduce} />
      </div>
    </MotionConfig>
  );
}
