import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ShoppingCart } from 'lucide-react';
import { api, extractList } from '@/lib/api';
import { formatCurrency, getErrorMessage } from '@/lib/utils';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';
import type { PaginationMeta } from '@/lib/types';

interface Product {
  id: string;
  productName: string;
  description?: string;
  price: number;
  productType?: string;
  capacity?: string;
  quantityInStock?: number;
  imageUrl?: string;
}

export default function BrowseProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/products', { params: { page, limit: 12, search: search || undefined } });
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

  const addToCart = async (product: Product) => {
    try {
      await api.post('/cart/items', {
        productId: product.id,
        productName: product.productName,
        productType: product.productType,
        quantity: 1,
        unitPrice: Number(product.price),
      });
      toast({ title: 'Added to cart', description: product.productName });
    } catch (err) {
      toast({ title: 'Error', description: getErrorMessage(err), variant: 'destructive' });
    }
  };

  return (
    <div>
      <PageHeader title="Browse Products" description="Fire extinguishers and safety equipment" />
      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search products..." className="pl-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      </div>
      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={fetchProducts} /> : products.length === 0 ? <EmptyState title="No products available" /> : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((p) => (
              <Card key={p.id} className="border-0 shadow-card overflow-hidden">
                <div className="aspect-video bg-muted flex items-center justify-center">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.productName} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-4xl">🔥</span>
                  )}
                </div>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base">{p.productName}</CardTitle>
                    <Badge variant="secondary">{p.productType}</Badge>
                  </div>
                  {p.capacity && <p className="text-sm text-muted-foreground">{p.capacity}</p>}
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold text-brand">{formatCurrency(Number(p.price))}</p>
                  <p className="text-xs text-muted-foreground mt-1">{p.quantityInStock ?? 0} in stock</p>
                </CardContent>
                <CardFooter className="gap-2">
                  <Button variant="outline" className="flex-1" asChild>
                    <Link to={`/customer/shop/${p.id}`}>Details</Link>
                  </Button>
                  <Button className="flex-1" onClick={() => addToCart(p)} disabled={(p.quantityInStock ?? 0) <= 0}>
                    <ShoppingCart className="mr-2 h-4 w-4" /> Add
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
          <Pagination meta={meta} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
