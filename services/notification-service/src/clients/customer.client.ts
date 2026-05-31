const CUSTOMER_SERVICE_URL = process.env.CUSTOMER_SERVICE_URL || 'http://localhost:4002';

export interface CustomerContact {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  userId: string | null;
}

export async function fetchCustomerContact(customerId: string): Promise<CustomerContact | null> {
  try {
    const response = await fetch(`${CUSTOMER_SERVICE_URL}/customers/internal/${customerId}/contact`);
    if (!response.ok) return null;
    const json = (await response.json()) as { data?: CustomerContact };
    return json.data ?? null;
  } catch (error) {
    console.warn('[NotificationService] Customer contact lookup failed:', (error as Error).message);
    return null;
  }
}
