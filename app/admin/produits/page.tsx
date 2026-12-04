"use client";

import React, { useState, useEffect } from "react";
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
  Sparkles,
  Boxes,
} from "lucide-react";
import ExportButton from "@/components/ui/ExportButton";
import ProductBatchService from "@/services/super/productBatch.service";
import ProductComponentService from "@/services/productComponent.service";
import ProductComponentApiService, { ProductComponentItem } from "@/services/product-component.service";
import { ProductBatch, ProductComponent, CreateProductBatchDto, CreateProductComponentDto } from "@/types/super";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { BarcodeScannerModal } from "@/components/ui/BarcodeScannerModal";
import ProductLabelModal from "@/components/products/ProductLabelModal";
import { QuickCreatePackModal } from "@/components/products/QuickCreatePackModal";
import { PackCompositionEditor, PackComponentDraft } from "@/components/products/PackCompositionEditor";
import {
  formatPackComposition,
  formatPackStockTooltip,
  syncPackComponents,
  isPackProduct,
} from "@/lib/pack-helpers";

export default function AdminProduitsPage() {
  const { showToast } = useToast();
  // États pour les données
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);

  // États pour les filtres
  const [searchTerm, setSearchTerm] = useState("");
  const [filterShop, setFilterShop] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterStatus, setFilterStatus] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");

  // États pour la pagination et recherche debouncée
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [debouncedSearch, setDebouncedSearch] = useState(searchTerm);

  // États pour les modales
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // États pour le formulaire
  const [formData, setFormData] = useState<Partial<CreateProductDto>>({
    name: "",
    barcode: "",
    sku: "",
    description: "",
    buyingPrice: 0,
    sellingPrice: 0,
    stockQty: 0,
    minStockQty: 5,
    shopId: "",
    categoryId: "",
    unitId: "",
    expiryDate: "",
    isActive: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingBarcode, setIsGeneratingBarcode] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isLabelModalOpen, setIsLabelModalOpen] = useState(false);
  const [labelProduct, setLabelProduct] = useState<Partial<Product> | null>(null);
  const [hasGeneratedCode, setHasGeneratedCode] = useState(false);

  // États pour les modales Lots & Kit
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [isKitModalOpen, setIsKitModalOpen] = useState(false);
  const [productForDetail, setProductForDetail] = useState<Product | null>(null);
  const [batches, setBatches] = useState<ProductBatch[]>([]);
  const [kitComponents, setKitComponents] = useState<ProductComponent[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [batchForm, setBatchForm] = useState<Partial<CreateProductBatchDto>>({
    batchNumber: "", quantity: 0, buyingPrice: 0, expiresAt: "", receivedAt: "",
  });
  const [componentForm, setComponentForm] = useState<Partial<CreateProductComponentDto>>({
    componentProductId: "", quantity: 1,
  });
  const [submittingBatch, setSubmittingBatch] = useState(false);
  const [submittingComponent, setSubmittingComponent] = useState(false);

  // États pour Pack / Kit dans le formulaire et modale raccourci
  const [isPackMode, setIsPackMode] = useState(false);
  const [packDraftRows, setPackDraftRows] = useState<PackComponentDraft[]>([]);
  const [initialPackItems, setInitialPackItems] = useState<ProductComponentItem[]>([]);
  const [shopProductsForPack, setShopProductsForPack] = useState<Product[]>([]);
  const [quickPackProduct, setQuickPackProduct] = useState<Product | null>(null);

  // Effet de debounce pour le terme de recherche
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 500);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Réinitialiser la page courante à 1 si le terme de recherche ou les filtres changent
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filterShop, filterCategory, filterStatus]);

  // Chargement des données statiques (au montage)
  const loadStaticData = async () => {
    try {
      const [catRes, shopRes, unitRes] = await Promise.all([
        CategoryService.getAll(),
        ShopService.getAll(),
        UnitService.getAll(),
      ]);
      const catList = catRes.data && Array.isArray(catRes.data) ? catRes.data : [];
      const shopList = Array.isArray(shopRes) ? shopRes : shopRes.data || [];
      const unitList = unitRes.data && Array.isArray(unitRes.data) ? unitRes.data : [];
      
      setCategories(catList);
      setShops(shopList);
      setUnits(unitList);
      
      if (shopList.length > 0) {
        setFormData((prev) => ({ ...prev, shopId: shopList[0].id }));
      }
    } catch (error) {
      console.error("Erreur de chargement des filtres:", error);
      showToast("Erreur lors du chargement des filtres", "error");
    }
  };

  // Chargement des produits paginés
  const loadProducts = async () => {
    setLoading(true);
    try {
      const params: any = {
        page,
        limit,
      };
      if (debouncedSearch) {
        params.search = debouncedSearch;
      }
      if (filterShop) {
        params.shopId = filterShop;
      }
      if (filterCategory) {
        params.categoryId = filterCategory;
      }
      if (filterStatus === "ACTIVE") {
        params.isActive = true;
      } else if (filterStatus === "INACTIVE") {
        params.isActive = false;
      }
      
      const prodRes = await ProductService.getAll(params);
      const prodList = prodRes.data && Array.isArray(prodRes.data) ? prodRes.data : [];
      
      setProducts(prodList);
      setTotalPages(prodRes.totalPages ?? 1);
      setTotalProducts(prodRes.total ?? prodList.length);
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

  const loadShopProductsForPack = async (targetShopId: string) => {
    if (!targetShopId) {
      setShopProductsForPack([]);
      return;
    }
    try {
      const res = await ProductService.getAll({ shopId: targetShopId, limit: 200, isActive: true });
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      setShopProductsForPack(list);
    } catch {
      setShopProductsForPack(products.filter((p) => p.shopId === targetShopId));
    }
  };

  // Gestion des modales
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
        stockQty: product.stockQty,
        minStockQty: product.minStockQty,
        shopId: product.shopId,
        categoryId: product.categoryId || "",
        unitId: product.unitId || "",
        expiryDate: product.expiryDate ? product.expiryDate.split("T")[0] : "",
        isActive: product.isActive,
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
          // Fallback depuis product.components si présent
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
        stockQty: 0,
        minStockQty: 5,
        shopId: defaultShopId,
        categoryId: "",
        unitId: units.length > 0 ? units[0].id : "",
        expiryDate: "",
        isActive: true,
      });
      loadShopProductsForPack(defaultShopId);
    }
    setHasGeneratedCode(false);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.shopId) {
      showToast("Veuillez remplir les champs obligatoires (*)", "error");
      return;
    }

    if (!formData.barcode && !formData.sku) {
      showToast("Le code-barres ou la référence SKU est obligatoire", "error");
      return;
    }

    const buying  = Number(formData.buyingPrice  ?? 0);
    const selling = Number(formData.sellingPrice ?? 0);
    if (buying > 0 && selling > 0 && buying > selling) {
      showToast(
        `Prix d'achat (${buying} XOF) supérieur au prix de vente (${selling} XOF) — impossible d'enregistrer`,
        "error"
      );
      return;
    }
    if (selling > 0 && buying === 0) {
      // autorisé mais on laisse passer (achat non renseigné)
    }

    setIsSubmitting(true);
    try {
      const payload: Partial<CreateProductDto> = {
        ...formData,
        stockQty: isPackMode ? 0 : formData.stockQty,
        expiryDate: formData.expiryDate ? new Date(formData.expiryDate).toISOString() : null,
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
        showToast("Produit mis à jour", "success");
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
        // Si le produit a un code généré (ou préfixé 200), proposer l'impression d'étiquette
        if (payload.barcode && (payload.barcode.startsWith("200") || hasGeneratedCode)) {
          setLabelProduct({
            name: payload.name,
            barcode: payload.barcode,
            sellingPrice: Number(payload.sellingPrice || 0),
            sku: payload.sku,
            shopId: payload.shopId,
          });
          setIsLabelModalOpen(true);
        }
        // Recharge la page 1 pour faire apparaître le nouveau produit en tête de liste
        setPage(1);
        loadProducts();
      }
      setIsModalOpen(false);
    } catch (error: any) {
      console.error("Erreur save:", error);
      const msg = error?.response?.data?.message;
      showToast(
        Array.isArray(msg) ? msg.join(", ") : msg || "Erreur lors de l'enregistrement",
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
        setFormData((prev) => ({
          ...prev,
          barcode: generated,
        }));
        setHasGeneratedCode(true);
        showToast(`Code-barres GS1 généré : ${generated}`, "success");
      } else {
        throw new Error("Code-barres vide");
      }
    } catch {
      // Fallback local en cas d'indisponibilité
      const randomDigits = Math.floor(Math.random() * 1000000000000)
        .toString()
        .padStart(12, "0");
      const fallbackCode = `200${randomDigits.slice(3)}`;
      setFormData((prev) => ({
        ...prev,
        barcode: fallbackCode,
      }));
      setHasGeneratedCode(true);
      showToast("Code-barres de secours généré", "info");
    } finally {
      setIsGeneratingBarcode(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedProduct) return;
    try {
      await ProductService.delete(selectedProduct.id);
      // Suppression / désactivation locale
      setProducts(prev => prev.filter(p => p.id !== selectedProduct.id));
      setTotalProducts(prev => Math.max(0, prev - 1));
      showToast(
        selectedProduct.stockQty === 0
          ? `Ligne dupliquée "${selectedProduct.name}" désactivée / archivée`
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
    } catch (error) {
      showToast("Erreur lors de la suppression / désactivation", "error");
    }
  };

  // ── Batch (lots) modal ──────────────────────────────────────────────────
  const openBatchModal = async (product: Product) => {
    setProductForDetail(product);
    setIsBatchModalOpen(true);
    setLoadingDetail(true);
    setBatchForm({ batchNumber: "", quantity: 0, buyingPrice: product.buyingPrice, expiresAt: "", receivedAt: "" });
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
      setBatchForm({ batchNumber: "", quantity: 0, buyingPrice: productForDetail.buyingPrice, expiresAt: "", receivedAt: "" });
      showToast("Lot enregistré", "success");
    } catch {
      showToast("Erreur lors de l'enregistrement du lot", "error");
    } finally {
      setSubmittingBatch(false);
    }
  };

  // ── Kit (composition) modal ─────────────────────────────────────────────
  const openKitModal = async (product: Product) => {
    setProductForDetail(product);
    setIsKitModalOpen(true);
    setLoadingDetail(true);
    setComponentForm({ componentProductId: "", quantity: 1 });
    try {
      const data = await ProductComponentService.getByKit(product.id);
      setKitComponents(Array.isArray(data) ? data : []);
    } catch {
      setKitComponents([]);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleAddComponent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForDetail || !componentForm.componentProductId || !componentForm.quantity) {
      showToast("Produit composant et quantité obligatoires", "error");
      return;
    }
    setSubmittingComponent(true);
    try {
      const dto: CreateProductComponentDto = {
        kitProductId: productForDetail.id,
        componentProductId: componentForm.componentProductId!,
        quantity: Number(componentForm.quantity),
      };
      const created = await ProductComponentService.create(dto);
      setKitComponents((prev) => [...prev, created]);
      setComponentForm({ componentProductId: "", quantity: 1 });
      showToast("Composant ajouté", "success");
    } catch {
      showToast("Erreur lors de l'ajout du composant", "error");
    } finally {
      setSubmittingComponent(false);
    }
  };

  const handleDeleteComponent = async (id: string) => {
    try {
      await ProductComponentService.delete(id);
      setKitComponents((prev) => prev.filter((c) => c.id !== id));
      showToast("Composant retiré", "success");
    } catch {
      showToast("Erreur lors de la suppression", "error");
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "—";
    try {
      return format(parseISO(dateStr), "dd MMM yyyy", { locale: fr });
    } catch {
      return dateStr;
    }
  };

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "XOF",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const renderPageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisiblePages = 5;

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);

      const start = Math.max(2, page - 1);
      const end = Math.min(totalPages - 1, page + 1);

      if (start > 2) {
        pages.push("...");
      }

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (end < totalPages - 1) {
        pages.push("...");
      }

      pages.push(totalPages);
    }

    return pages.map((p, idx) => {
      if (p === "...") {
        return (
          <span key={`dots-${idx}`} className="px-2 text-xs font-bold text-zinc-400">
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
          className={`h-8 min-w-[32px] px-2 rounded-xl text-xs font-black transition-all ${
            isCurrent
              ? "bg-primary text-white shadow-sm shadow-primary/30"
              : "border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:bg-zinc-50 dark:hover:bg-zinc-800"
          }`}
        >
          {p}
        </button>
      );
    });
  };

  const columns: any[] = [
    {
      header: "Produit",
      accessor: (item: Product) => {
        const pack = isPackProduct(item);
        const compLabel = formatPackComposition(item.components);
        return (
          <div className="flex items-center gap-3">
            <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${pack ? "bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300" : "bg-zinc-100 dark:bg-zinc-800 text-primary"}`}>
              {pack ? <Boxes className="h-5 w-5" /> : <Package className="h-5 w-5" />}
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-black text-zinc-900 dark:text-zinc-50">{item.name}</span>
                {pack && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    PACK
                  </span>
                )}
              </div>
              {pack && compLabel ? (
                <span className="text-[10px] text-primary dark:text-blue-300 font-semibold">
                  {compLabel}
                </span>
              ) : null}
              <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">
                {item.barcode || "Pas de code-barres"}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      header: "Boutique",
      accessor: (item: Product) => (
        <div className="flex items-center gap-2">
          <Building2 className="h-3 w-3 text-zinc-400" />
          <span className="text-xs font-bold text-zinc-600 dark:text-zinc-400">
            {shops.find((s) => s.id === item.shopId)?.name}
          </span>
        </div>
      ),
    },
    {
      header: "Prix Vente",
      accessor: (item: Product) => (
        <span className="font-black text-zinc-900 dark:text-zinc-100">
          {formatPrice(item.sellingPrice)}
        </span>
      ),
    },
    {
      header: "Stock",
      accessor: (item: Product) => {
        const pack = isPackProduct(item);
        const tooltip = pack ? formatPackStockTooltip(item.components) : undefined;
        return (
          <div className="flex items-center gap-1.5" title={tooltip}>
            <span className={`font-black ${item.stockQty <= item.minStockQty ? "text-red-500" : "text-emerald-500"}`}>
              {pack ? `${item.stockQty} pack${item.stockQty > 1 ? "s" : ""} dispo` : item.stockQty}
            </span>
            {item.stockQty <= item.minStockQty && <AlertTriangle className="h-3 w-3 text-red-500" />}
          </div>
        );
      },
    },
    {
      header: "Statut",
      accessor: (item: Product) => (
        <Badge variant={item.isActive ? "success" : "outline"}>
          {item.isActive ? "Actif" : "Désactivé"}
        </Badge>
      ),
    },
    {
      header: "Expiration (DLC)",
      accessor: (item: Product) => {
        if (!item.expiryDate) {
          return <span className="text-xs text-zinc-400 font-bold">—</span>;
        }
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const expDate = new Date(item.expiryDate);
        const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
          return (
            <Badge variant="danger" className="text-[10px] whitespace-nowrap">
              {`Périmé (${Math.abs(diffDays)}j)`}
            </Badge>
          );
        }
        if (diffDays <= 30) {
          return (
            <Badge variant="warning" className="text-[10px] whitespace-nowrap">
              {`Expire dans ${diffDays}j`}
            </Badge>
          );
        }
        return (
          <span className="text-xs font-bold text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
            {formatDate(item.expiryDate)}
          </span>
        );
      },
    },
    {
      header: "Actions",
      accessor: (item: Product) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => handleOpenModal(item)}
            title="Modifier"
            className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <Edit2 className="h-4 w-4 text-zinc-500" />
          </button>
          <button
            onClick={() => openBatchModal(item)}
            title="Lots / Arrivages"
            className="p-2 hover:bg-blue-50 dark:hover:bg-blue-950/20 rounded-lg transition-colors"
          >
            <Archive className="h-4 w-4 text-blue-500" />
          </button>
          {!isPackProduct(item) && (
            <button
              onClick={() => setQuickPackProduct(item)}
              title="Créer un pack à partir de ce produit"
              className="p-2 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg transition-colors text-primary dark:text-blue-300"
            >
              <Boxes className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={() => openKitModal(item)}
            title="Composition kit"
            className="p-2 hover:bg-violet-50 dark:hover:bg-violet-950/20 rounded-lg transition-colors"
          >
            <Layers className="h-4 w-4 text-violet-500" />
          </button>
          {item.stockQty === 0 && item.isActive && (
            <button
              onClick={() => {
                setSelectedProduct(item);
                setIsConfirmOpen(true);
              }}
              title="Archiver ce doublon (Stock = 0)"
              className="p-2 hover:bg-amber-50 dark:hover:bg-amber-950/20 rounded-lg transition-colors text-amber-600 dark:text-amber-400"
            >
              <Archive className="h-4 w-4" />
            </button>
          )}
          {item.barcode && (
            <button
              onClick={() => {
                setLabelProduct(item);
                setIsLabelModalOpen(true);
              }}
              title="Imprimer l'étiquette code-barres"
              className="p-2 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 rounded-lg transition-colors text-emerald-600 dark:text-emerald-400"
            >
              <Printer className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={() => {
              setSelectedProduct(item);
              setIsConfirmOpen(true);
            }}
            title={item.stockQty === 0 ? "Désactiver / Archiver le doublon" : "Supprimer / Désactiver"}
            className="p-2 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg transition-colors"
          >
            <Trash2 className="h-4 w-4 text-red-500" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <AppLayout title="Gestion du Catalogue" subtitle="Produits, prix et inventaire global">
      <div className="flex flex-col gap-4 md:gap-6 max-w-7xl mx-auto pb-12 px-2 md:px-0">
        
        {/* BARRE DE RECHERCHE & FILTRES OPTIMISÉS */}
        <Card className="p-3 md:p-4 border-none shadow-sm flex flex-col gap-3">
          <div className="flex flex-col gap-3 w-full">
            {/* Input de recherche pleine largeur sur mobile */}
            <div className="relative w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 h-4 w-4" />
              <input
                type="text"
                placeholder="Rechercher un produit, code-barres..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-11 pr-4 py-2.5 md:py-3 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 rounded-xl md:rounded-2xl text-xs font-bold outline-none focus:border-primary transition-all"
              />
            </div>
            
            {/* Conteneur des filtres et du bouton d'action */}
            <div className="flex flex-col sm:flex-row items-stretch gap-2 w-full">
              <select
                value={filterShop}
                onChange={(e) => setFilterShop(e.target.value)}
                className="flex-1 min-w-0 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:border-primary cursor-pointer h-11"
              >
                <option value="">Toutes les boutiques</option>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>

              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="flex-1 min-w-0 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:border-primary cursor-pointer h-11"
              >
                <option value="">Toutes les catégories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as any)}
                className="flex-1 min-w-0 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:border-primary cursor-pointer h-11"
              >
                <option value="ALL">Tous les statuts</option>
                <option value="ACTIVE">Actifs uniquement</option>
                <option value="INACTIVE">Désactivés / Doublons archivés</option>
              </select>

              <Button
                onClick={() => handleOpenModal()}
                variant="primary"
                className="h-11 sm:h-11 px-4 text-xs font-black w-full sm:w-auto shrink-0"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Nouveau
              </Button>
            </div>

            {/* ── Exports Stock ── */}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-zinc-100 dark:border-zinc-800">
              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Exporter :</span>
              <ExportButton
                endpoint="/reports/stock/export"
                params={{ shopId: filterShop, categoryId: filterCategory || undefined, stockFilter: "all" }}
                label="Tout le stock"
                alignRight={false}
              />
              <ExportButton
                endpoint="/reports/stock/export"
                params={{ shopId: filterShop, categoryId: filterCategory || undefined, stockFilter: "low" }}
                label="Stock bas"
                alignRight={false}
              />
              <ExportButton
                endpoint="/reports/stock/export"
                params={{ shopId: filterShop, categoryId: filterCategory || undefined, stockFilter: "out" }}
                label="Ruptures"
                alignRight={false}
              />
            </div>
          </div>
        </Card>

        {/* 💻 VUE DESKTOP : Affichage classique du tableau */}
        <div className="hidden md:block">
          <Card className="overflow-hidden border-none shadow-xl">
            <DataTable columns={columns} data={products} isLoading={loading} />
          </Card>
        </div>

        {/* 📱 VUE MOBILE REEL : Cartes fluides de type application native */}
        <div className="block md:hidden space-y-2.5">
          {loading ? (
            <div className="text-center py-8 text-xs font-bold text-zinc-500">Chargement du catalogue...</div>
          ) : products.length === 0 ? (
            <div className="text-center py-8 text-xs font-bold text-zinc-500">Aucun produit trouvé</div>
          ) : (
            products.map((item) => (
              <div 
                key={item.id} 
                className="p-3.5 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-100 dark:border-zinc-800/60 shadow-sm flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-11 w-11 bg-zinc-50 dark:bg-zinc-800/60 rounded-xl flex items-center justify-center text-primary shrink-0">
                    <Package className="h-5 w-5" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-black text-sm text-zinc-900 dark:text-zinc-50 truncate">{item.name}</span>
                      {isPackProduct(item) && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 shrink-0">
                          PACK
                        </span>
                      )}
                    </div>
                    {isPackProduct(item) && formatPackComposition(item.components) && (
                      <span className="text-[10px] text-primary dark:text-blue-300 font-semibold truncate">
                        {formatPackComposition(item.components)}
                      </span>
                    )}
                    <span className="text-[10px] text-zinc-400 font-bold tracking-tight truncate mb-1">
                      {item.barcode || "Pas de code-barres"}
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-primary">{formatPrice(item.sellingPrice)}</span>
                      <span className="text-[10px] text-zinc-300 dark:text-zinc-700">•</span>
                      <div className="flex items-center gap-1" title={isPackProduct(item) ? formatPackStockTooltip(item.components) : undefined}>
                        <span className={`text-xs font-black ${item.stockQty <= item.minStockQty ? "text-red-500" : "text-emerald-500"}`}>
                          {isPackProduct(item) ? `${item.stockQty} packs dispo` : `Stock: ${item.stockQty}`}
                        </span>
                        {item.stockQty <= item.minStockQty && <AlertTriangle className="h-3 w-3 text-red-500" />}
                      </div>
                      {item.expiryDate && (() => {
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        const expDate = new Date(item.expiryDate);
                        const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                        if (diffDays < 0) {
                          return (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/40 text-rose-600">
                              Périmé ({Math.abs(diffDays)}j)
                            </span>
                          );
                        } else if (diffDays <= 30) {
                          return (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/40 text-amber-600">
                              DLC {diffDays}j
                            </span>
                          );
                        }
                        return null;
                      })()}
                    </div>
                  </div>
                </div>

                {/* Actions alignées à droite en mode mobile */}
                <div className="flex flex-col gap-2 shrink-0 border-l border-zinc-100 dark:border-zinc-800 pl-2">
                  <button
                    onClick={() => handleOpenModal(item)}
                    className="p-1.5 bg-zinc-50 dark:bg-zinc-800 rounded-lg text-zinc-500 flex items-center justify-center"
                    title="Modifier"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  {item.barcode && (
                    <button
                      onClick={() => {
                        setLabelProduct(item);
                        setIsLabelModalOpen(true);
                      }}
                      className="p-1.5 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg text-emerald-600 flex items-center justify-center"
                      title="Imprimer l'étiquette"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setSelectedProduct(item);
                      setIsConfirmOpen(true);
                    }}
                    className="p-1.5 bg-red-50 dark:bg-red-950/20 rounded-lg text-red-500 flex items-center justify-center"
                    title="Supprimer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Section Pagination Moderne & Premium */}
        {!loading && products.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-zinc-900 border border-zinc-150 dark:border-zinc-800/60 rounded-2xl p-4 shadow-md mt-4 transition-all">
            <div className="flex items-center gap-2 text-xs font-bold text-zinc-500">
              <span>Affichage de</span>
              <span className="text-zinc-900 dark:text-zinc-100">
                {Math.min((page - 1) * limit + 1, totalProducts)}
              </span>
              <span>à</span>
              <span className="text-zinc-900 dark:text-zinc-100">
                {Math.min(page * limit, totalProducts)}
              </span>
              <span>sur</span>
              <span className="text-primary font-black">{totalProducts}</span>
              <span>produits</span>
            </div>

            <div className="flex items-center gap-4 flex-wrap">
              {/* Sélecteur de taille de page */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-black tracking-widest text-zinc-400">Taille :</span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  className="bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-2 py-1.5 text-xs font-bold outline-none cursor-pointer focus:border-primary transition-colors"
                >
                  <option value="5">5</option>
                  <option value="10">10</option>
                  <option value="20">20</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                  <option value="200">200</option>
                </select>
              </div>

              {/* Boutons de navigation de page */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                  disabled={page === 1}
                  className="p-2 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-500 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:hover:bg-transparent transition-all"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {renderPageNumbers()}

                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.min(prev + 1, totalPages))}
                  disabled={page === totalPages}
                  className="p-2 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-500 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:hover:bg-transparent transition-all"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modale d'ajout/édition - Formulaire Intelligemment Responsive */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={selectedProduct ? "Modifier le produit" : "Nouveau produit catalogue"}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 p-1 max-h-[80vh] overflow-y-auto">
          {/* Section Informations de base */}
          <div className="flex flex-col gap-4">
            <h4 className="text-[10px] font-black text-primary uppercase tracking-widest flex items-center gap-2">
              <Package className="h-3 w-3" /> Informations de base
            </h4>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                Nom du produit <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Ex: Savon Fanico..."
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-2.5 md:py-3 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
              />
            </div>

            {/* CHAMP CODE-BARRES INTELLIGENT AVEC ACTIONS RAPIDES */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between flex-wrap gap-1">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                  Code-barres / QR Code <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsScannerOpen(true)}
                    className="flex items-center gap-1 text-[10px] font-black text-zinc-600 dark:text-zinc-300 hover:text-primary bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                    title="Scanner l'article avec la caméra ou webcam"
                  >
                    <Camera className="h-3 w-3 text-primary" />
                    <span>📷 Scanner l&apos;article</span>
                  </button>

                  <button
                    type="button"
                    onClick={generateBarcode}
                    disabled={isGeneratingBarcode}
                    className="flex items-center gap-1 text-[10px] font-black text-primary hover:text-primary/80 bg-primary/10 hover:bg-primary/20 px-2 py-1 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                    title="Générer un code interne unique GS1 (200...)"
                  >
                    <RefreshCw className={`h-3 w-3 ${isGeneratingBarcode ? "animate-spin" : ""}`} />
                    <span>⚡ Générer code interne</span>
                  </button>
                </div>
              </div>
              <div className="relative">
                <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Ex: 6181234567890 (scannez l'article ou générez un code)"
                  value={formData.barcode}
                  onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                  className="w-full pl-10 pr-4 py-2.5 md:py-3 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all placeholder:text-zinc-400"
                />
              </div>

              {/* Indicateur / Alerte visuelle pour code interne généré */}
              {(formData.barcode?.startsWith("200") || hasGeneratedCode) && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs animate-in fade-in duration-200 mt-1">
                  <Info className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold leading-relaxed">
                      Ce produit utilise un code interne généré. Pensez à imprimer son étiquette pour pouvoir le scanner en rayon ou en caisse.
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
                        className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-200/70 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 font-black text-[10px] uppercase tracking-wider hover:bg-amber-300/70 transition-colors cursor-pointer"
                      >
                        <Printer className="h-3 w-3" />
                        <span>🖨️ Prévisualiser & imprimer l&apos;étiquette</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                  Boutique <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.shopId}
                  onChange={(e) => {
                    setFormData({ ...formData, shopId: e.target.value });
                    loadShopProductsForPack(e.target.value);
                  }}
                  className="w-full px-3 py-2.5 md:py-3 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
                >
                  <option value="">Sélectionner...</option>
                  {shops.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Catégorie</label>
                <select
                  value={formData.categoryId}
                  onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                  className="w-full px-3 py-2.5 md:py-3 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
                >
                  <option value="">Sélectionner...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Date de Péremption (DLC) — Phase 1 */}
            <div className="flex flex-col gap-1.5 bg-zinc-100/70 dark:bg-zinc-800/50 p-3 rounded-2xl border border-zinc-200/70 dark:border-zinc-700/60">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black text-zinc-600 dark:text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Clock className="h-3 w-3 text-amber-500" />
                  Date de péremption (DLC)
                </label>
                <span className="text-[10px] text-zinc-400 font-bold">Optionnel</span>
              </div>
              <input
                type="date"
                value={formData.expiryDate ? String(formData.expiryDate).split("T")[0] : ""}
                onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all cursor-pointer"
              />
              {formData.expiryDate && (() => {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const exp = new Date(formData.expiryDate);
                const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                if (diffDays < 0) {
                  return (
                    <div className="flex items-center gap-1.5 text-[11px] font-black text-rose-600 bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1 rounded-lg">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      Attention : Cette date est déjà dépassée ({Math.abs(diffDays)} jours).
                    </div>
                  );
                } else if (diffDays <= 30) {
                  return (
                    <div className="flex items-center gap-1.5 text-[11px] font-black text-amber-600 bg-amber-50 dark:bg-amber-950/30 px-2.5 py-1 rounded-lg">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      Alerte : Expire sous {diffDays} jour{diffDays > 1 ? "s" : ""}.
                    </div>
                  );
                } else {
                  return (
                    <div className="text-[11px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-1 rounded-lg">
                      Produit valide ({diffDays} jours restants).
                    </div>
                  );
                }
              })()}
            </div>
          </div>

          {/* Section Prix et Stock */}
          <div className="flex flex-col gap-4">
            <h4 className="text-[10px] font-black text-emerald-500 uppercase tracking-widest flex items-center gap-2">
              <DollarSign className="h-3 w-3" /> Prix et Inventaire
            </h4>
            {(() => {
              const buying  = Number(formData.buyingPrice  ?? 0);
              const selling = Number(formData.sellingPrice ?? 0);
              const hasError = buying > 0 && selling > 0 && buying > selling;
              const margin   = hasError ? null : (selling > 0 && buying > 0 ? Math.round(((selling - buying) / selling) * 100) : null);
              return (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label className={`text-[10px] font-black uppercase tracking-widest ${hasError ? "text-rose-500" : "text-zinc-500"}`}>
                        Achat (XOF)
                      </label>
                      <input
                        type="number"
                        value={formData.buyingPrice}
                        onChange={(e) => setFormData({ ...formData, buyingPrice: parseFloat(e.target.value) })}
                        className={`w-full px-4 py-2.5 md:py-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl text-xs font-bold outline-none transition-all border ${hasError ? "border-rose-400 dark:border-rose-500 focus:border-rose-500" : "border-zinc-200 dark:border-zinc-700 focus:border-primary"}`}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className={`text-[10px] font-black uppercase tracking-widest ${hasError ? "text-rose-500" : "text-zinc-500"}`}>
                        Vente (XOF)
                      </label>
                      <input
                        type="number"
                        value={formData.sellingPrice}
                        onChange={(e) => setFormData({ ...formData, sellingPrice: parseFloat(e.target.value) })}
                        className={`w-full px-4 py-2.5 md:py-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl text-xs font-bold outline-none transition-all border ${hasError ? "border-rose-400 dark:border-rose-500 focus:border-rose-500 text-rose-600" : "border-zinc-200 dark:border-zinc-700 focus:border-primary text-primary"}`}
                      />
                    </div>
                  </div>
                  {hasError && (
                    <div className="flex items-start gap-2 px-3 py-2.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl">
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-500 shrink-0 mt-0.5" />
                      <p className="text-[10px] font-black text-rose-600 dark:text-rose-400 leading-snug">
                        Le prix d&apos;achat ({Number(formData.buyingPrice).toLocaleString("fr-FR")} XOF) est supérieur au prix de vente ({Number(formData.sellingPrice).toLocaleString("fr-FR")} XOF). Vous vendrez à perte — corrigez les prix avant de continuer.
                      </p>
                    </div>
                  )}
                  {!hasError && margin !== null && (
                    <p className="text-[10px] font-black text-emerald-600 dark:text-emerald-400">
                      Marge : {margin}% — {(Number(formData.sellingPrice) - Number(formData.buyingPrice)).toLocaleString("fr-FR")} XOF par unité
                    </p>
                  )}
                </>
              );
            })()}

            {/* Switch Pack / Kit */}
            <div className="flex flex-col gap-3 pt-1">
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/40 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <Boxes className="h-4 w-4 text-primary shrink-0" />
                  <div>
                    <p className="text-xs font-black text-zinc-900 dark:text-zinc-100">
                      Ce produit est un Pack / Kit (composé d&apos;autres produits)
                    </p>
                    <p className="text-[10px] text-zinc-500 font-medium">
                      Le stock est calculé automatiquement depuis ses produits unitaires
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
                  className="h-4 w-4 accent-primary rounded cursor-pointer"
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

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                  {isPackMode ? "Stock (auto)" : "Stock"}
                </label>
                <input
                  type="number"
                  disabled={isPackMode}
                  value={isPackMode ? 0 : formData.stockQty}
                  onChange={(e) => setFormData({ ...formData, stockQty: parseFloat(e.target.value) })}
                  title={isPackMode ? "Le stock d'un pack est calculé automatiquement à partir du stock de ses unités composantes." : undefined}
                  className="w-full px-4 py-2.5 md:py-3 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Alerte</label>
                <input
                  type="number"
                  value={formData.minStockQty}
                  onChange={(e) => setFormData({ ...formData, minStockQty: parseFloat(e.target.value) })}
                  className="w-full px-4 py-2.5 md:py-3 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Unité</label>
              <select
                value={formData.unitId}
                onChange={(e) => setFormData({ ...formData, unitId: e.target.value })}
                className="w-full px-3 py-2.5 md:py-3 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({u.abbreviation})</option>
                ))}
              </select>
            </div>

            <div className="mt-1 flex items-center gap-3">
              <input
                type="checkbox"
                id="isActive"
                checked={formData.isActive}
                onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                className="h-4 w-4 text-primary border-zinc-300 rounded"
              />
              <label htmlFor="isActive" className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Produit disponible à la vente
              </label>
            </div>
          </div>

          <div className="md:col-span-2 flex gap-3 mt-4 border-t pt-4 border-zinc-100 dark:border-zinc-800">
            <Button type="button" variant="outline" className="flex-1 h-11 text-xs" onClick={() => setIsModalOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" variant="primary" className="flex-1 h-11 text-xs" loading={isSubmitting}>
              {selectedProduct ? "Enregistrer" : "Ajouter"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleDelete}
        title={selectedProduct?.stockQty === 0 ? "Désactiver / Archiver le doublon" : "Désactiver le produit"}
        message={
          selectedProduct && selectedProduct.stockQty > 0
            ? `Attention : Le produit "${selectedProduct.name}" a encore un stock disponible de ${selectedProduct.stockQty} unité(s). Veuillez d'abord transférer ou épuiser son stock avant de désactiver cette ligne dupliquée, ou confirmer pour la désactiver immédiatement.`
            : `Confirmer la désactivation de "${selectedProduct?.name}" (Stock: 0) ? La ligne sera archivée (isActive: false) et ne sera plus proposée en caisse ni dans les transferts.`
        }
        confirmLabel={selectedProduct?.stockQty === 0 ? "Archiver le doublon" : "Désactiver"}
        variant="danger"
      />

      {/* ── Modal : Lots / Arrivages ───────────────────────────────────── */}
      <Modal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        title={`Lots — ${productForDetail?.name ?? ""}`}
        size="lg"
      >
        <div className="flex flex-col gap-5 p-1 max-h-[80vh] overflow-y-auto">

          {/* Historique des lots */}
          <div className="flex flex-col gap-2">
            <h4 className="text-[10px] font-black text-primary uppercase tracking-widest flex items-center gap-2">
              <Clock className="h-3 w-3" /> Historique des lots
            </h4>
            {loadingDetail ? (
              <div className="flex justify-center py-6">
                <RefreshCw className="h-5 w-5 animate-spin text-zinc-400" />
              </div>
            ) : batches.length === 0 ? (
              <p className="text-[11px] text-zinc-400 font-bold py-4 text-center">Aucun lot enregistré</p>
            ) : (
              <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                {batches.map((b) => (
                  <div
                    key={b.id}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${
                      b.isExpired
                        ? "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/50"
                        : b.isExpiringSoon
                        ? "bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-900/50"
                        : "bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700"
                    }`}
                  >
                    <div>
                      <p className="text-xs font-black text-foreground">#{b.batchNumber}</p>
                      <p className="text-[10px] font-bold text-zinc-500">
                        {b.quantity} unité{b.quantity !== 1 ? "s" : ""} · {formatPrice(b.buyingPrice)} /u
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      {b.expiresAt && (
                        <p className={`text-[10px] font-black uppercase tracking-wider ${
                          b.isExpired ? "text-red-600" : b.isExpiringSoon ? "text-orange-600" : "text-zinc-500"
                        }`}>
                          {b.isExpired ? "Expiré" : b.isExpiringSoon ? "Bientôt" : "Exp."} {formatDate(b.expiresAt)}
                        </p>
                      )}
                      <p className="text-[10px] text-zinc-400 font-bold">Reçu {formatDate(b.receivedAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Formulaire arrivage */}
          <form onSubmit={handleAddBatch} className="flex flex-col gap-4 pt-4 border-t border-zinc-200 dark:border-zinc-700">
            <h4 className="text-[10px] font-black text-primary uppercase tracking-widest flex items-center gap-2">
              <Archive className="h-3 w-3" /> Enregistrer un arrivage
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">N° de lot <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  placeholder="LOT-2026-001"
                  value={batchForm.batchNumber}
                  onChange={(e) => setBatchForm({ ...batchForm, batchNumber: e.target.value })}
                  className="w-full px-3 py-2.5 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Quantité <span className="text-red-500">*</span></label>
                <input
                  type="number"
                  min={1}
                  value={batchForm.quantity}
                  onChange={(e) => setBatchForm({ ...batchForm, quantity: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Prix d'achat /u</label>
                <input
                  type="number"
                  min={0}
                  value={batchForm.buyingPrice}
                  onChange={(e) => setBatchForm({ ...batchForm, buyingPrice: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Date de péremption</label>
                <input
                  type="date"
                  value={batchForm.expiresAt}
                  onChange={(e) => setBatchForm({ ...batchForm, expiresAt: e.target.value })}
                  className="w-full px-3 py-2.5 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
                />
              </div>
              <div className="col-span-2 flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Date de réception</label>
                <input
                  type="date"
                  value={batchForm.receivedAt}
                  onChange={(e) => setBatchForm({ ...batchForm, receivedAt: e.target.value })}
                  className="w-full px-3 py-2.5 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
                />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="button" variant="outline" className="flex-1 h-11 text-xs" onClick={() => setIsBatchModalOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" variant="primary" className="flex-1 h-11 text-xs" loading={submittingBatch}>
                Enregistrer le lot
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* ── Modal : Composition du kit ─────────────────────────────────── */}
      <Modal
        isOpen={isKitModalOpen}
        onClose={() => setIsKitModalOpen(false)}
        title={`Composition kit — ${productForDetail?.name ?? ""}`}
        size="lg"
      >
        <div className="flex flex-col gap-5 p-1 max-h-[80vh] overflow-y-auto">

          {/* Liste des composants */}
          <div className="flex flex-col gap-2">
            <h4 className="text-[10px] font-black text-primary uppercase tracking-widest flex items-center gap-2">
              <Layers className="h-3 w-3" /> Composants du kit
            </h4>
            {loadingDetail ? (
              <div className="flex justify-center py-6">
                <RefreshCw className="h-5 w-5 animate-spin text-zinc-400" />
              </div>
            ) : kitComponents.length === 0 ? (
              <p className="text-[11px] text-zinc-400 font-bold py-4 text-center">
                Aucun composant — ce produit n'est pas encore configuré comme kit
              </p>
            ) : (
              <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                {kitComponents.map((comp) => (
                  <div
                    key={comp.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-black text-foreground truncate">
                        {comp.componentProduct?.name ?? comp.componentProductId}
                      </p>
                      <p className="text-[10px] font-bold text-zinc-500">
                        × {comp.quantity} · Stock: {comp.componentProduct?.stockQty ?? "—"}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDeleteComponent(comp.id)}
                      className="p-1.5 hover:bg-red-100 dark:hover:bg-red-950/20 rounded-lg transition-colors flex-shrink-0"
                    >
                      <X className="h-3.5 w-3.5 text-red-500" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Formulaire ajout composant */}
          <form onSubmit={handleAddComponent} className="flex flex-col gap-4 pt-4 border-t border-zinc-200 dark:border-zinc-700">
            <h4 className="text-[10px] font-black text-primary uppercase tracking-widest flex items-center gap-2">
              <Plus className="h-3 w-3" /> Ajouter un composant
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Produit composant <span className="text-red-500">*</span></label>
                <select
                  value={componentForm.componentProductId}
                  onChange={(e) => setComponentForm({ ...componentForm, componentProductId: e.target.value })}
                  className="w-full px-3 py-2.5 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
                >
                  <option value="">Sélectionner un produit...</option>
                  {products
                    .filter((p) => p.id !== productForDetail?.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.sku ? `(${p.sku})` : ""}
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Quantité <span className="text-red-500">*</span></label>
                <input
                  type="number"
                  min={1}
                  value={componentForm.quantity}
                  onChange={(e) => setComponentForm({ ...componentForm, quantity: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none focus:border-primary transition-all"
                />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="button" variant="outline" className="flex-1 h-11 text-xs" onClick={() => setIsKitModalOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" variant="primary" className="flex-1 h-11 text-xs" loading={submittingComponent}>
                Ajouter
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* ── MODALE SCANNER DE CODE-BARRES (Webcam / Caméra Smartphone) ── */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={(code) => {
          setFormData((prev) => ({ ...prev, barcode: code }));
          setIsScannerOpen(false);
          showToast(`Code-barres scanné avec succès : ${code}`, "success");
        }}
        title="Scanner l'article"
        subtitle="Visez le code-barres ou QR code présent sur le produit physique"
      />

      {/* ── MODALE D'IMPRESSION D'ÉTIQUETTE CODE-BARRES / QR CODE ── */}
      <ProductLabelModal
        isOpen={isLabelModalOpen}
        onClose={() => setIsLabelModalOpen(false)}
        product={labelProduct}
        shopName={shops.find((s) => s.id === (labelProduct?.shopId || formData.shopId))?.name}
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