import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, extractList } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, getErrorMessage } from '@/lib/utils';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { Flame, ShoppingCart } from 'lucide-react';
import type { PaginationMeta } from '@/lib/types';

interface Asset {
  id: string;
  assetCode?: string;
  productName?: string;
  status?: string;
  expirationDate?: string;
  refillBookedAt?: string | null;
  installationLocation?: string;
  serviceDate?: string;
}

function isExpiringWindow(status?: string, expirationDate?: string): boolean {
  if (status === 'ExpiringSoon' || status === 'Expired') return true;
  if (!expirationDate) return false;
  const days = Math.ceil((new Date(expirationDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  return days <= 60;
}

export default function MyExtinguishersPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookingId, setBookingId] = useState<string | null>(null);

  const fetchAssets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/assets', {
        params: { page, limit: 12, customerId: user?.customerId },
      });
      const { items, meta: m } = extractList<Asset>(response);
      setAssets(items);
      setMeta(m);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, user?.customerId]);

  useEffect(() => { void fetchAssets(); }, [fetchAssets]);

  const bookRefill = async (assetId: string) => {
    setBookingId(assetId);
    try {
      await api.post(`/assets/${assetId}/book-refill`);
      toast({
        title: 'Refill booked',
        description: 'Mark the expiry notification as read to stop further reminders.',
      });
      void fetchAssets();
      navigate('/customer/shop');
    } catch (err) {
      toast({ title: 'Error', description: getErrorMessage(err), variant: 'destructive' });
    } finally {
      setBookingId(null);
    }
  };

  const statusVariant = (status?: string) => {
    if (status === 'Active') return 'success';
    if (status === 'Expired') return 'destructive';
    if (status === 'ExpiringSoon') return 'warning';
    return 'secondary';
  };

  return (
    <div>
      <PageHeader
        title="My Extinguishers"
        description="Automatic expiry reminders begin 2 months before the expiry date"
      />
      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={fetchAssets} /> : assets.length === 0 ? (
        <EmptyState title="No extinguishers registered" description="Assets are automatically registered when you purchase products." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {assets.map((asset) => {
              const showRefill = isExpiringWindow(asset.status, asset.expirationDate) && !asset.refillBookedAt;
              return (
                <Card key={asset.id} className="border-0 shadow-card">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand/10">
                        <Flame className="h-6 w-6 text-brand" />
                      </div>
                      <Badge variant={statusVariant(asset.status)}>{asset.status ?? 'Unknown'}</Badge>
                    </div>
                    <h3 className="mt-4 font-semibold text-charcoal">{asset.assetCode ?? asset.id.slice(0, 8)}</h3>
                    <p className="text-sm text-muted-foreground">{asset.productName ?? 'Fire Extinguisher'}</p>
                    {asset.installationLocation && <p className="mt-2 text-sm">📍 {asset.installationLocation}</p>}
                    {asset.expirationDate && (
                      <p className="mt-1 text-sm text-muted-foreground">Expires: {formatDate(asset.expirationDate)}</p>
                    )}
                    {asset.refillBookedAt && (
                      <p className="mt-1 text-sm text-emerald-600">Refill booked: {formatDate(asset.refillBookedAt)}</p>
                    )}
                    {asset.serviceDate && (
                      <p className="text-sm text-muted-foreground">Last service: {formatDate(asset.serviceDate)}</p>
                    )}
                    {showRefill && (
                      <Button
                        className="mt-4 w-full"
                        size="sm"
                        disabled={bookingId === asset.id}
                        onClick={() => void bookRefill(asset.id)}
                      >
                        <ShoppingCart className="mr-2 h-4 w-4" />
                        Book refill
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
          <div className="mt-4">
            <Button variant="outline" asChild>
              <Link to="/customer/notifications">View expiry notifications</Link>
            </Button>
          </div>
          <Pagination meta={meta} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
