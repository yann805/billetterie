import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ScanLine, ArrowRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Button, Input, Spinner } from '../../components/ui';
import { ApiError } from '../../api/client';
import { CredentialShell } from '../admin/AdminLoginPage';

export function CheckinLoginPage() {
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
      if (user.role !== 'agent') {
        toast.error('Ce compte n’est pas un compte agent.');
        return;
      }
      toast.success(`Bienvenue, ${user.firstName}`);
      navigate('/check-in/dashboard');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Échec');
    } finally {
      setLoading(false);
    }
  };

  return (
    <CredentialShell
      title="Espace agent de contrôle"
      subtitle="Scanner et valider les billets"
      brandColor="bg-emerald-600"
      icon={<ScanLine className="h-5 w-5" />}
    >
      <form onSubmit={submit} className="space-y-4">
        <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="agent@billetterie.test" />
        <Input label="Mot de passe" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700" size="lg" disabled={loading} icon={loading ? undefined : <ArrowRight className="h-4 w-4" />}>
          {loading ? <Spinner className="h-4 w-4" /> : 'Se connecter'}
        </Button>
      </form>
      <div className="mt-6 rounded-xl bg-ink-50 p-3 text-xs text-ink-600">
        Compte de démo : agent@billetterie.test / Agent123!
      </div>
    </CredentialShell>
  );
}
