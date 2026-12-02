import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, User, Mail, Lock, Phone } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Button, Input, Spinner } from '../../components/ui';
import { AuthShell } from './LoginPage';
import { ApiError } from '../../api/client';

export function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirm: '',
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.firstName) e.firstName = 'Prénom requis';
    if (!form.lastName) e.lastName = 'Nom requis';
    if (!form.email) e.email = 'Email requis';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Email invalide';
    if (form.password.length < 8) e.password = 'Min. 8 caractères';
    if (form.password !== form.confirm) e.confirm = 'Les mots de passe ne correspondent pas';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const user = await register({
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        password: form.password,
        phone: form.phone || undefined,
      });
      toast.success(`Bienvenue, ${user.firstName} ! Votre compte a été créé.`);
      navigate('/dashboard');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Échec de l’inscription';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <AuthShell title="Créer un compte" subtitle="Rejoignez la plateforme en moins d’une minute">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Prénom" name="firstName" value={form.firstName} onChange={set('firstName')} error={errors.firstName} placeholder="Jean" />
          <Input label="Nom" name="lastName" value={form.lastName} onChange={set('lastName')} error={errors.lastName} placeholder="Dupont" />
        </div>
        <Input label="Email" type="email" name="email" value={form.email} onChange={set('email')} error={errors.email} placeholder="vous@exemple.com" />
        <Input label="Téléphone (optionnel)" name="phone" value={form.phone} onChange={set('phone')} placeholder="+225 07 00 00 00" />
        <Input label="Mot de passe" type="password" name="password" value={form.password} onChange={set('password')} error={errors.password} hint="Min. 8 caractères" placeholder="••••••••" />
        <Input label="Confirmer" type="password" name="confirm" value={form.confirm} onChange={set('confirm')} error={errors.confirm} placeholder="••••••••" />
        <Button type="submit" className="w-full" size="lg" disabled={loading} icon={loading ? undefined : <ArrowRight className="h-4 w-4" />}>
          {loading ? <Spinner className="h-4 w-4" /> : 'Créer mon compte'}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-600">
        Déjà un compte ?{' '}
        <Link to="/login" className="text-brand-600 font-medium hover:underline">Se connecter</Link>
      </p>
    </AuthShell>
  );
}
