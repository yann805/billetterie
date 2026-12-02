import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Menu, X, Ticket, Search, User, LogOut, LayoutDashboard, CalendarDays, Home as HomeIcon } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../ui';
import { cn } from '../../lib/utils';

export function PublicLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-ink-50">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-ink-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link to="/" className="flex items-center gap-2 text-ink-900 font-bold text-lg">
              <div className="h-9 w-9 rounded-xl bg-brand-600 text-white flex items-center justify-center">
                <Ticket className="h-5 w-5" />
              </div>
              <span className="font-display">Billetterie</span>
            </Link>

            {/* Desktop nav */}
            <nav className="hidden md:flex items-center gap-1">
              <NavLink to="/" icon={<HomeIcon className="h-4 w-4" />}>Accueil</NavLink>
              <NavLink to="/events" icon={<CalendarDays className="h-4 w-4" />}>Événements</NavLink>
              <NavLink to="/categories" icon={<Search className="h-4 w-4" />}>Catégories</NavLink>
            </nav>

            <div className="hidden md:flex items-center gap-2">
              {user ? (
                <>
                  <Button variant="secondary" size="sm" icon={<LayoutDashboard className="h-4 w-4" />} onClick={() => navigate('/dashboard')}>
                    Mon espace
                  </Button>
                  <Button variant="ghost" size="sm" icon={<LogOut className="h-4 w-4" />} onClick={handleLogout}>
                    Déconnexion
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="ghost" size="sm" icon={<User className="h-4 w-4" />} onClick={() => navigate('/login')}>
                    Se connecter
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => navigate('/register')}>
                    Créer un compte
                  </Button>
                </>
              )}
            </div>

            {/* Mobile toggle */}
            <button
              className="md:hidden p-2 text-ink-700"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Menu"
            >
              {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-ink-100 bg-white animate-slide-up">
            <nav className="px-4 py-3 space-y-1">
              <MobileLink to="/" onClick={() => setMobileOpen(false)} icon={<HomeIcon className="h-4 w-4" />}>Accueil</MobileLink>
              <MobileLink to="/events" onClick={() => setMobileOpen(false)} icon={<CalendarDays className="h-4 w-4" />}>Événements</MobileLink>
              <MobileLink to="/categories" onClick={() => setMobileOpen(false)} icon={<Search className="h-4 w-4" />}>Catégories</MobileLink>
              <div className="pt-2 border-t border-ink-100 mt-2 space-y-2">
                {user ? (
                  <>
                    <Button variant="secondary" className="w-full" onClick={() => { setMobileOpen(false); navigate('/dashboard'); }}>
                      Mon espace
                    </Button>
                    <Button variant="ghost" className="w-full" onClick={handleLogout}>Déconnexion</Button>
                  </>
                ) : (
                  <>
                    <Button variant="secondary" className="w-full" onClick={() => { setMobileOpen(false); navigate('/login'); }}>
                      Se connecter
                    </Button>
                    <Button variant="primary" className="w-full" onClick={() => { setMobileOpen(false); navigate('/register'); }}>
                      Créer un compte
                    </Button>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-ink-900 text-ink-300">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center gap-2 text-white font-bold mb-3">
                <div className="h-8 w-8 rounded-lg bg-brand-600 flex items-center justify-center">
                  <Ticket className="h-4 w-4" />
                </div>
                Billetterie
              </div>
              <p className="text-sm text-ink-400">
                La plateforme de billetterie pour vos événements culturels.
              </p>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-3 text-sm">Plateforme</h4>
              <ul className="space-y-2 text-sm">
                <li><Link to="/events" className="hover:text-white transition-colors">Événements</Link></li>
                <li><Link to="/categories" className="hover:text-white transition-colors">Catégories</Link></li>
                <li><Link to="/register" className="hover:text-white transition-colors">Créer un compte</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-3 text-sm">Informations</h4>
              <ul className="space-y-2 text-sm">
                <li><a href="#" className="hover:text-white transition-colors">Conditions générales</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Politique de confidentialité</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Contact</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-3 text-sm">Suivez-nous</h4>
              <div className="flex gap-3">
                {['Facebook', 'Instagram', 'Twitter'].map((s) => (
                  <a key={s} href="#" className="h-9 w-9 rounded-lg bg-ink-800 hover:bg-brand-600 transition-colors flex items-center justify-center text-xs text-white">
                    {s[0]}
                  </a>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-8 pt-6 border-t border-ink-800 text-center text-sm text-ink-500">
            © {new Date().getFullYear()} Billetterie — Festival Culturel. Tous droits réservés.
          </div>
        </div>
      </footer>
    </div>
  );
}

function NavLink({ to, icon, children }: { to: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-ink-600 hover:text-brand-600 hover:bg-brand-50 transition-colors"
    >
      {icon}
      {children}
    </Link>
  );
}

function MobileLink({ to, onClick, icon, children }: { to: string; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link to={to} onClick={onClick} className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-ink-700 hover:bg-ink-50">
      {icon}
      {children}
    </Link>
  );
}
