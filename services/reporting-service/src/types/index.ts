import { ReportType } from '../prisma/types.js';

export interface ReportFilterInput {
  dateFrom?: string;
  dateTo?: string;
  customerId?: string;
  productType?: string;
  status?: string;
  technicianId?: string;
  paymentStatus?: string;
}

export interface ReportDataSnapshot {
  columns: string[];
  rows: Record<string, unknown>[];
}

export interface ServiceUrls {
  auth: string;
  customer: string;
  inventory: string;
  order: string;
  asset: string;
  serviceRequest: string;
  notification: string;
  escalation: string;
}

export interface DashboardKpis {
  totalCustomers: number;
  totalOrders: number;
  totalRevenue: number;
  pendingInvoices: number;
  lowStockItems: number;
  expiredAssets: number;
  expiringSoonAssets: number;
  openServiceRequests: number;
  openEscalations: number;
  unreadNotifications: number;
}

export interface ChartSeries {
  label: string;
  data: Array<{ x: string; y: number }>;
}

export interface DashboardAnalytics {
  kpis: DashboardKpis;
  charts: {
    salesTrend: ChartSeries;
    ordersByStatus: ChartSeries;
    inventoryByType: ChartSeries;
    assetStatusBreakdown: ChartSeries;
  };
  generatedAt: string;
  cacheHit: boolean;
}

export interface CustomerDashboardAnalytics {
  customerId: string;
  kpis: {
    totalOrders: number;
    totalSpent: number;
    activeAssets: number;
    pendingServiceRequests: number;
    unpaidInvoices: number;
  };
  charts: {
    orderHistory: ChartSeries;
    assetStatus: ChartSeries;
  };
  generatedAt: string;
  cacheHit: boolean;
}

export interface TechnicianDashboardAnalytics {
  technicianId: string;
  kpis: {
    assignedRequests: number;
    completedThisMonth: number;
    pendingRequests: number;
    escalationsHandled: number;
  };
  charts: {
    completionsByWeek: ChartSeries;
    requestsByStatus: ChartSeries;
  };
  generatedAt: string;
  cacheHit: boolean;
}

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  sales: 'Sales Report',
  customers: 'Customers Report',
  inventory: 'Inventory Report',
  low_stock: 'Low Stock Report',
  expired_assets: 'Expired Assets Report',
  expiring_soon: 'Expiring Soon Report',
  service_requests: 'Service Requests Report',
  notifications: 'Notifications Report',
  invoices: 'Invoices Report',
  escalations: 'Escalations Report',
};

export type AnalyticsCacheKey = 'admin_dashboard' | `customer:${string}` | `technician:${string}`;
