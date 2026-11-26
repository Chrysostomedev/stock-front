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
      total: Number(raw?.total ?? (Array.isArray(raw?.data) ? raw.data.length : 0)),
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
   * Ouvrir le PDF A4 dans un nouvel onglet pour prévisualisation / impression directe
   */
  async previewQuotePdf(id: string, quoteNumber?: string): Promise<void> {
    const blob = await this.getQuotePdfBlob(id);
    const blobUrl = URL.createObjectURL(blob);
    const win = window.open(blobUrl, "_blank");
    if (!win) {
      // Fallback téléchargement si le bloqueur de popups empêche l'ouverture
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
   */
  async downloadQuotePdf(id: string, quoteNumber?: string): Promise<void> {
    const blob = await this.getQuotePdfBlob(id);
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = `${quoteNumber || `DEV-${id.slice(0, 8)}`}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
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
};

export default QuoteService;
