"use client";

import React, { useEffect, useState } from "react";
import { Boxes, X, Loader2, Sparkles, Barcode, CheckCircle2, Info } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import ProductService, { Product } from "@/services/product.service";
import ProductComponentService from "@/services/product-component.service";

const fmt = (n: number) => new Intl.NumberFormat("fr-FR").format(Math.round(Number(n) || 0));

interface QuickCreatePackModalProps {
  unitProduct: Product | null;
  shopId: string;
  onClose: () => void;
  onCreated: () => void;
}

export function QuickCreatePackModal({
  unitProduct,
  shopId,
  onClose,
  onCreated,
}: QuickCreatePackModalProps) {
  const { showToast } = useToast();
  const [qtyPerPack, setQtyPerPack] = useState<number>(10);
  const [packName, setPackName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [sellingPrice, setSellingPrice] = useState<string>("");
  const [priceTouched, setPriceTouched] = useState(false);
  const [barcode, setBarcode] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!unitProduct) return;
    const defaultQty = 10;
    setQtyPerPack(defaultQty);
    setPackName(`Pack ${defaultQty} × ${unitProduct.name}`);
    setNameTouched(false);
    setSellingPrice(String(Math.round((Number(unitProduct.sellingPrice) || 0) * defaultQty)));
    setPriceTouched(false);
    setBarcode("");
  }, [unitProduct]);

  useEffect(() => {
    if (!unitProduct) return;
    if (!nameTouched) {
      setPackName(`Pack ${qtyPerPack || 1} × ${unitProduct.name}`);
    }
    if (!priceTouched) {
      setSellingPrice(
        String(Math.round((Number(unitProduct.sellingPrice) || 0) * (qtyPerPack || 1)))
      );
    }
  }, [qtyPerPack, unitProduct, nameTouched, priceTouched]);

  if (!unitProduct) return null;

  const unitBuying = Number(unitProduct.buyingPrice) || 0;
  const unitSelling = Number(unitProduct.sellingPrice) || 0;
  const unitStock = Number(unitProduct.stockQty ?? (unitProduct as any).stockQuantity ?? 0);
  const safeQty = Math.max(1, Number(qtyPerPack) || 1);
  const estimatedCost = unitBuying * safeQty;
  const numericSelling = Number(sellingPrice) || 0;
  const estimatedMargin = numericSelling - estimatedCost;
  const availablePacks = Math.floor(unitStock / safeQty);

  const handleGenerateBarcode = () => {
    const randomCode = `PK${Date.now().toString().slice(-8)}${Math.floor(10 + Math.random() * 89)}`;
    setBarcode(randomCode);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetShopId = unitProduct.shopId || shopId;
    if (!targetShopId) {
      showToast("Boutique non identifiée pour ce pack.", "error");
      return;
    }
    if (!packName.trim()) {
      showToast("Veuillez saisir le nom du pack.", "error");
      return;
    }
    if (safeQty < 1) {
      showToast("La quantité par pack doit être au moins 1.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const createdPack = await ProductService.create({
        name: packName.trim(),
        shopId: targetShopId,
        categoryId: unitProduct.categoryId || undefined,
        unitId: unitProduct.unitId || undefined,
        buyingPrice: estimatedCost,
        sellingPrice: numericSelling,
        wholeSalePrice: numericSelling,
        stockQty: 0,
        minStockQty: 1,
        barcode: barcode.trim() || undefined,
        isActive: true,
      });

      const createdId = createdPack?.id || (createdPack as any)?.data?.id;
      if (!createdId) {
        throw new Error("Identifiant du pack introuvable après création.");
      }

      await ProductComponentService.addComponent({
        composedId: createdId,
        componentId: unitProduct.id,
        quantity: safeQty,
      });

      showToast(
        `Pack "${packName.trim()}" créé et lié à ${safeQty} × ${unitProduct.name} !`,
        "success"
      );
      onCreated();
      onClose();
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message;
      showToast(
        Array.isArray(msg) ? msg.join(", ") : msg || "Impossible de créer le pack.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 flex items-center justify-center">
              <Boxes className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Créer un Pack / Lot rapide
              </h3>
              <p className="text-xs text-muted-foreground">
                Produit unitaire : <strong>{unitProduct.name}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 p-3 flex items-start gap-2.5 text-xs text-primary dark:text-blue-300">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              Stock unitaire actuel : <strong>{unitStock}</strong> unités. Avec{" "}
              <strong>{safeQty}</strong> unités/pack, <strong>{availablePacks} pack(s)</strong>{" "}
              seront immédiatement disponibles à la vente sans dupliquer le stock.
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground block">
                Unités par pack *
              </label>
              <input
                type="number"
                min={1}
                required
                value={qtyPerPack}
                onChange={(e) => setQtyPerPack(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-foreground block">
                Nom du pack *
              </label>
              <input
                type="text"
                required
                value={packName}
                onChange={(e) => {
                  setPackName(e.target.value);
                  setNameTouched(true);
                }}
                placeholder="Ex: Pack 10 × Bidon d'eau"
                className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground block">
                Prix de vente du pack (FCFA) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={sellingPrice}
                onChange={(e) => {
                  setSellingPrice(e.target.value);
                  setPriceTouched(true);
                }}
                className="w-full h-10 px-3 rounded-xl border border-input bg-background text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
              <p className="text-[11px] text-muted-foreground">
                Prix unitaire × {safeQty} = {fmt(unitSelling * safeQty)} FCFA
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground block">
                Code-barres du pack (optionnel)
              </label>
              <div className="flex gap-1.5">
                <div className="relative flex-1">
                  <Barcode className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    placeholder="Scanner ou saisir..."
                    className="w-full h-10 pl-8 pr-2 rounded-xl border border-input bg-background text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleGenerateBarcode}
                  className="px-2.5 h-10 rounded-xl border border-border bg-muted/50 hover:bg-muted text-xs font-semibold text-foreground inline-flex items-center gap-1 shrink-0"
                  title="Générer un code-barres"
                >
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  Générer
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/30 p-3 grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-muted-foreground block">Coût d&apos;achat estimé</span>
              <span className="font-bold text-foreground">{fmt(estimatedCost)} FCFA</span>
            </div>
            <div>
              <span className="text-muted-foreground block">Marge estimée / pack</span>
              <span
                className={`font-bold ${
                  estimatedMargin >= 0 ? "text-emerald-600" : "text-secondary"
                }`}
              >
                {estimatedMargin >= 0 ? "+" : ""}
                {fmt(estimatedMargin)} FCFA
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-muted"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Création du pack...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Créer le Pack
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
