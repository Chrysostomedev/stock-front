"use client";

import React from "react";
import { ShieldAlert, User, Phone, UserPlus, CheckCircle2, Tag } from "lucide-react";

export const DISCOUNT_REASON_CHIPS = [
  "Client fidèle",
  "Achat groupé",
  "Emballage abîmé",
  "Accord gérant",
];

interface DiscountJustificationBoxProps {
  totalDiscount: number;
  isCashier: boolean;
  selectedCustomerName?: string;
  selectedCustomerPhone?: string;
  beneficiaryName: string;
  beneficiaryPhone: string;
  reason: string;
  onBeneficiaryNameChange: (val: string) => void;
  onBeneficiaryPhoneChange: (val: string) => void;
  onReasonChange: (val: string) => void;
  onOpenQuickCreateCustomer?: () => void;
}

export default function DiscountJustificationBox({
  totalDiscount,
  isCashier,
  selectedCustomerName,
  selectedCustomerPhone,
  beneficiaryName,
  beneficiaryPhone,
  reason,
  onBeneficiaryNameChange,
  onBeneficiaryPhoneChange,
  onReasonChange,
  onOpenQuickCreateCustomer,
}: DiscountJustificationBoxProps) {
  if (totalDiscount <= 0) return null;

  const hasCustomerWithPhone = Boolean(
    selectedCustomerName?.trim() && selectedCustomerPhone?.trim()
  );
  const missingFields: string[] = [];
  if (!beneficiaryName.trim()) missingFields.push("Nom du client");
  if (!beneficiaryPhone.trim()) missingFields.push("Téléphone");
  if (!reason.trim()) missingFields.push("Motif");

  const isIncompleteForCashier = isCashier && missingFields.length > 0;

  return (
    <div
      className={`rounded-xl border p-3.5 space-y-3 transition-colors ${
        isIncompleteForCashier
          ? "border-amber-300 bg-amber-50/70"
          : "border-blue-200 bg-blue-50/60"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          {isIncompleteForCashier ? (
            <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0" />
          )}
          <div>
            <p className="text-xs font-bold text-slate-800">
              Justification de la remise ({totalDiscount.toLocaleString("fr-FR")} F)
            </p>
            <p className="text-[11px] text-slate-600">
              {isCashier
                ? "Requis pour valider une vente remisée (aucun code PIN nécessaire)."
                : "Recommandé pour la traçabilité des remises."}
            </p>
          </div>
        </div>
        {!hasCustomerWithPhone && onOpenQuickCreateCustomer && (
          <button
            type="button"
            onClick={onOpenQuickCreateCustomer}
            className="inline-flex items-center gap-1 rounded-lg bg-white border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-[#003b95] hover:bg-blue-50 transition shrink-0"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Créer client</span>
          </button>
        )}
      </div>

      {/* Bénéficiaire */}
      {hasCustomerWithPhone ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/90 border border-blue-100 px-3 py-2 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <User className="h-3.5 w-3.5 text-blue-600" />
            <span className="font-semibold">{beneficiaryName}</span>
            <span className="text-slate-400">•</span>
            <Phone className="h-3 w-3 text-slate-400" />
            <span className="font-mono text-slate-600">{beneficiaryPhone}</span>
          </div>
          <span className="rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 text-[10px] font-semibold">
            Client lié
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="relative">
            <User className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={beneficiaryName}
              onChange={(e) => onBeneficiaryNameChange(e.target.value)}
              placeholder="Nom du client bénéficiaire *"
              className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 py-2 text-xs text-slate-800 focus:border-[#003b95] outline-none"
            />
          </div>
          <div className="relative">
            <Phone className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              value={beneficiaryPhone}
              onChange={(e) => onBeneficiaryPhoneChange(e.target.value)}
              placeholder="Téléphone du client *"
              className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 py-2 text-xs text-slate-800 focus:border-[#003b95] outline-none"
            />
          </div>
        </div>
      )}

      {/* Chips Motif + saisie libre */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {DISCOUNT_REASON_CHIPS.map((chip) => {
            const active = reason.trim().toLowerCase() === chip.toLowerCase();
            return (
              <button
                key={chip}
                type="button"
                onClick={() => onReasonChange(chip)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition border ${
                  active
                    ? "bg-[#003b95] text-white border-[#003b95] shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:text-[#003b95]"
                }`}
              >
                {chip}
              </button>
            );
          })}
        </div>
        <div className="relative">
          <Tag className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            placeholder="Motif de la remise (sélectionnez ci-dessus ou saisissez) *"
            className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 py-2 text-xs text-slate-800 focus:border-[#003b95] outline-none"
          />
        </div>
      </div>

      {isIncompleteForCashier && (
        <p className="text-[11px] font-medium text-amber-800">
          Champs requis avant validation : {missingFields.join(", ")}.
        </p>
      )}
    </div>
  );
}
