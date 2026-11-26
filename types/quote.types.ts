import { Sale } from "@/services/sale.service";

export type QuoteStatus =
  | "DRAFT"
  | "SENT"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "CONVERTED";

export type QuotePaymentMethod =
  | "CASH"
  | "MOBILE_MONEY"
  | "BANK_CARD"
  | "CREDIT"
  | "MIXED";

export interface QuoteItem {
  id: string;
  productId: string;
  productName: string;
  productSku?: string | null;
  quantity: number;
  unitPrice: number;
  discount: number;
  totalPrice: number;
  product?: {
    id: string;
    name: string;
    sku?: string;
    barcode?: string;
    sellingPrice?: number;
    wholeSalePrice?: number;
  };
}

export interface Quote {
  id: string;
  quoteNumber: string;
  status: QuoteStatus;
  customerId?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  customerAddress?: string | null;
  useWholesalePrice?: boolean;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  validUntil?: string | null;
  notes?: string | null;
  shopId: string;
  userId: string;
  convertedSaleId?: string | null;
  items: QuoteItem[];
  customer?: {
    id: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
    email?: string;
    address?: string;
  } | null;
  user?: {
    id: string;
    name?: string;
    email?: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateQuoteItemPayload {
  productId: string;
  quantity: number;
  unitPrice?: number;
  discount?: number;
}

export interface CreateQuotePayload {
  shopId: string;
  userId: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerAddress?: string;
  useWholesalePrice?: boolean;
  discountAmount?: number;
  taxAmount?: number;
  validUntil?: string;
  notes?: string;
  items: CreateQuoteItemPayload[];
}

export interface UpdateQuotePayload extends Partial<CreateQuotePayload> {
  status?: Exclude<QuoteStatus, "CONVERTED">;
}

export interface FilterQuoteParams {
  shopId?: string;
  status?: QuoteStatus | "";
  search?: string;
  customerId?: string;
  userId?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedQuoteResponse {
  data: Quote[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ConvertQuotePaymentPayload {
  method: QuotePaymentMethod;
  amount: number;
  reference?: string;
}

export interface ConvertQuoteToSalePayload {
  userId: string;
  cashSessionId?: string;
  payments: ConvertQuotePaymentPayload[];
  notes?: string;
}

export interface ConvertQuoteToSaleResponse {
  quote: Quote;
  sale: Sale;
}
