"use client";

import React, { useState, useEffect } from "react";
import AppLayout from "@/components/layouts/AppLayout";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import DataTable from "@/components/ui/DataTable";
import Modal from "@/components/ui/Modal";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { useToast } from "@/contexts/ToastContext";
import { useAuth } from "@/hooks/useAuth";
import QuincProductService from "@/services/quinc/product.service";
import QuincCategoryService from "@/services/quinc/category.service";
import UnitService, { Unit } from "@/services/unit.service";
import { Product, Category } from "@/types/quinc";
import {
  Plus,
  Search,
  Wrench,
  AlertTriangle,
  Edit2,
  Trash2,
  Download,
  Package,
  ArrowUpRight,
  Boxes,
} from "lucide-react";
import { QuickCreatePackModal } from "@/components/products/QuickCreatePackModal";
import { Product as CatalogProduct } from "@/services/product.service";
import {
  formatPackComposition,
  formatPackStockTooltip,
} from "@/lib/pack-helpers";

export default function QuincProduitsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [materials, setMaterials] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [materialToEdit, setMaterialToEdit] = useState<Product | null>(null);
  const [quickPackProduct, setQuickPackProduct] = useState<CatalogProduct | null>(null);

  // Form State (unitId côté backend, stockQty/minStockQty sont les vrais noms)
  const [formData, setFormData] = useState<Partial<Product> & { unitId?: string; stockQty?: number; minStockQty?: number }>({
    name: "",
    categoryId: "",
    unitId: "",
    sellingPrice: 0,
    buyingPrice: 0,
    stockQty: 0,
    minStockQty: 5,
    isActive: true,
    allowDiscount: true,
    maxDiscountPct: null,
  });

  const loadData = async () => {
    if (!user?.shopId) return;
    try {
      setLoading(true);
      const [prods, cats, unitsRaw] = await Promise.all([
        QuincProductService.getAll(user.shopId),
        QuincCategoryService.getAll(user.shopId),
        UnitService.getAll(),
      ]);
      const unitList: Unit[] = Array.isArray(unitsRaw)
        ? unitsRaw
        : (unitsRaw as any)?.data ?? [];
      setUnits(unitList);
      setCategories(cats);
      // Normalise les champs du backend vers les noms attendus par le type Product
      const normalized = (Array.isArray(prods) ? prods : []).map((p: any) => ({
        ...p,
        stockQuantity: p.stockQuantity ?? p.stockQty ?? p.stock ?? 0,
        minStockAlert: p.minStockAlert ?? p.minStockQty ?? 5,
        unit: p.unit && typeof p.unit === "string"
          ? p.unit
          : unitList.find((u) => u.id === p.unitId)?.name ?? p.unitId ?? "—",
      })) as Product[];
      setMaterials(normalized);
    } catch (error) {
      showToast("Erreur lors du chargement", "error");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    loadData();
  }, [user]);

  const handleOpenModal = (material?: Product) => {
    if (material) {
      setMaterialToEdit(material);
      setFormData({
        ...material,
        unitId: (material as any).unitId ?? "",
        stockQty: (material as any).stockQty ?? material.stockQuantity ?? 0,
        minStockQty: (material as any).minStockQty ?? material.minStockAlert ?? 5,
        allowDiscount: material.allowDiscount !== false,
        maxDiscountPct: material.maxDiscountPct ?? null,
      });
    } else {
      setMaterialToEdit(null);
      setFormData({
        name: "",
        categoryId: categories.length > 0 ? categories[0].id : "",
        unitId: units.length > 0 ? units[0].id : "",
        sellingPrice: 0,
        buyingPrice: 0,
        stockQty: 0,
        minStockQty: 5,
        isActive: true,
        allowDiscount: true,
        maxDiscountPct: null,
        shopId: user?.shopId,
      });
    }
    setIsModalOpen(true);
  };

  const normalizeProduct = (p: any): Product => ({
    ...p,
    stockQuantity: p.stockQuantity ?? p.stockQty ?? p.stock ?? 0,
    minStockAlert: p.minStockAlert ?? p.minStockQty ?? 5,
    unit: p.unit && typeof p.unit === "string"
      ? p.unit
      : units.find((u) => u.id === p.unitId)?.name ?? p.unitId ?? "—",
  });

  const handleSubmit = async () => {
    if (!user?.shopId) return;
    try {
      if (materialToEdit) {
        const updated = await QuincProductService.update(materialToEdit.id, formData);
        setMaterials(prev => prev.map(m => m.id === materialToEdit.id ? normalizeProduct(updated) : m));
        showToast("Matériau mis à jour", "success");
      } else {
        const created = await QuincProductService.create({ ...formData, shopId: user.shopId });
        setMaterials(prev => [normalizeProduct(created), ...prev]);
        showToast("Matériau créé", "success");
      }
      setIsModalOpen(false);
    } catch (error) {
      showToast("Erreur lors de l'enregistrement", "error");
    }
  };

  const handleDelete = async () => {
    if (!materialToEdit) return;
    try {
      await QuincProductService.delete(materialToEdit.id);
      setMaterials(prev => prev.filter(m => m.id !== materialToEdit.id));
      showToast("Matériau supprimé", "success");
      setIsConfirmOpen(false);
    } catch (error) {
      showToast("Erreur lors de la suppression", "error");
    }
  };

  const filtered = materials.filter((m) =>
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    m.category?.name.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      header: "Matériau",
      accessor: (m: Product) => {
        const pack = Boolean(m.isComposed || (m.components && m.components.length > 0));
        const compLabel = formatPackComposition(m.components);
        return (
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-black text-foreground">{m.name}</span>
              {pack && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  PACK
                </span>
              )}
            </div>
            {pack && compLabel && (
              <span className="text-[10px] text-primary dark:text-blue-300 font-semibold">
                {compLabel}
              </span>
            )}
            <span className="text-[10px] text-zinc-400 font-bold uppercase">{m.category?.name || "Sans catégorie"}</span>
          </div>
        );
      },
    },
    {
      header: "Unité",
      accessor: (m: Product) => (
        <Badge variant="outline">{m.unit}</Badge>
      ),
    },
    {
      header: "Prix Unitaire",
      accessor: (m: Product) => (
        <span className="text-primary font-black">{m.sellingPrice.toLocaleString()} FCFA</span>
      ),
    },
    {
      header: "Stock",
      accessor: (m: Product) => {
        const pack = Boolean(m.isComposed || (m.components && m.components.length > 0));
        const tooltip = pack ? formatPackStockTooltip(m.components) : undefined;
        return (
          <div className="flex items-center gap-2" title={tooltip}>
            <span className={`text-sm font-bold ${m.stockQuantity <= (m.minStockAlert || 5) ? "text-red-600" : "text-foreground"}`}>
              {pack ? `${m.stockQuantity} pack${m.stockQuantity > 1 ? "s" : ""} dispo` : `${m.stockQuantity} ${m.unit}s`}
            </span>
          </div>
        );
      },
    },
    {
      header: "Valeur Stock",
      accessor: (m: Product) => (
        <span className="text-xs font-bold text-zinc-500">{(m.sellingPrice * m.stockQuantity).toLocaleString()} FCFA</span>
      ),
    },
    {
      header: "Actions",
      accessor: (m: Product) => (
        <div className="flex items-center gap-2 justify-end">
          {!(m.isComposed || (m.components && m.components.length > 0)) && (
            <button
              onClick={() =>
                setQuickPackProduct({
                  ...(m as unknown as CatalogProduct),
                  stockQty: m.stockQuantity,
                })
              }
              title="Créer un pack à partir de ce matériau"
              className="p-2 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg text-primary dark:text-blue-300 transition-all"
            >
              <Boxes className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={() => handleOpenModal(m)}
            className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-primary transition-all"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => { setMaterialToEdit(m); setIsConfirmOpen(true); }}
            className="p-2 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg text-zinc-400 hover:text-red-600 transition-all"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
      className: "text-right",
    },
  ];

  const totalValue = materials.reduce((acc, m) => acc + (m.sellingPrice * m.stockQuantity), 0);
  const itemsToOrder = materials.filter(m => m.stockQuantity <= (m.minStockAlert || 5)).length;

  return (
    <AppLayout
      title="Stock Matériaux"
      subtitle="Gestion du catalogue de la quincaillerie"

    >
      <div className="flex flex-col gap-6 pb-24 md:pb-12 ">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-5 flex flex-col gap-2 border-l-4 border-l-primary">
            <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Valeur Totale Stock</span>
            <span className="text-2xl font-black text-foreground">{loading ? "..." : `${totalValue.toLocaleString()} FCFA`}</span>
          </Card>
          <Card className="p-5 flex flex-col gap-2 border-l-4 border-l-amber-500">
            <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Articles à commander</span>
            <span className="text-2xl font-black text-amber-600">{loading ? "..." : itemsToOrder}</span>
          </Card>
          <Card className="p-5 flex flex-col gap-2 border-l-4 border-l-emerald-500">
            <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Articles Actifs</span>
            <span className="text-2xl font-black text-emerald-600">{loading ? "..." : materials.length}</span>
          </Card>
          <Card className="p-5 flex flex-col gap-2 border-l-4 border-l-secondary">
            <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Catégories</span>
            <span className="text-2xl font-black text-secondary">{loading ? "..." : categories.length}</span>
          </Card>
        </div>

        <Card className="p-6 flex flex-col gap-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-4 top-3 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                placeholder="Rechercher un matériau ou catégorie..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-2.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4 mr-2" />
                Exporter
              </Button>
            </div>
          </div>

          <DataTable columns={columns} data={filtered} isLoading={loading} />
        </Card>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={materialToEdit ? "Modifier Matériau" : "Nouveau Matériau"}
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-black text-zinc-500 uppercase">Désignation</label>
            <input
              type="text"
              value={formData.name || ""}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Ex: Ciment Bélier 50kg"
              className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-black text-zinc-500 uppercase">Catégorie</label>
              <select
                value={formData.categoryId || ""}
                onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
              >
                <option value="">Sélectionner</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-black text-zinc-500 uppercase">Unité</label>
              <select
                value={(formData as any).unitId || ""}
                onChange={(e) => setFormData({ ...formData, unitId: e.target.value } as any)}
                className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
              >
                <option value="">Sélectionner</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-black text-zinc-500 uppercase">Prix de vente (FCFA)</label>
              <input
                type="number"
                value={formData.sellingPrice || 0}
                onChange={(e) => setFormData({ ...formData, sellingPrice: Number(e.target.value) })}
                className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-black text-zinc-500 uppercase">Stock Initial</label>
              <input
                type="number"
                value={(formData as any).stockQty ?? 0}
                onChange={(e) => setFormData({ ...formData, stockQty: Number(e.target.value) } as any)}
                className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
                disabled={!!materialToEdit}
              />
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 p-3 space-y-2.5">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <span className="text-xs font-black text-zinc-700 dark:text-zinc-200 block">
                  Autoriser les remises en caisse
                </span>
                <span className="text-[11px] text-zinc-500">
                  Désactivez pour interdire toute remise caissier sur cet article
                </span>
              </div>
              <input
                type="checkbox"
                checked={formData.allowDiscount !== false}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    allowDiscount: e.target.checked,
                    maxDiscountPct: e.target.checked ? formData.maxDiscountPct ?? null : null,
                  })
                }
                className="h-4 w-4 accent-primary rounded cursor-pointer"
              />
            </label>
            {formData.allowDiscount !== false && (
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-700">
                <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
                  Plafond remise max (%) (opt.)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  placeholder="Ex. 10"
                  value={formData.maxDiscountPct ?? ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      maxDiscountPct:
                        e.target.value === "" ? null : Math.min(100, Math.max(0, Number(e.target.value))),
                    })
                  }
                  className="w-24 px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-lg text-xs font-bold text-right outline-none focus:border-primary"
                />
              </div>
            )}
          </div>
          <Button variant="primary" className="mt-2" onClick={handleSubmit}>
            {materialToEdit ? "Mettre à jour" : "Ajouter au stock"}
          </Button>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleDelete}
        title="Supprimer le matériau"
        message={`Êtes-vous sûr de vouloir supprimer "${materialToEdit?.name}" du catalogue ?`}
      />

      <QuickCreatePackModal
        unitProduct={quickPackProduct}
        shopId={user?.shopId || ""}
        onClose={() => setQuickPackProduct(null)}
        onCreated={loadData}
      />
    </AppLayout>
  );
}
