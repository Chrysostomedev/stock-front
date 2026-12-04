import axiosInstance from "../core/axios";
import {
  Quote,
  CreateQuotePayload,
  UpdateQuotePayload,
  FilterQuoteParams,
  PaginatedQuoteResponse,
  ConvertQuoteToSalePayload,
  ConvertQuoteToSaleResponse,
} from "../types/quote.types";

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Brouillon",
  SENT: "Envoyé",
  ACCEPTED: "Accepté",
  REJECTED: "Refusé",
  EXPIRED: "Expiré",
  CONVERTED: "Converti en vente",
};

const fmtCurrency = (n: number, currency = "XOF") =>
  `${new Intl.NumberFormat("fr-FR").format(Math.round(Number(n) || 0))} ${currency}`;

const fmtDate = (d?: string | null) => {
  if (!d) return "—";
  try {
    return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(
      new Date(d)
    );
  } catch {
    return d;
  }
};

/**
 * Génère le document HTML A4 officiel identique au template backend (QuotePdfGenerator)
 * pour impression directe ou sauvegarde PDF côté navigateur si Puppeteer échoue sur Render.
 */
function buildQuoteA4Html(
  quote: Quote,
  shopInfo?: {
    name?: string;
    address?: string;
    phone?: string;
    email?: string;
    taxId?: string;
    currency?: string;
  } | null
): string {
  const cur = shopInfo?.currency || "XOF";
  const shopName = shopInfo?.name || "SP SERVICES";
  const items = Array.isArray(quote.items) ? quote.items : [];
  const clientName =
    quote.customerName ||
    quote.customer?.name ||
    [quote.customer?.firstName, quote.customer?.lastName]
      .filter(Boolean)
      .join(" ") ||
    "Client Comptoir";
  const clientPhone = quote.customerPhone || quote.customer?.phone || "";
  const clientEmail = quote.customerEmail || quote.customer?.email || "";
  const clientAddress = quote.customerAddress || quote.customer?.address || "";

  const rowsHtml = items
    .map(
      (item, index) => `
      <tr>
        <td class="text-center">${index + 1}</td>
        <td>
          <div class="prod-name">${
            item.productName || item.product?.name || "Article"
          }</div>
          ${
            item.productSku
              ? `<div class="prod-sku">Réf : ${item.productSku}</div>`
              : ""
          }
        </td>
        <td class="text-right">${item.quantity}</td>
        <td class="text-right">${fmtCurrency(item.unitPrice, cur)}</td>
        <td class="text-right">${
          item.discount > 0 ? fmtCurrency(item.discount, cur) : "—"
        }</td>
        <td class="text-right text-bold">${fmtCurrency(
          item.totalPrice,
          cur
        )}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>${quote.quoteNumber}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 11px; color: #1e293b; background: #fff; padding: 12px; }
    .toolbar { display: flex; justify-content: flex-end; gap: 10px; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px dashed #cbd5e1; }
    .btn { padding: 8px 16px; border-radius: 8px; border: none; font-weight: 700; font-size: 12px; cursor: pointer; }
    .btn-primary { background: #003b95; color: #fff; }
    .btn-close { background: #f1f5f9; color: #334155; }
    @media print { .toolbar { display: none !important; } body { padding: 0; } }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #003b95; padding-bottom: 18px; margin-bottom: 22px; }
    .shop-name { font-size: 22px; font-weight: 800; color: #003b95; letter-spacing: -0.5px; }
    .shop-info { color: #475569; font-size: 10px; line-height: 1.6; margin-top: 6px; }
    .doc-box { text-align: right; }
    .doc-type { font-size: 20px; font-weight: 800; color: #ef3340; text-transform: uppercase; letter-spacing: 0.5px; }
    .doc-number { font-size: 13px; font-weight: 700; color: #0f172a; margin-top: 4px; }
    .doc-meta { font-size: 10px; color: #64748b; margin-top: 4px; line-height: 1.5; }
    .parties { display: flex; justify-content: space-between; gap: 20px; margin-bottom: 24px; }
    .party-card { flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; }
    .party-title { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; color: #64748b; margin-bottom: 6px; }
    .party-name { font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 4px; }
    .party-detail { font-size: 10px; color: #475569; line-height: 1.5; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    th { background: #003b95; color: #ffffff; padding: 9px 10px; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.4px; text-align: left; }
    td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; font-size: 10.5px; vertical-align: top; }
    tr:nth-child(even) td { background: #f8fafc; }
    .prod-name { font-weight: 600; color: #0f172a; }
    .prod-sku { font-size: 9px; color: #64748b; margin-top: 2px; }
    .text-right { text-align: right; }
    .text-center { text-align: center; }
    .text-bold { font-weight: 700; }
    .totals-section { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; margin-top: 10px; }
    .notes-box { flex: 1.2; background: #f8fafc; border-left: 3px solid #003b95; padding: 12px 14px; border-radius: 4px; font-size: 10px; color: #334155; line-height: 1.5; }
    .notes-title { font-weight: 700; color: #0f172a; margin-bottom: 4px; text-transform: uppercase; font-size: 9px; }
    .totals-table { flex: 0.8; width: 260px; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; }
    .totals-row { display: flex; justify-content: space-between; padding: 8px 14px; font-size: 11px; border-bottom: 1px solid #e2e8f0; }
    .totals-row.grand-total { background: #003b95; color: #ffffff; font-size: 13px; font-weight: 800; border-bottom: none; padding: 11px 14px; }
    .signatures { display: flex; justify-content: space-between; margin-top: 36px; gap: 40px; }
    .sig-box { flex: 1; border: 1px dashed #cbd5e1; border-radius: 8px; padding: 14px; height: 95px; }
    .sig-title { font-size: 9.5px; font-weight: 700; color: #475569; text-transform: uppercase; }
    .sig-sub { font-size: 8.5px; color: #94a3b8; margin-top: 2px; }
    .footer { margin-top: 32px; border-top: 1px solid #e2e8f0; padding-top: 10px; text-align: center; color: #94a3b8; font-size: 9px; }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn btn-primary" onclick="window.print()">Imprimer / Enregistrer en PDF</button>
    <button class="btn btn-close" onclick="window.close()">Fermer</button>
  </div>
  <div class="container">
    <div class="header">
      <div>
        <div class="shop-name">${shopName}</div>
        <div class="shop-info">
          ${shopInfo?.address ? `<div>${shopInfo.address}</div>` : ""}
          ${shopInfo?.phone ? `<div>Tél : ${shopInfo.phone}</div>` : ""}
          ${shopInfo?.email ? `<div>Email : ${shopInfo.email}</div>` : ""}
          ${
            shopInfo?.taxId
              ? `<div>Identifiant fiscal : ${shopInfo.taxId}</div>`
              : ""
          }
        </div>
      </div>
      <div class="doc-box">
        <div class="doc-type">Devis / Proforma</div>
        <div class="doc-number">N° ${quote.quoteNumber}</div>
        <div class="doc-meta">
          <div>Date d'émission : <strong>${fmtDate(quote.createdAt)}</strong></div>
          ${
            quote.validUntil
              ? `<div>Valable jusqu'au : <strong>${fmtDate(
                  quote.validUntil
                )}</strong></div>`
              : ""
          }
          <div>Statut : <strong>${
            STATUS_LABELS[quote.status] ?? quote.status
          }</strong></div>
        </div>
      </div>
    </div>

    <div class="parties">
      <div class="party-card">
        <div class="party-title">Établi par</div>
        <div class="party-name">${shopName}</div>
        <div class="party-detail">
          ${
            quote.user?.name
              ? `<div>Conseiller / Caissier : ${quote.user.name}</div>`
              : ""
          }
          ${shopInfo?.phone ? `<div>Contact : ${shopInfo.phone}</div>` : ""}
        </div>
      </div>
      <div class="party-card">
        <div class="party-title">Adressé au client</div>
        <div class="party-name">${clientName}</div>
        <div class="party-detail">
          ${clientPhone ? `<div>Tél : ${clientPhone}</div>` : ""}
          ${clientEmail ? `<div>Email : ${clientEmail}</div>` : ""}
          ${clientAddress ? `<div>Adresse : ${clientAddress}</div>` : ""}
        </div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width: 36px;" class="text-center">#</th>
          <th>Désignation du produit</th>
          <th style="width: 75px;" class="text-right">Quantité</th>
          <th style="width: 110px;" class="text-right">Prix Unitaire</th>
          <th style="width: 95px;" class="text-right">Remise</th>
          <th style="width: 120px;" class="text-right">Montant Total</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="totals-section">
      <div class="notes-box">
        <div class="notes-title">Conditions & Notes</div>
        <div>${
          quote.notes ||
          "Ce devis est établi à titre indicatif et n’entraîne aucune réservation ni déduction automatique de stock avant validation et règlement."
        }</div>
      </div>
      <div class="totals-table">
        <div class="totals-row">
          <span>Sous-total</span>
          <strong>${fmtCurrency(quote.subtotal, cur)}</strong>
        </div>
        ${
          quote.discountAmount > 0
            ? `<div class="totals-row">
                 <span>Remise globale</span>
                 <strong>- ${fmtCurrency(quote.discountAmount, cur)}</strong>
               </div>`
            : ""
        }
        ${
          quote.taxAmount > 0
            ? `<div class="totals-row">
                 <span>Taxe / TVA</span>
                 <strong>+ ${fmtCurrency(quote.taxAmount, cur)}</strong>
               </div>`
            : ""
        }
        <div class="totals-row grand-total">
          <span>NET À PAYER</span>
          <span>${fmtCurrency(quote.totalAmount, cur)}</span>
        </div>
      </div>
    </div>

    <div class="signatures">
      <div class="sig-box">
        <div class="sig-title">Cachet et signature de la boutique</div>
        <div class="sig-sub">${shopName}</div>
      </div>
      <div class="sig-box">
        <div class="sig-title">Bon pour accord (Signature du client)</div>
        <div class="sig-sub">Date et mention « Lu et approuvé »</div>
      </div>
    </div>

    <div class="footer">
      Document généré par ${shopName} — Ce devis / facture proforma ne vaut pas reçu de caisse.
    </div>
  </div>
</body>
</html>`;
}

