import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Bell, DollarSign, Package, Users } from 'lucide-react';
import { api, extractData } from '@/lib/api';
import type { ApiResponse, DashboardAnalytics } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingState, ErrorState } from '@/components/common/States';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

function KpiCard({
  title,
  value,
  icon: Icon,
  accent,
}: {
  title: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  accent?: string;
}) {
  return (
    <Card className="border-0 shadow-card">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${accent ?? 'bg-brand/10'}`}>
          <Icon className={`h-4 w-4 ${accent ? 'text-white' : 'text-brand'}`} />
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold text-charcoal">{value}</p>
      </CardContent>
    </Card>
  );
}

export default function AdminDashboard({
  title = 'Admin Dashboard',
  description = 'Overview of your fire safety operations',
}: {
  title?: string;
  description?: string;
}) {
  const [data, setData] = useState<DashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<ApiResponse<DashboardAnalytics>>('/analytics/dashboard');
      setData(extractData(response));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, []);

  if (loading) return <LoadingState message="Loading dashboard analytics..." />;
  if (error) return <ErrorState message={error} onRetry={fetchData} />;
  if (!data) return <EmptyFallback />;

  const salesData = data.charts.salesTrend.data.map((d) => ({ name: d.x, revenue: d.y }));
  const stockData = data.charts.inventoryByType.data.map((d) => ({ name: d.x, count: d.y }));
  const statusData = data.charts.ordersByStatus.data.map((d) => ({ name: d.x, orders: d.y }));

  return (
    <div>
      <PageHeader title={title} description={description} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Total Revenue" value={formatCurrency(data.kpis.totalRevenue)} icon={DollarSign} accent="gradient-brand" />
        <KpiCard title="Customers" value={data.kpis.totalCustomers} icon={Users} />
        <KpiCard title="Low Stock Items" value={data.kpis.lowStockItems} icon={Package} />
        <KpiCard title="Pending Invoices" value={data.kpis.pendingInvoices} icon={DollarSign} />
        <KpiCard title="Expired Assets" value={data.kpis.expiredAssets} icon={AlertTriangle} />
        <KpiCard title="Open Escalations" value={data.kpis.openEscalations} icon={AlertTriangle} />
        <KpiCard title="Unread Notifications" value={data.kpis.unreadNotifications} icon={Bell} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card className="border-0 shadow-card">
          <CardHeader>
            <CardTitle>Revenue Trend</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {salesData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={salesData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Line type="monotone" dataKey="revenue" stroke="#E63946" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-sm text-muted-foreground">No sales data yet</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-card">
          <CardHeader>
            <CardTitle>Orders by Status</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {statusData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="orders" fill="#F77F00" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-sm text-muted-foreground">No order data yet</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-card lg:col-span-2">
          <CardHeader>
            <CardTitle>Inventory by Type</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {stockData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stockData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2B2D42" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-sm text-muted-foreground">No inventory data yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        Last updated: {new Date(data.generatedAt).toLocaleString()}
        {data.cacheHit && ' (cached)'}
      </p>
    </div>
  );
}

function EmptyFallback() {
  return <ErrorState message="No dashboard data available" />;
}
