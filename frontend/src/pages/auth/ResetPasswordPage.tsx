import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { authApi } from '../../api/client';
import { useToast } from '../../contexts/ToastContext';
import { Button, Input, Spinner } from '../../components/ui';
import { AuthShell } from './LoginPage';
import { ApiError } from '../../api/client';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return toast.error('Le mot de passe doit faire au moins 8 caractères');
    if (password !== confirm) return toast.error('Les mots de passe ne correspondent pas');
    setLoading(true);
    try {
      await authApi.resetPassword({ token, password });
      toast.success('Mot de passe réinitialisé. Vous pouvez vous connecter.');
      navigate('/login');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Échec';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <AuthShell title="Lien invalide" subtitle="Le lien de réinitialisation est manquant">
        <p className="text-ink-600 text-center py-4">Le lien est incomplet. Veuillez utiliser le lien complet reçu par email.</p>
        <p className="mt-6 text-center text-sm text-ink-600">
          <Link to="/forgot-password" className="text-brand-600 font-medium hover:underline">Demander un nouveau lien</Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Nouveau mot de passe" subtitle="Choisissez un nouveau mot de passe">
      <form onSubmit={submit} className="space-y-4">
        <Input label="Nouveau mot de passe" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" hint="Min. 8 caractères" />
        <Input label="Confirmer" type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="••••••••" />
        <Button type="submit" className="w-full" size="lg" disabled={loading} icon={loading ? undefined : <ArrowRight className="h-4 w-4" />}>
          {loading ? <Spinner className="h-4 w-4" /> : 'Réinitialiser'}
        </Button>
      </form>
    </AuthShell>
  );
}
