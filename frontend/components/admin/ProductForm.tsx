'use client';

import { useEffect, useState } from 'react';
import { Product, Category } from '@/types';
import { categories as defaultCategories } from '@/lib/utils';
import { api } from '@/lib/api';
import CloudinaryUpload from './CloudinaryUpload';
import GoldButton from '@/components/ui/GoldButton';
import { FaPlus, FaTrash } from 'react-icons/fa';

interface ProductFormProps {
  product?: Product;
  onSubmit: (data: any[]) => void;
  onCancel: () => void;
}

type FormItem = {
  name: string;
  description: string;
  price: number | string;
  discountPrice: number | string;
  category: string;
  color: string;
  variantGroup: string;
  images: string[];
  sizes: string;
  featured: boolean;
  inStock: boolean;
  published: boolean;
};

const emptyItem = (category = defaultCategories[0]): FormItem => ({
  name: '',
  description: '',
  price: 0,
  discountPrice: '',
  category,
  color: '',
  variantGroup: '',
  images: [],
  sizes: '',
  featured: false,
  inStock: true,
  published: true,
});

function fromProduct(product?: Product): FormItem {
  return {
    name: product?.name || '',
    description: product?.description || '',
    price: product?.price ?? 0,
    discountPrice: product?.discountPrice ?? '',
    category: product?.category || defaultCategories[0],
    color: product?.color || '',
    variantGroup: product?.variantGroup || '',
    images: product?.images || [],
    sizes: product?.sizes || '',
    featured: product?.featured || false,
    inStock: product?.inStock !== false,
    published: product?.published !== false,
  };
}

