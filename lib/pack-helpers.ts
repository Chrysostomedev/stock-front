import { Product, ProductComponentSummary } from "@/services/product.service";
import ProductComponentService, {
  ProductComponentItem,
} from "@/services/product-component.service";
import { PackComponentDraft } from "@/components/products/PackCompositionEditor";

/**
 * Formate un résumé court de la composition d'un pack (ex: "10 × Bidon d'eau").
 */
export function formatPackComposition(
  components?: ProductComponentSummary[]
): string {
  if (!components || components.length === 0) return "";
  return components
    .map((c) => `${c.quantity} × ${c.componentName}`)
    .join(" + ");
}

/**
 * Formate le détail du stock unitaire pour un tooltip au survol d'un pack.
 */
export function formatPackStockTooltip(
  components?: ProductComponentSummary[]
): string {
  if (!components || components.length === 0) return "";
  return components
    .map((c) => `${c.componentName} : ${c.componentStockQty} unité(s) en stock`)
    .join(" | ");
}

/**
 * Synchronise la composition d'un pack avec le backend :
 * - Supprime les composants retirés
 * - Met à jour les quantités modifiées
 * - Ajoute les nouveaux composants
 */
export async function syncPackComponents(
  composedId: string,
  initialItems: ProductComponentItem[],
  draftRows: PackComponentDraft[]
): Promise<void> {
  const initialByComponentId = new Map(
    initialItems.map((item) => [item.componentId, item])
  );
  const draftByComponentId = new Map(
    draftRows.map((row) => [row.componentId, row])
  );

  const ops: Promise<unknown>[] = [];

  // 1. Suppressions
  for (const init of initialItems) {
    if (!draftByComponentId.has(init.componentId)) {
      ops.push(ProductComponentService.removeComponent(init.id));
    }
  }

  // 2. Ajouts et mises à jour
  for (const draft of draftRows) {
    if (draft.componentId === composedId) continue; // Sécurité anti-auto-référence
    const existing = initialByComponentId.get(draft.componentId);
    if (!existing) {
      ops.push(
        ProductComponentService.addComponent({
          composedId,
          componentId: draft.componentId,
          quantity: draft.quantity,
        })
      );
    } else if (existing.quantity !== draft.quantity) {
      ops.push(
        ProductComponentService.updateComponentQty(existing.id, draft.quantity)
      );
    }
  }

  await Promise.all(ops);
}

/**
 * Met à jour localement les stocks après une vente (unitaires + recalcul des packs).
 */
export function applyLocalStockDecrementAfterSale<
  T extends {
    id: string;
    stockQty?: number;
    stockQuantity?: number;
    isComposed?: boolean;
    components?: ProductComponentSummary[];
  }
>(products: T[], soldItems: Array<{ productId: string; quantity: number }>): T[] {
  const unitDeductions = new Map<string, number>();

  for (const sold of soldItems) {
    const prod = products.find((p) => p.id === sold.productId);
    if (prod?.isComposed && prod.components && prod.components.length > 0) {
      for (const comp of prod.components) {
        const prev = unitDeductions.get(comp.componentId) || 0;
        unitDeductions.set(comp.componentId, prev + comp.quantity * sold.quantity);
      }
    } else {
      const prev = unitDeductions.get(sold.productId) || 0;
      unitDeductions.set(sold.productId, prev + sold.quantity);
    }
  }

  // 1ère passe : mettre à jour les produits unitaires
  const updatedMap = new Map<string, number>();
  const afterUnits = products.map((p) => {
    const ded = unitDeductions.get(p.id) || 0;
    const current = Number(p.stockQty ?? p.stockQuantity ?? 0);
    const next = Math.max(0, current - ded);
    updatedMap.set(p.id, next);
    if (ded === 0) return p;
    return {
      ...p,
      ...(p.stockQty !== undefined ? { stockQty: next } : {}),
      ...(p.stockQuantity !== undefined ? { stockQuantity: next } : {}),
    };
  });

  // 2ème passe : recalculer le stock des packs composés
  return afterUnits.map((p) => {
    if (!p.isComposed || !p.components || p.components.length === 0) return p;
    const updatedComponents = p.components.map((c) => {
      const newUnitStock = updatedMap.has(c.componentId)
        ? updatedMap.get(c.componentId)!
        : Math.max(0, c.componentStockQty - (unitDeductions.get(c.componentId) || 0));
      return { ...c, componentStockQty: newUnitStock };
    });
    const newPackStock = Math.min(
      ...updatedComponents.map((c) =>
        Math.floor(c.componentStockQty / Math.max(1, c.quantity))
      )
    );
    return {
      ...p,
      components: updatedComponents,
      ...(p.stockQty !== undefined ? { stockQty: newPackStock } : {}),
      ...(p.stockQuantity !== undefined ? { stockQuantity: newPackStock } : {}),
    };
  });
}

export function isPackProduct(product?: Partial<Product> | null): boolean {
  return Boolean(product?.isComposed || (product?.components && product.components.length > 0));
}
