import axiosInstance from "../core/axios";
import { Product } from "./product.service";

export interface ProductComponentItem {
  id: string;
  composedId: string;
  componentId: string;
  quantity: number;
  component?: Product;
  createdAt?: string;
  updatedAt?: string;
}

export interface AddProductComponentPayload {
  composedId: string;
  componentId: string;
  quantity: number;
}

const ProductComponentService = {
  /**
   * GET /api/v1/product-components/kit/:kitId
   * Lister la composition d'un pack / kit.
   */
  async getKitComposition(kitId: string): Promise<ProductComponentItem[]> {
    const res = await axiosInstance.get(`/product-components/kit/${kitId}`);
    return Array.isArray(res.data) ? res.data : [];
  },

  /**
   * POST /api/v1/product-components
   * Ajouter un composant à un pack / kit.
   */
  async addComponent(
    payload: AddProductComponentPayload
  ): Promise<ProductComponentItem> {
    const res = await axiosInstance.post("/product-components", payload);
    return res.data;
  },

  /**
   * PUT /api/v1/product-components/:id
   * Modifier la quantité d'un composant dans un pack / kit.
   */
  async updateComponentQty(
    id: string,
    quantity: number
  ): Promise<ProductComponentItem> {
    const res = await axiosInstance.put(`/product-components/${id}`, {
      quantity,
    });
    return res.data;
  },

  /**
   * DELETE /api/v1/product-components/:id
   * Retirer un composant d'un pack / kit.
   */
  async removeComponent(id: string): Promise<void> {
    await axiosInstance.delete(`/product-components/${id}`);
  },
};

export default ProductComponentService;
