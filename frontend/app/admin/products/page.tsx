'use client';

import { useEffect, useState } from 'react';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { api } from '@/lib/api';
import { Product } from '@/types';
import { formatPrice } from '@/lib/utils';
import ProductForm from '@/components/admin/ProductForm';
import GoldButton from '@/components/ui/GoldButton';
import { FaEdit, FaTrash, FaPlus } from 'react-icons/fa';
import toast from 'react-hot-toast';

export default function AdminProducts() {
  const { token } = useAdminAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | undefined>();

  const fetchProducts = () => {
    api.get('/api/products?admin=true').then((d) => setProducts(Array.isArray(d) ? d : [])).catch(console.error);
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleSubmit = async (items: any[]) => {
    try {
      if (editingProduct) {
        await api.put(`/api/products/${editingProduct._id}`, items[0], token || '');
        toast.success('Product updated');
      } else {
        for (const item of items) {
          await api.post('/api/products', item, token || '');
        }
        toast.success(items.length > 1 ? `${items.length} products created` : 'Product created');
      }
      setShowForm(false);
      setEditingProduct(undefined);
      fetchProducts();
    } catch (error: any) {
      toast.error(error?.message || 'Error saving product');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this product?')) return;
    try {
      await api.delete(`/api/products/${id}`, token || '');
      toast.success('Product deleted');
      fetchProducts();
    } catch (error) {
      toast.error('Error deleting product');
    }
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-cormorant text-3xl sm:text-4xl text-textPrimary">Products</h1>
          <p className="font-cinzel text-[10px] tracking-widest uppercase text-gold mt-1">Manage storefront catalog</p>
        </div>
        <GoldButton onClick={() => { setShowForm(true); setEditingProduct(undefined); }} className="w-full sm:w-auto justify-center">
          <FaPlus className="inline mr-2" /> Add Product
        </GoldButton>
      </div>

      {showForm && (
        <div className="mb-8">
          <ProductForm
            product={editingProduct}
            onSubmit={handleSubmit}
            onCancel={() => { setShowForm(false); setEditingProduct(undefined); }}
          />
        </div>
      )}

      <div className="bg-surface border border-gold/20 overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead className="border-b border-gold/20">
            <tr>
              <th className="text-left p-3 sm:p-4 font-cinzel text-[10px] sm:text-xs tracking-widest uppercase text-gold">Name</th>
              <th className="text-left p-3 sm:p-4 font-cinzel text-[10px] sm:text-xs tracking-widest uppercase text-gold">Category</th>
              <th className="text-left p-3 sm:p-4 font-cinzel text-[10px] sm:text-xs tracking-widest uppercase text-gold">Color</th>
              <th className="text-left p-3 sm:p-4 font-cinzel text-[10px] sm:text-xs tracking-widest uppercase text-gold">Variant Group</th>
              <th className="text-left p-3 sm:p-4 font-cinzel text-[10px] sm:text-xs tracking-widest uppercase text-gold">Role</th>
              <th className="text-left p-3 sm:p-4 font-cinzel text-[10px] sm:text-xs tracking-widest uppercase text-gold">Price</th>
              <th className="text-left p-3 sm:p-4 font-cinzel text-[10px] sm:text-xs tracking-widest uppercase text-gold">Featured</th>
              <th className="text-left p-3 sm:p-4 font-cinzel text-[10px] sm:text-xs tracking-widest uppercase text-gold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product._id} className="border-b border-gold/10 align-top">
                <td className="p-3 sm:p-4 text-textPrimary">
                  <div className="font-medium">{product.name}</div>
                  <div className="text-xs text-textSecondary mt-1 sm:hidden">{product.category} · {formatPrice(product.price)}</div>
                </td>
                <td className="p-3 sm:p-4 text-textSecondary">{product.category}</td>
                <td className="p-3 sm:p-4 text-textSecondary">{product.color || '—'}</td>
                <td className="p-3 sm:p-4 text-textSecondary text-xs break-all max-w-[180px]">{product.variantGroup || '—'}</td>
                <td className="p-3 sm:p-4">
                  <span className={`inline-block px-2 py-1 text-[10px] font-cinzel tracking-widest uppercase border ${product.isPrimary === false ? 'border-gold/20 text-textSecondary' : 'border-gold/40 text-gold'}`}>
                    {product.isPrimary === false ? 'Option' : 'Primary'}
                  </span>
                </td>
                <td className="p-3 sm:p-4 text-textPrimary whitespace-nowrap">{formatPrice(product.price)}</td>
                <td className="p-3 sm:p-4 text-textSecondary">{product.featured ? 'Yes' : 'No'}</td>
                <td className="p-3 sm:p-4">
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setEditingProduct(product); setShowForm(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                      className="w-9 h-9 inline-flex items-center justify-center border border-gold/20 text-gold hover:text-gold-light hover:border-gold/50 transition-colors"
                      aria-label={`Edit ${product.name}`}
                    >
                      <FaEdit />
                    </button>
                    <button
                      onClick={() => handleDelete(product._id)}
                      className="w-9 h-9 inline-flex items-center justify-center border border-red-400/20 text-red-400 hover:text-red-300 hover:border-red-400/50 transition-colors"
                      aria-label={`Delete ${product.name}`}
                    >
                      <FaTrash />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!products.length && (
              <tr><td colSpan={8} className="p-6 text-center text-textSecondary">No products found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
