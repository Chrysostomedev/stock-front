"use client";

import React, { useState, useEffect, useMemo } from "react";
import AppLayout from "@/components/layouts/AppLayout";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import DataTable from "@/components/ui/DataTable";
import Modal from "@/components/ui/Modal";
import ConfirmModal from "@/components/ui/ConfirmModal";
import Badge from "@/components/ui/Badge";
import { useToast } from "@/contexts/ToastContext";
import ProductService, {
  Product,
  CreateProductDto,
} from "@/services/product.service";
import CategoryService, { Category } from "@/services/category.service";
import ShopService, { Shop } from "@/services/shop.service";
import UnitService, { Unit } from "@/services/unit.service";
import {
  Plus,
  Edit2,
  Trash2,
  Search,
  Package,
  Barcode,
  DollarSign,
  AlertTriangle,
  Building2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Layers,
  Archive,
  Clock,
  X,
  Camera,
  Printer,
  Info,
  Boxes,
  Eye,
  Tag,
  Copy,
  Check,
  TrendingUp,
  Scale,
  FileText,
} from "lucide-react";
import ExportButton from "@/components/ui/ExportButton";
import ProductBatchService from "@/services/super/productBatch.service";
import ProductComponentApiService, {
  ProductComponentItem,
} from "@/services/product-component.service";
import { ProductBatch, CreateProductBatchDto } from "@/types/super";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { BarcodeScannerModal } from "@/components/ui/BarcodeScannerModal";
import ProductLabelModal from "@/components/products/ProductLabelModal";
import { QuickCreatePackModal } from "@/components/products/QuickCreatePackModal";
import {
  PackCompositionEditor,
  PackComponentDraft,
} from "@/components/products/PackCompositionEditor";
import {
  formatPackComposition,
  formatPackStockTooltip,
  syncPackComponents,
  isPackProduct,
} from "@/lib/pack-helpers";

type QuickFilterType = "ALL" | "LOW_STOCK" | "PACKS";

