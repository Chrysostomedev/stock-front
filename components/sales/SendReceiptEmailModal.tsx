"use client";

import React, { useEffect, useState } from "react";
import { Mail, Send, Loader2, X, CheckCircle2 } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import SaleService, { Sale } from "@/services/sale.service";

interface SendReceiptEmailModalProps {
  sale: Sale | null;
  onClose: () => void;
}

export function SendReceiptEmailModal({
  sale,
  onClose,
}: SendReceiptEmailModalProps) {
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (sale) {
      setEmail(sale.customer?.email || "");
    }
  }, [sale]);

  if (!sale) return null;

  const receiptNum =
    sale.receiptNumber || sale.saleNumber || `#${sale.id.slice(0, 8)}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      showToast("Veuillez saisir une adresse email.", "error");
      return;
    }
    setSending(true);
    try {
      const res = await SaleService.sendReceipt(sale.id, { email: trimmed });
      showToast(
        res?.message || `Reçu ${receiptNum} envoyé à ${trimmed}`,
        "success"
      );
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        "Impossible d'envoyer le reçu par email.";
      showToast(Array.isArray(msg) ? msg.join(", ") : msg, "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Envoyer le reçu par email
              </h3>
              <p className="text-xs text-muted-foreground">
                Ticket {receiptNum}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="rounded-xl bg-muted/40 border border-border p-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Client</span>
              <span className="font-semibold text-foreground">
                {sale.customer?.name || "Client comptoir"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Montant total</span>
              <span className="font-bold text-foreground">
                {(sale.finalAmount ?? sale.totalAmount ?? 0).toLocaleString(
                  "fr-FR"
                )}{" "}
                FCFA
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="receipt-email-input"
              className="text-xs font-semibold text-foreground block"
            >
              Adresse email du destinataire
            </label>
            <input
              id="receipt-email-input"
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="client@exemple.com"
              className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-blue-50/70 dark:bg-blue-950/40 text-primary dark:text-blue-300 px-3 py-2 rounded-lg">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              Le détail complet du ticket de caisse sera envoyé par email.
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={sending}
              className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-muted transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={sending || !email.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {sending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Envoi...
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  Envoyer le reçu
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
