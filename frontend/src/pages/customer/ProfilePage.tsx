import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { User, Lock, Mail, Phone } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { meApi, ApiError } from '../../api/client';
import { Card, Input, Button, PageHeader } from '../../components/ui';

export function ProfilePage() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();

  const [profile, setProfile] = useState({
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    phone: user?.phone ?? '',
  });
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await meApi.updateProfile(profile);
      await refresh();
      qc.invalidateQueries({ queryKey: ['me'] });
      toast.success('Profil mis à jour');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Échec');
    } finally {
      setSavingProfile(false);
    }
  };

  const savePwd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPwd(true);
    try {
      await meApi.changePassword(pwd);
      setPwd({ currentPassword: '', newPassword: '' });
      toast.success('Mot de passe modifié');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Échec');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div>
      <PageHeader title="Mon profil" subtitle="Gérez vos informations et sécurité" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
            <User className="h-5 w-5 text-brand-600" /> Informations personnelles
          </h2>
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Input label="Prénom" value={profile.firstName} onChange={(e) => setProfile((p) => ({ ...p, firstName: e.target.value }))} />
              <Input label="Nom" value={profile.lastName} onChange={(e) => setProfile((p) => ({ ...p, lastName: e.target.value }))} />
            </div>
            <Input label="Email" value={user?.email ?? ''} disabled />
            <Input label="Téléphone" value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} />
            <Button type="submit" loading={savingProfile}>Enregistrer</Button>
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
            <Lock className="h-5 w-5 text-brand-600" /> Sécurité
          </h2>
          <form onSubmit={savePwd} className="space-y-4">
            <Input
              label="Mot de passe actuel"
              type="password"
              required
              value={pwd.currentPassword}
              onChange={(e) => setPwd((p) => ({ ...p, currentPassword: e.target.value }))}
            />
            <Input
              label="Nouveau mot de passe"
              type="password"
              required
              value={pwd.newPassword}
              onChange={(e) => setPwd((p) => ({ ...p, newPassword: e.target.value }))}
              hint="Min. 8 caractères"
            />
            <Button type="submit" loading={savingPwd}>Modifier le mot de passe</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
