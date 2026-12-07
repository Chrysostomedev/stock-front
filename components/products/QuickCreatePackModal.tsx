"use client";

import React, { useEffect, useState } from "react";
import { Boxes, X, Loader2, RefreshCw, Barcode, CheckCircle2, Info } from "lucide-react";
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
    const randomCode = `200${Date.now().toString().slice(-7)}${Math.floor(10 + Math.random() * 89)}`;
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
      const fallbackCode = `200${Date.now().toString().slice(-7)}${Math.floor(10 + Math.random() * 89)}`;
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
        barcode: barcode.trim() || fallbackCode,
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
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border-t sm:border border-border bg-card shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-muted/30 shrink-0">
          <span className="h-1.5 w-12 rounded-full bg-zinc-300 dark:bg-zinc-700" />
        </div>

        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-border bg-muted/30 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 flex items-center justify-center shrink-0">
              <Boxes className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-black text-foreground truncate">
                Créer un Pack / Lot rapide
              </h3>
              <p className="text-xs text-muted-foreground truncate">
                Unité : <strong className="text-foreground">{unitProduct.name}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-muted-foreground hover:bg-muted shrink-0"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 p-3.5 flex items-start gap-2.5 text-xs text-primary dark:text-blue-300 leading-relaxed">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              Stock unitaire actuel : <strong>{unitStock}</strong> unités. Avec{" "}
              <strong>{safeQty}</strong> unités/pack, <strong>{availablePacks} pack(s)</strong>{" "}
              seront immédiatement disponibles à la vente sans dupliquer le stock.
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground block">
                Unités par pack *
              </label>
              <input
                type="number"
                min={1}
                required
                value={qtyPerPack}
                onChange={(e) => setQtyPerPack(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-foreground block">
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
                className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground block">
                Prix de vente du pack (XOF) *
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
                className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
              <p className="text-[11px] text-muted-foreground">
                Prix unitaire × {safeQty} = {fmt(unitSelling * safeQty)} XOF
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground block">
                Code-barres du pack (optionnel)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1 min-w-0">
                  <Barcode className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    placeholder="Auto-généré si vide"
                    className="w-full h-11 pl-9 pr-2.5 rounded-xl border border-input bg-background text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleGenerateBarcode}
                  className="px-3 h-11 rounded-xl border border-border bg-muted/50 hover:bg-muted text-xs font-bold text-foreground inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  title="Générer un code-barres"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-primary" />
                  Générer
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/30 p-3.5 grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-muted-foreground block mb-0.5">Coût d&apos;achat estimé</span>
              <span className="text-sm font-black text-foreground">{fmt(estimatedCost)} XOF</span>
            </div>
            <div>
              <span className="text-muted-foreground block mb-0.5">Marge estimée / pack</span>
              <span
                className={`text-sm font-black ${
                  estimatedMargin >= 0 ? "text-emerald-600" : "text-secondary"
                }`}
              >
                {estimatedMargin >= 0 ? "+" : ""}
                {fmt(estimatedMargin)} XOF
              </span>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-11 px-5 rounded-xl border border-border text-sm font-bold text-foreground hover:bg-muted cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Création du pack...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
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
