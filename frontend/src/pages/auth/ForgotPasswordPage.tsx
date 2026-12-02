import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail } from 'lucide-react';
import { authApi } from '../../api/client';
import { useToast } from '../../contexts/ToastContext';
import { Button, Input, Spinner } from '../../components/ui';
import { AuthShell } from './LoginPage';
import { ApiError } from '../../api/client';

export function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
      toast.success('Si le compte existe, un email a été envoyé.');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Erreur';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Mot de passe oublié" subtitle="Recevez un lien de réinitialisation">
      {sent ? (
        <div className="text-center py-4">
          <div className="h-12 w-12 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto mb-3">
            <Mail className="h-6 w-6" />
          </div>
          <p className="text-ink-700">
            Si un compte existe avec <strong>{email}</strong>, un lien de réinitialisation a été envoyé.
          </p>
          <Link to="/login" className="mt-4 inline-block text-brand-600 font-medium hover:underline">
            Retour à la connexion
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Input
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="vous@exemple.com"
          />
          <Button type="submit" className="w-full" size="lg" disabled={loading} icon={loading ? undefined : <ArrowRight className="h-4 w-4" />}>
            {loading ? <Spinner className="h-4 w-4" /> : 'Envoyer le lien'}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-ink-600">
        <Link to="/login" className="text-brand-600 font-medium hover:underline">Retour à la connexion</Link>
      </p>
    </AuthShell>
  );
}
