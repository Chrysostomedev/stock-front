"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import AuthService from "@/services/auth.service";
import { useToast } from "@/contexts/ToastContext";
import {
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  KeyRound,
} from "lucide-react";

const ease = [0.22, 1, 0.36, 1] as const;

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { showToast } = useToast();

  const token = searchParams?.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!token) {
      setError("Lien de réinitialisation invalide ou incomplet (token absent).");
      return;
    }

    if (newPassword.length < 6) {
      setError("Le nouveau mot de passe doit contenir au moins 6 caractères.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    setLoading(true);
    try {
      const res = await AuthService.resetPassword(token, newPassword);
      setDone(true);
      showToast(
        res?.message || "Mot de passe réinitialisé avec succès !",
        "success"
      );
      setTimeout(() => {
        router.push("/login");
      }, 1600);
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.message;
      if (status === 400 || status === 401) {
        setError(
          (Array.isArray(msg) ? msg.join(", ") : msg) ||
            "Ce lien de réinitialisation est invalide ou a expiré. Demandez un nouveau lien."
        );
      } else {
        setError(
          (Array.isArray(msg) ? msg.join(", ") : msg) ||
            "Erreur lors de la réinitialisation du mot de passe."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="space-y-5 text-center">
        <div className="rounded-2xl border border-secondary/30 bg-secondary/5 p-4 flex items-start gap-3 text-left text-secondary text-xs sm:text-sm font-medium">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Lien invalide ou expiré</p>
            <p className="mt-1 leading-relaxed">
              Aucun jeton de réinitialisation n&apos;a été trouvé dans l&apos;URL.
              Veuillez demander un nouveau lien de réinitialisation.
            </p>
          </div>
        </div>
        <Link
          href="/forgot-password"
          className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-white shadow-md hover:bg-primary/90 transition-all ${focusRing}`}
        >
          <span>Demander un nouveau lien</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-5 text-center">
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 flex items-start gap-3 text-left text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm font-medium">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
          <div>
            <p className="font-bold">Mot de passe mis à jour !</p>
            <p className="mt-1">Redirection vers la page de connexion...</p>
          </div>
        </div>
        <Link
          href="/login"
          className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-white shadow-md hover:bg-primary/90 transition-all ${focusRing}`}
        >
          <span>Se connecter maintenant</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-7 space-y-4">
      <div className="relative flex items-center">
        <label htmlFor="newPassword" className="sr-only">
          Nouveau mot de passe
        </label>
        <span className="pointer-events-none absolute left-4 text-foreground/40">
          <Lock className="h-4 w-4" />
        </span>
        <input
          id="newPassword"
          type={showPassword ? "text" : "password"}
          required
          minLength={6}
          placeholder="Nouveau mot de passe (min 6 caractères)"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          disabled={loading}
          className="h-12 w-full rounded-xl border border-border bg-background pl-11 pr-12 text-sm text-foreground outline-none transition placeholder:text-foreground/40 focus:border-primary focus:ring-4 focus:ring-primary/15"
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-3 p-1.5 text-foreground/40 hover:text-foreground cursor-pointer"
          aria-label={showPassword ? "Masquer" : "Afficher"}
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
          minLength={6}
          placeholder="Confirmer le nouveau mot de passe"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          disabled={loading}
          className="h-12 w-full rounded-xl border border-border bg-background pl-11 pr-4 text-sm text-foreground outline-none transition placeholder:text-foreground/40 focus:border-primary focus:ring-4 focus:ring-primary/15"
        />
      </div>

      <AnimatePresence initial={false}>
        {error && (
          <motion.div
            key="error"
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="flex items-start gap-2.5 rounded-xl border border-secondary/30 bg-secondary/5 p-3.5 text-xs text-secondary font-medium">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1">
                <span>{error}</span>
                <div>
                  <Link
                    href="/forgot-password"
                    className="underline font-bold text-primary"
                  >
                    Demander un nouveau lien →
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="submit"
        disabled={loading}
        className={`group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-white shadow-md transition-all hover:bg-primary/90 disabled:opacity-60 ${focusRing}`}
      >
        <span>
          {loading
            ? "Réinitialisation..."
            : "Enregistrer le nouveau mot de passe"}
        </span>
        {!loading && (
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        )}
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-background text-foreground font-sans antialiased">
        <header className="flex h-16 items-center justify-between px-5 sm:h-20 sm:px-10 border-b border-border/60">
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
            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-foreground/70 hover:text-primary transition-colors ${focusRing}`}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Retour à la connexion</span>
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center px-5 py-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease }}
            className="w-full max-w-md rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-xl shadow-primary/5"
          >
            <div className="flex flex-col items-center text-center">
              <div className="h-14 w-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-400 flex items-center justify-center mb-4">
                <KeyRound className="h-7 w-7" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-primary">
                Nouveau mot de passe
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-foreground/65 leading-relaxed">
                Choisissez un nouveau mot de passe sécurisé pour votre compte.
              </p>
            </div>

            <Suspense
              fallback={
                <div className="mt-8 text-center text-xs font-bold text-zinc-400">
                  Vérification du lien...
                </div>
              }
            >
              <ResetPasswordForm />
            </Suspense>
          </motion.div>
        </main>
      </div>
    </MotionConfig>
  );
}
