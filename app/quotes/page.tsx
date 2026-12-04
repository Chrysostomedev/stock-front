"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import AppLayout from "@/components/layouts/AppLayout";
import Button from "@/components/ui/Button";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { useToast } from "@/contexts/ToastContext";
import { useAuth } from "@/hooks/useAuth";
import { useDashboardShop } from "@/contexts/DashboardShopContext";
import QuoteService from "@/services/quote.service";
import ProductService, { Product } from "@/services/product.service";
import CustomerService, { Customer } from "@/services/customer.service";
import CashSessionService from "@/services/super/cashSession.service";
import QuincCashSessionService from "@/services/quinc/cashSession.service";
import {
  Quote,
  QuoteStatus,
  QuotePaymentMethod,
  CreateQuotePayload,
  UpdateQuotePayload,
} from "@/types/quote.types";
import {
  FileText,
  Plus,
  Search,
  Printer,
  Download,
  MessageCircle,
  Edit3,
  ShoppingCart,
  Trash2,
  X,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RefreshCw,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Package,
  Banknote,
  Smartphone,
  CreditCard,
  Wallet,
  ChevronLeft,
  ChevronRight,
  Send,
} from "lucide-react";

const fmt = (n: number) =>
  new Intl.NumberFormat("fr-FR").format(Math.round(Number(n) || 0));

const getDefaultValidUntilDate = () => {
  const d = new Date();
  d.setDate(d.getDate() + 15);
  return d.toISOString().split("T")[0];
};

const STATUS_META: Record<
  QuoteStatus,
  { label: string; classes: string; dot: string }
> = {
  DRAFT: {
    label: "Brouillon",
    classes:
      "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700",
    dot: "bg-slate-400",
  },
  SENT: {
    label: "Envoyé",
    classes:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
    dot: "bg-blue-500",
  },
  ACCEPTED: {
    label: "Accepté",
    classes:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    dot: "bg-emerald-500",
  },
  REJECTED: {
    label: "Refusé",
    classes:
      "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
    dot: "bg-red-500",
  },
  EXPIRED: {
    label: "Expiré",
    classes:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    dot: "bg-amber-500",
  },
  CONVERTED: {
    label: "Converti en vente",
    classes:
      "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800",
    dot: "bg-purple-500",
  },
};

interface EditableQuoteLine {
  productId: string;
  productName: string;
  productSku?: string;
  sellingPrice: number;
  wholeSalePrice?: number;
  stockQty?: number;
  quantity: number;
  unitPrice: number;
  discount: number;
  customPriceTouched?: boolean;
}

