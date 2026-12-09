"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { UserPlus, Phone, Mail, User, Loader2, X } from "lucide-react";
import CustomerService, { Customer } from "@/services/customer.service";
import { useToast } from "@/contexts/ToastContext";

interface QuickCreateCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialName?: string;
  initialPhone?: string;
  shopId?: string;
  onCreated: (customer: Customer) => void;
}

export default function QuickCreateCustomerModal({
  isOpen,
  onClose,
  initialName = "",
  initialPhone = "",
  shopId,
  onCreated,
}: QuickCreateCustomerModalProps) {
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const trimmedName = initialName.trim();
    const looksLikePhone = /^\+?[\d\s\-()]{6,}$/.test(trimmedName);
    if (looksLikePhone && !initialPhone) {
      setName("");
      setPhone(trimmedName);
    } else {
      setName(trimmedName);
      setPhone(initialPhone.trim());
    }
    setEmail("");
  }, [isOpen, initialName, initialPhone]);

  if (!isOpen || typeof document === "undefined") return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim();

    if (!cleanName) {
      showToast("Veuillez saisir le nom complet du client.", "error");
      return;
    }
    if (!cleanPhone) {
      showToast("Veuillez saisir le numéro de téléphone du client.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        name: cleanName,
        phone: cleanPhone,
      };
      if (cleanEmail) payload.email = cleanEmail;
      if (shopId) payload.shopId = shopId;

      const created = await CustomerService.create(payload as Partial<Customer>);
      const normalized: Customer = {
        id: created?.id ?? `local_${Date.now()}`,
        name: created?.name ?? cleanName,
        phone: created?.phone ?? cleanPhone,
        email: created?.email ?? (cleanEmail || undefined),
        totalDebt: Number(created?.totalDebt ?? 0),
        creditLimit: created?.creditLimit,
        createdAt: created?.createdAt ?? new Date().toISOString(),
      };
      showToast(`Client « ${normalized.name} » créé et sélectionné.`, "success");
      onCreated(normalized);
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string | string[] } } })?.response
          ?.data?.message;
      const text = Array.isArray(msg)
        ? msg.join(", ")
        : msg || "Impossible de créer le client.";
      showToast(text, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-[#003b95] to-[#1565d8] text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold leading-tight">
                Création rapide client
              </h3>
              <p className="text-xs text-blue-100">
                Votre panier reste intact — sélectionné automatiquement
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nom complet <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex. M. Diallo Amadou"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-[#003b95] focus:ring-2 focus:ring-blue-100 outline-none transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Téléphone <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Phone className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ex. +225 07 00 00 00 00"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-[#003b95] focus:ring-2 focus:ring-blue-100 outline-none transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email <span className="text-slate-400 font-normal">(optionnel)</span>
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="client@exemple.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-[#003b95] focus:ring-2 focus:ring-blue-100 outline-none transition"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#003b95] hover:bg-[#002d73] text-white px-5 py-2.5 text-sm font-semibold shadow-sm transition disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              <span>Créer &amp; Sélectionner</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
