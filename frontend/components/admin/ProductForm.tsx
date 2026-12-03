'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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

type QuickVariant = { id: string; url: string; color: string };

const uid = () => Math.random().toString(36).slice(2, 10);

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
  const [quickMode, setQuickMode] = useState(true);
  const [quickVariants, setQuickVariants] = useState<QuickVariant[]>([]);
  const [quickPrimaryId, setQuickPrimaryId] = useState<string | null>(null);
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
    setQuickMode(!product);
    setQuickVariants([]);
    setQuickPrimaryId(null);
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

  const normalize = (item: FormItem, index: number, group: string, forcedPrimary?: boolean) => ({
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
    isPrimary: forcedPrimary ?? index === 0,
    variantOrder: index,
  });

  const handleQuickUpload = (urls: string[]) => {
    const next = urls.map((url) => ({ id: uid(), url, color: '' }));
    setQuickVariants((prev) => {
      const merged = [...prev, ...next];
      if (!quickPrimaryId && merged.length) {
        const pick = merged[Math.floor(Math.random() * merged.length)];
        setQuickPrimaryId(pick.id);
      }
      return merged;
    });
  };

  const removeQuickVariant = (id: string) => {
    setQuickVariants((prev) => {
      const next = prev.filter((v) => v.id !== id);
      if (quickPrimaryId === id) setQuickPrimaryId(next[0]?.id ?? null);
      return next;
    });
  };

  const updateQuickColor = (id: string, color: string) => {
    setQuickVariants((prev) => prev.map((v) => (v.id === id ? { ...v, color } : v)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const primary = items[0];
    const autoGroup = `${primary.category}::${primary.name.replace(/\s*\([^)]*\)\s*$/, '').trim() || 'product'}`.toLowerCase().replace(/[^a-z0-9:]+/g, '-');

    if (!isEditing && quickMode && quickVariants.length > 0) {
      const group = (primary.variantGroup.trim() || autoGroup).trim();
      const ordered = [...quickVariants];
      const pIdx = ordered.findIndex((v) => v.id === quickPrimaryId);
      if (pIdx > 0) {
        const [p] = ordered.splice(pIdx, 1);
        ordered.unshift(p);
      }
      const baseName = primary.name.replace(/\s*\([^)]*\)\s*$/, '').trim() || 'Product';
      onSubmit(ordered.map((v, index) => normalize({
        ...primary,
        name: v.color.trim() ? `${baseName} (${v.color.trim()})` : (index === 0 ? primary.name : `${baseName} - Option ${index}`),
        color: v.color.trim(),
        images: [v.url],
      }, index, group, index === 0)));
      return;
    }

    const group = (primary.variantGroup.trim() || (items.length > 1 ? autoGroup : '')).trim();
    onSubmit(items.map((item, index) => normalize(item, index, group)));
  };

  const addImage = (index: number, url: string) => updateItem(index, { images: [...items[index].images, url] });
  const removeImage = (index: number, imgIdx: number) => updateItem(index, { images: items[index].images.filter((_, i) => i !== imgIdx) });
  const primary = items[0];

  return (
    <form onSubmit={handleSubmit} className="space-y-6 bg-surface border border-gold/20 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h2 className="font-cinzel text-xs tracking-widest uppercase text-gold">{isEditing ? 'Edit Product' : 'Create Product(s)'}</h2>
          <p className="text-textSecondary text-sm mt-2 max-w-2xl">
            {isEditing
              ? 'Update this product.'
              : quickMode
                ? 'Fill one form, select multiple images. One image becomes the primary shop product (randomly picked, you can change it); the rest become Select Option variants.'
                : 'Create one or more products manually. Product 1 is primary; added options appear in Select Options.'}
          </p>
        </div>
        {!isEditing && (
          <div className="flex flex-col sm:flex-row gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setQuickMode((v) => !v)}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2 border font-cinzel text-[10px] tracking-widest uppercase transition-colors ${quickMode ? 'bg-gold text-buttonText border-gold' : 'border-gold/30 text-gold hover:bg-gold/10'}`}
            >
              {quickMode ? 'Manual Mode' : 'Quick Multi-Image'}
            </button>
            {!quickMode && (
              <button
                type="button"
                onClick={addVariant}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 border border-gold/30 text-gold font-cinzel text-[10px] tracking-widest uppercase hover:bg-gold/10 transition-colors"
              >
                <FaPlus size={10} /> Add Option Variant
              </button>
            )}
          </div>
        )}
      </div>

      <div className="border border-gold/15 bg-primary/20 p-4 sm:p-5 space-y-4">
        <p className="font-cinzel text-[10px] tracking-widest uppercase text-gold">{!isEditing && quickMode ? 'Common Product Details' : items.length > 1 ? 'Primary / Common Details' : 'Product Details'}</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Product Name"><input type="text" value={primary.name} onChange={(e) => updateItem(0, { name: e.target.value })} className="inp" required /></Field>
          <Field label="Category">
            <select value={primary.category} onChange={(e) => updateItem(0, { category: e.target.value })} className="inp">
              {cats.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </Field>
        </div>

        <Field label="Description"><textarea value={primary.description} onChange={(e) => updateItem(0, { description: e.target.value })} className="inp h-28" required /></Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <Field label="Price"><input type="number" min={0} value={primary.price} onChange={(e) => updateItem(0, { price: e.target.value as any })} className="inp" required /></Field>
          <Field label="Discount Price (optional)"><input type="number" min={0} value={primary.discountPrice} onChange={(e) => updateItem(0, { discountPrice: e.target.value })} className="inp" /></Field>
          <Field label="Sizes / Specifications"><input type="text" value={primary.sizes} onChange={(e) => updateItem(0, { sizes: e.target.value })} className="inp" placeholder="e.g. 16, 18, 20" /></Field>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label={quickMode ? 'Primary Color / Design (optional)' : 'Color / Design name'}>
            <input type="text" value={primary.color} onChange={(e) => updateItem(0, { color: e.target.value })} className="inp" placeholder="e.g. Gold, Silver, Rose Gold" />
          </Field>
          <Field label="Variant Group ID/name">
            <input type="text" value={primary.variantGroup} onChange={(e) => updateItem(0, { variantGroup: e.target.value })} className="inp" placeholder="e.g. luxury-ring-classic" />
          </Field>
        </div>
        <p className="text-xs text-textSecondary -mt-2">Same category + Variant Group links products in Select Options. Leave blank in quick mode to auto-generate.</p>

        {!isEditing && quickMode ? (
          <div className="space-y-4 pt-2 border-t border-gold/10">
            <CloudinaryUpload onUpload={() => {}} onUploadMany={handleQuickUpload} accept="image/*" folder="products" label="Upload Product Images (select multiple)" multiple />
            {quickVariants.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-textSecondary">Click a card to set the <span className="text-gold">Primary</span> shop image. Others become Select Option variants.</p>
                  <span className="font-cinzel text-[10px] tracking-widest uppercase text-gold/80">{quickVariants.length} image{quickVariants.length === 1 ? '' : 's'} selected</span>
                </div>
                <motion.div layout className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                  <AnimatePresence initial={false}>
                    {quickVariants.map((v) => {
                      const isPrimary = v.id === quickPrimaryId;
                      return (
                        <motion.div
                          key={v.id}
                          layout
                          initial={{ opacity: 0, y: 14, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.94, y: 8 }}
                          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                          className={`border p-2 space-y-2 transition-colors ${isPrimary ? 'border-gold bg-gold/10 shadow-[0_0_0_1px_rgba(201,168,76,0.25)]' : 'border-gold/20 bg-primary/30 hover:border-gold/45'}`}
                        >
                          <button type="button" onClick={() => setQuickPrimaryId(v.id)} className="block w-full text-left group">
                            <div className="relative aspect-square overflow-hidden border border-gold/10 mb-2 bg-secondary">
                              <motion.img layoutId={`qv-${v.id}`} src={v.url} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                              <span className={`absolute top-1 left-1 px-1.5 py-0.5 text-[9px] font-cinzel tracking-widest uppercase ${isPrimary ? 'bg-gold text-buttonText' : 'bg-primary/80 text-textPrimary border border-gold/20'}`}>
                                {isPrimary ? 'Primary' : 'Option'}
                              </span>
                            </div>
                          </button>
                          <input
                            type="text"
                            value={v.color}
                            onChange={(e) => updateQuickColor(v.id, e.target.value)}
                            className="inp !py-2 !text-xs"
                            placeholder="Color/label (optional)"
                          />
                          <button type="button" onClick={() => removeQuickVariant(v.id)} className="text-red-400 hover:text-red-300 text-[11px] inline-flex items-center gap-1 transition-colors">
                            <FaTrash size={10} /> Remove
                          </button>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </motion.div>
              </div>
            )}
          </div>
        ) : (
          <>
            <CloudinaryUpload onUpload={(url) => addImage(0, url)} accept="image/*" folder="products" label={isEditing ? 'Add Product Image' : 'Add Primary Product Image'} />
            {primary.images.length > 0 && (
              <div className="flex gap-2 flex-wrap">
                {primary.images.map((img, idx) => (
                  <div key={`${img}-${idx}`} className="relative">
                    <img src={img} alt="" className="w-20 h-20 object-cover border border-gold/20" />
                    <button type="button" onClick={() => removeImage(0, idx)} className="absolute -top-2 -right-2 bg-red-600 text-white w-5 h-5 text-xs" aria-label="Remove image">×</button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        <div className="flex gap-x-6 gap-y-3 flex-wrap">
          <Check label="Published" checked={primary.published} onChange={(v) => updateItem(0, { published: v })} />
          <Check label="Featured" checked={primary.featured} onChange={(v) => updateItem(0, { featured: v })} />
          <Check label="In Stock" checked={primary.inStock} onChange={(v) => updateItem(0, { inStock: v })} />
        </div>
      </div>

      {!isEditing && !quickMode && items.slice(1).map((item, i) => {
        const index = i + 1;
        return (
          <div key={index} className="border border-gold/15 bg-primary/20 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-cinzel text-[10px] tracking-widest uppercase text-gold">Option Variant {index}</p>
                <p className="text-textSecondary text-xs mt-1">Shown in Select Options modal, not as a separate shop card.</p>
              </div>
              <button type="button" onClick={() => removeVariant(index)} className="text-red-400 hover:text-red-300 text-sm inline-flex items-center gap-2">
                <FaTrash size={12} /> Remove
              </button>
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
              <Field label="Color / Design name"><input type="text" value={item.color} onChange={(e) => updateItem(index, { color: e.target.value })} className="inp" placeholder="e.g. Gold, Silver, Rose Gold" /></Field>
              <Field label="Variant Group (from primary)"><input type="text" value={primary.variantGroup} className="inp" disabled /></Field>
            </div>
            <CloudinaryUpload onUpload={(url) => addImage(index, url)} accept="image/*" folder="products" label="Add Option Image" />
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
        );
      })}

      <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 pt-2">
        <GoldButton type="submit" className="w-full sm:w-auto justify-center">{isEditing ? 'Update Product' : (!quickMode && items.length > 1) ? `Create ${items.length} Products` : (quickMode && quickVariants.length > 1) ? `Create ${quickVariants.length} Products` : 'Create Product'}</GoldButton>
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
