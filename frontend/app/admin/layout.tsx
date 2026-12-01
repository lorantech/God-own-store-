'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAdminAuth } from '@/context/AdminAuthContext';
import AdminSidebar from '@/components/admin/AdminSidebar';
import { FaBars } from 'react-icons/fa';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, ready } = useAdminAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isLogin = pathname === '/admin/login';
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (ready && !isAuthenticated && !isLogin) {
      router.replace('/admin/login');
    }
  }, [isAuthenticated, isLogin, ready, router]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSidebarOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sidebarOpen]);

  if (isLogin) return <>{children}</>;

  if (!ready) {
    return <div className="min-h-screen bg-primary flex items-center justify-center text-textSecondary font-cinzel text-xs tracking-widest uppercase">Loading...</div>;
  }

  if (!isAuthenticated) return null;

  return (
    <div className="min-h-screen bg-primary">
      <div className="lg:hidden sticky top-0 z-40 bg-secondary/95 backdrop-blur border-b border-gold/20 px-4 py-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="inline-flex items-center justify-center w-10 h-10 border border-gold/30 text-gold hover:bg-gold/10 transition-colors"
          aria-label="Open admin menu"
        >
          <FaBars size={16} />
        </button>
        <div className="min-w-0 text-right">
          <p className="font-cormorant text-lg text-textPrimary leading-none truncate">Admin Panel</p>
          <p className="font-cinzel text-[9px] tracking-widest uppercase text-gold/70 truncate">God&apos;s Own Store</p>
        </div>
      </div>

      <div className="flex min-h-[calc(100vh-65px)] lg:min-h-screen">
        <AdminSidebar mobileOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}
