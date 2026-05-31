const ESCALATION_SERVICE_URL = process.env.ESCALATION_SERVICE_URL || 'http://localhost:4009';

export interface ExpiredAssetPayload {
  assetId: string;
  assetCode: string;
  customerId: string;
  productId: string;
  expirationDate: string;
  status: string;
}

export async function reportExpiredAssetToPolice(payload: ExpiredAssetPayload): Promise<boolean> {
  try {
    const response = await fetch(`${ESCALATION_SERVICE_URL}/internal/asset-expired`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return response.ok;
  } catch (error) {
    console.warn('[NotificationService] Police escalation call failed:', (error as Error).message);
    return false;
  }
}
