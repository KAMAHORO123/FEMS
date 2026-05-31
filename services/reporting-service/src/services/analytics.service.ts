import { DataAggregator } from '../clients/data-aggregator.js';
import { fetchList, getUrls } from '../clients/http.client.js';
import { AnalyticsCacheService } from './analytics-cache.service.js';
import {
  ChartSeries,
  CustomerDashboardAnalytics,
  DashboardAnalytics,
  TechnicianDashboardAnalytics,
} from '../types/index.js';

function groupCount(items: Record<string, unknown>[], field: string): ChartSeries {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = String(item[field] ?? 'unknown');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return {
    label: field,
    data: Array.from(counts.entries()).map(([x, y]) => ({ x, y })),
  };
}

function monthlyTrend(items: Record<string, unknown>[], dateField: string, valueField?: string): ChartSeries {
  const buckets = new Map<string, number>();
  for (const item of items) {
    const raw = item[dateField];
    if (!raw) continue;
    const month = new Date(String(raw)).toISOString().slice(0, 7);
    const increment = valueField ? Number(item[valueField] ?? 0) : 1;
    buckets.set(month, (buckets.get(month) ?? 0) + increment);
  }
  const sorted = Array.from(buckets.entries()).sort(([a], [b]) => a.localeCompare(b));
  return { label: 'trend', data: sorted.map(([x, y]) => ({ x, y })) };
}

export class AnalyticsService {
  constructor(
    private cache: AnalyticsCacheService,
    private headers: Record<string, string> = {}
  ) {}

  async getAdminDashboard(forceRefresh = false): Promise<DashboardAnalytics> {
    const cached = this.cache.getDashboard();
    if (!forceRefresh && cached.data && !cached.stale) {
      return { ...cached.data, cacheHit: true };
    }

    const urls = getUrls();
    const [customers, orders, invoices, lowStock, assets, serviceRequests, escalations, notifications] =
      await Promise.all([
        fetchList<Record<string, unknown>>(urls.customer, '/customers', { headers: this.headers }),
        fetchList<Record<string, unknown>>(urls.order, '/orders', { headers: this.headers }),
        fetchList<Record<string, unknown>>(urls.order, '/invoices', { headers: this.headers }),
        fetchList<Record<string, unknown>>(urls.inventory, '/products/alerts/low-stock', { headers: this.headers }),
        fetchList<Record<string, unknown>>(urls.asset, '/assets', { headers: this.headers }),
        fetchList<Record<string, unknown>>(urls.serviceRequest, '/services/requests', { headers: this.headers }),
        fetchList<Record<string, unknown>>(urls.escalation, '/escalations', { headers: this.headers }),
        fetchList<Record<string, unknown>>(urls.notification, '/notifications', { headers: this.headers }),
      ]);

    const totalRevenue = orders.reduce((sum, o) => sum + Number(o.totalAmount ?? o.total_amount ?? 0), 0);
    const pendingInvoices = invoices.filter(
      (i) => String(i.paymentStatus ?? i.payment_status).toLowerCase() !== 'paid'
    ).length;
    const expiredAssets = assets.filter((a) => String(a.status).toLowerCase() === 'expired').length;
    const expiringSoonAssets = assets.filter((a) => String(a.status).toLowerCase() === 'expiring_soon').length;
    const openServiceRequests = serviceRequests.filter(
      (r) => !['completed', 'cancelled'].includes(String(r.status).toLowerCase())
    ).length;
    const openEscalations = escalations.filter(
      (e) => !['resolved', 'closed'].includes(String(e.status).toLowerCase())
    ).length;
    const unreadNotifications = notifications.filter(
      (n) => String(n.status).toLowerCase() !== 'read'
    ).length;

    const result: DashboardAnalytics = {
      kpis: {
        totalCustomers: customers.length,
        totalOrders: orders.length,
        totalRevenue,
        pendingInvoices,
        lowStockItems: lowStock.length,
        expiredAssets,
        expiringSoonAssets,
        openServiceRequests,
        openEscalations,
        unreadNotifications,
      },
      charts: {
        salesTrend: monthlyTrend(orders, 'createdAt', 'totalAmount'),
        ordersByStatus: groupCount(orders, 'status'),
        inventoryByType: groupCount(
          await fetchList(urls.inventory, '/products', { headers: this.headers }),
          'productType'
        ),
        assetStatusBreakdown: groupCount(assets, 'status'),
      },
      generatedAt: new Date().toISOString(),
      cacheHit: false,
    };

    this.cache.setDashboard(result);
    return result;
  }

