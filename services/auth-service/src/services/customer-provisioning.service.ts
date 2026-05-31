import { UserRole } from '@fems/shared';

const CUSTOMER_SERVICE_URL = process.env.CUSTOMER_SERVICE_URL || 'http://localhost:4002';

export interface CustomerRegistrationPayload {
  userId: string;
  email: string;
  fullName?: string | null;
  phoneNumber?: string | null;
  role: string;
}

export async function provisionCustomerProfile(
  payload: CustomerRegistrationPayload
): Promise<string | null> {
  if (payload.role !== UserRole.CUSTOMER) {
    return null;
  }

  try {
    const response = await fetch(`${CUSTOMER_SERVICE_URL}/customers/internal/register-from-auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const body = (await response.json()) as {
      success?: boolean;
      message?: string;
      data?: { customerId?: string | null; id?: string };
    };

    if (!response.ok) {
      throw new Error(body.message || `Customer service returned ${response.status}`);
    }

    return body.data?.customerId ?? body.data?.id ?? null;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Customer provisioning failed';
    console.error('[AuthService] Customer provisioning failed:', message);
    return null;
  }
}
