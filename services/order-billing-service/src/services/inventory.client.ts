const INVENTORY_SERVICE_URL = process.env.INVENTORY_SERVICE_URL || 'http://localhost:4003';

export interface ReduceStockItem {
  productId: string;
  quantity: number;
}

export async function reduceInventoryStock(
  orderId: string,
  items: ReduceStockItem[],
  options?: { orderNumber?: string; userId?: string }
): Promise<void> {
  const response = await fetch(`${INVENTORY_SERVICE_URL}/products/reduce-stock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderId,
      orderNumber: options?.orderNumber,
      userId: options?.userId,
      items,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Inventory service error (${response.status}): ${body}`);
  }
}

export async function fetchProduct(productId: string): Promise<{
  id: string;
  productName: string;
  productType: string;
  price: number;
  quantityInStock: number;
  expirationDate?: string | null;
  expirationPeriodMonths: number;
  serviceIntervalMonths: number;
} | null> {
  const response = await fetch(`${INVENTORY_SERVICE_URL}/products/${productId}`);
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Failed to fetch product ${productId}`);
  }
  const json = (await response.json()) as { data?: Record<string, unknown> };
  const product = json.data;
  if (!product) return null;
  return {
    id: String(product.id),
    productName: String(product.productName),
    productType: String(product.productType),
    price: Number(product.price),
    quantityInStock: Number(product.quantityInStock),
    expirationDate: product.expirationDate ? String(product.expirationDate).slice(0, 10) : null,
    expirationPeriodMonths: Number(product.expirationPeriodMonths ?? 12),
    serviceIntervalMonths: Number(product.serviceIntervalMonths ?? 6),
  };
}
