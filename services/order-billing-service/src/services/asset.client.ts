import { OrderCompletedPayload } from '@fems/shared';

const ASSET_SERVICE_URL = process.env.ASSET_SERVICE_URL || 'http://localhost:4005';

export async function provisionAssetsFromOrder(payload: OrderCompletedPayload): Promise<number> {
  try {
    const response = await fetch(`${ASSET_SERVICE_URL}/internal/order-completed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      console.warn(`[CheckoutService] Asset provisioning returned ${response.status}: ${text}`);
      return 0;
    }
    const json = (await response.json()) as { data?: { count?: number } };
    return json.data?.count ?? 0;
  } catch (error) {
    console.warn('[CheckoutService] Asset provisioning failed:', (error as Error).message);
    return 0;
  }
}
