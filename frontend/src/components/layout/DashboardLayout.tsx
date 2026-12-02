import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useState, ReactNode } from 'react';
import { Menu, X, LogOut, ExternalLink, ChevronRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
}

export function DashboardLayout({
  brand,
  brandLabel,
  navItems,
  footerNav,
}: {
  brand: { name: string; color: string; icon: ReactNode };
  brandLabel: string;
  navItems: NavItem[];
  footerNav?: NavItem[];
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const isActive = (to: string) =>
    location.pathname === to || location.pathname.startsWith(to + '/');

  return (
    <div className="min-h-screen bg-ink-50 flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden lg:flex w-64 flex-col bg-ink-900 text-ink-200 fixed inset-y-0">
        <div className="h-16 flex items-center gap-2 px-5 border-b border-ink-800">
          <div className={cn('h-8 w-8 rounded-lg flex items-center justify-center text-white', brand.color)}>
            {brand.icon}
          </div>
          <span className="font-display font-bold text-white">{brand.name}</span>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive(item.to)
                  ? 'bg-brand-600 text-white'
                  : 'text-ink-300 hover:bg-ink-800 hover:text-white',
              )}
            >
              {item.icon}
              {item.label}
            </Link>
          ))}
        </nav>
        {footerNav && (
          <div className="px-3 py-3 border-t border-ink-800 space-y-1">
            {footerNav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-ink-400 hover:bg-ink-800 hover:text-white"
              >
                {item.icon}
                {item.label}
              </Link>
            ))}
          </div>
        )}
        <div className="px-3 py-3 border-t border-ink-800">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-ink-400 hover:bg-red-500/10 hover:text-red-400 w-full"
          >
            <LogOut className="h-4 w-4" />
            Déconnexion
          </button>
        </div>
      </aside>

      {/* Mobile sidebar */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-ink-900/60" onClick={() => setOpen(false)} />
          <aside className="relative w-64 bg-ink-900 text-ink-200 flex flex-col animate-slide-up">
            <div className="h-16 flex items-center justify-between px-5 border-b border-ink-800">
              <div className="flex items-center gap-2">
                <div className={cn('h-8 w-8 rounded-lg flex items-center justify-center text-white', brand.color)}>
                  {brand.icon}
                </div>
                <span className="font-display font-bold text-white">{brand.name}</span>
              </div>
              <button onClick={() => setOpen(false)} className="text-ink-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium',
                    isActive(item.to) ? 'bg-brand-600 text-white' : 'text-ink-300 hover:bg-ink-800',
                  )}
                >
                  {item.icon}
                  {item.label}
                </Link>
              ))}
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-red-400 hover:bg-red-500/10 w-full mt-4"
              >
                <LogOut className="h-4 w-4" />
                Déconnexion
              </button>
            </nav>
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
        {/* Top bar */}
        <header className="h-16 bg-white border-b border-ink-100 flex items-center justify-between px-4 sm:px-6 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button className="lg:hidden p-2 text-ink-600" onClick={() => setOpen(true)} aria-label="Menu">
              <Menu className="h-6 w-6" />
            </button>
            <span className="text-sm text-ink-500 hidden sm:block">{brandLabel}</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/" className="text-sm text-ink-500 hover:text-brand-600 flex items-center gap-1">
              <ExternalLink className="h-4 w-4" />
              <span className="hidden sm:inline">Site public</span>
            </Link>
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-semibold text-sm">
                {user?.firstName?.[0] ?? '?'}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-medium text-ink-900">{user?.fullName}</p>
                <p className="text-xs text-ink-500">{user?.email}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
