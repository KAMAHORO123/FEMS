import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bell, Flame, ShoppingBag } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, extractData, extractList } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { ApiResponse, CustomerDashboardAnalytics } from '@/lib/types';
import { formatCurrency, formatDate, getErrorMessage } from '@/lib/utils';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface Asset {
  id: string;
  assetCode?: string;
  status?: string;
  expirationDate?: string;
  productName?: string;
}

interface Alert {
  id: string;
  message?: string;
  severity?: string;
  createdAt?: string;
}

export default function CustomerDashboard() {
  const { user, refreshUser } = useAuth();
  const [analytics, setAnalytics] = useState<CustomerDashboardAnalytics | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      let customerId = user?.customerId;
      if (!customerId) {
        const refreshed = await refreshUser();
        customerId = refreshed?.customerId ?? undefined;
      }

      if (!customerId) {
        setError('Your customer profile is still being set up. Sign out and sign in again, or contact support.');
        return;
      }

      const params = { customerId, refresh: 'true' };
      const [dashRes, assetsRes, alertsRes] = await Promise.all([
        api.get<ApiResponse<CustomerDashboardAnalytics>>('/analytics/customer-dashboard', { params }),
        api.get<ApiResponse<Asset[]>>('/assets', { params: { customerId, limit: 5 } }),
        api.get<ApiResponse<Alert[]>>('/products/alerts', { params: { limit: 5 } }).catch(() => ({ data: { data: [] } })),
      ]);
      setAnalytics(extractData(dashRes));
      setAssets(extractList(assetsRes).items);
      setAlerts((alertsRes.data.data as Alert[]) ?? []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user?.customerId, refreshUser]);

  useEffect(() => {
    if (user) {
      void fetchData();
    }
  }, [user?.id, fetchData]);

  if (loading) return <LoadingState message="Loading your dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={fetchData} />;

  const orderHistory = analytics?.charts.orderHistory.data.map((d) => ({ name: d.x, orders: d.y })) ?? [];

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user?.fullName?.split(' ')[0] ?? 'Customer'}`}
        description="Your extinguishers, orders, and alerts at a glance"
        actions={
          <Button asChild>
            <Link to="/customer/shop">Browse Products</Link>
          </Button>
        }
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-0 shadow-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Orders</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{analytics?.kpis.totalOrders ?? 0}</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Spent</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(analytics?.kpis.totalSpent ?? 0)}</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Extinguishers</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{analytics?.kpis.activeAssets ?? 0}</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Unpaid Invoices</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{analytics?.kpis.unpaidInvoices ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-0 shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShoppingBag className="h-4 w-4 text-brand" />
              Order History
            </CardTitle>
          </CardHeader>
          <CardContent>
            {orderHistory.length === 0 ? (
              <EmptyState title="No orders yet" action={<Button asChild size="sm"><Link to="/customer/shop">Start shopping</Link></Button>} />
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={orderHistory}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                  <Line type="monotone" dataKey="orders" stroke="hsl(var(--brand))" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Flame className="h-4 w-4 text-brand" />
              My Extinguishers
            </CardTitle>
          </CardHeader>
          <CardContent>
            {assets.length === 0 ? (
              <EmptyState title="No registered extinguishers" />
            ) : (
              <ul className="space-y-3">
                {assets.map((asset) => (
                  <li key={asset.id} className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <p className="font-medium">{asset.productName ?? asset.assetCode ?? 'Extinguisher'}</p>
                      {asset.expirationDate && (
                        <p className="text-xs text-muted-foreground">Expires {formatDate(asset.expirationDate)}</p>
                      )}
                    </div>
                    <Badge variant={asset.status === 'expired' ? 'destructive' : 'secondary'}>
                      {asset.status ?? 'active'}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-card lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="h-4 w-4 text-brand" />
              Recent Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            {alerts.length === 0 ? (
              <EmptyState title="No alerts" />
            ) : (
              <ul className="space-y-2">
                {alerts.map((alert) => (
                  <li key={alert.id} className="flex items-start gap-2 rounded-lg border p-3 text-sm">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    <div>
                      <p>{alert.message ?? 'Alert'}</p>
                      {alert.createdAt && (
                        <p className="text-xs text-muted-foreground">{formatDate(alert.createdAt)}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