export default function QuotesPage() {
  const { user } = useAuth();
  const { shopId: dashboardShopId, currentShop } = useDashboardShop();
  const { showToast } = useToast();

  const activeShopId = useMemo(
    () => dashboardShopId || currentShop?.id || user?.shopId || "",
    [dashboardShopId, currentShop?.id, user?.shopId]
  );
  const currency = currentShop?.currency || "XOF";

  // Liste des devis & pagination
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(30);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Filtres
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<QuoteStatus | "">("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Catalogue produits & clients pour la modale création/édition
  const [products, setProducts] = useState<Product[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");

  // État Modale Création / Édition
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState<Quote | null>(null);
  const [savingQuote, setSavingQuote] = useState(false);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [useWholesalePrice, setUseWholesalePrice] = useState(false);
  const [globalDiscount, setGlobalDiscount] = useState<number>(0);
  const [taxAmount, setTaxAmount] = useState<number>(0);
  const [validUntil, setValidUntil] = useState<string>(getDefaultValidUntilDate());
  const [notes, setNotes] = useState<string>(
    "Devis valable 15 jours. Livraison sous 48h."
  );
  const [quoteStatus, setQuoteStatus] = useState<Exclude<QuoteStatus, "CONVERTED">>("DRAFT");
  const [lines, setLines] = useState<EditableQuoteLine[]>([]);

  // État Modale Conversion en Vente
  const [convertTarget, setConvertTarget] = useState<Quote | null>(null);
  const [convertMethod, setConvertMethod] = useState<QuotePaymentMethod>("CASH");
  const [convertAmountReceived, setConvertAmountReceived] = useState<string>("");
  const [convertReference, setConvertReference] = useState<string>("");
  const [convertNotes, setConvertNotes] = useState<string>("");
  const [activeCashSessionId, setActiveCashSessionId] = useState<string | undefined>(undefined);
  const [converting, setConverting] = useState(false);

  // État Modale Détail / Succès création devis
  const [previewQuote, setPreviewQuote] = useState<Quote | null>(null);
  const [pdfLoadingId, setPdfLoadingId] = useState<string | null>(null);

  // État Suppression
  const [deleteTarget, setDeleteTarget] = useState<Quote | null>(null);

  // État Modale Envoi Devis par Email (PDF A4 joint)
  const [emailTarget, setEmailTarget] = useState<Quote | null>(null);
  const [emailRecipient, setEmailRecipient] = useState("");
  const [emailCustomMessage, setEmailCustomMessage] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);

  // Debounce recherche liste devis
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  // Chargement des devis
  const loadQuotes = useCallback(async () => {
    if (!activeShopId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await QuoteService.getAll({
        shopId: activeShopId,
        status: statusFilter || undefined,
        search: debouncedSearch || undefined,
        fromDate: fromDate ? new Date(fromDate).toISOString() : undefined,
        toDate: toDate
          ? new Date(`${toDate}T23:59:59.999Z`).toISOString()
          : undefined,
        page,
        limit,
      });
      setQuotes(res.data);
      setTotal(res.total);
      setTotalPages(Math.max(1, res.totalPages));
    } catch (err: any) {
      showToast(
        err?.response?.data?.message ||
        "Impossible de charger la liste des devis.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [activeShopId, statusFilter, debouncedSearch, fromDate, toDate, page, limit, showToast]);

  useEffect(() => {
    loadQuotes();
  }, [loadQuotes]);

  // Chargement des clients et produits de la boutique active quand la modale s'ouvre ou que la boutique change
  const loadFormCatalog = useCallback(
    async (searchQuery = "") => {
      if (!activeShopId) return;
      setLoadingProducts(true);
      try {
        const prodRes = await ProductService.getAll({
          shopId: activeShopId,
          page: 1,
          limit: 60,
          ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
        });
        const rawList: Product[] = Array.isArray(prodRes?.data)
          ? prodRes.data
          : Array.isArray(prodRes)
            ? prodRes
            : [];
        // Filtrage strict par activeShopId pour garantir qu'aucun produit en cache d'une autre boutique n'apparaisse
        const shopFiltered = rawList.filter(
          (p) =>
            p.isActive !== false &&
            (!p.shopId ||
              p.shopId === activeShopId ||
              (p as any).shop?.id === activeShopId)
        );
        setProducts(shopFiltered);
      } catch {
        // ignore
      } finally {
        setLoadingProducts(false);
      }
    },
    [activeShopId]
  );

  // Réinitialiser la page et recharger quand on change de boutique dans le ShopSelector
  useEffect(() => {
    setPage(1);
    if (isFormOpen && !editingQuote) {
      setLines([]);
      loadFormCatalog(productSearch);
    }
  }, [activeShopId]);

  useEffect(() => {
    if (!isFormOpen) return;
    const t = setTimeout(() => {
      loadFormCatalog(productSearch);
    }, 300);
    return () => clearTimeout(t);
  }, [isFormOpen, productSearch, loadFormCatalog]);

  useEffect(() => {
    if (!isFormOpen) return;
    CustomerService.getAll()
      .then((res) => {
        const list = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
            ? res
            : [];
        setCustomers(list);
      })
      .catch(() => { });
  }, [isFormOpen]);

  // Ouvrir modale Nouveau Devis
  const handleOpenCreate = () => {
    setEditingQuote(null);
    setSelectedCustomerId("");
    setCustomerName("");
    setCustomerPhone("");
    setCustomerEmail("");
    setCustomerAddress("");
    setCustomerSearch("");
    setUseWholesalePrice(false);
    setGlobalDiscount(0);
    setTaxAmount(0);
    setValidUntil(getDefaultValidUntilDate());
    setNotes("Devis valable 15 jours. Livraison sous 48h.");
    setQuoteStatus("DRAFT");
    setLines([]);
    setProductSearch("");
    setIsFormOpen(true);
  };

  // Ouvrir modale Édition Devis (avec récupération complète des items si nécessaire)
  const handleOpenEdit = async (quote: Quote) => {
    if (quote.status === "CONVERTED") {
      showToast("Un devis converti en vente ne peut plus être modifié.", "error");
      return;
    }

    let fullQuote = quote;
    if (!Array.isArray(quote.items) || quote.items.length === 0) {
      try {
        fullQuote = await QuoteService.getById(quote.id);
      } catch {
        // fallback sur quote
      }
    }

    setEditingQuote(fullQuote);
    setSelectedCustomerId(fullQuote.customerId || "");
    setCustomerName(
      fullQuote.customerName ||
      fullQuote.customer?.name ||
      [fullQuote.customer?.firstName, fullQuote.customer?.lastName]
        .filter(Boolean)
        .join(" ") ||
      ""
    );
    setCustomerPhone(fullQuote.customerPhone || fullQuote.customer?.phone || "");
    setCustomerEmail(fullQuote.customerEmail || fullQuote.customer?.email || "");
    setCustomerAddress(
      fullQuote.customerAddress || fullQuote.customer?.address || ""
    );
    setCustomerSearch("");
    setUseWholesalePrice(Boolean(fullQuote.useWholesalePrice));
    setGlobalDiscount(Number(fullQuote.discountAmount) || 0);
    setTaxAmount(Number(fullQuote.taxAmount) || 0);
    setValidUntil(
      fullQuote.validUntil
        ? new Date(fullQuote.validUntil).toISOString().split("T")[0]
        : getDefaultValidUntilDate()
    );
    setNotes(fullQuote.notes || "");
    setQuoteStatus(
      (fullQuote.status as Exclude<QuoteStatus, "CONVERTED">) || "DRAFT"
    );
    setLines(
      (fullQuote.items || []).map((it) => {
        const matchedProd = products.find((p) => p.id === it.productId);
        return {
          productId: it.productId,
          productName:
            it.productName ||
            it.product?.name ||
            matchedProd?.name ||
            "Article",
          productSku:
            it.productSku || it.product?.sku || matchedProd?.sku || "",
          sellingPrice:
            Number(
              it.product?.sellingPrice ??
              matchedProd?.sellingPrice ??
              it.unitPrice
            ) || 0,
          wholeSalePrice:
            it.product?.wholeSalePrice !== undefined
              ? Number(it.product.wholeSalePrice)
              : matchedProd?.wholeSalePrice !== undefined
                ? Number(matchedProd.wholeSalePrice)
                : undefined,
          quantity: Number(it.quantity) || 1,
          unitPrice: Number(it.unitPrice) || 0,
          discount: Number(it.discount) || 0,
          customPriceTouched: true,
        };
      })
    );
    setProductSearch("");
    setIsFormOpen(true);
  };

  // Bascule Prix de Gros / Prix Détail (croise aussi avec le catalogue products chargé)
  const handleToggleWholesale = (checked: boolean) => {
    setUseWholesalePrice(checked);
    setLines((prev) =>
      prev.map((line) => {
        const catalogProd = products.find((p) => p.id === line.productId);
        const wholesale =
          line.wholeSalePrice ??
          (catalogProd?.wholeSalePrice !== undefined
            ? Number(catalogProd.wholeSalePrice)
            : undefined);
        const retail =
          line.sellingPrice || Number(catalogProd?.sellingPrice) || line.unitPrice;
        const targetPrice =
          checked && wholesale && wholesale > 0 ? wholesale : retail;
        return {
          ...line,
          sellingPrice: retail,
          wholeSalePrice: wholesale,
          unitPrice: targetPrice,
        };
      })
    );
  };

  // Ajouter un produit au devis (même si stock = 0)
  const handleAddProductToQuote = (product: Product) => {
    const defaultPrice =
      useWholesalePrice && product.wholeSalePrice && product.wholeSalePrice > 0
        ? Number(product.wholeSalePrice)
        : Number(product.sellingPrice) || 0;

    setLines((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        return prev.map((l) =>
          l.productId === product.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          productSku: product.sku || product.barcode || "",
          sellingPrice: Number(product.sellingPrice) || 0,
          wholeSalePrice:
            product.wholeSalePrice !== undefined
              ? Number(product.wholeSalePrice)
              : undefined,
          stockQty:
            product.stockQty ??
            (product as unknown as Record<string, number>).stockQuantity ??
            0,
          quantity: 1,
          unitPrice: defaultPrice,
          discount: 0,
        },
      ];
    });
  };

  // Sélectionner un client existant
  const handleSelectCustomer = (cust: Customer | null) => {
    if (!cust) {
      setSelectedCustomerId("");
      return;
    }
    const fullName =
      cust.name ||
      [(cust as any).firstName, (cust as any).lastName]
        .filter(Boolean)
        .join(" ");
    setSelectedCustomerId(cust.id);
    setCustomerName(fullName);
    setCustomerPhone(cust.phone || "");
    setCustomerEmail(cust.email || "");
    setCustomerAddress(cust.address || "");
    setCustomerSearch("");
  };

  // Calculs temps réel du devis en édition
  const formTotals = useMemo(() => {
    const subtotal = lines.reduce((acc, l) => {
      const lineTotal = Math.max(
        0,
        (Number(l.unitPrice) || 0) * (Number(l.quantity) || 0) -
        (Number(l.discount) || 0)
      );
      return acc + lineTotal;
    }, 0);
    const disc = Math.max(0, Number(globalDiscount) || 0);
    const tax = Math.max(0, Number(taxAmount) || 0);
    const totalAmount = Math.max(0, subtotal - disc + tax);
    return { subtotal, discountAmount: disc, taxAmount: tax, totalAmount };
  }, [lines, globalDiscount, taxAmount]);

  // Sauvegarder le devis (POST ou PATCH)
  const handleSaveQuote = async () => {
    if (!activeShopId || !user?.id) {
      showToast("Boutique ou utilisateur non identifié.", "error");
      return;
    }
    if (lines.length === 0) {
      showToast("Ajoutez au moins un article au devis.", "error");
      return;
    }

    setSavingQuote(true);
    try {
      const basePayload: CreateQuotePayload = {
        shopId: activeShopId,
        userId: user.id,
        ...(selectedCustomerId ? { customerId: selectedCustomerId } : {}),
        ...(customerName.trim() ? { customerName: customerName.trim() } : {}),
        ...(customerPhone.trim() ? { customerPhone: customerPhone.trim() } : {}),
        ...(customerEmail.trim() ? { customerEmail: customerEmail.trim() } : {}),
        ...(customerAddress.trim()
          ? { customerAddress: customerAddress.trim() }
          : {}),
        useWholesalePrice,
        discountAmount: formTotals.discountAmount,
        taxAmount: formTotals.taxAmount,
        ...(validUntil
          ? { validUntil: new Date(`${validUntil}T23:59:59.000Z`).toISOString() }
          : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        items: lines.map((l) => ({
          productId: l.productId,
          quantity: Math.max(1, Number(l.quantity) || 1),
          unitPrice: Math.max(0, Number(l.unitPrice) || 0),
          discount: Math.max(0, Number(l.discount) || 0),
        })),
      };

      if (editingQuote) {
        const updatePayload: UpdateQuotePayload = {
          ...basePayload,
          status: quoteStatus,
        };
        const updated = await QuoteService.update(editingQuote.id, updatePayload);
        showToast(`Devis ${updated.quoteNumber} mis à jour !`, "success");
        setIsFormOpen(false);
        await loadQuotes();
      } else {
        const created = await QuoteService.create(basePayload);
        showToast(`Devis ${created.quoteNumber} créé avec succès !`, "success");
        setIsFormOpen(false);
        setPreviewQuote(created);
        await loadQuotes();
      }
    } catch (err: any) {
      showToast(
        err?.response?.data?.message ||
        "Erreur lors de l'enregistrement du devis.",
        "error"
      );
    } finally {
      setSavingQuote(false);
    }
  };

  // Changement rapide de statut depuis le tableau
  const handleQuickStatusChange = async (
    quote: Quote,
    newStatus: Exclude<QuoteStatus, "CONVERTED">
  ) => {
    if (quote.status === "CONVERTED" || quote.status === newStatus) return;
    try {
      await QuoteService.update(quote.id, { status: newStatus });
      showToast(
        `Statut du devis ${quote.quoteNumber} passé à "${STATUS_META[newStatus].label}"`,
        "success"
      );
      setQuotes((prev) =>
        prev.map((q) => (q.id === quote.id ? { ...q, status: newStatus } : q))
      );
    } catch (err: any) {
      showToast(
        err?.response?.data?.message || "Impossible de modifier le statut.",
        "error"
      );
    }
  };

  // PDF Preview / Download (avec passage de quote et currentShop pour impression/PDF A4 100% résiliente)
  const handlePreviewPdf = async (quote: Quote) => {
    setPdfLoadingId(quote.id);
    try {
      await QuoteService.previewQuotePdf(
        quote.id,
        quote.quoteNumber,
        quote,
        currentShop
      );
    } catch (err: any) {
      showToast(
        err?.response?.data?.message || "Impossible de générer le PDF du devis.",
        "error"
      );
    } finally {
      setPdfLoadingId(null);
    }
  };

  const handleDownloadPdf = async (quote: Quote) => {
    setPdfLoadingId(quote.id);
    try {
      await QuoteService.downloadQuotePdf(
        quote.id,
        quote.quoteNumber,
        quote,
        currentShop
      );
      showToast(`Document ${quote.quoteNumber} prêt`, "success");
    } catch (err: any) {
      showToast(
        err?.response?.data?.message || "Impossible de télécharger le PDF.",
        "error"
      );
    } finally {
      setPdfLoadingId(null);
    }
  };

  // Partage WhatsApp
  const handleShareWhatsApp = (quote: Quote) => {
    const rawPhone = quote.customerPhone || quote.customer?.phone || "";
    const cleanPhone = rawPhone.replace(/[^\d]/g, "");
    const clientLabel =
      quote.customerName ||
      quote.customer?.name ||
      [quote.customer?.firstName, quote.customer?.lastName]
        .filter(Boolean)
        .join(" ") ||
      "Client";
    const itemsSummary = (quote.items || [])
      .slice(0, 8)
      .map(
        (it) =>
          `• ${it.productName || it.product?.name || "Article"} x${it.quantity} : ${fmt(
            it.totalPrice
          )} ${currency}`
      )
      .join("\n");
    const validityText = quote.validUntil
      ? `\n📅 Valable jusqu'au : ${new Date(quote.validUntil).toLocaleDateString(
        "fr-FR"
      )}`
      : "";

    const message =
      `Bonjour ${clientLabel},\n\n` +
      `Voici le récapitulatif de votre *Devis / Facture Proforma N° ${quote.quoteNumber}* :\n\n` +
      `${itemsSummary}\n\n` +
      `💰 *Montant Total : ${fmt(quote.totalAmount)} ${currency}*` +
      `${validityText}\n\n` +
      `Merci pour votre confiance !`;

    const encoded = encodeURIComponent(message);
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  // Ouvrir la modale « Convertir en Vente »
  const handleOpenConvertModal = async (quote: Quote) => {
    if (quote.status === "CONVERTED") {
      showToast("Ce devis a déjà été converti en vente.", "info");
      return;
    }
    setConvertTarget(quote);
    setConvertMethod("CASH");
    setConvertAmountReceived(String(Math.round(quote.totalAmount)));
    setConvertReference("");
    setConvertNotes(`Conversion du devis ${quote.quoteNumber}`);

    // Récupérer automatiquement la session de caisse active
    if (user?.id) {
      try {
        const superSession = await CashSessionService.getActive(user.id);
        if (superSession?.id) {
          setActiveCashSessionId(superSession.id);
          return;
        }
      } catch {
        // ignore
      }
      if (activeShopId) {
        try {
          const quincSession = await QuincCashSessionService.getActive(
            activeShopId,
            user.id
          );
          if (quincSession?.id) {
            setActiveCashSessionId(quincSession.id);
            return;
          }
        } catch {
          // ignore
        }
      }
    }
    setActiveCashSessionId(undefined);
  };

  // Exécuter la conversion Devis -> Vente
  const handleConfirmConvertToSale = async () => {
    if (!convertTarget || !user?.id) return;
    setConverting(true);
    try {
      const res = await QuoteService.convertToSale(convertTarget.id, {
        userId: user.id,
        ...(activeCashSessionId ? { cashSessionId: activeCashSessionId } : {}),
        payments: [
          {
            method: convertMethod,
            amount: Number(convertTarget.totalAmount) || 0,
            ...(convertReference.trim()
              ? { reference: convertReference.trim() }
              : {}),
          },
        ],
        ...(convertNotes.trim() ? { notes: convertNotes.trim() } : {}),
      });

      showToast(
        `Devis ${convertTarget.quoteNumber} converti en vente avec succès !`,
        "success"
      );
      setConvertTarget(null);
      setQuotes((prev) =>
        prev.map((q) =>
          q.id === convertTarget.id
            ? {
              ...q,
              status: "CONVERTED",
              convertedSaleId: res?.sale?.id || q.convertedSaleId,
            }
            : q
        )
      );
      ProductService.invalidateCache();
    } catch (err: any) {
      showToast(
        err?.response?.data?.message ||
        "Erreur lors de la conversion du devis en vente.",
        "error"
      );
    } finally {
      setConverting(false);
    }
  };

  // Supprimer un devis
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await QuoteService.delete(deleteTarget.id);
      showToast(`Devis ${deleteTarget.quoteNumber} supprimé.`, "success");
      setQuotes((prev) => prev.filter((q) => q.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err: any) {
      showToast(
        err?.response?.data?.message || "Impossible de supprimer ce devis.",
        "error"
      );
    }
  };

  // Ouvrir modale Envoi par Email
  const handleOpenEmailModal = (quote: Quote) => {
    setEmailTarget(quote);
    setEmailRecipient(quote.customerEmail || quote.customer?.email || "");
    setEmailCustomMessage("");
  };

  // Envoyer le devis par email (PDF A4 joint)
  const handleConfirmSendQuoteEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailTarget) return;
    const cleanEmail = emailRecipient.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      showToast("Veuillez renseigner une adresse email valide.", "error");
      return;
    }

    setSendingEmail(true);
    try {
      const res = await QuoteService.sendEmail(emailTarget.id, {
        email: cleanEmail,
        message: emailCustomMessage.trim() || undefined,
      });
      showToast(
        res?.message || `Devis envoyé à ${res?.sentTo || cleanEmail}`,
        "success"
      );
      setEmailTarget(null);
      await loadQuotes();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      showToast(
        Array.isArray(msg)
          ? msg.join(", ")
          : msg || "Impossible d'envoyer le devis par email.",
        "error"
      );
    } finally {
      setSendingEmail(false);
    }
  };

  // KPIs résumés
  const kpis = useMemo(() => {
    const totalCount = total || quotes.length;
    const pendingCount = quotes.filter(
      (q) => q.status === "DRAFT" || q.status === "SENT"
    ).length;
    const acceptedCount = quotes.filter((q) => q.status === "ACCEPTED").length;
    const convertedCount = quotes.filter((q) => q.status === "CONVERTED").length;
    const totalValue = quotes.reduce(
      (acc, q) => acc + (Number(q.totalAmount) || 0),
      0
    );
    return {
      totalCount,
      pendingCount,
      acceptedCount,
      convertedCount,
      totalValue,
    };
  }, [quotes, total]);

  // Filtrage autocomplete clients
  const filteredCustomers = useMemo(() => {
    const q = customerSearch.toLowerCase().trim();
    if (!q) return customers.slice(0, 8);
    return customers
      .filter((c) => {
        const name =
          c.name ||
          [(c as any).firstName, (c as any).lastName].filter(Boolean).join(" ");
        return (
          name.toLowerCase().includes(q) ||
          (c.phone && c.phone.toLowerCase().includes(q))
        );
      })
      .slice(0, 8);
  }, [customers, customerSearch]);

  return (
    <AppLayout
      title="Devis & Factures Proforma"
      subtitle="Établissez vos devis, générez les PDF A4 et convertissez-les en vente en 1 clic"
      rightElement={
        <Button
          onClick={handleOpenCreate}
          size="sm"
          className="flex items-center gap-2 text-xs font-black"
        >
          <Plus className="h-4 w-4" />
          <span>Nouveau Devis</span>
        </Button>
      }
    >
      {/* ── CARTES KPI ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
              Total Devis
            </span>
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-zinc-900 dark:text-zinc-50 mt-2">
            {kpis.totalCount}
          </p>
          <p className="text-[11px] font-bold text-zinc-400 mt-0.5">
            Volume : {fmt(kpis.totalValue)} {currency}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
              Brouillons & Envoyés
            </span>
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-zinc-900 dark:text-zinc-50 mt-2">
            {kpis.pendingCount}
          </p>
          <p className="text-[11px] font-bold text-zinc-400 mt-0.5">
            En attente de retour client
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
              Devis Acceptés
            </span>
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-2">
            {kpis.acceptedCount}
          </p>
          <p className="text-[11px] font-bold text-zinc-400 mt-0.5">
            Prêts à être encaissés
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
              Convertis en Vente
            </span>
            <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400">
              <ShoppingCart className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-2">
            {kpis.convertedCount}
          </p>
          <p className="text-[11px] font-bold text-zinc-400 mt-0.5">
            Facturés & déduits du stock
          </p>
        </div>
      </div>

      {/* ── BARRE DE FILTRES ── */}
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 mb-5 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          {/* Recherche */}
          <div className="relative lg:col-span-4">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="N° devis (DEV-...), nom ou téléphone client..."
              className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 pl-10 pr-8 py-2.5 text-xs font-bold text-foreground placeholder-zinc-400 outline-none focus:border-primary"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Filtre statut */}
          <div className="lg:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as QuoteStatus | "");
                setPage(1);
              }}
              className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 px-3 py-2.5 text-xs font-bold text-foreground outline-none focus:border-primary cursor-pointer"
            >
              <option value="">Tous les statuts</option>
              <option value="DRAFT">Brouillon (DRAFT)</option>
              <option value="SENT">Envoyé (SENT)</option>
              <option value="ACCEPTED">Accepté (ACCEPTED)</option>
              <option value="REJECTED">Refusé (REJECTED)</option>
              <option value="EXPIRED">Expiré (EXPIRED)</option>
              <option value="CONVERTED">Converti en vente (CONVERTED)</option>
            </select>
          </div>

          {/* Dates */}
          <div className="lg:col-span-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              title="Date de début"
              className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-bold text-foreground outline-none focus:border-primary"
            />
          </div>
          <div className="lg:col-span-2">
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              title="Date de fin"
              className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-bold text-foreground outline-none focus:border-primary"
            />
          </div>

          {/* Boutons reset / refresh */}
          <div className="lg:col-span-1 flex items-center justify-end gap-2">
            {(search || statusFilter || fromDate || toDate) && (
              <button
                onClick={() => {
                  setSearch("");
                  setStatusFilter("");
                  setFromDate("");
                  setToDate("");
                  setPage(1);
                }}
                title="Réinitialiser les filtres"
                className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={loadQuotes}
              title="Actualiser"
              className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* ── TABLEAU / LISTE DES DEVIS ── */}
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center gap-3 text-zinc-400">
            <RefreshCw className="h-7 w-7 animate-spin text-primary" />
            <span className="text-xs font-bold">Chargement des devis...</span>
          </div>
        ) : quotes.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center justify-center">
            <div className="h-14 w-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
              <FileText className="h-7 w-7" />
            </div>
            <h3 className="text-sm font-black text-zinc-800 dark:text-zinc-100">
              Aucun devis / facture proforma trouvé
            </h3>
            <p className="text-xs text-zinc-400 mt-1 max-w-md">
              Créez un devis personnalisé avec prix détail ou prix de gros sans impacter votre stock, puis imprimez le PDF A4 ou convertissez-le en vente.
            </p>
            <Button
              onClick={handleOpenCreate}
              size="sm"
              className="mt-4 flex items-center gap-2 text-xs"
            >
              <Plus className="h-4 w-4" />
              <span>Créer un premier devis</span>
            </Button>
          </div>
        ) : (
          <>
            {/* ── VUE CARTES MOBILE & TABLETTE PORTRAIT (md:hidden) — Zéro scroll horizontal ── */}
            <div className="md:hidden divide-y divide-zinc-100 dark:divide-zinc-800">
              {quotes.map((q) => {
                const statusInfo = STATUS_META[q.status] || STATUS_META.DRAFT;
                const isConverted = q.status === "CONVERTED";
                const isExpiredDate =
                  q.validUntil &&
                  new Date(q.validUntil) < new Date() &&
                  !isConverted &&
                  q.status !== "REJECTED";
                const clientName =
                  q.customerName ||
                  q.customer?.name ||
                  [q.customer?.firstName, q.customer?.lastName]
                    .filter(Boolean)
                    .join(" ") ||
                  "Client libre";
                const clientPhone = q.customerPhone || q.customer?.phone || "";
                const itemsCount = Array.isArray(q.items) ? q.items.length : 0;

                return (
                  <div key={q.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <button
                          onClick={() => setPreviewQuote(q)}
                          className="font-black text-sm text-primary dark:text-blue-400 flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileText className="h-4 w-4 shrink-0" />
                          <span>{q.quoteNumber}</span>
                        </button>
                        <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200 mt-1">
                          {clientName}
                          {clientPhone ? ` • ${clientPhone}` : ""}
                        </div>
                        <div className="text-[11px] text-zinc-400 font-medium mt-0.5">
                          {new Date(q.createdAt).toLocaleDateString("fr-FR")} •{" "}
                          {itemsCount} article{itemsCount > 1 ? "s" : ""}
                          {q.validUntil
                            ? ` • Valable: ${new Date(
                              q.validUntil
                            ).toLocaleDateString("fr-FR")}`
                            : ""}
                        </div>
                        {isExpiredDate && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-600 mt-0.5">
                            <AlertTriangle className="h-3 w-3" />
                            Date de validité dépassée
                          </span>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-base font-black text-zinc-900 dark:text-zinc-50">
                          {fmt(q.totalAmount)}{" "}
                          <span className="text-[10px] text-zinc-400">
                            {currency}
                          </span>
                        </div>
                        <div className="mt-1">
                          {isConverted ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border ${statusInfo.classes}`}
                            >
                              {statusInfo.label}
                            </span>
                          ) : (
                            <select
                              value={q.status}
                              onChange={(e) =>
                                handleQuickStatusChange(
                                  q,
                                  e.target.value as Exclude<
                                    QuoteStatus,
                                    "CONVERTED"
                                  >
                                )
                              }
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black border outline-none cursor-pointer ${statusInfo.classes}`}
                            >
                              <option value="DRAFT">Brouillon</option>
                              <option value="SENT">Envoyé</option>
                              <option value="ACCEPTED">Accepté</option>
                              <option value="REJECTED">Refusé</option>
                              <option value="EXPIRED">Expiré</option>
                            </select>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Barre d'actions tactile mobile/tablette */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handlePreviewPdf(q)}
                          disabled={pdfLoadingId === q.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950 text-primary dark:text-blue-300 text-[11px] font-black cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>PDF</span>
                        </button>
                        <button
                          onClick={() => handleDownloadPdf(q)}
                          disabled={pdfLoadingId === q.id}
                          className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
                          title="Télécharger PDF"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleShareWhatsApp(q)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[11px] font-black cursor-pointer"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>WhatsApp</span>
                        </button>
                        <button
                          onClick={() => handleOpenEmailModal(q)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[11px] font-black cursor-pointer"
                          title="Envoyer par email (PDF joint)"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          <span>Email</span>
                        </button>
                        {!isConverted && (
                          <button
                            onClick={() => handleOpenEdit(q)}
                            className="p-1.5 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 cursor-pointer"
                            title="Modifier"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => !isConverted && setDeleteTarget(q)}
                          disabled={isConverted}
                          className="p-1.5 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 disabled:opacity-30 cursor-pointer"
                          title="Supprimer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {!isConverted && (
                        <button
                          onClick={() => handleOpenConvertModal(q)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary hover:bg-[#002f77] text-white text-[11px] font-black shadow-sm cursor-pointer"
                        >
                          <ShoppingCart className="h-3.5 w-3.5" />
                          <span>Convertir en vente</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── VUE TABLEAU DESKTOP (hidden md:block) ── */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 text-[10px] font-black uppercase tracking-wider text-zinc-400">
                    <th className="py-3.5 px-4">N° Devis</th>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Client</th>
                    <th className="py-3.5 px-4 text-center">Articles</th>
                    <th className="py-3.5 px-4 text-right">Montant TTC</th>
                    <th className="py-3.5 px-4">Validité</th>
                    <th className="py-3.5 px-4">Statut</th>
                    <th className="py-3.5 px-4 text-right">Actions rapides</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70 text-xs">
                  {quotes.map((q) => {
                    const statusInfo = STATUS_META[q.status] || STATUS_META.DRAFT;
                    const isConverted = q.status === "CONVERTED";
                    const isExpiredDate =
                      q.validUntil &&
                      new Date(q.validUntil) < new Date() &&
                      !isConverted &&
                      q.status !== "REJECTED";
                    const clientName =
                      q.customerName ||
                      q.customer?.name ||
                      [q.customer?.firstName, q.customer?.lastName]
                        .filter(Boolean)
                        .join(" ") ||
                      "Client libre";
                    const clientPhone = q.customerPhone || q.customer?.phone || "";
                    const itemsCount = Array.isArray(q.items) ? q.items.length : 0;
                    const totalQty = Array.isArray(q.items)
                      ? q.items.reduce((acc, i) => acc + (Number(i.quantity) || 0), 0)
                      : 0;

                    return (
                      <tr
                        key={q.id}
                        className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors"
                      >
                        {/* N° Devis */}
                        <td className="py-3.5 px-4">
                          <button
                            onClick={() => setPreviewQuote(q)}
                            className="font-black text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1.5 cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5 shrink-0" />
                            <span>{q.quoteNumber}</span>
                          </button>
                          {q.useWholesalePrice && (
                            <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                              Tarif Gros
                            </span>
                          )}
                        </td>

                        {/* Date */}
                        <td className="py-3.5 px-4 whitespace-nowrap text-zinc-600 dark:text-zinc-400 font-semibold">
                          <div>
                            {new Date(q.createdAt).toLocaleDateString("fr-FR")}
                          </div>
                          <div className="text-[10px] text-zinc-400">
                            {new Date(q.createdAt).toLocaleTimeString("fr-FR", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </td>

                        {/* Client */}
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-zinc-900 dark:text-zinc-100 truncate max-w-[180px]">
                            {clientName}
                          </div>
                          {clientPhone && (
                            <div className="text-[11px] text-zinc-400 font-medium flex items-center gap-1 mt-0.5">
                              <Phone className="h-3 w-3" />
                              <span>{clientPhone}</span>
                            </div>
                          )}
                        </td>

                        {/* Articles */}
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                            <Package className="h-3 w-3 text-zinc-400" />
                            {itemsCount} réf. ({totalQty} u.)
                          </span>
                        </td>

                        {/* Montant Total TTC */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="text-sm font-black text-zinc-900 dark:text-zinc-50">
                            {fmt(q.totalAmount)}{" "}
                            <span className="text-[10px] font-bold text-zinc-400">
                              {currency}
                            </span>
                          </div>
                          {q.discountAmount > 0 && (
                            <div className="text-[10px] font-bold text-amber-600">
                              Remise : -{fmt(q.discountAmount)} {currency}
                            </div>
                          )}
                        </td>

                        {/* Date de validité */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {q.validUntil ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="font-bold text-zinc-700 dark:text-zinc-300">
                                {new Date(q.validUntil).toLocaleDateString("fr-FR")}
                              </span>
                              {isExpiredDate && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-600 dark:text-amber-400">
                                  <AlertTriangle className="h-3 w-3" />
                                  Dépassé
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>

                        {/* Statut */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isConverted ? (
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black border ${statusInfo.classes}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`}
                              />
                              {statusInfo.label}
                            </span>
                          ) : (
                            <select
                              value={q.status}
                              onChange={(e) =>
                                handleQuickStatusChange(
                                  q,
                                  e.target.value as Exclude<QuoteStatus, "CONVERTED">
                                )
                              }
                              className={`px-2.5 py-1 rounded-full text-[11px] font-black border outline-none cursor-pointer ${statusInfo.classes}`}
                              title="Changer rapidement le statut du devis"
                            >
                              <option value="DRAFT">Brouillon</option>
                              <option value="SENT">Envoyé</option>
                              <option value="ACCEPTED">Accepté</option>
                              <option value="REJECTED">Refusé</option>
                              <option value="EXPIRED">Expiré</option>
                            </select>
                          )}
                        </td>

                        {/* Actions rapides */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {/* Voir / Imprimer PDF */}
                            <button
                              onClick={() => handlePreviewPdf(q)}
                              disabled={pdfLoadingId === q.id}
                              title="Ouvrir & Imprimer le PDF A4"
                              className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/70 dark:hover:bg-blue-900 text-blue-600 dark:text-blue-300 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Printer className="h-4 w-4" />
                            </button>

                            {/* Télécharger PDF */}
                            <button
                              onClick={() => handleDownloadPdf(q)}
                              disabled={pdfLoadingId === q.id}
                              title="Télécharger le PDF A4"
                              className="p-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Download className="h-4 w-4" />
                            </button>

                            {/* Partager sur WhatsApp */}
                            <button
                              onClick={() => handleShareWhatsApp(q)}
                              title="Partager le devis sur WhatsApp"
                              className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/70 dark:hover:bg-emerald-900 text-emerald-600 dark:text-emerald-300 transition-colors cursor-pointer"
                            >
                              <MessageCircle className="h-4 w-4" />
                            </button>

                            {/* Envoyer par Email (PDF A4 joint) */}
                            <button
                              onClick={() => handleOpenEmailModal(q)}
                              title="Envoyer le devis par email (PDF A4 joint)"
                              className="p-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:hover:bg-indigo-900 text-indigo-600 dark:text-indigo-300 transition-colors cursor-pointer"
                            >
                              <Mail className="h-4 w-4" />
                            </button>

                            {/* Modifier (si non converti) */}
                            {!isConverted && (
                              <button
                                onClick={() => handleOpenEdit(q)}
                                title="Modifier le devis"
                                className="p-2 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/70 dark:hover:bg-amber-900 text-amber-600 dark:text-amber-300 transition-colors cursor-pointer"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                            )}

                            {/* Convertir en Vente (si non converti) */}
                            {!isConverted && (
                              <button
                                onClick={() => handleOpenConvertModal(q)}
                                title="Convertir ce devis en vente réelle"
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black shadow-sm transition-all cursor-pointer"
                              >
                                <ShoppingCart className="h-3.5 w-3.5" />
                                <span className="hidden xl:inline">
                                  Convertir en vente
                                </span>
                              </button>
                            )}

                            {/* Supprimer (désactivé si CONVERTED) */}
                            <button
                              onClick={() => !isConverted && setDeleteTarget(q)}
                              disabled={isConverted}
                              title={
                                isConverted
                                  ? "Impossible de supprimer un devis converti en vente"
                                  : "Supprimer le devis"
                              }
                              className="p-2 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/50 dark:hover:bg-red-900/70 text-red-600 dark:text-red-400 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50">
            <span className="text-xs font-bold text-zinc-500">
              Page {page} sur {totalPages} ({total} devis)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ════════════════════════════════════════════════════════════════════════
          MODALE CRÉATION / ÉDITION DE DEVIS
      ════════════════════════════════════════════════════════════════════════ */}
      {isFormOpen && (
        <div className="fixed inset-0 z-[230] flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm">
          <div
            className="w-full max-w-5xl bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header modale */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-800/40 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-primary text-white shadow-sm">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-zinc-900 dark:text-zinc-50">
                    {editingQuote
                      ? `Modifier le Devis ${editingQuote.quoteNumber}`
                      : "Nouveau Devis / Facture Proforma"}
                  </h3>
                  <p className="text-xs font-bold text-zinc-400">
                    Aucun impact sur le stock ni sur la caisse jusqu&apos;à la conversion en vente
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsFormOpen(false)}
                className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Corps scrollable */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1">
              {/* 1. Informations Client & Paramètres du Devis */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Bloc Client (enregistré ou libre) */}
                <div className="lg:col-span-7 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 bg-zinc-50/50 dark:bg-zinc-800/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-primary" />
                      Client (Enregistré ou Saisie libre)
                    </span>
                    {selectedCustomerId && (
                      <button
                        type="button"
                        onClick={() => handleSelectCustomer(null)}
                        className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                      >
                        Passer en saisie libre
                      </button>
                    )}
                  </div>

                  {/* Sélection rapide d'un client existant */}
                  <div className="relative">
                    <select
                      value={selectedCustomerId}
                      onChange={(e) => {
                        const found = customers.find(
                          (c) => c.id === e.target.value
                        );
                        handleSelectCustomer(found || null);
                      }}
                      className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-bold text-foreground outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="">
                        — Sélectionner un client existant (ou saisir ci-dessous) —
                      </option>
                      {filteredCustomers.map((c) => {
                        const label =
                          c.name ||
                          [(c as any).firstName, (c as any).lastName]
                            .filter(Boolean)
                            .join(" ");
                        return (
                          <option key={c.id} value={c.id}>
                            {label} {c.phone ? `(${c.phone})` : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* Champs libres ou pré-remplis */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-400 mb-1">
                        Nom / Entreprise
                      </label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                        <input
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Ex: Entreprise ABC / M. Diallo"
                          className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 pl-9 pr-3 py-2 text-xs font-bold outline-none focus:border-primary"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-400 mb-1">
                        Téléphone (WhatsApp)
                      </label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                        <input
                          type="text"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+225 / +221 77 000 00 00"
                          className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 pl-9 pr-3 py-2 text-xs font-bold outline-none focus:border-primary"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-400 mb-1">
                        Email
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                        <input
                          type="email"
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          placeholder="client@exemple.com"
                          className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 pl-9 pr-3 py-2 text-xs font-bold outline-none focus:border-primary"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-400 mb-1">
                        Adresse
                      </label>
                      <div className="relative">
                        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                        <input
                          type="text"
                          value={customerAddress}
                          onChange={(e) => setCustomerAddress(e.target.value)}
                          placeholder="Ville, Quartier..."
                          className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 pl-9 pr-3 py-2 text-xs font-bold outline-none focus:border-primary"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bloc Options du Devis */}
                <div className="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 bg-zinc-50/50 dark:bg-zinc-800/20 space-y-3 flex flex-col justify-between">
                  <div className="space-y-3">
                    <span className="text-xs font-black uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-primary" />
                      Paramètres & Validité
                    </span>

                    {/* Switch Prix de Gros */}
                    <label className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 cursor-pointer">
                      <div>
                        <span className="text-xs font-black text-zinc-900 dark:text-zinc-100 block">
                          Appliquer les prix de gros
                        </span>
                        <span className="text-[10px] font-semibold text-zinc-400">
                          Bascule automatiquement sur wholeSalePrice
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={useWholesalePrice}
                        onChange={(e) => handleToggleWholesale(e.target.checked)}
                        className="h-4 w-4 accent-blue-600 rounded cursor-pointer"
                      />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-black uppercase text-zinc-400 mb-1">
                          Valable jusqu&apos;au
                        </label>
                        <input
                          type="date"
                          value={validUntil}
                          onChange={(e) => setValidUntil(e.target.value)}
                          className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-bold outline-none focus:border-primary"
                        />
                      </div>
                      {editingQuote && (
                        <div>
                          <label className="block text-[10px] font-black uppercase text-zinc-400 mb-1">
                            Statut du devis
                          </label>
                          <select
                            value={quoteStatus}
                            onChange={(e) =>
                              setQuoteStatus(
                                e.target.value as Exclude<
                                  QuoteStatus,
                                  "CONVERTED"
                                >
                              )
                            }
                            className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-bold outline-none focus:border-primary"
                          >
                            <option value="DRAFT">Brouillon</option>
                            <option value="SENT">Envoyé</option>
                            <option value="ACCEPTED">Accepté</option>
                            <option value="REJECTED">Refusé</option>
                            <option value="EXPIRED">Expiré</option>
                          </select>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-400 mb-1">
                        Notes / Conditions commerciales
                      </label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ex: Devis valable 15 jours. Livraison sous 48h."
                        className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 p-2.5 text-xs font-bold outline-none focus:border-primary resize-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Recherche & Ajout de Produits (sans blocage si stock = 0) */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                    <Package className="h-3.5 w-3.5 text-primary" />
                    Catalogue Produits (Ajout autorisé même si stock à 0)
                  </span>
                  <div className="relative w-full sm:w-80">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Rechercher produit par nom, SKU, code-barres..."
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 pl-9 pr-8 py-2 text-xs font-bold outline-none focus:border-primary"
                    />
                    {productSearch && (
                      <button
                        onClick={() => setProductSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Grille rapide de sélection produits */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-44 overflow-y-auto p-1">
                  {loadingProducts ? (
                    <div className="col-span-full py-6 text-center text-xs font-bold text-zinc-400">
                      Recherche des articles...
                    </div>
                  ) : products.length === 0 ? (
                    <div className="col-span-full py-6 text-center text-xs font-bold text-zinc-400">
                      Aucun produit trouvé
                    </div>
                  ) : (
                    products.map((p) => {
                      const stock =
                        p.stockQty ??
                        (p as unknown as Record<string, number>).stockQuantity ??
                        0;
                      const displayPrice =
                        useWholesalePrice &&
                          p.wholeSalePrice &&
                          p.wholeSalePrice > 0
                          ? p.wholeSalePrice
                          : p.sellingPrice;
                      const inQuote = lines.find((l) => l.productId === p.id);

                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleAddProductToQuote(p)}
                          className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${inQuote
                            ? "border-blue-500 bg-blue-50/60 dark:bg-blue-950/40"
                            : "border-zinc-200 dark:border-zinc-800 hover:border-blue-400 bg-white dark:bg-zinc-900"
                            }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-1">
                              <span className="text-xs font-black text-zinc-900 dark:text-zinc-100 line-clamp-1">
                                {p.name}
                              </span>
                              {inQuote && (
                                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-blue-600 text-white shrink-0">
                                  {inQuote.quantity}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-zinc-400 font-semibold block truncate">
                              {p.sku || p.barcode || "Sans réf."}
                            </span>
                          </div>
                          <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-zinc-100 dark:border-zinc-800">
                            <span className="text-xs font-black text-blue-600 dark:text-blue-400">
                              {fmt(displayPrice)} {currency}
                            </span>
                            <span
                              className={`text-[10px] font-bold ${stock <= 0
                                ? "text-amber-600"
                                : "text-zinc-400"
                                }`}
                            >
                              Stock: {stock}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 3. Lignes du Devis & Calculs Temps Réel */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <div className="px-4 py-3 bg-zinc-50 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                    Articles du Devis ({lines.length})
                  </span>
                  {lines.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setLines([])}
                      className="text-[11px] font-bold text-red-500 hover:underline cursor-pointer"
                    >
                      Tout vider
                    </button>
                  )}
                </div>

                {lines.length === 0 ? (
                  <div className="p-8 text-center text-xs font-bold text-zinc-400">
                    Cliquez sur un produit ci-dessus pour l&apos;ajouter au devis.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-black uppercase text-zinc-400 bg-zinc-50/40 dark:bg-zinc-900">
                          <th className="py-2.5 px-4">Article</th>
                          <th className="py-2.5 px-3 w-28 text-center">Quantité</th>
                          <th className="py-2.5 px-3 w-36">
                            Prix Unitaire ({currency})
                          </th>
                          <th className="py-2.5 px-3 w-32">
                            Remise ligne ({currency})
                          </th>
                          <th className="py-2.5 px-4 text-right">Total Ligne</th>
                          <th className="py-2.5 px-3 w-12"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                        {lines.map((line, idx) => {
                          const lineTotal = Math.max(
                            0,
                            (Number(line.unitPrice) || 0) *
                            (Number(line.quantity) || 0) -
                            (Number(line.discount) || 0)
                          );
                          return (
                            <tr key={line.productId}>
                              <td className="py-2.5 px-4">
                                <div className="font-bold text-zinc-900 dark:text-zinc-100">
                                  {line.productName}
                                </div>
                                {line.productSku && (
                                  <div className="text-[10px] text-zinc-400">
                                    {line.productSku}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="number"
                                  min={1}
                                  value={line.quantity}
                                  onChange={(e) => {
                                    const val = Math.max(
                                      1,
                                      parseInt(e.target.value, 10) || 1
                                    );
                                    setLines((prev) =>
                                      prev.map((l, i) =>
                                        i === idx ? { ...l, quantity: val } : l
                                      )
                                    );
                                  }}
                                  className="w-full rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-2.5 py-1.5 text-center font-black outline-none focus:border-primary"
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="number"
                                  min={0}
                                  value={line.unitPrice}
                                  onChange={(e) => {
                                    const val = Math.max(
                                      0,
                                      parseFloat(e.target.value) || 0
                                    );
                                    setLines((prev) =>
                                      prev.map((l, i) =>
                                        i === idx
                                          ? {
                                            ...l,
                                            unitPrice: val,
                                            customPriceTouched: true,
                                          }
                                          : l
                                      )
                                    );
                                  }}
                                  className="w-full rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-2.5 py-1.5 font-black outline-none focus:border-primary"
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="number"
                                  min={0}
                                  value={line.discount}
                                  onChange={(e) => {
                                    const val = Math.max(
                                      0,
                                      parseFloat(e.target.value) || 0
                                    );
                                    setLines((prev) =>
                                      prev.map((l, i) =>
                                        i === idx ? { ...l, discount: val } : l
                                      )
                                    );
                                  }}
                                  className="w-full rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-2.5 py-1.5 font-bold text-amber-600 outline-none focus:border-primary"
                                />
                              </td>
                              <td className="py-2.5 px-4 text-right font-black text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                                {fmt(lineTotal)} {currency}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLines((prev) =>
                                      prev.filter((_, i) => i !== idx)
                                    )
                                  }
                                  className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Récapitulatif Financier */}
                <div className="p-4 bg-zinc-50/80 dark:bg-zinc-800/40 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-400 mb-1">
                        Remise Globale ({currency})
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={globalDiscount || ""}
                        placeholder="0"
                        onChange={(e) =>
                          setGlobalDiscount(
                            Math.max(0, parseFloat(e.target.value) || 0)
                          )
                        }
                        className="w-36 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 px-3 py-1.5 text-xs font-black text-amber-600 outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-zinc-400 mb-1">
                        Taxe / TVA ({currency})
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={taxAmount || ""}
                        placeholder="0"
                        onChange={(e) =>
                          setTaxAmount(
                            Math.max(0, parseFloat(e.target.value) || 0)
                          )
                        }
                        className="w-36 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 px-3 py-1.5 text-xs font-black outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <div className="text-right space-y-1">
                    <div className="text-xs font-bold text-zinc-500">
                      Sous-total :{" "}
                      <span className="text-zinc-800 dark:text-zinc-200 font-black">
                        {fmt(formTotals.subtotal)} {currency}
                      </span>
                    </div>
                    {formTotals.discountAmount > 0 && (
                      <div className="text-xs font-bold text-amber-600">
                        Remise : -{fmt(formTotals.discountAmount)} {currency}
                      </div>
                    )}
                    {formTotals.taxAmount > 0 && (
                      <div className="text-xs font-bold text-zinc-500">
                        Taxe : +{fmt(formTotals.taxAmount)} {currency}
                      </div>
                    )}
                    <div className="text-lg font-black text-blue-600 dark:text-blue-400">
                      Net à payer : {fmt(formTotals.totalAmount)} {currency}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Modale */}
            <div className="px-6 py-4 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 flex items-center justify-end gap-3 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsFormOpen(false)}
              >
                Annuler
              </Button>
              <Button
                size="sm"
                loading={savingQuote}
                disabled={lines.length === 0 || savingQuote}
                onClick={handleSaveQuote}
                className="flex items-center gap-2"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {editingQuote
                    ? "Enregistrer les modifications"
                    : "Créer le Devis / Proforma"}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
          MODALE CONVERSION DEVIS ➔ VENTE EN 1 CLIC
      ════════════════════════════════════════════════════════════════════════ */}
      {convertTarget && (
        <div className="fixed inset-0 z-[230] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div
            className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between bg-emerald-50/70 dark:bg-emerald-950/30">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-600 text-white">
                  <ShoppingCart className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-zinc-900 dark:text-zinc-50">
                    Convertir en Vente
                  </h3>
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    {convertTarget.quoteNumber} •{" "}
                    {convertTarget.customerName ||
                      convertTarget.customer?.name ||
                      "Client"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setConvertTarget(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700 flex items-center justify-between">
                <span className="text-xs font-black uppercase text-zinc-400">
                  Montant à encaisser
                </span>
                <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                  {fmt(convertTarget.totalAmount)} {currency}
                </span>
              </div>

              {/* Mode de paiement */}
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-400 mb-2">
                  Mode de paiement
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: "CASH", label: "Espèces", Icon: Banknote },
                      {
                        id: "MOBILE_MONEY",
                        label: "Mobile Money",
                        Icon: Smartphone,
                      },
                      {
                        id: "BANK_CARD",
                        label: "Carte Bancaire",
                        Icon: CreditCard,
                      },
                      { id: "CREDIT", label: "À Crédit", Icon: Wallet },
                    ] as const
                  ).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setConvertMethod(id)}
                      className={`flex items-center gap-2 p-3 rounded-xl border text-xs font-black transition-all cursor-pointer ${convertMethod === id
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                        : "bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700"
                        }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Calculateur de monnaie si Espèces */}
              {convertMethod === "CASH" && (
                <div>
                  <label className="block text-[10px] font-black uppercase text-zinc-400 mb-1">
                    Montant reçu du client ({currency})
                  </label>
                  <input
                    type="number"
                    value={convertAmountReceived}
                    onChange={(e) => setConvertAmountReceived(e.target.value)}
                    className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3.5 py-2.5 text-sm font-black outline-none focus:border-emerald-500"
                  />
                  {Number(convertAmountReceived) >
                    Number(convertTarget.totalAmount) && (
                      <div className="mt-2 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-black flex items-center justify-between">
                        <span>Monnaie à rendre :</span>
                        <span>
                          {fmt(
                            Number(convertAmountReceived) -
                            Number(convertTarget.totalAmount)
                          )}{" "}
                          {currency}
                        </span>
                      </div>
                    )}
                </div>
              )}

              {/* Référence si Mobile Money / Carte */}
              {(convertMethod === "MOBILE_MONEY" ||
                convertMethod === "BANK_CARD") && (
                  <div>
                    <label className="block text-[10px] font-black uppercase text-zinc-400 mb-1">
                      Référence transaction (Optionnel)
                    </label>
                    <input
                      type="text"
                      value={convertReference}
                      onChange={(e) => setConvertReference(e.target.value)}
                      placeholder="Ex: WAVE / OM / N° reçu..."
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3.5 py-2 text-xs font-bold outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

              {/* Session de caisse info */}
              <div className="text-[11px] font-semibold text-zinc-400 flex items-center justify-between">
                <span>Session de caisse :</span>
                <span className="font-bold text-zinc-600 dark:text-zinc-300">
                  {activeCashSessionId
                    ? "Session active rattachée automatiquement"
                    : "Encaissement direct"}
                </span>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 flex items-center justify-end gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConvertTarget(null)}
              >
                Annuler
              </Button>
              <button
                type="button"
                disabled={converting}
                onClick={handleConfirmConvertToSale}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {converting
                    ? "Conversion..."
                    : `Valider la Vente (${fmt(
                      convertTarget.totalAmount
                    )} ${currency})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
          MODALE APERÇU / ACTIONS APRÈS CRÉATION DE DEVIS
      ════════════════════════════════════════════════════════════════════════ */}
      {previewQuote && (
        <div className="fixed inset-0 z-[230] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div
            className="w-full max-w-lg bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between bg-zinc-50 dark:bg-zinc-800/40">
              <div>
                <h3 className="text-base font-black text-zinc-900 dark:text-zinc-50">
                  Devis {previewQuote.quoteNumber}
                </h3>
                <p className="text-xs font-bold text-zinc-400">
                  {previewQuote.customerName ||
                    previewQuote.customer?.name ||
                    "Client libre"}{" "}
                  • {fmt(previewQuote.totalAmount)} {currency}
                </p>
              </div>
              <button
                onClick={() => setPreviewQuote(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Liste des lignes */}
              <div className="max-h-56 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4">
                {(previewQuote.items || []).map((it) => (
                  <div
                    key={it.id || it.productId}
                    className="py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-zinc-900 dark:text-zinc-100 block">
                        {it.productName || it.product?.name || "Article"}
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        {it.quantity} × {fmt(it.unitPrice)} {currency}
                      </span>
                    </div>
                    <span className="font-black text-zinc-900 dark:text-zinc-100">
                      {fmt(it.totalPrice)} {currency}
                    </span>
                  </div>
                ))}
              </div>

              {/* Actions PDF, Email & WhatsApp */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  onClick={() => handlePreviewPdf(previewQuote)}
                  className="flex items-center justify-center gap-1.5 p-3 rounded-xl bg-primary hover:bg-[#002f77] text-white text-xs font-black cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  <span>Imprimer</span>
                </button>
                <button
                  onClick={() => handleDownloadPdf(previewQuote)}
                  className="flex items-center justify-center gap-1.5 p-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-black cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>PDF</span>
                </button>
                <button
                  onClick={() => {
                    const target = previewQuote;
                    setPreviewQuote(null);
                    handleOpenEmailModal(target);
                  }}
                  className="flex items-center justify-center gap-1.5 p-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black cursor-pointer"
                >
                  <Mail className="h-4 w-4" />
                  <span>Email</span>
                </button>
                <button
                  onClick={() => handleShareWhatsApp(previewQuote)}
                  className="flex items-center justify-center gap-1.5 p-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
          MODALE ENVOI DU DEVIS PAR EMAIL (AVEC PDF A4 JOINT)
      ════════════════════════════════════════════════════════════════════════ */}
      {emailTarget && (
        <div className="fixed inset-0 z-[240] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div
            className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between bg-blue-50/70 dark:bg-blue-950/30">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-primary text-white">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-zinc-900 dark:text-zinc-50">
                    Envoyer le devis par email
                  </h3>
                  <p className="text-xs font-bold text-primary dark:text-blue-400">
                    {emailTarget.quoteNumber} • {fmt(emailTarget.totalAmount)}{" "}
                    {currency}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEmailTarget(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmSendQuoteEmail} className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase text-zinc-400 mb-1">
                  Adresse email du client *
                </label>
                <input
                  type="email"
                  required
                  value={emailRecipient}
                  onChange={(e) => setEmailRecipient(e.target.value)}
                  placeholder="client@exemple.com"
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3.5 py-2.5 text-xs font-bold outline-none focus:border-primary"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-black uppercase text-zinc-400">
                    Message personnalisé (optionnel)
                  </label>
                  <span className="text-[10px] font-bold text-zinc-400">
                    {emailCustomMessage.length}/1000
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={emailCustomMessage}
                  onChange={(e) => setEmailCustomMessage(e.target.value)}
                  placeholder="Ex: Bonjour, veuillez trouver ci-joint notre devis proforma..."
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 p-3 text-xs font-medium outline-none focus:border-primary resize-none"
                />
              </div>

              <div className="rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200/70 dark:border-blue-800/60 p-3 flex items-center gap-2.5 text-xs font-semibold text-primary dark:text-blue-300">
                <FileText className="h-4 w-4 shrink-0" />
                <span>
                  Le PDF officiel du devis sera automatiquement joint à
                  l&apos;email.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEmailTarget(null)}
                >
                  Annuler
                </Button>
                <button
                  type="submit"
                  disabled={sendingEmail}
                  className="px-5 py-2.5 rounded-xl bg-primary hover:bg-[#002f77] text-white text-xs font-black flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                >
                  {sendingEmail ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>{sendingEmail ? "Envoi en cours..." : "Envoyer"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation suppression */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Supprimer le devis"
        message={`Voulez-vous vraiment supprimer le devis ${deleteTarget?.quoteNumber} ? Cette action est irréversible.`}
        confirmLabel="Supprimer"
      />
    </AppLayout>
  );
}
