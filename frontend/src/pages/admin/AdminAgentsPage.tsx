import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus, ShieldCheck, Power, Users as UsersIcon } from 'lucide-react';
import { adminApi } from '../../api/client';
import { Card, Button, Input, Spinner, PageHeader, Badge, Modal, Select, EmptyState } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';

export function AdminAgentsPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [assignTarget, setAssignTarget] = useState<any | null>(null);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '', phone: '' });
  const [selectedEvents, setSelectedEvents] = useState<Set<string>>(new Set());

  const { data: agents, isLoading } = useQuery({
    queryKey: ['admin', 'agents'],
    queryFn: () => adminApi.agents(),
  });
  const { data: events } = useQuery({
    queryKey: ['admin', 'events', 'all'],
    queryFn: () => adminApi.events({ limit: 100 }),
  });

  const create = useMutation({
    mutationFn: () => adminApi.createAgent({ ...form, assignedEventIds: [] }),
    onSuccess: () => {
      toast.success('Agent créé');
      qc.invalidateQueries({ queryKey: ['admin', 'agents'] });
      setShowCreate(false);
      setForm({ firstName: '', lastName: '', email: '', password: '', phone: '' });
    },
    onError: (err: any) => toast.error(err.message ?? 'Échec'),
  });

  const toggle = useMutation({
    mutationFn: (id: string) => adminApi.toggleAgent(id),
    onSuccess: () => {
      toast.success('Statut modifié');
      qc.invalidateQueries({ queryKey: ['admin', 'agents'] });
    },
  });

  const assign = useMutation({
    mutationFn: ({ id, eventIds }: { id: string; eventIds: string[] }) => adminApi.assignAgent(id, eventIds),
    onSuccess: () => {
      toast.success('Assignations mises à jour');
      qc.invalidateQueries({ queryKey: ['admin', 'agents'] });
      setAssignTarget(null);
    },
  });

  return (
    <div>
      <PageHeader
        title="Agents de contrôle"
        subtitle="Gérez les comptes agents et leurs assignations"
        action={<Button icon={<UserPlus className="h-4 w-4" />} onClick={() => setShowCreate(true)}>Nouvel agent</Button>}
      />

      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner size={36} /></div>
      ) : agents && agents.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {agents.map((a: any) => (
            <Card key={a._id ?? a.id} className="p-5">
              <div className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{a.firstName} {a.lastName}</p>
                  <p className="text-xs text-ink-500 truncate">{a.email}</p>
                  <div className="mt-1">
                    <Badge color={a.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}>
                      {a.isActive ? 'Actif' : 'Désactivé'}
                    </Badge>
                  </div>
                </div>
              </div>
              <div className="mt-3 text-xs text-ink-500">
                {a.assignedEventIds?.length ?? 0} événement(s) assigné(s)
              </div>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => { setAssignTarget(a); setSelectedEvents(new Set((a.assignedEventIds ?? []).map((e: any) => e._id ?? e.toString()))); }}>
                  Assigner
                </Button>
                <Button size="sm" variant="ghost" icon={<Power className="h-3.5 w-3.5" />} onClick={() => toggle.mutate(a._id ?? a.id)}>
                  {a.isActive ? 'Désactiver' : 'Activer'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState icon={<UsersIcon className="h-12 w-12" />} title="Aucun agent" description="Créez votre premier compte agent." action={<Button onClick={() => setShowCreate(true)} icon={<UserPlus className="h-4 w-4" />}>Créer un agent</Button>} />
      )}

      {/* Create modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Créer un compte agent">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Prénom" value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} />
            <Input label="Nom" value={form.lastName} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} />
          </div>
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          <Input label="Téléphone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          <Input label="Mot de passe" type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} hint="Min. 8 caractères" />
          <Button className="w-full" loading={create.isPending} onClick={() => create.mutate()}>Créer l’agent</Button>
        </div>
      </Modal>

      {/* Assign modal */}
      <Modal open={!!assignTarget} onClose={() => setAssignTarget(null)} title={`Assigner — ${assignTarget?.firstName} ${assignTarget?.lastName}`}>
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {(events?.data ?? []).map((e: any) => {
            const checked = selectedEvents.has(e.id);
            return (
              <label key={e.id} className="flex items-center gap-3 p-3 rounded-xl border border-ink-100 cursor-pointer hover:bg-ink-50">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => setSelectedEvents((prev) => {
                    const next = new Set(prev);
                    if (next.has(e.id)) next.delete(e.id);
                    else next.add(e.id);
                    return next;
                  })}
                  className="h-4 w-4 rounded"
                />
                <div className="flex-1">
                  <p className="text-sm font-medium">{e.name}</p>
                  <p className="text-xs text-ink-500">{e.venue}</p>
                </div>
              </label>
            );
          })}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setAssignTarget(null)}>Annuler</Button>
          <Button loading={assign.isPending} onClick={() => assignTarget && assign.mutate({ id: assignTarget._id ?? assignTarget.id, eventIds: Array.from(selectedEvents) })}>Enregistrer</Button>
        </div>
      </Modal>
    </div>
  );
}
