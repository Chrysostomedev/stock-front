"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import AuthService from "@/services/auth.service";
import {
  Mail,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";

const ease = [0.22, 1, 0.36, 1] as const;

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Veuillez saisir une adresse email valide.");
      return;
    }

    setLoading(true);
    try {
      const res = await AuthService.forgotPassword(cleanEmail);
      setSuccessMessage(
        res?.message ||
          "Si un compte est associé à cet email, un lien de réinitialisation vient de vous être envoyé."
      );
    } catch (err: any) {
      if (err?.response?.status === 429) {
        setError(
          "Trop de tentatives. Veuillez patienter 15 minutes avant de réessayer."
        );
      } else {
        const msg = err?.response?.data?.message;
        setError(
          Array.isArray(msg)
            ? msg.join(", ")
            : msg || "Impossible d'envoyer l'email de réinitialisation. Réessayez."
        );
      }
    } finally {
      setLoading(false);
    }
  };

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
                <ShieldCheck className="h-7 w-7" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-primary">
                Mot de passe oublié
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-foreground/65 leading-relaxed">
                Saisissez l&apos;adresse email associée à votre compte pour
                recevoir un lien de réinitialisation sécurisé.
              </p>
            </div>

            {successMessage ? (
              <div className="mt-7 space-y-5">
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 flex items-start gap-3 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm font-medium">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">Email envoyé !</p>
                    <p className="leading-relaxed">{successMessage}</p>
                  </div>
                </div>

                <Link
                  href="/login"
                  className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-white shadow-md hover:bg-primary/90 transition-all ${focusRing}`}
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Retour à la connexion</span>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-7 space-y-4">
                <div className="relative flex items-center">
                  <label htmlFor="email" className="sr-only">
                    Adresse email
                  </label>
                  <span className="pointer-events-none absolute left-4 text-foreground/40">
                    <Mail className="h-4 w-4" />
                  </span>
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="votre.email@exemple.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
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
                        <span>{error}</span>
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
                      ? "Envoi en cours..."
                      : "Envoyer le lien de réinitialisation"}
                  </span>
                  {!loading && (
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  )}
                </button>
              </form>
            )}
          </motion.div>
        </main>
      </div>
    </MotionConfig>
  );
}
