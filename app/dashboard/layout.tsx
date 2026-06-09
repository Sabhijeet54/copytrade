'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Users,
  TrendingUp,
  UserCheck,
  Shield,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { DeleteAccountButton } from '@/components/auth/DeleteAccountButton';

const navigationItems = {
  admin: [
    { href: '/dashboard/admin', label: 'Dashboard', icon: BarChart3 },
    { href: '/dashboard/admin/users', label: 'Users', icon: Users },
    { href: '/dashboard/admin/traders', label: 'Traders', icon: TrendingUp },
    { href: '/dashboard/admin/clients', label: 'Clients', icon: UserCheck },
  ],
  trader: [
    { href: '/dashboard/trader', label: 'Master Terminal', icon: BarChart3 },
  ],
  client: [
    { href: '/dashboard/client', label: 'Follower Dashboard', icon: BarChart3 },
  ],
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authRole, setAuthRole] = useState<'admin' | 'trader' | 'client' | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  
  // Determine role from pathname
  let role: keyof typeof navigationItems = 'admin';
  if (pathname.includes('/admin')) role = 'admin';
  else if (pathname.includes('/trader')) role = 'trader';
  else if (pathname.includes('/client')) role = 'client';

  useEffect(() => {
    let cancelled = false;

    async function verifyRole() {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        if (!res.ok) {
          router.replace('/auth/login');
          return;
        }

        const data = await res.json();
        const currentRole = String(data?.user?.role || '').toLowerCase();

        if (currentRole !== 'admin' && currentRole !== 'trader' && currentRole !== 'client') {
          router.replace('/auth/login');
          return;
        }

        if (!cancelled) {
          setAuthRole(currentRole as 'admin' | 'trader' | 'client');
        }

        const roleHome: Record<string, string> = {
          admin: '/dashboard/admin',
          trader: '/dashboard/trader',
          client: '/dashboard/client',
        };

        if (!pathname.startsWith(`/dashboard/${currentRole}`)) {
          router.replace(roleHome[currentRole]);
        }
      } catch {
        router.replace('/auth/login');
      } finally {
        if (!cancelled) {
          setAuthChecked(true);
        }
      }
    }

    verifyRole();

    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  if (!authChecked || (authRole && role !== authRole)) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-300">
        Loading workspace...
      </div>
    );
  }
  
  const navItems = navigationItems[role] || [];

  async function handleLogout() {
    try {
      const res = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      
      if (res.ok) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('auth-store');
          localStorage.removeItem('trading-store');
          sessionStorage.clear();
        }
        router.replace('/auth/login');
        router.refresh();
      } else {
        console.error('Logout failed');
      }
    } catch (error) {
      console.error('Logout error:', error);
    }
  }

  return (
    <div className="flex h-screen bg-slate-900">
      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 h-screen w-64 bg-slate-800 border-r border-slate-700 flex flex-col transition-transform duration-300 lg:relative lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } z-40`}
      >
        {/* Logo */}
        <div className="p-6 border-b border-slate-700">
          <Link href="/" className="text-2xl font-bold text-white">
            <span className="bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
              CopyTrade
            </span>
          </Link>
          <p className="text-slate-400 text-xs mt-1 capitalize tracking-wide">{role} Workspace</p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-6 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
                }`}
              >
                <Icon size={20} />
                <span className="font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-6 border-t border-slate-700 space-y-2">
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-slate-700/50 rounded-lg transition"
          >
            <LogOut size={20} />
            <span className="font-medium">Logout</span>
          </button>
          
          <div className="pt-2">
            <DeleteAccountButton />
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Nav */}
        <header className="bg-slate-800 border-b border-slate-700 p-4 flex items-center justify-between lg:justify-end">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden text-slate-400 hover:text-white"
          >
            {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
          </button>

          <div className="flex items-center gap-4">
            <p className="text-sm text-slate-300 font-medium">Logged in as {role.toUpperCase()}</p>
            <div className="w-10 h-10 rounded-full bg-blue-600/90 flex items-center justify-center">
              {role === 'admin' ? <Shield size={18} className="text-white" /> : <Users size={18} className="text-white" />}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-auto p-6 lg:p-8">
          {children}
        </main>
      </div>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 lg:hidden z-30"
          onClick={() => setSidebarOpen(false)}
        ></div>
      )}
    </div>
  );
}
