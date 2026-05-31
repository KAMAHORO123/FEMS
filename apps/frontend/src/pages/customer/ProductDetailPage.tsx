import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ShoppingCart } from 'lucide-react';
import { api, extractData } from '@/lib/api';
import type { ApiResponse } from '@/lib/types';
import { formatCurrency, formatDate, getErrorMessage } from '@/lib/utils';
import { digitsOnly } from '@/lib/input-utils';
import { LoadingState, ErrorState } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';

interface Product {
  id: string;
  productName: string;
  description?: string;
  price: number;
  productType?: string;
  capacity?: string;
  brand?: string;
  sku?: string;
  quantityInStock?: number;
  expirationPeriodMonths?: number;
  expirationDate?: string | null;
  serviceIntervalMonths?: number;
  imageUrl?: string;
}

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    const fetchProduct = async () => {
      if (!id) return;
      setLoading(true);
      try {
        const response = await api.get<ApiResponse<Product>>(`/products/${id}`);
        setProduct(extractData(response));
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    void fetchProduct();
  }, [id]);

  const addToCart = async () => {
    if (!product) return;
    try {
      await api.post('/cart/items', {
        productId: product.id,
        productName: product.productName,
        productType: product.productType,
        quantity,
        unitPrice: Number(product.price),
        expirationDate: product.expirationDate ?? undefined,
        expirationPeriodMonths: product.expirationPeriodMonths,
        serviceIntervalMonths: product.serviceIntervalMonths,
      });
      toast({ title: 'Added to cart', description: `${quantity}x ${product.productName}` });
    } catch (err) {
      toast({ title: 'Error', description: getErrorMessage(err), variant: 'destructive' });
    }
  };

  if (loading) return <LoadingState />;
  if (error || !product) return <ErrorState message={error ?? 'Product not found'} />;

  return (
    <div>
      <Button variant="ghost" className="mb-4" asChild>
        <Link to="/customer/shop"><ArrowLeft className="mr-2 h-4 w-4" /> Back to shop</Link>
      </Button>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="aspect-square rounded-xl bg-muted flex items-center justify-center overflow-hidden">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.productName} className="h-full w-full object-cover" />
          ) : (
            <span className="text-8xl">🔥</span>
          )}
        </div>
        <div>
          <Badge className="mb-3">{product.productType}</Badge>
          <h1 className="text-3xl font-bold text-charcoal">{product.productName}</h1>
          <p className="mt-2 text-muted-foreground">{product.description ?? 'Professional fire extinguisher for commercial and residential use.'}</p>
          <p className="mt-6 text-3xl font-bold text-brand">{formatCurrency(Number(product.price))}</p>
          <div className="mt-4 space-y-2 text-sm text-muted-foreground">
            {product.sku && <p>SKU: {product.sku}</p>}
            {product.capacity && <p>Capacity: {product.capacity}</p>}
            {product.brand && <p>Brand: {product.brand}</p>}
            {product.expirationDate ? (
              <p>Expires on {formatDate(product.expirationDate)} (expiry alerts included)</p>
            ) : product.expirationPeriodMonths != null ? (
              <p>Valid for {product.expirationPeriodMonths} months after purchase (expiry alerts included)</p>
            ) : null}
            <p>In stock: {product.quantityInStock ?? 0}</p>
          </div>
          <Card className="mt-6 border-0 shadow-card">
            <CardContent className="flex items-center gap-4 pt-6">
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" onClick={() => setQuantity(Math.max(1, quantity - 1))} disabled={quantity <= 1}>-</Button>
                <Input
                  className="w-16 text-center"
                  inputMode="numeric"
                  value={String(quantity)}
                  onChange={(e) => {
                    const raw = digitsOnly(e.target.value);
                    const next = raw ? Math.max(1, parseInt(raw, 10)) : 1;
                    const max = product.quantityInStock ?? 1;
                    setQuantity(Math.min(next, max));
                  }}
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setQuantity(Math.min(quantity + 1, product.quantityInStock ?? quantity + 1))}
                  disabled={quantity >= (product.quantityInStock ?? 0)}
                >
                  +
                </Button>
              </div>
              <Button className="flex-1" onClick={addToCart} disabled={(product.quantityInStock ?? 0) <= 0}>
                <ShoppingCart className="mr-2 h-4 w-4" /> Add to Cart
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
