export type UserRole = 'Admin' | 'Staff' | 'Technician' | 'Customer';

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  meta?: PaginationMeta;
  errors?: unknown[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  phoneNumber?: string | null;
  role: UserRole;
  customerId?: string | null;
  isEmailVerified?: boolean;
  isActive?: boolean;
  createdAt?: string;
  lastLoginAt?: string | null;
}

export interface AuthTokenResponse {
  token: string;
  user: User;
}

export interface LoginResponse {
  requiresOtp?: boolean;
  purpose?: string;
  email?: string;
  message?: string;
  verified?: boolean;
  token?: string;
  user?: User;
}

export interface DashboardKpis {
  totalCustomers: number;
  totalOrders: number;
  totalRevenue: number;
  pendingInvoices: number;
  lowStockItems: number;
  expiredAssets: number;
  expiringSoonAssets: number;
  openEscalations: number;
  unreadNotifications: number;
}

export interface ChartPoint {
  x: string;
  y: number;
}

export interface ChartSeries {
  label: string;
  data: ChartPoint[];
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

export type OtpPurpose = 'signup' | 'login' | 'password_reset' | 'purchase' | 'sensitive_action';

export type ReportType =
  | 'sales'
  | 'customers'
  | 'inventory'
  | 'low_stock'
  | 'expired_assets'
  | 'expiring_soon'
  | 'notifications'
  | 'invoices'
  | 'escalations';

export type ExportFormat = 'pdf' | 'csv' | 'xlsx';

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  sales: 'Sales Report',
  customers: 'Customers Report',
  inventory: 'Inventory Report',
  low_stock: 'Low Stock Report',
  expired_assets: 'Expired Assets Report',
  expiring_soon: 'Expiring Soon Report',
  notifications: 'Notifications Report',
  invoices: 'Invoices Report',
  escalations: 'Escalations Report',
};

export const PRODUCT_TYPES = [
  { value: 'DRY_POWDER', label: 'Dry Powder' },
  { value: 'CO2', label: 'CO2' },
  { value: 'FOAM', label: 'Foam' },
  { value: 'WATER', label: 'Water' },
  { value: 'WET_CHEMICAL', label: 'Wet Chemical' },
  { value: 'FIRE_BLANKET', label: 'Fire Blanket' },
  { value: 'OTHER', label: 'Other' },
] as const;

export type ProductTypeValue = (typeof PRODUCT_TYPES)[number]['value'];

export const SIGNUP_ROLE_OPTIONS: Array<{ value: UserRole; label: string; description: string }> = [
  { value: 'Customer', label: 'Customer', description: 'Buy products and track your extinguishers' },
  { value: 'Technician', label: 'Technician', description: 'Handle compliance escalations and field work' },
  { value: 'Staff', label: 'Staff', description: 'Manage customers, orders, and inventory' },
  { value: 'Admin', label: 'Admin', description: 'Full system administration access' },
];

export const OTP_PURPOSES = {
  SIGNUP: 'signup',
  LOGIN: 'login',
  PASSWORD_RESET: 'password_reset',
  PURCHASE: 'purchase',
  SENSITIVE_ACTION: 'sensitive_action',
} as const;
