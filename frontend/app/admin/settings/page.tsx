'use client';

import { useEffect, useState } from 'react';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { api } from '@/lib/api';
import { Settings } from '@/types';
import CloudinaryUpload from '@/components/admin/CloudinaryUpload';
import GoldButton from '@/components/ui/GoldButton';
import toast from 'react-hot-toast';

const defaults: Settings = {
  storeName: "GOD'S OWN STORE",
  tagline: 'Dealer in All Kind of Jewelries',
  whatsapp: '2347032835379',
  bankName: 'First City Monument Bank (FCMB)',
  accountName: 'Godown jewelry store',
  accountNumber: '2007523936',
  deliveryFee: 0,
};

export default function AdminSettings() {
  const { token } = useAdminAuth();
  const [settings, setSettings] = useState<Settings>(defaults);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/api/settings').then((d) => setSettings({ ...defaults, ...(d || {}) })).catch(console.error);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...settings, deliveryFee: Number(settings.deliveryFee || 0) };
      await api.put('/api/settings', payload, token || '');
      toast.success('Settings updated');
    } catch (error: any) {
      toast.error(error?.message || 'Error updating settings');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="font-cormorant text-4xl text-textPrimary mb-8">Settings</h1>
      <form onSubmit={handleSubmit} className="bg-surface border border-gold/20 p-6 max-w-3xl space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-cinzel text-xs tracking-widest uppercase text-gold mb-2">Store Name</label>
            <input type="text" value={settings.storeName} onChange={(e) => setSettings({ ...settings, storeName: e.target.value })} className="w-full bg-primary border border-gold/20 px-4 py-2 text-textPrimary" />
          </div>
          <div>
            <label className="block font-cinzel text-xs tracking-widest uppercase text-gold mb-2">Tagline</label>
            <input type="text" value={settings.tagline} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} className="w-full bg-primary border border-gold/20 px-4 py-2 text-textPrimary" />
          </div>
          <div>
            <label className="block font-cinzel text-xs tracking-widest uppercase text-gold mb-2">WhatsApp Number</label>
            <input type="text" value={settings.whatsapp} onChange={(e) => setSettings({ ...settings, whatsapp: e.target.value })} className="w-full bg-primary border border-gold/20 px-4 py-2 text-textPrimary" placeholder="2347032835379" />
          </div>
          <div>
            <label className="block font-cinzel text-xs tracking-widest uppercase text-gold mb-2">Delivery Fee (NGN)</label>
            <input type="number" min="0" value={settings.deliveryFee ?? 0} onChange={(e) => setSettings({ ...settings, deliveryFee: Number(e.target.value) })} className="w-full bg-primary border border-gold/20 px-4 py-2 text-textPrimary" />
          </div>
        </div>

        <div className="border-t border-gold/15 pt-5">
          <p className="font-cinzel text-xs tracking-widest uppercase text-gold mb-4">Direct Bank Transfer Details (Checkout)</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-textSecondary text-sm mb-2">Bank Name</label>
              <input type="text" value={settings.bankName || ''} onChange={(e) => setSettings({ ...settings, bankName: e.target.value })} className="w-full bg-primary border border-gold/20 px-4 py-2 text-textPrimary" placeholder="First City Monument Bank (FCMB)" />
            </div>
            <div>
              <label className="block text-textSecondary text-sm mb-2">Account Name</label>
              <input type="text" value={settings.accountName || ''} onChange={(e) => setSettings({ ...settings, accountName: e.target.value })} className="w-full bg-primary border border-gold/20 px-4 py-2 text-textPrimary" placeholder="Godown jewelry store" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-textSecondary text-sm mb-2">Account Number</label>
              <input type="text" value={settings.accountNumber || ''} onChange={(e) => setSettings({ ...settings, accountNumber: e.target.value })} className="w-full bg-primary border border-gold/20 px-4 py-2 text-textPrimary" placeholder="2007523936" />
            </div>
          </div>
          <p className="text-textSecondary text-xs mt-3">These details are shown to customers for Direct Bank Transfer (manual verification). Save after editing; checkout reads them from server settings.</p>
        </div>

        <div className="border-t border-gold/15 pt-5">
          <CloudinaryUpload onUpload={(url) => setSettings({ ...settings, logo: url })} accept="image/*" folder="logo" label="Logo" />
          {settings.logo && <img src={settings.logo} alt="Logo" className="w-20 h-20 object-contain mt-3" />}
        </div>

        <GoldButton type="submit" disabled={loading}>{loading ? 'Saving...' : 'Save Settings'}</GoldButton>
      </form>
    </div>
  );
}
