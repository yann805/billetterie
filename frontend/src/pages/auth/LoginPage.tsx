import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, Ticket, ArrowRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Button, Input, Spinner } from '../../components/ui';
import { ApiError } from '../../api/client';

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from ?? '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(email, password);
      toast.success(`Bienvenue, ${user.firstName} !`);
      if (user.role === 'admin' || user.role === 'superadmin') navigate('/admin/dashboard');
      else if (user.role === 'agent') navigate('/check-in/dashboard');
      else navigate(from);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Échec de la connexion';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Connexion" subtitle="Accédez à votre espace acheteur">
      <form onSubmit={submit} className="space-y-4">
        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="vous@exemple.com"
        />
        <Input
          label="Mot de passe"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm text-brand-600 hover:underline">
            Mot de passe oublié ?
          </Link>
        </div>
        <Button type="submit" className="w-full" size="lg" disabled={loading} icon={loading ? undefined : <ArrowRight className="h-4 w-4" />}>
          {loading ? <Spinner className="h-4 w-4" /> : 'Se connecter'}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-600">
        Pas encore de compte ?{' '}
        <Link to="/register" className="text-brand-600 font-medium hover:underline">Créer un compte</Link>
      </p>
    </AuthShell>
  );
}

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex">
      {/* Left brand panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-ink-900 via-brand-900 to-brand-700 text-white p-12 flex-col justify-between">
        <Link to="/" className="flex items-center gap-2 font-bold text-lg">
          <div className="h-9 w-9 rounded-xl bg-brand-600 flex items-center justify-center">
            <Ticket className="h-5 w-5" />
          </div>
          <span className="font-display">Billetterie</span>
        </Link>
        <div>
          <h2 className="text-4xl font-bold font-display leading-tight">
            Vivez les événements culturels qui marquent.
          </h2>
          <p className="mt-4 text-ink-200 max-w-md">
            Concerts, festivals, théâtre… Réservez vos places numérotées en toute sécurité,
            avec billets électroniques et QR Code.
          </p>
        </div>
        <p className="text-sm text-ink-400">© {new Date().getFullYear()} Billetterie — Festival Culturel</p>
      </div>

      {/* Right form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-ink-50">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8 text-center">
            <Link to="/" className="inline-flex items-center gap-2 font-bold text-lg text-ink-900">
              <div className="h-9 w-9 rounded-xl bg-brand-600 text-white flex items-center justify-center">
                <Ticket className="h-5 w-5" />
              </div>
              <span className="font-display">Billetterie</span>
            </Link>
          </div>
          <div className="card p-8">
            <h1 className="text-2xl font-bold text-ink-900">{title}</h1>
            {subtitle && <p className="text-sm text-ink-500 mt-1">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
