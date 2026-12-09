"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { User, UserPlus, X, Search } from "lucide-react";
import QuickCreateCustomerModal from "./QuickCreateCustomerModal";
import type { Customer } from "@/services/customer.service";

export interface PosCustomerOption {
  id: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  totalDebt?: number;
  creditLimit?: number;
}

export function getPosCustomerLabel(c: PosCustomerOption | null | undefined): string {
  if (!c) return "";
  if (c.name && c.name.trim()) return c.name.trim();
  const full = [c.firstName, c.lastName].filter(Boolean).join(" ").trim();
  return full || c.phone || "Client";
}

interface PosCustomerSelectorProps<T extends PosCustomerOption> {
  customers: T[];
  selectedCustomer: T | null;
  onSelect: (customer: T | null) => void;
  onCustomerCreated: (customer: Customer) => void;
  shopId?: string;
  compact?: boolean;
  darkSurface?: boolean;
  /** Permet au parent d'ouvrir la mini-modale (ex. depuis le bandeau Crédit) */
  externalModalOpen?: boolean;
  onExternalModalClose?: () => void;
}

export default function PosCustomerSelector<T extends PosCustomerOption>({
  customers,
  selectedCustomer,
  onSelect,
  onCustomerCreated,
  shopId,
  compact = false,
  darkSurface = false,
  externalModalOpen = false,
  onExternalModalClose,
}: PosCustomerSelectorProps<T>) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [localModalOpen, setLocalModalOpen] = useState(false);
  const [prefillQuery, setPrefillQuery] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers.slice(0, 30);
    return customers
      .filter((c) => {
        const label = getPosCustomerLabel(c).toLowerCase();
        const phone = (c.phone || "").toLowerCase();
        return label.includes(q) || phone.includes(q);
      })
      .slice(0, 30);
  }, [customers, query]);

  const openQuickModal = (initial = "") => {
    setPrefillQuery(initial);
    setOpen(false);
    setLocalModalOpen(true);
  };

  const isModalOpen = localModalOpen || externalModalOpen;
  const closeModal = () => {
    setLocalModalOpen(false);
    onExternalModalClose?.();
  };

  return (
    <div ref={wrapRef} className="relative" style={{ minWidth: compact ? 210 : undefined }}>
      <div className="flex items-center gap-1.5">
        {selectedCustomer ? (
          <div
            className={`flex-1 flex items-center justify-between gap-2 rounded-lg border px-2.5 ${
              compact ? "py-1 text-xs" : "py-2 text-xs"
            } ${
              darkSurface
                ? "bg-blue-950/50 border-blue-700/60 text-blue-100"
                : "bg-blue-50 border-blue-200 text-[#003b95]"
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <User className="h-3.5 w-3.5 shrink-0" />
              <span className="font-semibold truncate">
                {getPosCustomerLabel(selectedCustomer)}
              </span>
              {selectedCustomer.phone && (
                <span className="text-[10px] opacity-75 font-mono hidden sm:inline">
                  ({selectedCustomer.phone})
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelect(null)}
              className="rounded p-0.5 hover:bg-black/10 transition shrink-0"
              title="Retirer le client"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="relative flex-1">
            <Search
              className={`h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                darkSurface ? "text-slate-400" : "text-slate-400"
              }`}
            />
            <input
              type="text"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              placeholder={compact ? "Client (nom ou tél)…" : "Rechercher client (nom ou tél)…"}
              className={`w-full rounded-lg border pl-8 pr-2.5 outline-none transition ${
                compact ? "py-1 text-xs" : "py-2 text-xs"
              } ${
                darkSurface
                  ? "bg-slate-900/70 border-slate-700 text-white placeholder:text-slate-400 focus:border-blue-400"
                  : "bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-[#003b95]"
              }`}
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => openQuickModal(query)}
          title="Créer un nouveau client rapidement"
          className={`inline-flex items-center gap-1 rounded-lg font-semibold transition shrink-0 ${
            compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-2 text-xs"
          } bg-[#003b95] hover:bg-[#002d73] text-white shadow-2xs`}
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Nouveau</span>
        </button>
      </div>

      {/* Dropdown recherche clients */}
      {open && !selectedCustomer && (
        <div className="absolute left-0 right-0 mt-1 z-[500] max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl text-slate-800">
          {filtered.length > 0 ? (
            filtered.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onSelect(c);
                  setQuery("");
                  setOpen(false);
                }}
                className="w-full px-3 py-2 text-left text-xs hover:bg-blue-50 flex items-center justify-between gap-2 border-b border-slate-100 last:border-b-0 transition"
              >
                <span className="font-semibold text-slate-900 truncate">
                  {getPosCustomerLabel(c)}
                </span>
                {c.phone && (
                  <span className="text-[11px] font-mono text-slate-500 shrink-0">
                    {c.phone}
                  </span>
                )}
              </button>
            ))
          ) : (
            <div className="px-3 py-2 text-xs text-slate-500">
              Aucun client trouvé pour « {query} »
            </div>
          )}

          {query.trim().length > 0 && (
            <button
              type="button"
              onClick={() => openQuickModal(query)}
              className="w-full px-3 py-2.5 text-left text-xs font-bold text-[#003b95] bg-blue-50/80 hover:bg-blue-100 flex items-center gap-1.5 border-t border-blue-100 transition"
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" />
              <span>+ Créer « {query.trim()} »</span>
            </button>
          )}
        </div>
      )}

      <QuickCreateCustomerModal
        isOpen={isModalOpen}
        onClose={closeModal}
        initialName={prefillQuery}
        shopId={shopId}
        onCreated={(created) => {
          setQuery("");
          onCustomerCreated(created);
        }}
      />
    </div>
  );
}