export default function ProductForm({ product, onSubmit, onCancel }: ProductFormProps) {
  const [cats, setCats] = useState<string[]>(defaultCategories);
  const [items, setItems] = useState<FormItem[]>([fromProduct(product)]);
  const isEditing = !!product;

  useEffect(() => {
    api.get('/api/categories').then((d: Category[]) => {
      if (Array.isArray(d) && d.length) {
        const names = d.map((c) => c.name);
        setCats(names);
        setItems((prev) => prev.map((s) => (names.includes(s.category) ? s : { ...s, category: names[0] })));
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    setItems([fromProduct(product)]);
  }, [product?._id]);

  const updateItem = (index: number, patch: Partial<FormItem>) => {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  };

  const addVariant = () => {
    const base = items[0];
    setItems((prev) => [
      ...prev,
      {
        ...emptyItem(base.category),
        name: base.name.replace(/\s*\([^)]*\)\s*$/, '').trim(),
        description: base.description,
        variantGroup: base.variantGroup,
        category: base.category,
        sizes: base.sizes,
        featured: false,
        inStock: true,
        published: base.published,
      },
    ]);
  };

  const removeVariant = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const normalize = (item: FormItem, index: number, group: string) => ({
    name: item.name.trim(),
    description: item.description.trim(),
    price: Number(item.price),
    discountPrice: item.discountPrice === '' ? undefined : Number(item.discountPrice),
    category: item.category,
    color: item.color.trim(),
    variantGroup: group,
    images: item.images,
    sizes: item.sizes.trim(),
    featured: !!item.featured,
    inStock: !!item.inStock,
    published: item.published !== false,
    isPrimary: index === 0,
    variantOrder: index,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const primary = items[0];
    const autoGroup = `${primary.category}::${primary.name.replace(/\s*\([^)]*\)\s*$/, '').trim() || 'product'}`.toLowerCase().replace(/[^a-z0-9:]+/g, '-');
    const group = (primary.variantGroup.trim() || (items.length > 1 ? autoGroup : '')).trim();
    onSubmit(items.map((item, index) => normalize(item, index, group)));
  };

  const addImage = (index: number, url: string) => updateItem(index, { images: [...items[index].images, url] });
  const removeImage = (index: number, imgIdx: number) => updateItem(index, { images: items[index].images.filter((_, i) => i !== imgIdx) });

  return (
    <form onSubmit={handleSubmit} className="space-y-6 bg-surface border border-gold/20 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h2 className="font-cinzel text-xs tracking-widest uppercase text-gold">{isEditing ? 'Edit Product' : 'Create Product(s)'}</h2>
          <p className="text-textSecondary text-sm mt-2 max-w-2xl">
            {isEditing
              ? 'Update this product. To create linked Select Option variants, use Add Product and include option variants in one submission.'
              : 'Product 1 is the primary card shown in Shop. Any additional option variants will appear when users click Select Options.'}
          </p>
        </div>
        {!isEditing && (
          <button
            type="button"
            onClick={addVariant}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 border border-gold/30 text-gold font-cinzel text-[10px] tracking-widest uppercase hover:bg-gold/10 transition-colors shrink-0"
          >
            <FaPlus size={10} /> Add Option Variant
          </button>
        )}
      </div>

      {items.map((item, index) => (
        <div key={index} className="border border-gold/15 bg-primary/20 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-cinzel text-[10px] tracking-widest uppercase text-gold">
                {index === 0 ? 'Primary Product' : `Option Variant ${index}`}
              </p>
              <p className="text-textSecondary text-xs mt-1">
                {index === 0 ? 'Shown on shop listing.' : 'Shown in Select Options modal, not as a separate shop card.'}
              </p>
            </div>
            {!isEditing && index > 0 && (
              <button type="button" onClick={() => removeVariant(index)} className="text-red-400 hover:text-red-300 text-sm inline-flex items-center gap-2">
                <FaTrash size={12} /> Remove
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Product Name"><input type="text" value={item.name} onChange={(e) => updateItem(index, { name: e.target.value })} className="inp" required /></Field>
            <Field label="Category">
              <select value={item.category} onChange={(e) => updateItem(index, { category: e.target.value })} className="inp">
                {cats.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </Field>
          </div>

          <Field label="Description"><textarea value={item.description} onChange={(e) => updateItem(index, { description: e.target.value })} className="inp h-28" required /></Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            <Field label="Price"><input type="number" min={0} value={item.price} onChange={(e) => updateItem(index, { price: e.target.value as any })} className="inp" required /></Field>
            <Field label="Discount Price (optional)"><input type="number" min={0} value={item.discountPrice} onChange={(e) => updateItem(index, { discountPrice: e.target.value })} className="inp" /></Field>
            <Field label="Sizes / Specifications"><input type="text" value={item.sizes} onChange={(e) => updateItem(index, { sizes: e.target.value })} className="inp" placeholder="e.g. 16, 18, 20" /></Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Color / Design name">
              <input type="text" value={item.color} onChange={(e) => updateItem(index, { color: e.target.value })} className="inp" placeholder="e.g. Gold, Silver, Rose Gold" />
            </Field>
            <Field label={index === 0 ? 'Variant Group ID/name' : 'Variant Group (from primary)'}>
              <input
                type="text"
                value={index === 0 ? item.variantGroup : items[0].variantGroup}
                onChange={(e) => index === 0 && updateItem(0, { variantGroup: e.target.value })}
                className="inp"
                placeholder="e.g. luxury-ring-classic"
                disabled={index !== 0}
              />
            </Field>
          </div>
          {index === 0 && <p className="text-xs text-textSecondary -mt-2">Products sharing the same category + Variant Group will appear together in Select Options. If left blank while adding options, a group will be generated.</p>}

          <CloudinaryUpload onUpload={(url) => addImage(index, url)} accept="image/*" folder="products" label={index === 0 ? 'Add Primary Product Image' : 'Add Option Image'} />
          {item.images.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              {item.images.map((img, idx) => (
                <div key={`${img}-${idx}`} className="relative">
                  <img src={img} alt="" className="w-20 h-20 object-cover border border-gold/20" />
                  <button type="button" onClick={() => removeImage(index, idx)} className="absolute -top-2 -right-2 bg-red-600 text-white w-5 h-5 text-xs" aria-label="Remove image">×</button>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-x-6 gap-y-3 flex-wrap">
            <Check label="Published" checked={item.published} onChange={(v) => updateItem(index, { published: v })} />
            <Check label="Featured" checked={item.featured} onChange={(v) => updateItem(index, { featured: v })} />
            <Check label="In Stock" checked={item.inStock} onChange={(v) => updateItem(index, { inStock: v })} />
          </div>
        </div>
      ))}

      <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 pt-2">
        <GoldButton type="submit" className="w-full sm:w-auto justify-center">{isEditing ? 'Update Product' : items.length > 1 ? `Create ${items.length} Products` : 'Create Product'}</GoldButton>
        <button type="button" onClick={onCancel} className="w-full sm:w-auto px-6 py-3 font-cinzel text-xs tracking-widest uppercase text-textSecondary border border-gold/20 hover:text-gold hover:border-gold/40 transition-colors">Cancel</button>
      </div>
      <style jsx>{`.inp{width:100%;background:#0A0F0A;border:1px solid rgba(201,168,76,.2);padding:.65rem 1rem;color:#F5F0E8;outline:none} .inp:focus{border-color:rgba(201,168,76,.55)} .inp:disabled{opacity:.55;cursor:not-allowed}`}</style>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="block font-cinzel text-[10px] tracking-widest uppercase text-gold mb-2">{label}</label>{children}</div>;
}
function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="flex items-center gap-2 text-textPrimary text-sm"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
}
