import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { User as UserIcon, Mail, Shield } from 'lucide-react';
import { adminApi } from '../../api/client';
import { Card, Select, Spinner, PageHeader, Badge, EmptyState, Pagination } from '../../components/ui';
import { formatDate } from '../../lib/utils';

const ROLE_LABELS: Record<string, { label: string; color: string }> = {
  visitor: { label: 'Visiteur', color: 'bg-ink-100 text-ink-600' },
  customer: { label: 'Acheteur', color: 'bg-blue-100 text-blue-700' },
  admin: { label: 'Admin', color: 'bg-brand-100 text-brand-700' },
  superadmin: { label: 'Super Admin', color: 'bg-purple-100 text-purple-700' },
  agent: { label: 'Agent', color: 'bg-emerald-100 text-emerald-700' },
};

export function AdminUsersPage() {
  const [page, setPage] = useState(1);
  const [role, setRole] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'users', page, role],
    queryFn: () => adminApi.users({ page, limit: 20, role: role || undefined }),
  });

  return (
    <div>
      <PageHeader title="Utilisateurs" subtitle="Gérez les comptes de la plateforme" />

      <div className="mb-4">
        <Select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className="sm:w-56">
          <option value="">Tous les rôles</option>
          {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-12"><Spinner size={32} /></div>
        ) : data && data.data.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-ink-50 text-xs text-ink-500 uppercase">
                <tr>
                  <th className="py-3 px-4 text-left">Utilisateur</th>
                  <th className="py-3 px-4 text-left">Email</th>
                  <th className="py-3 px-4 text-left">Rôle</th>
                  <th className="py-3 px-4 text-left">Statut</th>
                  <th className="py-3 px-4 text-left">Inscrit le</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((u: any) => {
                  const r = ROLE_LABELS[u.role] ?? ROLE_LABELS.visitor;
                  return (
                    <tr key={u._id ?? u.id} className="border-t border-ink-100 hover:bg-ink-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-semibold">
                            {u.firstName?.[0] ?? '?'}
                          </div>
                          <span className="font-medium">{u.firstName} {u.lastName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-ink-600">{u.email}</td>
                      <td className="py-3 px-4"><Badge color={r.color}>{r.label}</Badge></td>
                      <td className="py-3 px-4">
                        <Badge color={u.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}>
                          {u.isActive ? 'Actif' : 'Désactivé'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-ink-600">{formatDate(u.createdAt, { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<UserIcon className="h-12 w-12" />} title="Aucun utilisateur" />
        )}
      </Card>
      {data && <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />}
    </div>
  );
}
