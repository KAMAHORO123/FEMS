import { useCallback, useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { api, extractList } from '@/lib/api';
import {
  decimalOnly,
  digitsOnly,
  formatCapacityKg,
  parseCapacityKg,
} from '@/lib/input-utils';
import { formatCurrency, formatDate, getErrorMessage } from '@/lib/utils';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/hooks/use-toast';
import type { PaginationMeta } from '@/lib/types';
import { PRODUCT_TYPES } from '@/lib/types';

interface Product {
  id: string;
  productName: string;
  sku: string;
  productType?: string;
  capacity?: string;
  price: number;
  quantityInStock?: number;
  stockStatus?: string;
  expirationDate?: string | null;
  expirationPeriodMonths?: number;
}

function defaultExpiryDate(): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 1);
  return date.toISOString().slice(0, 10);
}

function productExpiryInput(product: Product): string {
  if (product.expirationDate) {
    return product.expirationDate.slice(0, 10);
  }
  const date = new Date();
  date.setMonth(date.getMonth() + (product.expirationPeriodMonths ?? 12));
  return date.toISOString().slice(0, 10);
}

const emptyForm = {
  productName: '',
  sku: '',
  productType: 'DRY_POWDER' as const,
  capacityKg: '5',
  price: '',
  quantityInStock: '0',
  expirationDate: defaultExpiryDate(),
  description: '',
};

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/products', { params: { page, limit: 10, search: search || undefined } });
      const { items, meta: m } = extractList<Product>(response);
      setProducts(items);
      setMeta(m);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { void fetchProducts(); }, [fetchProducts]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setDialogOpen(true); };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      productName: p.productName,
      sku: p.sku,
      productType: p.productType ?? 'DRY_POWDER',
      capacityKg: parseCapacityKg(p.capacity) || '5',
      price: String(p.price),
      quantityInStock: String(p.quantityInStock ?? 0),
      expirationDate: productExpiryInput(p),
      description: '',
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.productName.trim() || !form.sku.trim() || !form.capacityKg.trim()) {
      toast({ title: 'Missing fields', description: 'Name, SKU, and capacity are required.', variant: 'destructive' });
      return;
    }
    const price = parseFloat(form.price);
    const quantityInStock = parseInt(form.quantityInStock, 10);
    if (Number.isNaN(price) || price <= 0) {
      toast({ title: 'Invalid price', description: 'Enter a valid price in RWF (numbers only).', variant: 'destructive' });
      return;
    }
    if (Number.isNaN(quantityInStock) || quantityInStock < 0) {
      toast({ title: 'Invalid stock', description: 'Stock must be a whole number zero or greater.', variant: 'destructive' });
      return;
    }
    if (!form.expirationDate) {
      toast({ title: 'Missing expiry date', description: 'Select day, month, and year for product expiry.', variant: 'destructive' });
      return;
    }
    const expiry = new Date(`${form.expirationDate}T00:00:00`);
    if (Number.isNaN(expiry.getTime())) {
      toast({ title: 'Invalid expiry date', description: 'Choose a valid calendar date.', variant: 'destructive' });
      return;
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (expiry <= today) {
      toast({ title: 'Invalid expiry date', description: 'Expiry date must be in the future.', variant: 'destructive' });
      return;
    }
    if (!/^\d+(\.\d+)?$/.test(form.capacityKg)) {
      toast({ title: 'Invalid capacity', description: 'Capacity must be a number (kg is added automatically).', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        productName: form.productName.trim(),
        sku: form.sku.trim(),
        productType: form.productType,
        capacity: formatCapacityKg(form.capacityKg),
        description: form.description.trim() || undefined,
        price,
        quantityInStock,
        expirationDate: form.expirationDate,
      };
      if (editing) {
        await api.put(`/products/${editing.id}`, payload);
        toast({ title: 'Product updated' });
      } else {
        await api.post('/products', payload);
        toast({ title: 'Product created' });
      }
      setDialogOpen(false);
      void fetchProducts();
    } catch (err) {
      toast({ title: 'Error', description: getErrorMessage(err), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this product?')) return;
    try {
      await api.delete(`/products/${id}`);
      toast({ title: 'Product deleted' });
      void fetchProducts();
    } catch (err) {
      toast({ title: 'Error', description: getErrorMessage(err), variant: 'destructive' });
    }
  };

  return (
    <div>
      <PageHeader title="Products" description="Inventory management" actions={<Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" /> Add Product</Button>} />
      <Card className="border-0 shadow-card">
        <CardContent className="pt-6">
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search products..." className="pl-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={fetchProducts} /> : products.length === 0 ? <EmptyState title="No products" /> : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Capacity</TableHead>
                    <TableHead>Price (RWF)</TableHead>
                    <TableHead>Expiry</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.productName}</TableCell>
                      <TableCell>{p.sku}</TableCell>
                      <TableCell>{p.productType}</TableCell>
                      <TableCell>{p.capacity ?? '—'}</TableCell>
                      <TableCell>{formatCurrency(Number(p.price))}</TableCell>
                      <TableCell>
                        {p.expirationDate
                          ? formatDate(p.expirationDate)
                          : p.expirationPeriodMonths
                            ? `${p.expirationPeriodMonths} mo`
                            : '—'}
                      </TableCell>
                      <TableCell>{p.quantityInStock ?? 0}</TableCell>
                      <TableCell><Badge variant={p.stockStatus === 'LowStock' ? 'warning' : 'secondary'}>{p.stockStatus ?? 'InStock'}</Badge></TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(p)}>Edit</Button>
                        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => handleDelete(p.id)}>Delete</Button>
                      </TableCell>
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
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? 'Edit Product' : 'Add Product'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Name</Label><Input value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} /></div>
            <div><Label>SKU</Label><Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></div>
            <div>
              <Label>Capacity (kg)</Label>
              <div className="flex items-center gap-2">
                <Input
                  inputMode="decimal"
                  value={form.capacityKg}
                  onChange={(e) => setForm({ ...form, capacityKg: decimalOnly(e.target.value) })}
                  placeholder="5"
                />
                <span className="text-sm font-medium text-muted-foreground shrink-0">kg</span>
              </div>
            </div>
            <div>
              <Label>Price (RWF)</Label>
              <Input
                inputMode="decimal"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: decimalOnly(e.target.value) })}
                placeholder="10000"
              />
            </div>
            <div>
              <Label>Stock quantity</Label>
              <Input
                inputMode="numeric"
                value={form.quantityInStock}
                onChange={(e) => setForm({ ...form, quantityInStock: digitsOnly(e.target.value) })}
                placeholder="0"
              />
            </div>
            <div>
              <Label>Expiry date</Label>
              <Input
                type="date"
                value={form.expirationDate}
                onChange={(e) => setForm({ ...form, expirationDate: e.target.value })}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Day, month, and year when purchased units expire. Automatic reminders start 2 months before this date until the customer marks alerts read and books a refill.
              </p>
            </div>
            <div>
              <Label>Type</Label>
              <Select value={form.productType} onValueChange={(v) => setForm({ ...form, productType: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRODUCT_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
