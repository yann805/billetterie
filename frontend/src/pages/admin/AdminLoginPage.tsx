import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowRight, Lock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Button, Input, Spinner } from '../../components/ui';
import { ApiError } from '../../api/client';

export function AdminLoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(email, password);
      if (user.role !== 'admin' && user.role !== 'superadmin') {
        toast.error('Ce compte n’est pas un compte administrateur.');
        return;
      }
      toast.success(`Bienvenue, ${user.firstName}`);
      navigate('/admin/dashboard');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Échec');
    } finally {
      setLoading(false);
    }
  };

  return (
    <CredentialShell
      title="Espace administrateur"
      subtitle="Accès réservé au personnel autorisé"
      brandColor="bg-ink-800"
      icon={<ShieldCheck className="h-5 w-5" />}
    >
      <form onSubmit={submit} className="space-y-4">
        <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@billetterie.test" />
        <Input label="Mot de passe" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        <Button type="submit" className="w-full" size="lg" disabled={loading} icon={loading ? undefined : <ArrowRight className="h-4 w-4" />}>
          {loading ? <Spinner className="h-4 w-4" /> : 'Se connecter'}
        </Button>
      </form>
      <div className="mt-6 rounded-xl bg-ink-50 p-3 text-xs text-ink-600 flex items-start gap-2">
        <Lock className="h-4 w-4 flex-shrink-0 mt-0.5" />
        <p>Cette route n’apparaît pas dans la navigation publique. Comptes de démo : admin@billetterie.test / Admin123!</p>
      </div>
    </CredentialShell>
  );
}

export function CredentialShell({
  title,
  subtitle,
  brandColor,
  icon,
  children,
}: {
  title: string;
  subtitle: string;
  brandColor: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-ink-900 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className={`inline-flex h-14 w-14 rounded-2xl ${brandColor} text-white items-center justify-center mb-3`}>
            {icon}
          </div>
          <h1 className="text-2xl font-bold text-white">{title}</h1>
          <p className="text-sm text-ink-400 mt-1">{subtitle}</p>
        </div>
        <div className="card p-8">{children}</div>
        <p className="text-center mt-6">
          <Link to="/" className="text-sm text-ink-500 hover:text-white">← Retour au site</Link>
        </p>
      </div>
    </div>
  );
}