  async getCustomerDashboard(customerId: string, forceRefresh = false): Promise<CustomerDashboardAnalytics> {
    const cached = this.cache.getCustomerDashboard(customerId);
    if (!forceRefresh && cached.data && !cached.stale) {
      return { ...cached.data, cacheHit: true };
    }

    const urls = getUrls();
    const headers = this.headers;

    const [orders, assets, serviceRequests, invoices] = await Promise.all([
      fetchList<Record<string, unknown>>(urls.order, '/orders', {
        headers,
        params: { customerId },
      }),
      fetchList<Record<string, unknown>>(urls.asset, '/assets', {
        headers,
        params: { customerId },
      }),
      fetchList<Record<string, unknown>>(urls.serviceRequest, '/services/requests/my', {
        headers,
      }),
      fetchList<Record<string, unknown>>(urls.order, '/invoices', {
        headers,
        params: { customerId },
      }),
    ]);

    const paidOrders = orders.filter(
      (o) => String(o.paymentStatus ?? o.payment_status).toLowerCase() === 'paid'
    );
    const totalSpent = paidOrders.reduce(
      (sum, o) => sum + Number(o.totalAmount ?? o.total_amount ?? 0),
      0
    );
    const activeAssets = assets.filter((a) => String(a.status).toLowerCase() === 'active').length;
    const pendingServiceRequests = serviceRequests.filter(
      (r) => !['completed', 'cancelled'].includes(String(r.status).toLowerCase())
    ).length;
    const unpaidInvoices = invoices.filter(
      (i) => String(i.paymentStatus ?? i.payment_status).toLowerCase() !== 'paid'
    ).length;

    const result: CustomerDashboardAnalytics = {
      customerId,
      kpis: {
        totalOrders: paidOrders.length,
        totalSpent,
        activeAssets,
        pendingServiceRequests,
        unpaidInvoices,
      },
      charts: {
        orderHistory: monthlyTrend(paidOrders, 'createdAt', 'totalAmount'),
        assetStatus: groupCount(assets, 'status'),
      },
      generatedAt: new Date().toISOString(),
      cacheHit: false,
    };

    this.cache.setCustomerDashboard(customerId, result);
    return result;
  }

  async getTechnicianDashboard(technicianId: string, forceRefresh = false): Promise<TechnicianDashboardAnalytics> {
    const cached = this.cache.getTechnicianDashboard(technicianId);
    if (!forceRefresh && cached.data && !cached.stale) {
      return { ...cached.data, cacheHit: true };
    }

    const urls = getUrls();
    const requests = await fetchList<Record<string, unknown>>(urls.serviceRequest, '/services/requests/assigned', {
      headers: this.headers,
    });

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const assignedRequests = requests.length;
    const completedThisMonth = requests.filter((r) => {
      if (String(r.status).toLowerCase() !== 'completed') return false;
      const completedAt = r.completedAt ?? r.completed_at ?? r.updatedAt ?? r.updated_at;
      if (!completedAt) return false;
      return new Date(String(completedAt)) >= monthStart;
    }).length;
    const pendingRequests = requests.filter(
      (r) => !['completed', 'cancelled'].includes(String(r.status).toLowerCase())
    ).length;

    const escalations = await fetchList<Record<string, unknown>>(urls.escalation, '/escalations', {
      headers: this.headers,
      params: { technicianId },
    });
    const escalationsHandled = escalations.filter(
      (e) => String(e.status).toLowerCase() === 'resolved'
    ).length;

    const result: TechnicianDashboardAnalytics = {
      technicianId,
      kpis: {
        assignedRequests,
        completedThisMonth,
        pendingRequests,
        escalationsHandled,
      },
      charts: {
        completionsByWeek: groupCount(
          requests.filter((r) => String(r.status).toLowerCase() === 'completed'),
          'serviceType'
        ),
        requestsByStatus: groupCount(requests, 'status'),
      },
      generatedAt: new Date().toISOString(),
      cacheHit: false,
    };

    this.cache.setTechnicianDashboard(technicianId, result);
    return result;
  }

  withHeaders(headers: Record<string, string>): AnalyticsService {
    return new AnalyticsService(this.cache, headers);
  }
}

export { DataAggregator };