export default function AdminProduitsPage() {
  const { showToast } = useToast();

  // Données principales
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtres
  const [searchTerm, setSearchTerm] = useState("");
  const [filterShop, setFilterShop] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterStatus, setFilterStatus] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [quickFilter, setQuickFilter] = useState<QuickFilterType>("ALL");

  // Pagination & debounce
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [debouncedSearch, setDebouncedSearch] = useState(searchTerm);

  // Modales principales
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [viewProduct, setViewProduct] = useState<Product | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Formulaire produit complet (inclut SKU, Prix de gros, Description)
  const [formData, setFormData] = useState<Partial<CreateProductDto>>({
    name: "",
    barcode: "",
    sku: "",
    description: "",
    buyingPrice: 0,
    sellingPrice: 0,
    wholeSalePrice: 0,
    stockQty: 0,
    minStockQty: 5,
    shopId: "",
    categoryId: "",
    unitId: "",
    expiryDate: "",
    isActive: true,
    allowDiscount: true,
    maxDiscountPct: null,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingBarcode, setIsGeneratingBarcode] = useState(false);
  const [scannerTarget, setScannerTarget] = useState<"form" | "search" | null>(null);
  const [isLabelModalOpen, setIsLabelModalOpen] = useState(false);
  const [labelProduct, setLabelProduct] = useState<Partial<Product> | null>(null);
  const [hasGeneratedCode, setHasGeneratedCode] = useState(false);

  // Lots & Kits
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [isKitModalOpen, setIsKitModalOpen] = useState(false);
  const [productForDetail, setProductForDetail] = useState<Product | null>(null);
  const [batches, setBatches] = useState<ProductBatch[]>([]);
  const [kitComponents, setKitComponents] = useState<ProductComponentItem[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [batchForm, setBatchForm] = useState<Partial<CreateProductBatchDto>>({
    batchNumber: "",
    quantity: 0,
    buyingPrice: 0,
    expiresAt: "",
    receivedAt: "",
  });
  const [componentForm, setComponentForm] = useState<{
    componentId: string;
    quantity: number;
  }>({
    componentId: "",
    quantity: 1,
  });
  const [submittingBatch, setSubmittingBatch] = useState(false);
  const [submittingComponent, setSubmittingComponent] = useState(false);

  // Pack / Kit dans formulaire + raccourci
  const [isPackMode, setIsPackMode] = useState(false);
  const [packDraftRows, setPackDraftRows] = useState<PackComponentDraft[]>([]);
  const [initialPackItems, setInitialPackItems] = useState<ProductComponentItem[]>([]);
  const [shopProductsForPack, setShopProductsForPack] = useState<Product[]>([]);
  const [quickPackProduct, setQuickPackProduct] = useState<Product | null>(null);

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedSearch(searchTerm), 450);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filterShop, filterCategory, filterStatus]);

  const loadStaticData = async () => {
    try {
      const [catRes, shopRes, unitRes] = await Promise.all([
        CategoryService.getAll(),
        ShopService.getAll(),
        UnitService.getAll(),
      ]);
      const catList = catRes?.data && Array.isArray(catRes.data) ? catRes.data : Array.isArray(catRes) ? catRes : [];
      const shopList = Array.isArray(shopRes) ? shopRes : shopRes?.data || [];
      const unitList = unitRes?.data && Array.isArray(unitRes.data) ? unitRes.data : Array.isArray(unitRes) ? unitRes : [];

      setCategories(catList);
      setShops(shopList);
      setUnits(unitList);

      if (shopList.length > 0) {
        setFormData((prev) => ({ ...prev, shopId: prev.shopId || shopList[0].id }));
      }
    } catch (error) {
      console.error("Erreur de chargement des filtres:", error);
      showToast("Erreur lors du chargement des filtres", "error");
    }
  };

  const loadProducts = async () => {
    setLoading(true);
    try {
      const params: Record<string, unknown> = { page, limit };
      if (debouncedSearch) params.search = debouncedSearch;
      if (filterShop) params.shopId = filterShop;
      if (filterCategory) params.categoryId = filterCategory;
      if (filterStatus === "ACTIVE") params.isActive = true;
      else if (filterStatus === "INACTIVE") params.isActive = false;

      const prodRes = await ProductService.getAll(params);
      const prodList =
        prodRes?.data && Array.isArray(prodRes.data)
          ? prodRes.data
          : Array.isArray(prodRes)
          ? prodRes
          : [];

      setProducts(prodList);
      setTotalPages(prodRes?.totalPages ?? 1);
      setTotalProducts(prodRes?.total ?? prodList.length);
    } catch (error) {
      console.error("Erreur de chargement des produits:", error);
      showToast("Erreur lors du chargement des produits", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaticData();
  }, []);

  useEffect(() => {
    loadProducts();
  }, [page, limit, debouncedSearch, filterShop, filterCategory, filterStatus]);

  // Helpers de résolution des métadonnées produit
  const getShopName = (item: Product) =>
    item.shop?.name || shops.find((s) => s.id === item.shopId)?.name || "Boutique";

  const getCategoryName = (item: Product) =>
    item.category?.name ||
    categories.find((c) => c.id === item.categoryId)?.name ||
    "Non classé";

  const getUnitLabel = (item: Product, short = true) => {
    const u = units.find((unit) => unit.id === item.unitId);
    if (!u) return short ? "u." : "Unité";
    return short ? u.abbreviation || u.name : `${u.name} (${u.abbreviation})`;
  };

  const getMarginInfo = (buying?: number, selling?: number) => {
    const b = Number(buying || 0);
    const s = Number(selling || 0);
    if (s <= 0) return { diff: 0, pct: 0, valid: false };
    const diff = s - b;
    const pct = Math.round((diff / s) * 100);
    return { diff, pct, valid: b > 0 };
  };

  const getExpiryInfo = (expiryDate?: string | null) => {
    if (!expiryDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expDate = new Date(expiryDate);
    const diffDays = Math.ceil(
      (expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );
    return { diffDays, formatted: formatDate(expiryDate) };
  };

  const copyToClipboard = (text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedCode(text);
    showToast(`Copié : ${text}`, "success");
    setTimeout(() => setCopiedCode(null), 1800);
  };

  // Filtrage rapide côté client (Tous / Stock bas / Packs)
  const displayedProducts = useMemo(() => {
    if (quickFilter === "LOW_STOCK") {
      return products.filter((p) => p.stockQty <= p.minStockQty);
    }
    if (quickFilter === "PACKS") {
      return products.filter((p) => isPackProduct(p));
    }
    return products;
  }, [products, quickFilter]);

  // KPIs de la vue courante
  const stats = useMemo(() => {
    const lowStockCount = products.filter((p) => p.stockQty <= p.minStockQty).length;
    const outOfStockCount = products.filter((p) => p.stockQty <= 0).length;
    const packsCount = products.filter((p) => isPackProduct(p)).length;
    const pageStockValue = products.reduce(
      (acc, p) => acc + (isPackProduct(p) ? 0 : Number(p.sellingPrice || 0) * Math.max(0, Number(p.stockQty || 0))),
      0
    );
    return { lowStockCount, outOfStockCount, packsCount, pageStockValue };
  }, [products]);

  const loadShopProductsForPack = async (targetShopId: string) => {
    if (!targetShopId) {
      setShopProductsForPack([]);
      return;
    }
    try {
      const res = await ProductService.getAll({
        shopId: targetShopId,
        limit: 200,
        isActive: true,
      });
      const list = Array.isArray(res)
        ? res
        : Array.isArray(res?.data)
        ? res.data
        : [];
      setShopProductsForPack(list);
    } catch {
      setShopProductsForPack(products.filter((p) => p.shopId === targetShopId));
    }
  };

  const handleOpenModal = async (product: Product | null = null) => {
    setInitialPackItems([]);
    setPackDraftRows([]);
    if (product) {
      setSelectedProduct(product);
      const composed = isPackProduct(product);
      setIsPackMode(composed);
      setFormData({
        name: product.name,
        barcode: product.barcode || "",
        sku: product.sku || "",
        description: product.description || "",
        buyingPrice: product.buyingPrice,
        sellingPrice: product.sellingPrice,
        wholeSalePrice: product.wholeSalePrice || 0,
        stockQty: product.stockQty,
        minStockQty: product.minStockQty,
        shopId: product.shopId,
        categoryId: product.categoryId || "",
        unitId: product.unitId || "",
        expiryDate: product.expiryDate ? product.expiryDate.split("T")[0] : "",
        isActive: product.isActive,
        allowDiscount: product.allowDiscount !== false,
        maxDiscountPct: product.maxDiscountPct ?? null,
      });
      loadShopProductsForPack(product.shopId);
      if (composed) {
        try {
          const items = await ProductComponentApiService.getKitComposition(product.id);
          setInitialPackItems(items);
          setPackDraftRows(
            items.map((it) => ({
              existingId: it.id,
              componentId: it.componentId,
              componentName: it.component?.name || "Composant",
              quantity: it.quantity,
              buyingPrice: Number(it.component?.buyingPrice || 0),
              stockQty: Number(it.component?.stockQty || 0),
            }))
          );
        } catch {
          if (product.components?.length) {
            setPackDraftRows(
              product.components.map((c) => ({
                componentId: c.componentId,
                componentName: c.componentName,
                quantity: c.quantity,
                buyingPrice: 0,
                stockQty: c.componentStockQty,
              }))
            );
          }
        }
      }
    } else {
      setSelectedProduct(null);
      setIsPackMode(false);
      const defaultShopId = filterShop || (shops.length > 0 ? shops[0].id : "");
      setFormData({
        name: "",
        barcode: "",
        sku: "",
        description: "",
        buyingPrice: 0,
        sellingPrice: 0,
        wholeSalePrice: 0,
        stockQty: 0,
        minStockQty: 5,
        shopId: defaultShopId,
        categoryId: filterCategory || "",
        unitId: units.length > 0 ? units[0].id : "",
        expiryDate: "",
        isActive: true,
        allowDiscount: true,
        maxDiscountPct: null,
      });
      loadShopProductsForPack(defaultShopId);
    }
    setHasGeneratedCode(false);
    setIsModalOpen(true);
  };

  const generateSku = () => {
    const prefix = (formData.name || "PRD")
      .trim()
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 4)
      .toUpperCase() || "PRD";
    const suffix = Math.floor(1000 + Math.random() * 9000);
    setFormData((prev) => ({ ...prev, sku: `${prefix}-${suffix}` }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.shopId) {
      showToast("Veuillez remplir le nom du produit et la boutique (*)", "error");
      return;
    }

    if (!formData.barcode && !formData.sku) {
      showToast("Renseignez au moins un code-barres ou une référence SKU", "error");
      return;
    }

    const buying = Number(formData.buyingPrice ?? 0);
    const selling = Number(formData.sellingPrice ?? 0);
    if (buying > 0 && selling > 0 && buying > selling) {
      showToast(
        `Prix d'achat (${buying} XOF) supérieur au prix de vente (${selling} XOF) — corrigez les tarifs`,
        "error"
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: Partial<CreateProductDto> = {
        ...formData,
        buyingPrice: Number(formData.buyingPrice || 0),
        sellingPrice: Number(formData.sellingPrice || 0),
        wholeSalePrice: formData.wholeSalePrice
          ? Number(formData.wholeSalePrice)
          : undefined,
        stockQty: isPackMode ? 0 : Number(formData.stockQty || 0),
        minStockQty: Number(formData.minStockQty || 0),
        categoryId: formData.categoryId || undefined,
        unitId: formData.unitId || undefined,
        barcode: formData.barcode?.trim() || undefined,
        sku: formData.sku?.trim() || undefined,
        description: formData.description?.trim() || undefined,
        expiryDate: formData.expiryDate
          ? new Date(formData.expiryDate).toISOString()
          : null,
        allowDiscount: formData.allowDiscount !== false,
        maxDiscountPct:
          formData.allowDiscount === false
            ? null
            : formData.maxDiscountPct !== null &&
              formData.maxDiscountPct !== undefined &&
              String(formData.maxDiscountPct) !== ""
            ? Number(formData.maxDiscountPct)
            : null,
      };

      if (selectedProduct) {
        await ProductService.update(selectedProduct.id, payload);
        if (isPackMode || initialPackItems.length > 0) {
          await syncPackComponents(
            selectedProduct.id,
            initialPackItems,
            isPackMode ? packDraftRows : []
          );
        }
        showToast("Produit mis à jour avec succès", "success");
        loadProducts();
      } else {
        const created = await ProductService.create(payload as CreateProductDto);
        const createdId = created?.id || (created as any)?.data?.id;
        if (isPackMode && createdId && packDraftRows.length > 0) {
          await syncPackComponents(createdId, [], packDraftRows);
        }
        showToast(
          isPackMode ? "Pack / Kit créé avec succès" : "Produit créé avec succès",
          "success"
        );
        if (
          payload.barcode &&
          (payload.barcode.startsWith("200") || hasGeneratedCode)
        ) {
          setLabelProduct({
            name: payload.name,
            barcode: payload.barcode,
            sellingPrice: Number(payload.sellingPrice || 0),
            sku: payload.sku,
            shopId: payload.shopId,
          });
          setIsLabelModalOpen(true);
        }
        setPage(1);
        loadProducts();
      }
      setIsModalOpen(false);
    } catch (error: any) {
      console.error("Erreur save:", error);
      const msg = error?.response?.data?.message;
      showToast(
        Array.isArray(msg)
          ? msg.join(", ")
          : msg || "Erreur lors de l'enregistrement",
        "error"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const generateBarcode = async () => {
    const targetShopId = formData.shopId || (shops.length > 0 ? shops[0].id : "");
    if (!targetShopId) {
      showToast("Veuillez d'abord sélectionner une boutique", "info");
      return;
    }
    setIsGeneratingBarcode(true);
    try {
      const generated = await ProductService.generateBarcode(targetShopId);
      if (generated) {
        setFormData((prev) => ({ ...prev, barcode: generated }));
        setHasGeneratedCode(true);
        showToast(`Code-barres GS1 généré : ${generated}`, "success");
      } else {
        throw new Error("Code-barres vide");
      }
    } catch {
      const randomDigits = Math.floor(Math.random() * 1000000000000)
        .toString()
        .padStart(12, "0");
      const fallbackCode = `200${randomDigits.slice(3)}`;
      setFormData((prev) => ({ ...prev, barcode: fallbackCode }));
      setHasGeneratedCode(true);
      showToast("Code-barres interne généré", "info");
    } finally {
      setIsGeneratingBarcode(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedProduct) return;
    try {
      await ProductService.delete(selectedProduct.id);
      setProducts((prev) => prev.filter((p) => p.id !== selectedProduct.id));
      setTotalProducts((prev) => Math.max(0, prev - 1));
      showToast(
        selectedProduct.stockQty === 0
          ? `Ligne "${selectedProduct.name}" archivée`
          : `Produit "${selectedProduct.name}" désactivé du catalogue`,
        "success"
      );
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("catalog-updated", {
            detail: { productId: selectedProduct.id, action: "deleted" },
          })
        );
      }
      setIsConfirmOpen(false);
    } catch {
      showToast("Erreur lors de la suppression / désactivation", "error");
    }
  };

  // ── Lots / Arrivages ──────────────────────────────────────────────────
  const openBatchModal = async (product: Product) => {
    setProductForDetail(product);
    setIsBatchModalOpen(true);
    setLoadingDetail(true);
    setBatchForm({
      batchNumber: "",
      quantity: 0,
      buyingPrice: product.buyingPrice,
      expiresAt: "",
      receivedAt: "",
    });
    try {
      const data = await ProductBatchService.getByProduct(product.id);
      setBatches(Array.isArray(data) ? data : []);
    } catch {
      setBatches([]);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForDetail || !batchForm.batchNumber || !batchForm.quantity) {
      showToast("Numéro de lot et quantité obligatoires", "error");
      return;
    }
    setSubmittingBatch(true);
    try {
      const dto: CreateProductBatchDto = {
        productId: productForDetail.id,
        batchNumber: batchForm.batchNumber!,
        quantity: Number(batchForm.quantity),
        buyingPrice: Number(batchForm.buyingPrice ?? 0),
        expiresAt: batchForm.expiresAt || undefined,
        receivedAt: batchForm.receivedAt || undefined,
      };
      const created = await ProductBatchService.create(dto);
      setBatches((prev) => [created, ...prev]);
      setBatchForm({
        batchNumber: "",
        quantity: 0,
        buyingPrice: productForDetail.buyingPrice,
        expiresAt: "",
        receivedAt: "",
      });
      showToast("Lot enregistré avec succès", "success");
      loadProducts();
    } catch {
      showToast("Erreur lors de l'enregistrement du lot", "error");
    } finally {
      setSubmittingBatch(false);
    }
  };

  // ── Composition Kit ────────────────────────────────────────────────────
  const openKitModal = async (product: Product) => {
    setProductForDetail(product);
    setIsKitModalOpen(true);
    setLoadingDetail(true);
    setComponentForm({ componentId: "", quantity: 1 });
    loadShopProductsForPack(product.shopId);
    try {
      const data = await ProductComponentApiService.getKitComposition(product.id);
      setKitComponents(Array.isArray(data) ? data : []);
    } catch {
      setKitComponents([]);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleAddComponent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForDetail || !componentForm.componentId || !componentForm.quantity) {
      showToast("Produit composant et quantité obligatoires", "error");
      return;
    }
    setSubmittingComponent(true);
    try {
      const created = await ProductComponentApiService.addComponent({
        composedId: productForDetail.id,
        componentId: componentForm.componentId,
        quantity: Number(componentForm.quantity),
      });
      setKitComponents((prev) => [...prev, created]);
      setComponentForm({ componentId: "", quantity: 1 });
      showToast("Composant ajouté au pack", "success");
      loadProducts();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      showToast(
        Array.isArray(msg) ? msg.join(", ") : msg || "Erreur lors de l'ajout du composant",
        "error"
      );
    } finally {
      setSubmittingComponent(false);
    }
  };

  const handleDeleteComponent = async (id: string) => {
    try {
      await ProductComponentApiService.removeComponent(id);
      setKitComponents((prev) => prev.filter((c) => c.id !== id));
      showToast("Composant retiré du pack", "success");
      loadProducts();
    } catch {
      showToast("Erreur lors de la suppression du composant", "error");
    }
  };

  function formatDate(dateStr?: string | null) {
    if (!dateStr) return "—";
    try {
      return format(parseISO(dateStr), "dd MMM yyyy", { locale: fr });
    } catch {
      return dateStr;
    }
  }

  const formatPrice = (amount?: number) => {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "XOF",
      minimumFractionDigits: 0,
    }).format(Number(amount || 0));
  };

  const renderPageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisiblePages = 5;

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      const start = Math.max(2, page - 1);
      const end = Math.min(totalPages - 1, page + 1);
      if (start > 2) pages.push("...");
      for (let i = start; i <= end; i++) pages.push(i);
      if (end < totalPages - 1) pages.push("...");
      pages.push(totalPages);
    }

    return pages.map((p, idx) => {
      if (p === "...") {
        return (
          <span key={`dots-${idx}`} className="px-1.5 text-xs font-bold text-zinc-400">
            ...
          </span>
        );
      }
      const isCurrent = p === page;
      return (
        <button
          key={`page-${p}`}
          type="button"
          onClick={() => setPage(p as number)}
          className={`h-9 min-w-[36px] px-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
            isCurrent
              ? "bg-primary text-white shadow-sm shadow-primary/30"
              : "border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
          }`}
        >
          {p}
        </button>
      );
    });
  };

  // ── Colonnes Tableau Desktop enrichies ─────────────────────────────────
  const columns: any[] = [
    {
      header: "Produit & Identifiants",
      accessor: (item: Product) => {
        const pack = isPackProduct(item);
        const compLabel = formatPackComposition(item.components);
        return (
          <div className="flex items-start gap-3 min-w-[230px]">
            <button
              type="button"
              onClick={() => setViewProduct(item)}
              className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-transform hover:scale-105 cursor-pointer ${
                pack
                  ? "bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                  : "bg-zinc-100 dark:bg-zinc-800 text-primary"
              }`}
              title="Voir la fiche complète"
            >
              {pack ? <Boxes className="h-5 w-5" /> : <Package className="h-5 w-5" />}
            </button>
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setViewProduct(item)}
                  className="font-black text-sm text-zinc-900 dark:text-zinc-50 hover:text-primary text-left leading-snug cursor-pointer"
                >
                  {item.name}
                </button>
                {pack && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    PACK
                  </span>
                )}
              </div>

              {pack && compLabel && (
                <span className="text-[11px] text-primary dark:text-blue-300 font-semibold">
                  {compLabel}
                </span>
              )}

              <div className="flex items-center gap-2 flex-wrap text-[11px] text-zinc-500">
                <span className="inline-flex items-center gap-1 font-semibold text-zinc-600 dark:text-zinc-300">
                  <Tag className="h-3 w-3 text-zinc-400" />
                  {getCategoryName(item)}
                </span>
                {item.barcode && (
                  <button
                    type="button"
                    onClick={() => copyToClipboard(item.barcode!)}
                    className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                    title="Cliquer pour copier le code-barres"
                  >
                    <Barcode className="h-3 w-3" />
                    {item.barcode}
                    {copiedCode === item.barcode ? (
                      <Check className="h-2.5 w-2.5 text-emerald-500" />
                    ) : null}
                  </button>
                )}
                {item.sku && (
                  <span className="font-mono text-[10px] text-zinc-400">
                    SKU: {item.sku}
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      header: "Boutique",
      accessor: (item: Product) => (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/60 dark:border-zinc-700/60">
          <Building2 className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
            {getShopName(item)}
          </span>
        </div>
      ),
    },
    {
      header: "Tarifs & Marge",
      accessor: (item: Product) => {
        const m = getMarginInfo(item.buyingPrice, item.sellingPrice);
        return (
          <div className="flex flex-col gap-0.5 whitespace-nowrap">
            <span className="text-sm font-black text-zinc-900 dark:text-zinc-50">
              {formatPrice(item.sellingPrice)}
            </span>
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-zinc-500 font-medium">
                Achat: {formatPrice(item.buyingPrice)}
              </span>
              {m.valid && (
                <span
                  className={`px-1.5 py-0.2 rounded font-black text-[10px] ${
                    m.diff >= 0
                      ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400"
                      : "bg-red-50 dark:bg-red-950/50 text-secondary"
                  }`}
                >
                  {m.diff >= 0 ? `+${m.pct}%` : `${m.pct}%`}
                </span>
              )}
            </div>
            {item.wholeSalePrice && item.wholeSalePrice > 0 ? (
              <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                Gros : {formatPrice(item.wholeSalePrice)}
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      header: "Stock & Seuil",
      accessor: (item: Product) => {
        const pack = isPackProduct(item);
        const tooltip = pack ? formatPackStockTooltip(item.components) : undefined;
        const isOut = item.stockQty <= 0;
        const isLow = item.stockQty > 0 && item.stockQty <= item.minStockQty;
        return (
          <div className="flex flex-col gap-0.5 whitespace-nowrap" title={tooltip}>
            <div className="flex items-center gap-1.5">
              <span
                className={`text-sm font-black ${
                  isOut
                    ? "text-secondary"
                    : isLow
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {pack
                  ? `${item.stockQty} pack${item.stockQty > 1 ? "s" : ""}`
                  : `${item.stockQty} ${getUnitLabel(item)}`}
              </span>
              {(isOut || isLow) && (
                <AlertTriangle
                  className={`h-3.5 w-3.5 ${
                    isOut ? "text-secondary" : "text-amber-500"
                  }`}
                />
              )}
            </div>
            <span className="text-[10px] font-semibold text-zinc-400">
              {isOut
                ? "Rupture de stock"
                : pack
                ? "Calculé auto."
                : `Seuil min : ${item.minStockQty}`}
            </span>
          </div>
        );
      },
    },
    {
      header: "DLC & Statut",
      accessor: (item: Product) => {
        const exp = getExpiryInfo(item.expiryDate);
        return (
          <div className="flex flex-col items-start gap-1">
            <Badge variant={item.isActive ? "success" : "outline"}>
              {item.isActive ? "Actif" : "Archivé"}
            </Badge>
            {exp ? (
              exp.diffDays < 0 ? (
                <Badge variant="danger" className="text-[10px] whitespace-nowrap">
                  Périmé ({Math.abs(exp.diffDays)}j)
                </Badge>
              ) : exp.diffDays <= 30 ? (
                <Badge variant="warning" className="text-[10px] whitespace-nowrap">
                  DLC {exp.diffDays}j
                </Badge>
              ) : (
                <span className="text-[10px] font-semibold text-zinc-500 whitespace-nowrap">
                  DLC: {exp.formatted}
                </span>
              )
            ) : null}
          </div>
        );
      },
    },
    {
      header: "Actions",
      accessor: (item: Product) => (
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => setViewProduct(item)}
            title="Fiche complète 360°"
            className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-primary transition-colors cursor-pointer"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleOpenModal(item)}
            title="Modifier le produit"
            className="p-2 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg text-zinc-600 dark:text-zinc-300 hover:text-primary transition-colors cursor-pointer"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          {!isPackProduct(item) ? (
            <button
              type="button"
              onClick={() => setQuickPackProduct(item)}
              title="Créer un pack à partir de ce produit"
              className="p-2 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg text-primary dark:text-blue-300 transition-colors cursor-pointer"
            >
              <Boxes className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openKitModal(item)}
              title="Gérer la composition du pack"
              className="p-2 hover:bg-violet-50 dark:hover:bg-violet-950/30 rounded-lg text-violet-600 dark:text-violet-400 transition-colors cursor-pointer"
            >
              <Layers className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => openBatchModal(item)}
            title="Lots & arrivages"
            className="p-2 hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded-lg text-amber-600 dark:text-amber-400 transition-colors cursor-pointer"
          >
            <Archive className="h-4 w-4" />
          </button>
          {item.barcode && (
            <button
              type="button"
              onClick={() => {
                setLabelProduct(item);
                setIsLabelModalOpen(true);
              }}
              title="Imprimer l'étiquette code-barres"
              className="p-2 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded-lg text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer"
            >
              <Printer className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setSelectedProduct(item);
              setIsConfirmOpen(true);
            }}
            title="Désactiver / Archiver"
            className="p-2 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg text-secondary transition-colors cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <AppLayout
      title="Catalogue & Inventaire"
      subtitle="Pilotez vos fiches produits, tarifs, marges, packs et étiquettes"
    >
      <div className="flex flex-col gap-4 sm:gap-5 max-w-7xl mx-auto pb-24 md:pb-12">
        {/* ── 1. BANDEAU KPI (2 colonnes sur mobile, 4 sur desktop) ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setQuickFilter("ALL")}
            className={`text-left p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer ${
              quickFilter === "ALL"
                ? "bg-blue-50/70 dark:bg-blue-950/30 border-primary/40 shadow-sm"
                : "bg-white dark:bg-zinc-900 border-zinc-200/70 dark:border-zinc-800 hover:border-primary/30"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                Total Catalogue
              </span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 flex items-center justify-center shrink-0">
                <Package className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-black text-foreground mt-1">
              {totalProducts}
            </p>
            <p className="text-[11px] text-zinc-400 font-medium truncate">
              {filterShop
                ? shops.find((s) => s.id === filterShop)?.name
                : "Toutes les boutiques"}
            </p>
          </button>

          <div className="p-3.5 sm:p-4 rounded-2xl border border-zinc-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                Valeur Vente (page)
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <p className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1 truncate">
              {formatPrice(stats.pageStockValue)}
            </p>
            <p className="text-[11px] text-zinc-400 font-medium">
              Sur les {products.length} articles affichés
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setQuickFilter((prev) => (prev === "LOW_STOCK" ? "ALL" : "LOW_STOCK"))
            }
            className={`text-left p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer ${
              quickFilter === "LOW_STOCK"
                ? "bg-red-50/80 dark:bg-red-950/30 border-secondary/50 shadow-sm"
                : "bg-white dark:bg-zinc-900 border-zinc-200/70 dark:border-zinc-800 hover:border-secondary/30"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                Stock Bas / Rupture
              </span>
              <div className="w-8 h-8 rounded-xl bg-red-50 dark:bg-red-950 text-secondary flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-black text-secondary mt-1">
              {stats.lowStockCount}
            </p>
            <p className="text-[11px] text-zinc-400 font-medium truncate">
              Dont {stats.outOfStockCount} en rupture · Filtrer
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              setQuickFilter((prev) => (prev === "PACKS" ? "ALL" : "PACKS"))
            }
            className={`text-left p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer ${
              quickFilter === "PACKS"
                ? "bg-blue-50/80 dark:bg-blue-950/40 border-primary/50 shadow-sm"
                : "bg-white dark:bg-zinc-900 border-zinc-200/70 dark:border-zinc-800 hover:border-primary/30"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                Packs &amp; Kits
              </span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 flex items-center justify-center shrink-0">
                <Boxes className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-black text-primary dark:text-blue-300 mt-1">
              {stats.packsCount}
            </p>
            <p className="text-[11px] text-zinc-400 font-medium truncate">
              Stock lié auto · Filtrer
            </p>
          </button>
        </div>

        {/* ── 2. RECHERCHE, SCANNER & FILTRES ERGONOMIQUES ── */}
        <Card className="p-3.5 sm:p-4 border border-zinc-200/70 dark:border-zinc-800 shadow-sm flex flex-col gap-3">
          {/* Ligne supérieure : Recherche + Scan Caméra + Bouton Nouveau */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 flex items-center">
              <Search className="absolute left-3.5 text-zinc-400 h-4 w-4 pointer-events-none" />
              <input
                type="text"
                placeholder="Rechercher par nom, code-barres, SKU..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-11 pl-10 pr-24 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700 rounded-xl text-sm font-semibold outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
              />
              <div className="absolute right-2 flex items-center gap-1">
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-foreground hover:bg-zinc-200/60 dark:hover:bg-zinc-700 cursor-pointer"
                    title="Effacer la recherche"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setScannerTarget("search")}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 text-xs font-bold hover:bg-blue-100 dark:hover:bg-blue-900 transition-colors cursor-pointer"
                  title="Scanner un code-barres pour trouver le produit"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span className="hidden xs:inline">Scan</span>
                </button>
              </div>
            </div>

            <Button
              onClick={() => handleOpenModal()}
              variant="primary"
              className="h-11 px-5 text-sm font-black w-full sm:w-auto shrink-0 shadow-sm"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Nouveau Produit
            </Button>
          </div>

          {/* Ligne des sélecteurs de filtre */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={filterShop}
              onChange={(e) => setFilterShop(e.target.value)}
              className="w-full h-10 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700 rounded-xl px-3 text-xs sm:text-sm font-semibold outline-none focus:border-primary cursor-pointer"
            >
              <option value="">Toutes les boutiques ({shops.length})</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full h-10 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700 rounded-xl px-3 text-xs sm:text-sm font-semibold outline-none focus:border-primary cursor-pointer"
            >
              <option value="">Toutes les catégories ({categories.length})</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="w-full h-10 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700 rounded-xl px-3 text-xs sm:text-sm font-semibold outline-none focus:border-primary cursor-pointer"
            >
              <option value="ALL">Tous les statuts</option>
              <option value="ACTIVE">Actifs uniquement</option>
              <option value="INACTIVE">Archivés / Désactivés</option>
            </select>
          </div>

          {/* Barre inférieure : Puces rapides + Exports */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "ALL", label: "Tous" },
                  { id: "LOW_STOCK", label: `Critiques (${stats.lowStockCount})` },
                  { id: "PACKS", label: `Packs (${stats.packsCount})` },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setQuickFilter(chip.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    quickFilter === chip.id
                      ? "bg-primary text-white"
                      : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 mr-1">
                Export :
              </span>
              <ExportButton
                endpoint="/reports/stock/export"
                params={{
                  shopId: filterShop,
                  categoryId: filterCategory || undefined,
                  stockFilter: "all",
                }}
                label="Complet"
                alignRight={false}
              />
              <ExportButton
                endpoint="/reports/stock/export"
                params={{
                  shopId: filterShop,
                  categoryId: filterCategory || undefined,
                  stockFilter: "low",
                }}
                label="Stock bas"
                alignRight={false}
              />
              <ExportButton
                endpoint="/reports/stock/export"
                params={{
                  shopId: filterShop,
                  categoryId: filterCategory || undefined,
                  stockFilter: "out",
                }}
                label="Ruptures"
                alignRight={false}
              />
            </div>
          </div>
        </Card>

        {/* ── 3. VUE DESKTOP (lg+) : TABLEAU RICHE ── */}
        <div className="hidden lg:block">
          <Card className="p-0 overflow-hidden border border-zinc-200/70 dark:border-zinc-800 shadow-sm">
            <DataTable
              columns={columns}
              data={displayedProducts}
              isLoading={loading}
            />
          </Card>
        </div>

        {/* ── 4. VUE MOBILE & TABLETTE (< lg) : CARTES PRO COMPLÈTES ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:hidden gap-3">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-48 rounded-2xl bg-zinc-100 dark:bg-zinc-800/50 animate-pulse"
              />
            ))
          ) : displayedProducts.length === 0 ? (
            <div className="md:col-span-2 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-10 text-center space-y-2">
              <Package className="w-10 h-10 text-zinc-300 dark:text-zinc-600 mx-auto" />
              <p className="text-sm font-bold text-foreground">
                Aucun produit ne correspond à vos critères
              </p>
              <p className="text-xs text-zinc-500">
                Modifiez vos filtres ou ajoutez une nouvelle référence au catalogue.
              </p>
            </div>
          ) : (
            displayedProducts.map((item) => {
              const pack = isPackProduct(item);
              const compLabel = formatPackComposition(item.components);
              const margin = getMarginInfo(item.buyingPrice, item.sellingPrice);
              const exp = getExpiryInfo(item.expiryDate);
              const isOut = item.stockQty <= 0;
              const isLow = item.stockQty > 0 && item.stockQty <= item.minStockQty;

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl bg-white dark:bg-zinc-900 border shadow-sm overflow-hidden flex flex-col justify-between transition-all ${
                    !item.isActive
                      ? "opacity-75 border-zinc-200 dark:border-zinc-800"
                      : isOut
                      ? "border-red-200 dark:border-red-900/60"
                      : pack
                      ? "border-blue-200/80 dark:border-blue-900/60"
                      : "border-zinc-200/80 dark:border-zinc-800"
                  }`}
                >
                  <div className="p-3.5 sm:p-4 space-y-3">
                    {/* En-tête Carte : Icône + Nom complet + Statuts + Boutique/Catégorie */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div
                        className="flex items-start gap-3 min-w-0 flex-1 cursor-pointer"
                        onClick={() => setViewProduct(item)}
                      >
                        <div
                          className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${
                            pack
                              ? "bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                              : "bg-zinc-100 dark:bg-zinc-800 text-primary"
                          }`}
                        >
                          {pack ? (
                            <Boxes className="h-5 w-5" />
                          ) : (
                            <Package className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="font-black text-sm text-zinc-900 dark:text-zinc-50 leading-snug line-clamp-2">
                              {item.name}
                            </h4>
                            {pack && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                PACK
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap mt-1 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                            <span className="inline-flex items-center gap-1 text-primary dark:text-blue-300">
                              <Building2 className="h-3 w-3" />
                              {getShopName(item)}
                            </span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1">
                              <Tag className="h-3 w-3" />
                              {getCategoryName(item)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            item.isActive
                              ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                              : "bg-zinc-100 dark:bg-zinc-800 text-zinc-500"
                          }`}
                        >
                          {item.isActive ? "Actif" : "Archivé"}
                        </span>
                        {exp && exp.diffDays <= 30 && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                              exp.diffDays < 0
                                ? "bg-red-50 dark:bg-red-950 text-secondary"
                                : "bg-amber-50 dark:bg-amber-950 text-amber-600"
                            }`}
                          >
                            {exp.diffDays < 0
                              ? `Périmé (${Math.abs(exp.diffDays)}j)`
                              : `DLC ${exp.diffDays}j`}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Bandeau Composition Pack */}
                    {pack && compLabel && (
                      <div className="px-2.5 py-1.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900 text-xs font-semibold text-primary dark:text-blue-300 flex items-center gap-1.5">
                        <Boxes className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{compLabel}</span>
                      </div>
                    )}

                    {/* Identifiants : Code-barres + SKU + Unité + DLC saine */}
                    <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                      {item.barcode ? (
                        <button
                          type="button"
                          onClick={() => copyToClipboard(item.barcode!)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono"
                        >
                          <Barcode className="h-3 w-3 text-zinc-400" />
                          {item.barcode}
                          {copiedCode === item.barcode ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-2.5 w-2.5 opacity-50" />
                          )}
                        </button>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-400 italic">
                          Sans code-barres
                        </span>
                      )}

                      {item.sku && (
                        <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-mono">
                          SKU: {item.sku}
                        </span>
                      )}

                      <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-semibold">
                        Unité: {getUnitLabel(item, false)}
                      </span>

                      {exp && exp.diffDays > 30 && (
                        <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-500">
                          DLC: {exp.formatted}
                        </span>
                      )}
                    </div>

                    {/* Grille 3 colonnes : Prix Achat | Prix Vente & Marge | Stock & Seuil */}
                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800">
                      <div>
                        <span className="block text-[10px] font-bold uppercase text-zinc-400">
                          Prix Achat
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-zinc-700 dark:text-zinc-200">
                          {formatPrice(item.buyingPrice)}
                        </span>
                      </div>

                      <div>
                        <span className="block text-[10px] font-bold uppercase text-zinc-400">
                          Prix Vente
                        </span>
                        <span className="text-xs sm:text-sm font-black text-primary dark:text-blue-300 block">
                          {formatPrice(item.sellingPrice)}
                        </span>
                        {margin.valid && (
                          <span
                            className={`text-[10px] font-black ${
                              margin.diff >= 0 ? "text-emerald-600" : "text-secondary"
                            }`}
                          >
                            Marge {margin.diff >= 0 ? `+${margin.pct}%` : `${margin.pct}%`}
                          </span>
                        )}
                      </div>

                      <div
                        title={
                          pack ? formatPackStockTooltip(item.components) : undefined
                        }
                      >
                        <span className="block text-[10px] font-bold uppercase text-zinc-400">
                          {pack ? "Packs dispo" : "En Stock"}
                        </span>
                        <span
                          className={`text-xs sm:text-sm font-black flex items-center gap-1 ${
                            isOut
                              ? "text-secondary"
                              : isLow
                              ? "text-amber-600"
                              : "text-emerald-600"
                          }`}
                        >
                          {pack
                            ? `${item.stockQty} pack${item.stockQty > 1 ? "s" : ""}`
                            : `${item.stockQty} ${getUnitLabel(item)}`}
                          {(isOut || isLow) && <AlertTriangle className="h-3 w-3 shrink-0" />}
                        </span>
                        <span className="text-[10px] text-zinc-400 font-medium block">
                          {isOut
                            ? "Rupture"
                            : pack
                            ? "Stock lié"
                            : `Seuil: ${item.minStockQty}`}
                        </span>
                      </div>
                    </div>

                    {item.wholeSalePrice && item.wholeSalePrice > 0 ? (
                      <div className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-zinc-50/70 dark:bg-zinc-800/30 text-zinc-600 dark:text-zinc-300">
                        <span className="font-medium">Tarif de gros :</span>
                        <span className="font-black text-foreground">
                          {formatPrice(item.wholeSalePrice)}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  {/* Barre d'actions tactile en pied de carte */}
                  <div className="px-3 py-2.5 bg-zinc-50/80 dark:bg-zinc-800/40 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewProduct(item)}
                        className="h-9 px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-bold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 hover:border-primary cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5 text-primary" />
                        Fiche
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenModal(item)}
                        className="h-9 px-3 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-primary/90 cursor-pointer"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        Modifier
                      </button>

                      {!pack ? (
                        <button
                          type="button"
                          onClick={() => setQuickPackProduct(item)}
                          className="h-9 px-2.5 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          title="Créer un pack"
                        >
                          <Boxes className="h-3.5 w-3.5" />
                          + Pack
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openKitModal(item)}
                          className="h-9 px-2.5 rounded-xl bg-violet-50 dark:bg-violet-950 text-violet-700 dark:text-violet-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Layers className="h-3.5 w-3.5" />
                          Kit
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openBatchModal(item)}
                        className="h-9 w-9 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-amber-600 flex items-center justify-center cursor-pointer"
                        title="Lots / Arrivages"
                      >
                        <Archive className="h-4 w-4" />
                      </button>

                      {item.barcode && (
                        <button
                          type="button"
                          onClick={() => {
                            setLabelProduct(item);
                            setIsLabelModalOpen(true);
                          }}
                          className="h-9 w-9 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-emerald-600 flex items-center justify-center cursor-pointer"
                          title="Imprimer l'étiquette"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProduct(item);
                          setIsConfirmOpen(true);
                        }}
                        className="h-9 w-9 rounded-xl border border-red-200/70 dark:border-red-900/50 bg-red-50/60 dark:bg-red-950/30 text-secondary flex items-center justify-center cursor-pointer"
                        title="Désactiver / Archiver"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* ── 5. PAGINATION RESPONSIVE ── */}
        {!loading && products.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 rounded-2xl p-3.5 sm:p-4 shadow-sm">
            <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-500">
              <span>Affichage</span>
              <span className="text-foreground font-black">
                {Math.min((page - 1) * limit + 1, totalProducts)}–
                {Math.min(page * limit, totalProducts)}
              </span>
              <span>sur</span>
              <span className="text-primary font-black">{totalProducts}</span>
              <span>produits</span>
            </div>

            <div className="flex items-center gap-3 flex-wrap justify-center">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-zinc-400">Par page :</span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  className="h-9 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2.5 text-xs font-bold outline-none cursor-pointer focus:border-primary"
                >
                  <option value="10">10</option>
                  <option value="20">20</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </select>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                  disabled={page === 1}
                  className="h-9 w-9 flex items-center justify-center border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {renderPageNumbers()}

                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.min(prev + 1, totalPages))}
                  disabled={page === totalPages}
                  className="h-9 w-9 flex items-center justify-center border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          MODALE 1 : FICHE PRODUIT COMPLÈTE 360° (Consultation claire mobile/PC)
      ══════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={!!viewProduct}
        onClose={() => setViewProduct(null)}
        title={viewProduct?.name || "Fiche Produit"}
        subtitle={
          viewProduct
            ? `${getShopName(viewProduct)} • ${getCategoryName(viewProduct)}`
            : undefined
        }
        size="lg"
      >
        {viewProduct && (() => {
          const pack = isPackProduct(viewProduct);
          const margin = getMarginInfo(viewProduct.buyingPrice, viewProduct.sellingPrice);
          const exp = getExpiryInfo(viewProduct.expiryDate);

          return (
            <div className="space-y-4">
              {/* Badges d'état */}
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={viewProduct.isActive ? "success" : "outline"}>
                  {viewProduct.isActive ? "En vente (Actif)" : "Archivé / Désactivé"}
                </Badge>
                {pack && (
                  <span className="px-2.5 py-1 rounded-full text-xs font-black bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    PACK / KIT COMPOSÉ
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 inline-flex items-center gap-1">
                  <Scale className="h-3.5 w-3.5" />
                  Unité : {getUnitLabel(viewProduct, false)}
                </span>
              </div>

              {/* Cartes financières & stock */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/60 dark:border-zinc-700/60">
                  <span className="text-[11px] font-semibold text-zinc-500 block">
                    Prix d&apos;achat
                  </span>
                  <span className="text-base font-black text-foreground">
                    {formatPrice(viewProduct.buyingPrice)}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900">
                  <span className="text-[11px] font-semibold text-primary dark:text-blue-300 block">
                    Prix de vente
                  </span>
                  <span className="text-base font-black text-primary dark:text-blue-300">
                    {formatPrice(viewProduct.sellingPrice)}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/60 dark:border-zinc-700/60">
                  <span className="text-[11px] font-semibold text-zinc-500 block">
                    Marge unitaire
                  </span>
                  <span
                    className={`text-base font-black ${
                      margin.diff >= 0 ? "text-emerald-600" : "text-secondary"
                    }`}
                  >
                    {margin.diff >= 0 ? "+" : ""}
                    {formatPrice(margin.diff)}
                  </span>
                  {margin.valid && (
                    <span className="block text-[10px] font-bold text-emerald-600">
                      Soit {margin.pct}%
                    </span>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/60 dark:border-zinc-700/60">
                  <span className="text-[11px] font-semibold text-zinc-500 block">
                    Stock disponible
                  </span>
                  <span
                    className={`text-base font-black ${
                      viewProduct.stockQty <= viewProduct.minStockQty
                        ? "text-secondary"
                        : "text-emerald-600"
                    }`}
                  >
                    {pack
                      ? `${viewProduct.stockQty} pack(s)`
                      : `${viewProduct.stockQty} ${getUnitLabel(viewProduct)}`}
                  </span>
                  <span className="block text-[10px] font-semibold text-zinc-400">
                    Seuil alerte : {viewProduct.minStockQty}
                  </span>
                </div>
              </div>

              {/* Détails techniques complets */}
              <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800 text-xs sm:text-sm">
                <div className="p-3 flex items-center justify-between gap-3">
                  <span className="text-zinc-500 font-medium">Code-barres / EAN</span>
                  {viewProduct.barcode ? (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(viewProduct.barcode!)}
                      className="inline-flex items-center gap-1.5 font-mono font-bold text-foreground bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1 rounded-lg cursor-pointer"
                    >
                      {viewProduct.barcode}
                      <Copy className="h-3.5 w-3.5 text-primary" />
                    </button>
                  ) : (
                    <span className="text-zinc-400 italic">Non défini</span>
                  )}
                </div>

                <div className="p-3 flex items-center justify-between gap-3">
                  <span className="text-zinc-500 font-medium">Référence SKU</span>
                  <span className="font-mono font-bold text-foreground">
                    {viewProduct.sku || "Non défini"}
                  </span>
                </div>

                <div className="p-3 flex items-center justify-between gap-3">
                  <span className="text-zinc-500 font-medium">Prix de gros</span>
                  <span className="font-bold text-foreground">
                    {viewProduct.wholeSalePrice && viewProduct.wholeSalePrice > 0
                      ? formatPrice(viewProduct.wholeSalePrice)
                      : "Identique au prix détail"}
                  </span>
                </div>

                <div className="p-3 flex items-center justify-between gap-3">
                  <span className="text-zinc-500 font-medium">Boutique</span>
                  <span className="font-bold text-foreground">
                    {getShopName(viewProduct)}
                  </span>
                </div>

                <div className="p-3 flex items-center justify-between gap-3">
                  <span className="text-zinc-500 font-medium">Catégorie</span>
                  <span className="font-bold text-foreground">
                    {getCategoryName(viewProduct)}
                  </span>
                </div>

                <div className="p-3 flex items-center justify-between gap-3">
                  <span className="text-zinc-500 font-medium">
                    Date de péremption (DLC)
                  </span>
                  <span className="font-bold text-foreground">
                    {exp ? `${exp.formatted} (${exp.diffDays}j)` : "Aucune DLC"}
                  </span>
                </div>

                <div className="p-3 flex items-center justify-between gap-3">
                  <span className="text-zinc-500 font-medium">Dernière mise à jour</span>
                  <span className="font-semibold text-zinc-600 dark:text-zinc-300">
                    {formatDate(viewProduct.updatedAt || viewProduct.createdAt)}
                  </span>
                </div>
              </div>

              {/* Composition si Pack */}
              {pack && viewProduct.components && viewProduct.components.length > 0 && (
                <div className="rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 p-3.5 space-y-2">
                  <p className="text-xs font-black uppercase tracking-wider text-primary dark:text-blue-300 flex items-center gap-1.5">
                    <Boxes className="h-4 w-4" /> Composition du Pack
                  </p>
                  {viewProduct.components.map((c) => (
                    <div
                      key={c.componentId}
                      className="flex items-center justify-between text-xs bg-white dark:bg-zinc-900 px-3 py-2 rounded-xl border border-blue-100 dark:border-blue-900"
                    >
                      <span className="font-bold text-foreground">
                        {c.quantity} × {c.componentName}
                      </span>
                      <span className="text-zinc-500 font-semibold">
                        Stock unité : {c.componentStockQty}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Description */}
              {viewProduct.description && (
                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/50 p-3.5 text-xs text-zinc-600 dark:text-zinc-300 space-y-1">
                  <span className="font-black uppercase text-[10px] text-zinc-400 flex items-center gap-1">
                    <FileText className="h-3 w-3" /> Description / Notes
                  </span>
                  <p className="leading-relaxed">{viewProduct.description}</p>
                </div>
              )}

              {/* Actions rapides depuis la fiche */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                {viewProduct.barcode && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 text-xs"
                    onClick={() => {
                      const p = viewProduct;
                      setViewProduct(null);
                      setLabelProduct(p);
                      setIsLabelModalOpen(true);
                    }}
                  >
                    <Printer className="h-4 w-4 mr-1.5" />
                    Étiquette
                  </Button>
                )}
                {!pack && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 text-xs"
                    onClick={() => {
                      const p = viewProduct;
                      setViewProduct(null);
                      setQuickPackProduct(p);
                    }}
                  >
                    <Boxes className="h-4 w-4 mr-1.5 text-primary" />
                    Créer un Pack
                  </Button>
                )}
                <Button
                  type="button"
                  variant="primary"
                  className="h-10 text-xs"
                  onClick={() => {
                    const p = viewProduct;
                    setViewProduct(null);
                    handleOpenModal(p);
                  }}
                >
                  <Edit2 className="h-4 w-4 mr-1.5" />
                  Modifier cette fiche
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* ══════════════════════════════════════════════════════════════════════
          MODALE 2 : CRÉATION / ÉDITION DE PRODUIT (Spacieuse sur Mobile & PC)
      ══════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={selectedProduct ? "Modifier la fiche produit" : "Nouveau produit catalogue"}
        subtitle="Renseignez les identifiants, tarifs et règles de stock"
        size="xl"
      >
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6"
        >
          {/* COLONNE GAUCHE : Identité & Classification */}
          <div className="flex flex-col gap-4">
            <h4 className="text-xs font-black text-primary uppercase tracking-wider flex items-center gap-2 pb-1 border-b border-zinc-100 dark:border-zinc-800">
              <Package className="h-4 w-4" /> 1. Identité &amp; Classification
            </h4>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Désignation du produit <span className="text-secondary">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Bidon d'eau Céleste 5L..."
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full h-11 px-3.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-semibold outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
              />
            </div>

            {/* Code-barres avec Scanner & Générateur */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between flex-wrap gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Code-barres / EAN <span className="text-secondary">*</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setScannerTarget("form")}
                    className="inline-flex items-center gap-1 text-xs font-bold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5 text-primary" />
                    Scanner
                  </button>
                  <button
                    type="button"
                    onClick={generateBarcode}
                    disabled={isGeneratingBarcode}
                    className="inline-flex items-center gap-1 text-xs font-bold text-primary dark:text-blue-300 bg-blue-50 dark:bg-blue-950 hover:bg-blue-100 dark:hover:bg-blue-900 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        isGeneratingBarcode ? "animate-spin" : ""
                      }`}
                    />
                    Générer GS1
                  </button>
                </div>
              </div>
              <div className="relative">
                <Barcode className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Scannez ou générez un code-barres..."
                  value={formData.barcode}
                  onChange={(e) =>
                    setFormData({ ...formData, barcode: e.target.value })
                  }
                  className="w-full h-11 pl-10 pr-3.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-mono font-semibold outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
                />
              </div>

              {(formData.barcode?.startsWith("200") || hasGeneratedCode) && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs mt-1">
                  <Info className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold leading-relaxed">
                      Code interne détecté : pensez à imprimer l&apos;étiquette pour scanner ce produit en caisse.
                    </p>
                    {formData.barcode && (
                      <button
                        type="button"
                        onClick={() => {
                          setLabelProduct({
                            name: formData.name || "Nouveau produit",
                            barcode: formData.barcode,
                            sellingPrice: Number(formData.sellingPrice || 0),
                            sku: formData.sku,
                            shopId: formData.shopId,
                          });
                          setIsLabelModalOpen(true);
                        }}
                        className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-200/70 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 font-bold text-xs hover:bg-amber-300/70 transition-colors cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Aperçu &amp; impression étiquette
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Référence SKU */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Référence interne (SKU)
                </label>
                <button
                  type="button"
                  onClick={generateSku}
                  className="text-xs font-bold text-primary dark:text-blue-300 hover:underline cursor-pointer"
                >
                  Auto-générer SKU
                </button>
              </div>
              <input
                type="text"
                placeholder="Ex: EAU-5001 (optionnel si code-barres fourni)"
                value={formData.sku || ""}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                className="w-full h-11 px-3.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-mono font-semibold outline-none focus:border-primary transition-all"
              />
            </div>

            {/* Boutique & Catégorie */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Boutique <span className="text-secondary">*</span>
                </label>
                <select
                  required
                  value={formData.shopId}
                  onChange={(e) => {
                    setFormData({ ...formData, shopId: e.target.value });
                    loadShopProductsForPack(e.target.value);
                  }}
                  className="w-full h-11 px-3 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-semibold outline-none focus:border-primary transition-all"
                >
                  <option value="">Sélectionner...</option>
                  {shops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Catégorie
                </label>
                <select
                  value={formData.categoryId}
                  onChange={(e) =>
                    setFormData({ ...formData, categoryId: e.target.value })
                  }
                  className="w-full h-11 px-3 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-semibold outline-none focus:border-primary transition-all"
                >
                  <option value="">Non classé</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Description & DLC */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Unité de vente
                </label>
                <select
                  value={formData.unitId}
                  onChange={(e) =>
                    setFormData({ ...formData, unitId: e.target.value })
                  }
                  className="w-full h-11 px-3 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-semibold outline-none focus:border-primary transition-all"
                >
                  <option value="">Unité standard</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.abbreviation})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-amber-500" />
                  Date d&apos;expiration (DLC)
                </label>
                <input
                  type="date"
                  value={
                    formData.expiryDate
                      ? String(formData.expiryDate).split("T")[0]
                      : ""
                  }
                  onChange={(e) =>
                    setFormData({ ...formData, expiryDate: e.target.value })
                  }
                  className="w-full h-11 px-3 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-semibold outline-none focus:border-primary transition-all"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Description / Notes (optionnel)
              </label>
              <textarea
                rows={2}
                placeholder="Détails sur le format, conditionnement, emplacement rayon..."
                value={formData.description || ""}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="w-full p-3 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-medium outline-none focus:border-primary resize-none transition-all"
              />
            </div>
          </div>

          {/* COLONNE DROITE : Tarification, Pack & Stock */}
          <div className="flex flex-col gap-4">
            <h4 className="text-xs font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-2 pb-1 border-b border-zinc-100 dark:border-zinc-800">
              <DollarSign className="h-4 w-4" /> 2. Tarification, Pack &amp; Stock
            </h4>

            {(() => {
              const buying = Number(formData.buyingPrice ?? 0);
              const selling = Number(formData.sellingPrice ?? 0);
              const hasError = buying > 0 && selling > 0 && buying > selling;
              const margin = hasError
                ? null
                : selling > 0 && buying > 0
                ? Math.round(((selling - buying) / selling) * 100)
                : null;
              return (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label
                        className={`text-xs font-bold ${
                          hasError
                            ? "text-secondary"
                            : "text-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        Prix d&apos;achat (XOF)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formData.buyingPrice ?? 0}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            buyingPrice: parseFloat(e.target.value) || 0,
                          })
                        }
                        className={`w-full h-11 px-3.5 bg-zinc-50 dark:bg-zinc-800/60 rounded-xl text-sm font-bold outline-none transition-all border ${
                          hasError
                            ? "border-secondary focus:border-secondary"
                            : "border-zinc-200 dark:border-zinc-700 focus:border-primary"
                        }`}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        className={`text-xs font-bold ${
                          hasError
                            ? "text-secondary"
                            : "text-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        Prix vente détail <span className="text-secondary">*</span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={formData.sellingPrice ?? 0}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            sellingPrice: parseFloat(e.target.value) || 0,
                          })
                        }
                        className={`w-full h-11 px-3.5 bg-zinc-50 dark:bg-zinc-800/60 rounded-xl text-sm font-black outline-none transition-all border ${
                          hasError
                            ? "border-secondary text-secondary"
                            : "border-zinc-200 dark:border-zinc-700 focus:border-primary text-primary dark:text-blue-300"
                        }`}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                        Prix de gros (opt.)
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="0"
                        value={formData.wholeSalePrice || ""}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            wholeSalePrice: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-11 px-3.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-bold outline-none focus:border-primary transition-all"
                      />
                    </div>
                  </div>

                  {hasError && (
                    <div className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl">
                      <AlertTriangle className="h-4 w-4 text-secondary shrink-0 mt-0.5" />
                      <p className="text-xs font-bold text-secondary leading-snug">
                        Attention : le prix d&apos;achat ({formatPrice(buying)}) dépasse le prix de vente ({formatPrice(selling)}). Corrigez pour éviter une vente à perte.
                      </p>
                    </div>
                  )}

                  {!hasError && margin !== null && (
                    <div className="px-3 py-2 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/60 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
                      <span>Marge brute estimée :</span>
                      <span className="font-black">
                        +{formatPrice(selling - buying)} ({margin}%)
                      </span>
                    </div>
                  )}
                </>
              );
            })()}

            {/* Paramétrage Remises en Caisse (Anti-Fraude) */}
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/40 p-3.5 space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <p className="text-xs sm:text-sm font-black text-zinc-900 dark:text-zinc-100">
                    Autoriser les remises en caisse
                  </p>
                  <p className="text-[11px] text-zinc-500 font-medium">
                    Si désactivé, les caissiers ne pourront appliquer aucune remise sur ce produit
                  </p>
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
                  className="h-5 w-5 accent-primary rounded cursor-pointer"
                />
              </label>

              {formData.allowDiscount !== false && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-zinc-200/70 dark:border-zinc-700/70">
                  <div>
                    <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                      Plafond de remise max (%) — optionnel
                    </label>
                    <p className="text-[11px] text-zinc-500">
                      Ex. 10 pour limiter la remise caissier à 10 % max (vide = aucun plafond)
                    </p>
                  </div>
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
                    className="w-full sm:w-28 h-10 px-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-bold text-right outline-none focus:border-primary"
                  />
                </div>
              )}
            </div>

            {/* Switch Pack / Kit */}
            <div className="flex flex-col gap-3">
              <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/40 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <Boxes className="h-5 w-5 text-primary shrink-0" />
                  <div>
                    <p className="text-xs sm:text-sm font-black text-zinc-900 dark:text-zinc-100">
                      Ce produit est un Pack / Kit composé
                    </p>
                    <p className="text-[11px] text-zinc-500 font-medium">
                      Stock calculé automatiquement depuis ses produits unitaires
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={isPackMode}
                  onChange={(e) => {
                    setIsPackMode(e.target.checked);
                    if (e.target.checked) {
                      setFormData((prev) => ({ ...prev, stockQty: 0 }));
                    }
                  }}
                  className="h-5 w-5 accent-primary rounded cursor-pointer shrink-0"
                />
              </label>

              {isPackMode && (
                <PackCompositionEditor
                  availableProducts={shopProductsForPack}
                  currentProductId={selectedProduct?.id}
                  rows={packDraftRows}
                  onChange={setPackDraftRows}
                />
              )}
            </div>

            {/* Stock & Seuil d'alerte */}
            <div className="grid grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  {isPackMode ? "Stock (auto)" : "Stock disponible"}
                </label>
                <input
                  type="number"
                  disabled={isPackMode}
                  value={isPackMode ? 0 : formData.stockQty ?? 0}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      stockQty: parseFloat(e.target.value) || 0,
                    })
                  }
                  title={
                    isPackMode
                      ? "Le stock d'un pack est calculé automatiquement à partir de ses composants."
                      : undefined
                  }
                  className="w-full h-11 px-3.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-bold outline-none focus:border-primary transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Seuil d&apos;alerte stock bas
                </label>
                <input
                  type="number"
                  min={0}
                  value={formData.minStockQty ?? 5}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      minStockQty: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full h-11 px-3.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-bold outline-none focus:border-primary transition-all"
                />
              </div>
            </div>

            {/* Disponibilité à la vente */}
            <label className="flex items-center gap-3 p-3 rounded-xl border border-zinc-200/80 dark:border-zinc-700/80 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(formData.isActive)}
                onChange={(e) =>
                  setFormData({ ...formData, isActive: e.target.checked })
                }
                className="h-4 w-4 accent-primary rounded cursor-pointer"
              />
              <span className="text-xs sm:text-sm font-bold text-zinc-700 dark:text-zinc-200">
                Produit actif et disponible à la vente en caisse
              </span>
            </label>
          </div>

          {/* Pied de formulaire */}
          <div className="lg:col-span-2 flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t border-zinc-100 dark:border-zinc-800">
            <Button
              type="button"
              variant="outline"
              className="h-11 px-6 text-sm font-bold w-full sm:w-auto"
              onClick={() => setIsModalOpen(false)}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="h-11 px-7 text-sm font-black w-full sm:w-auto"
              loading={isSubmitting}
            >
              {selectedProduct
                ? "Enregistrer les modifications"
                : "Ajouter au catalogue"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── CONFIRMATION SUPPRESSION / ARCHIVAGE ── */}
      <ConfirmModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleDelete}
        title={
          selectedProduct?.stockQty === 0
            ? "Archiver ce produit"
            : "Désactiver le produit"
        }
        message={
          selectedProduct && selectedProduct.stockQty > 0
            ? `Attention : "${selectedProduct.name}" possède encore un stock de ${selectedProduct.stockQty}. Confirmer sa désactivation du catalogue ?`
            : `Confirmer l'archivage de "${selectedProduct?.name}" ? Il ne sera plus affiché en caisse.`
        }
        confirmLabel={
          selectedProduct?.stockQty === 0 ? "Archiver" : "Désactiver"
        }
        variant="danger"
      />

      {/* ── MODALE LOTS / ARRIVAGES ── */}
      <Modal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        title={`Lots & Arrivages — ${productForDetail?.name ?? ""}`}
        size="lg"
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h4 className="text-xs font-black text-primary uppercase tracking-wider flex items-center gap-2">
              <Clock className="h-3.5 w-3.5" /> Historique des lots
            </h4>
            {loadingDetail ? (
              <div className="flex justify-center py-6">
                <RefreshCw className="h-5 w-5 animate-spin text-zinc-400" />
              </div>
            ) : batches.length === 0 ? (
              <p className="text-xs text-zinc-400 font-semibold py-4 text-center">
                Aucun lot enregistré pour ce produit.
              </p>
            ) : (
              <div className="flex flex-col gap-2 max-h-52 overflow-y-auto">
                {batches.map((b) => (
                  <div
                    key={b.id}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${
                      b.isExpired
                        ? "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/50"
                        : b.isExpiringSoon
                        ? "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50"
                        : "bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700"
                    }`}
                  >
                    <div>
                      <p className="text-xs sm:text-sm font-black text-foreground">
                        #{b.batchNumber}
                      </p>
                      <p className="text-xs font-semibold text-zinc-500">
                        {b.quantity} unité{b.quantity !== 1 ? "s" : ""} ·{" "}
                        {formatPrice(b.buyingPrice)} /u
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {b.expiresAt && (
                        <p
                          className={`text-xs font-black ${
                            b.isExpired
                              ? "text-secondary"
                              : b.isExpiringSoon
                              ? "text-amber-600"
                              : "text-zinc-500"
                          }`}
                        >
                          {b.isExpired
                            ? "Expiré"
                            : b.isExpiringSoon
                            ? "Bientôt"
                            : "Exp."}{" "}
                          {formatDate(b.expiresAt)}
                        </p>
                      )}
                      <p className="text-[11px] text-zinc-400 font-medium">
                        Reçu {formatDate(b.receivedAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleAddBatch}
            className="flex flex-col gap-4 pt-4 border-t border-zinc-200 dark:border-zinc-800"
          >
            <h4 className="text-xs font-black text-primary uppercase tracking-wider flex items-center gap-2">
              <Archive className="h-3.5 w-3.5" /> Enregistrer un nouvel arrivage
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  N° de lot <span className="text-secondary">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="LOT-2026-001"
                  value={batchForm.batchNumber}
                  onChange={(e) =>
                    setBatchForm({ ...batchForm, batchNumber: e.target.value })
                  }
                  className="w-full h-11 px-3.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-semibold outline-none focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Quantité reçue <span className="text-secondary">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={batchForm.quantity}
                  onChange={(e) =>
                    setBatchForm({
                      ...batchForm,
                      quantity: Number(e.target.value),
                    })
                  }
                  className="w-full h-11 px-3.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-bold outline-none focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Prix d&apos;achat / unité
                </label>
                <input
                  type="number"
                  min={0}
                  value={batchForm.buyingPrice}
                  onChange={(e) =>
                    setBatchForm({
                      ...batchForm,
                      buyingPrice: Number(e.target.value),
                    })
                  }
                  className="w-full h-11 px-3.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-bold outline-none focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Date de péremption
                </label>
                <input
                  type="date"
                  value={batchForm.expiresAt}
                  onChange={(e) =>
                    setBatchForm({ ...batchForm, expiresAt: e.target.value })
                  }
                  className="w-full h-11 px-3.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-semibold outline-none focus:border-primary"
                />
              </div>
              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Date de réception
                </label>
                <input
                  type="date"
                  value={batchForm.receivedAt}
                  onChange={(e) =>
                    setBatchForm({ ...batchForm, receivedAt: e.target.value })
                  }
                  className="w-full h-11 px-3.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-semibold outline-none focus:border-primary"
                />
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1 h-11 text-sm"
                onClick={() => setIsBatchModalOpen(false)}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="flex-1 h-11 text-sm"
                loading={submittingBatch}
              >
                Enregistrer le lot
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* ── MODALE COMPOSITION PACK / KIT ── */}
      <Modal
        isOpen={isKitModalOpen}
        onClose={() => setIsKitModalOpen(false)}
        title={`Composition Pack — ${productForDetail?.name ?? ""}`}
        size="lg"
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h4 className="text-xs font-black text-primary uppercase tracking-wider flex items-center gap-2">
              <Layers className="h-3.5 w-3.5" /> Produits unitaires liés
            </h4>
            {loadingDetail ? (
              <div className="flex justify-center py-6">
                <RefreshCw className="h-5 w-5 animate-spin text-zinc-400" />
              </div>
            ) : kitComponents.length === 0 ? (
              <p className="text-xs text-zinc-400 font-semibold py-4 text-center">
                Aucun composant lié à ce pack pour le moment.
              </p>
            ) : (
              <div className="flex flex-col gap-2 max-h-52 overflow-y-auto">
                {kitComponents.map((comp) => (
                  <div
                    key={comp.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-black text-foreground truncate">
                        {comp.component?.name ?? comp.componentId}
                      </p>
                      <p className="text-xs font-semibold text-zinc-500">
                        Quantité par pack : × {comp.quantity} · Stock unité :{" "}
                        {comp.component?.stockQty ?? "—"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteComponent(comp.id)}
                      className="p-2 hover:bg-red-100 dark:hover:bg-red-950/30 rounded-lg transition-colors shrink-0 cursor-pointer"
                    >
                      <X className="h-4 w-4 text-secondary" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleAddComponent}
            className="flex flex-col gap-4 pt-4 border-t border-zinc-200 dark:border-zinc-800"
          >
            <h4 className="text-xs font-black text-primary uppercase tracking-wider flex items-center gap-2">
              <Plus className="h-3.5 w-3.5" /> Ajouter un produit unitaire
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Produit unitaire <span className="text-secondary">*</span>
                </label>
                <select
                  required
                  value={componentForm.componentId}
                  onChange={(e) =>
                    setComponentForm({
                      ...componentForm,
                      componentId: e.target.value,
                    })
                  }
                  className="w-full h-11 px-3 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-semibold outline-none focus:border-primary"
                >
                  <option value="">Sélectionner un produit...</option>
                  {shopProductsForPack
                    .filter(
                      (p) => p.id !== productForDetail?.id && !isPackProduct(p)
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Stock : {p.stockQty})
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Qté / pack <span className="text-secondary">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={componentForm.quantity}
                  onChange={(e) =>
                    setComponentForm({
                      ...componentForm,
                      quantity: Number(e.target.value),
                    })
                  }
                  className="w-full h-11 px-3.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-sm font-bold outline-none focus:border-primary"
                />
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1 h-11 text-sm"
                onClick={() => setIsKitModalOpen(false)}
              >
                Fermer
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="flex-1 h-11 text-sm"
                loading={submittingComponent}
              >
                Ajouter au pack
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* ── MODALE SCANNER CAMÉRA (Recherche catalogue OU Champ formulaire) ── */}
      <BarcodeScannerModal
        isOpen={scannerTarget !== null}
        onClose={() => setScannerTarget(null)}
        onScan={(code) => {
          if (scannerTarget === "search") {
            setSearchTerm(code);
            showToast(`Recherche du code : ${code}`, "success");
          } else {
            setFormData((prev) => ({ ...prev, barcode: code }));
            showToast(`Code-barres scanné : ${code}`, "success");
          }
          setScannerTarget(null);
        }}
        title={
          scannerTarget === "search"
            ? "Rechercher un article par scan"
            : "Scanner le code-barres de l'article"
        }
        subtitle="Visez le code-barres ou QR code présent sur le produit"
      />

      {/* ── MODALE ÉTIQUETTE CODE-BARRES / QR ── */}
      <ProductLabelModal
        isOpen={isLabelModalOpen}
        onClose={() => setIsLabelModalOpen(false)}
        product={labelProduct}
        shopName={
          shops.find(
            (s) => s.id === (labelProduct?.shopId || formData.shopId)
          )?.name
        }
      />

      {/* ── MODALE CRÉATION RAPIDE DE PACK ── */}
      <QuickCreatePackModal
        unitProduct={quickPackProduct}
        shopId={quickPackProduct?.shopId || filterShop || (shops[0]?.id ?? "")}
        onClose={() => setQuickPackProduct(null)}
        onCreated={loadProducts}
      />
    </AppLayout>
  );
}