/**
 * Imprime un document HTML A4 via une iframe cachée (ne dépend d'aucun popup ni de Puppeteer)
 */
function printHtmlInIframe(html: string): void {
  const existing = document.getElementById("sp-quote-print-iframe");
  if (existing) existing.remove();

  const iframe = document.createElement("iframe");
  iframe.id = "sp-quote-print-iframe";
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) return;
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // ignore
    }
    setTimeout(() => {
      iframe.remove();
    }, 60000);
  }, 300);
}

const QuoteService = {
  /**
   * A. Créer un devis — POST /api/v1/quotes
   */
  async create(payload: CreateQuotePayload): Promise<Quote> {
    const response = await axiosInstance.post("/quotes", payload);
    return response.data;
  },

  /**
   * B. Lister & Filtrer les devis — GET /api/v1/quotes
   */
  async getAll(params?: FilterQuoteParams): Promise<PaginatedQuoteResponse> {
    const cleanParams: Record<string, unknown> = {};
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          cleanParams[key] = value;
        }
      });
    }

    const response = await axiosInstance.get("/quotes", { params: cleanParams });
    const raw = response.data;

    if (Array.isArray(raw)) {
      return {
        data: raw,
        total: raw.length,
        page: Number(params?.page) || 1,
        limit: Number(params?.limit) || 30,
        totalPages: 1,
      };
    }

    return {
      data: Array.isArray(raw?.data) ? raw.data : [],
      total: Number(
        raw?.total ?? (Array.isArray(raw?.data) ? raw.data.length : 0)
      ),
      page: Number(raw?.page ?? params?.page ?? 1),
      limit: Number(raw?.limit ?? params?.limit ?? 30),
      totalPages: Number(raw?.totalPages ?? 1),
    };
  },

  /**
   * C. Détail d'un devis — GET /api/v1/quotes/:id
   */
  async getById(id: string): Promise<Quote> {
    const response = await axiosInstance.get(`/quotes/${id}`);
    return response.data;
  },

  /**
   * D. Modifier un devis ou son statut — PATCH /api/v1/quotes/:id
   */
  async update(id: string, payload: UpdateQuotePayload): Promise<Quote> {
    const response = await axiosInstance.patch(`/quotes/${id}`, payload);
    return response.data;
  },

  /**
   * E. Récupérer le Blob PDF A4 du devis — GET /api/v1/quotes/:id/pdf
   */
  async getQuotePdfBlob(id: string): Promise<Blob> {
    const response = await axiosInstance.get(`/quotes/${id}/pdf`, {
      responseType: "blob",
      headers: {
        Accept: "application/pdf",
      },
    });
    return new Blob([response.data], { type: "application/pdf" });
  },

  /**
   * Imprimer / Prévisualiser le Devis A4 :
   * 1. Utilise l'impression A4 native par iframe si l'objet Quote est fourni ou récupérable via getById
   *    (évite le blocage des popups navigateur après un await et contourne les crashs Puppeteer sur Render).
   */
  async previewQuotePdf(
    id: string,
    quoteNumber?: string,
    quoteData?: Quote | null,
    shopInfo?: {
      name?: string;
      address?: string;
      phone?: string;
      email?: string;
      taxId?: string;
      currency?: string;
    } | null
  ): Promise<void> {
    try {
      let fullQuote = quoteData;
      if (
        !fullQuote ||
        !Array.isArray(fullQuote.items) ||
        fullQuote.items.length === 0
      ) {
        fullQuote = await this.getById(id);
      }
      if (fullQuote) {
        const html = buildQuoteA4Html(fullQuote, shopInfo);
        printHtmlInIframe(html);
        return;
      }
    } catch {
      // Fallback sur le blob backend si getById échoue
    }

    const blob = await this.getQuotePdfBlob(id);
    const blobUrl = URL.createObjectURL(blob);
    const win = window.open(blobUrl, "_blank");
    if (!win) {
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `${quoteNumber || `DEV-${id.slice(0, 8)}`}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  },

  /**
   * Télécharger directement le PDF A4 sous le nom ${quoteNumber}.pdf
   * (avec fallback automatique vers l'export PDF A4 navigateur si Puppeteer échoue sur Render)
   */
  async downloadQuotePdf(
    id: string,
    quoteNumber?: string,
    quoteData?: Quote | null,
    shopInfo?: {
      name?: string;
      address?: string;
      phone?: string;
      email?: string;
      taxId?: string;
      currency?: string;
    } | null
  ): Promise<void> {
    try {
      const blob = await this.getQuotePdfBlob(id);
      if (blob && blob.size > 100) {
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = `${quoteNumber || `DEV-${id.slice(0, 8)}`}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
        return;
      }
    } catch {
      // Si Puppeteer échoue sur Render (500), fallback immédiat sur l'impression/sauvegarde PDF A4 locale
    }

    let fullQuote = quoteData;
    if (
      !fullQuote ||
      !Array.isArray(fullQuote.items) ||
      fullQuote.items.length === 0
    ) {
      fullQuote = await this.getById(id);
    }
    const html = buildQuoteA4Html(fullQuote, shopInfo);
    printHtmlInIframe(html);
  },

  /**
   * F. Convertir un devis en vente réelle — POST /api/v1/quotes/:id/convert-to-sale
   */
  async convertToSale(
    id: string,
    payload: ConvertQuoteToSalePayload
  ): Promise<ConvertQuoteToSaleResponse> {
    const response = await axiosInstance.post(
      `/quotes/${id}/convert-to-sale`,
      payload
    );
    return response.data;
  },

  /**
   * G. Supprimer un devis — DELETE /api/v1/quotes/:id
   */
  async delete(id: string): Promise<void> {
    await axiosInstance.delete(`/quotes/${id}`);
  },

  /**
   * H. Envoyer un devis par email (avec PDF A4 en pièce jointe) — POST /api/v1/quotes/:id/send-email
   */
  async sendEmail(
    id: string,
    payload?: { email?: string; message?: string }
  ): Promise<{ message: string; sentTo: string }> {
    const body: { email?: string; message?: string } = {};
    if (payload?.email?.trim()) body.email = payload.email.trim();
    if (payload?.message?.trim()) body.message = payload.message.trim().slice(0, 1000);
    const response = await axiosInstance.post(`/quotes/${id}/send-email`, body);
    return response.data;
  },
};

export default QuoteService;
