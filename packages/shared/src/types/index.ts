import { UserRole, EventType } from '../constants/index.js';

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  errors?: unknown[];
  meta?: PaginationMeta;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  customerId?: string;
}

export interface AuthenticatedRequest {
  user?: JwtPayload;
}

export interface DomainEvent<T = Record<string, unknown>> {
  type: EventType;
  payload: T;
  timestamp: string;
  source: string;
}

export interface OrderCompletedPayload {
  orderId: string;
  orderNumber: string;
  customerId: string;
  userId: string;
  items: Array<{
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    expirationPeriodMonths: number;
    expirationDate?: string;
    serviceIntervalMonths: number;
  }>;
  totalAmount: number;
  invoiceId?: string;
}

export interface AssetEventPayload {
  assetId: string;
  assetCode: string;
  customerId: string;
  productId: string;
  expirationDate: string;
  status: string;
}

export interface ServiceCompletedPayload {
  serviceRequestId: string;
  assetId: string;
  customerId: string;
  technicianId: string;
  serviceType: string;
  nextServiceDate?: string;
  nextExpirationDate?: string;
}

export interface EscalationCreatedPayload {
  escalationId: string;
  assetId: string;
  customerId: string;
  reason: string;
  riskLevel: string;
}
