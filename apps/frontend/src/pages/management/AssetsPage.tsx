import { useCallback, useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { api, extractList } from '@/lib/api';
import { formatDate, getErrorMessage } from '@/lib/utils';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/hooks/use-toast';
import type { PaginationMeta } from '@/lib/types';

interface Asset {
  id: string;
  assetCode?: string;
  productName?: string;
  customerId?: string;
  status?: string;
  expirationDate?: string;
  location?: string;
}

const emptyForm = {
  productId: '',
  productName: '',
  customerId: '',
  location: '',
  serialNumber: '',
};

export default function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchAssets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/assets', { params: { page, limit: 10, search: search || undefined } });
      const { items, meta: m } = extractList<Asset>(response);
      setAssets(items);
      setMeta(m);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { void fetchAssets(); }, [fetchAssets]);

  const handleRegister = async () => {
    setSaving(true);
    try {
      await api.post('/assets', form);
      toast({ title: 'Asset registered' });
      setDialogOpen(false);
      setForm(emptyForm);
      void fetchAssets();
    } catch (err) {
      toast({ title: 'Error', description: getErrorMessage(err), variant: 'destructive' });
    } finally {
      setSaving(false);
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
      <PageHeader title="Assets" description="Track fire extinguisher assets" actions={<Button onClick={() => setDialogOpen(true)}><Plus className="mr-2 h-4 w-4" /> Register Asset</Button>} />
      <Card className="border-0 shadow-card">
        <CardContent className="pt-6">
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search assets..." className="pl-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={fetchAssets} /> : assets.length === 0 ? <EmptyState title="No assets" /> : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Expiration</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assets.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{a.assetCode ?? a.id.slice(0, 8)}</TableCell>
                      <TableCell>{a.productName ?? '—'}</TableCell>
                      <TableCell>{a.location ?? '—'}</TableCell>
                      <TableCell><Badge variant={statusVariant(a.status)}>{a.status ?? 'Unknown'}</Badge></TableCell>
                      <TableCell>{a.expirationDate ? formatDate(a.expirationDate) : '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination meta={meta} onPageChange={setPage} />
            </>
          )}
        </CardContent>
      </Card>
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Register Asset</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Product ID</Label><Input value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })} /></div>
            <div><Label>Product Name</Label><Input value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} /></div>
            <div><Label>Customer ID</Label><Input value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} /></div>
            <div><Label>Location</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
            <div><Label>Serial Number</Label><Input value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleRegister} disabled={saving}>{saving ? 'Saving...' : 'Register'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
