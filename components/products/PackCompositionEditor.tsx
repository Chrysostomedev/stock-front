"use client";

import React, { useMemo, useState } from "react";
import { Boxes, Plus, Trash2, Info } from "lucide-react";
import { Product } from "@/services/product.service";

const fmt = (n: number) => new Intl.NumberFormat("fr-FR").format(Math.round(Number(n) || 0));

export interface PackComponentDraft {
  /** Existant en base si édition (permet PUT ou DELETE lors de la synchro) */
  existingId?: string;
  componentId: string;
  componentName: string;
  quantity: number;
  buyingPrice: number;
  stockQty: number;
}

interface PackCompositionEditorProps {
  availableProducts: Product[];
  currentProductId?: string;
  rows: PackComponentDraft[];
  onChange: (rows: PackComponentDraft[]) => void;
}

export function PackCompositionEditor({
  availableProducts,
  currentProductId,
  rows,
  onChange,
}: PackCompositionEditorProps) {
  const [selectedProductId, setSelectedProductId] = useState("");
  const [qtyToAdd, setQtyToAdd] = useState<number>(10);

  // Exclure le produit lui-même, les produits déjà composés et ceux déjà ajoutés
  const eligibleProducts = useMemo(() => {
    const addedIds = new Set(rows.map((r) => r.componentId));
    return availableProducts.filter(
      (p) =>
        p.id !== currentProductId &&
        !p.isComposed &&
        !addedIds.has(p.id)
    );
  }, [availableProducts, currentProductId, rows]);

  const estimatedBuyingCost = useMemo(
    () => rows.reduce((sum, r) => sum + (Number(r.buyingPrice) || 0) * (Number(r.quantity) || 0), 0),
    [rows]
  );

  const calculatedPackStock = useMemo(() => {
    if (rows.length === 0) return 0;
    return Math.min(
      ...rows.map((r) => {
        const q = Math.max(1, Number(r.quantity) || 1);
        return Math.floor((Number(r.stockQty) || 0) / q);
      })
    );
  }, [rows]);

  const handleAdd = () => {
    if (!selectedProductId) return;
    const prod = availableProducts.find((p) => p.id === selectedProductId);
    if (!prod) return;
    const qty = Math.max(1, Number(qtyToAdd) || 1);
    onChange([
      ...rows,
      {
        componentId: prod.id,
        componentName: prod.name,
        quantity: qty,
        buyingPrice: Number(prod.buyingPrice) || 0,
        stockQty: Number(prod.stockQty ?? (prod as any).stockQuantity ?? 0),
      },
    ]);
    setSelectedProductId("");
    setQtyToAdd(10);
  };

  const handleQtyChange = (componentId: string, newQty: number) => {
    onChange(
      rows.map((r) =>
        r.componentId === componentId ? { ...r, quantity: Math.max(1, newQty || 1) } : r
      )
    );
  };

  const handleRemove = (componentId: string) => {
    onChange(rows.filter((r) => r.componentId !== componentId));
  };

  return (
    <div className="rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 p-4 space-y-3">
      <div className="flex items-start gap-2 text-xs text-primary dark:text-blue-300">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          Le stock d&apos;un pack est calculé automatiquement à partir du stock de ses unités
          composantes. Vendre 1 pack déduit automatiquement les quantités ci-dessous.
        </span>
      </div>

      {/* Sélecteur d'ajout de composant */}
      <div className="flex flex-col sm:flex-row gap-2">
        <select
          value={selectedProductId}
          onChange={(e) => setSelectedProductId(e.target.value)}
          className="flex-1 h-10 px-3 rounded-xl border border-input bg-background text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">— Sélectionner un produit unitaire —</option>
          {eligibleProducts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} (Stock : {p.stockQty ?? (p as any).stockQuantity ?? 0} · Achat :{" "}
              {fmt(p.buyingPrice)} FCFA)
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <input
            type="number"
            min={1}
            value={qtyToAdd}
            onChange={(e) => setQtyToAdd(Math.max(1, parseInt(e.target.value, 10) || 1))}
            placeholder="Qté"
            className="w-20 h-10 px-2.5 rounded-xl border border-input bg-background text-xs font-bold text-center text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            title="Quantité par pack"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={!selectedProductId}
            className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 disabled:opacity-40 transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Ajouter
          </button>
        </div>
      </div>

      {/* Liste des composants du pack */}
      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-background/60 p-4 text-center text-xs text-muted-foreground">
          <Boxes className="w-5 h-5 mx-auto mb-1 opacity-50" />
          Aucun composant ajouté. Sélectionnez au moins un produit unitaire ci-dessus.
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div
              key={r.componentId}
              className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-border bg-background text-xs"
            >
              <div className="min-w-0 flex-1">
                <p className="font-bold text-foreground truncate">{r.componentName}</p>
                <p className="text-[11px] text-muted-foreground">
                  Stock dispo : {r.stockQty} · P.A. : {fmt(r.buyingPrice)} FCFA
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] text-muted-foreground font-medium">Qté/pack :</span>
                <input
                  type="number"
                  min={1}
                  value={r.quantity}
                  onChange={(e) =>
                    handleQtyChange(r.componentId, parseInt(e.target.value, 10) || 1)
                  }
                  className="w-16 h-8 px-2 rounded-lg border border-input bg-background text-xs font-bold text-center text-foreground"
                />
                <button
                  type="button"
                  onClick={() => handleRemove(r.componentId)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-secondary hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                  title="Retirer ce composant"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Aperçu coût d'achat & stock calculé */}
      {rows.length > 0 && (
        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-blue-200/70 dark:border-blue-900/70 text-xs">
          <div>
            <span className="text-muted-foreground block">Coût d&apos;achat estimé du pack</span>
            <span className="font-black text-foreground">{fmt(estimatedBuyingCost)} FCFA</span>
          </div>
          <div>
            <span className="text-muted-foreground block">Packs disponibles estimés</span>
            <span className="font-black text-primary dark:text-blue-300">
              {calculatedPackStock} pack{calculatedPackStock > 1 ? "s" : ""}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
