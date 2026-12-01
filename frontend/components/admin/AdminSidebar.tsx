'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { FaTachometerAlt, FaBox, FaTags, FaComment, FaCrown, FaCog, FaSignOutAlt, FaClipboardList, FaTimes } from 'react-icons/fa';

interface AdminSidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
}

export default function AdminSidebar({ mobileOpen = false, onClose }: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAdminAuth();

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [mobileOpen]);

  const menuItems = [
    { name: 'Overview', href: '/admin/dashboard', icon: FaTachometerAlt },
    { name: 'Products', href: '/admin/products', icon: FaBox },
    { name: 'Categories', href: '/admin/categories', icon: FaTags },
    { name: 'Testimonials', href: '/admin/reviews', icon: FaComment },
    { name: 'CEO Corner', href: '/admin/ceo-corner', icon: FaCrown },
    { name: 'Orders', href: '/admin/orders', icon: FaClipboardList },
    { name: 'Settings', href: '/admin/settings', icon: FaCog },
  ];

  const handleLogout = () => {
    logout();
    onClose?.();
    router.push('/admin/login');
  };

  const nav = (
    <div className="w-64 shrink-0 bg-secondary border-r border-gold/20 min-h-full lg:min-h-screen flex flex-col">
      <div className="p-5 sm:p-6 border-b border-gold/20 flex items-center justify-between gap-3">
        <div className="flex items-center min-w-0">
          <div className="w-10 h-10 rounded-full bg-gold flex items-center justify-center shrink-0">
            <span className="text-buttonText font-cormorant text-lg font-semibold">GO</span>
          </div>
          <div className="ml-3 min-w-0">
            <h2 className="font-cormorant text-lg text-textPrimary truncate">Admin Panel</h2>
            <p className="font-cinzel text-[9px] tracking-widest uppercase text-gold/70 truncate">God&apos;s Own Store</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden w-9 h-9 inline-flex items-center justify-center border border-gold/20 text-textSecondary hover:text-gold hover:border-gold/40 transition-colors"
          aria-label="Close admin menu"
        >
          <FaTimes size={14} />
        </button>
      </div>
      <nav className="p-4 flex-1 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== '/admin/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={onClose}
              className={`flex items-center gap-3 px-4 py-3 mb-2 font-cinzel text-xs tracking-widest uppercase transition-colors ${
                isActive ? 'bg-gold/10 text-gold border-l-2 border-gold' : 'text-textPrimary hover:bg-surface hover:text-gold border-l-2 border-transparent'
              }`}
            >
              <Icon size={16} />
              <span className="truncate">{item.name}</span>
            </Link>
          );
        })}
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-3 w-full font-cinzel text-xs tracking-widest uppercase text-textPrimary hover:bg-surface hover:text-gold transition-colors border-l-2 border-transparent"
        >
          <FaSignOutAlt size={16} />
          Logout
        </button>
      </nav>
    </div>
  );

  return (
    <>
      <div className="hidden lg:block shrink-0">{nav}</div>
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px]" onClick={onClose} aria-hidden />
          <div className="absolute inset-y-0 left-0 max-w-[85vw] shadow-2xl shadow-black/40">{nav}</div>
        </div>
      )}
    </>
  );
}
