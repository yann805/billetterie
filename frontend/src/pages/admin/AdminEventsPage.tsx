import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Pencil,
  Trash2,
  Star,
  Eye,
  EyeOff,
  Unlock,
  Lock,
  Armchair,
  Calendar,
} from 'lucide-react';
import { useState } from 'react';
import { adminApi } from '../../api/client';
import { Card, Button, PageHeader, Badge, Spinner, EmptyState, Pagination, Select, Modal } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { formatDate } from '../../lib/utils';

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  draft: { label: 'Brouillon', color: 'bg-ink-100 text-ink-600' },
  published: { label: 'Publié', color: 'bg-blue-100 text-blue-700' },
  sales_open: { label: 'Ventes ouvertes', color: 'bg-green-100 text-green-700' },
  sales_closed: { label: 'Ventes fermées', color: 'bg-amber-100 text-amber-700' },
  completed: { label: 'Terminé', color: 'bg-ink-200 text-ink-700' },
  cancelled: { label: 'Annulé', color: 'bg-red-100 text-red-700' },
};

export function AdminEventsPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'events', page, status],
    queryFn: () => adminApi.events({ page, limit: 12, status: status || undefined }),
  });

  const action = useMutation({
    mutationFn: async ({ action, id }: { action: string; id: string }) => {
      const map: any = {
        publish: adminApi.publishEvent,
        unpublish: adminApi.unpublishEvent,
        openSales: adminApi.openSales,
        closeSales: adminApi.closeSales,
        toggleFeatured: adminApi.toggleFeatured,
      };
      return map[action](id);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'events'] });
      toast.success('Action effectuée');
    },
    onError: (err: any) => toast.error(err.message ?? 'Échec'),
  });

  const del = useMutation({
    mutationFn: (id: string) => adminApi.deleteEvent(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'events'] });
      toast.success('Événement annulé');
      setDeleteTarget(null);
    },
  });

  return (
    <div>
      <PageHeader
        title="Événements"
        subtitle="Gérez tous les événements de la plateforme"
        action={<Link to="/admin/events/new"><Button icon={<Plus className="h-4 w-4" />}>Créer un événement</Button></Link>}
      />

      <div className="mb-4 flex items-center gap-3">
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="sm:w-56">
          <option value="">Tous les statuts</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner size={36} /></div>
      ) : data && data.data.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.data.map((e: any) => {
              const st = STATUS_LABELS[e.status] ?? STATUS_LABELS.draft;
              return (
                <Card key={e.id} className="overflow-hidden">
                  <div className="relative h-32 bg-ink-100">
                    {e.coverImage?.url ? (
                      <img src={e.coverImage.url} alt={e.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-brand-100 to-brand-200 flex items-center justify-center">
                        <Calendar className="h-10 w-10 text-brand-400" />
                      </div>
                    )}
                    <div className="absolute top-2 left-2">
                      <Badge className={st.color}>{st.label}</Badge>
                    </div>
                    {e.isFeatured && (
                      <div className="absolute top-2 right-2">
                        <Badge className="bg-amber-400 text-amber-950"><Star className="h-3 w-3 fill-current" /> À la une</Badge>
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-semibold line-clamp-1">{e.name}</h3>
                    <p className="text-xs text-ink-500 mt-1">{e.category} · {formatDate(e.startDate, { day: '2-digit', month: 'short' })}</p>
                    <p className="text-xs text-ink-500 mt-1">{e.venue}</p>
                    <div className="mt-2 flex items-center gap-3 text-xs text-ink-600">
                      <span className="flex items-center gap-1"><Armchair className="h-3.5 w-3.5" /> {e.seatsSold}/{e.totalSeats}</span>
                      <span className="font-semibold">{e.priceFrom} {e.currency}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1">
                      <Link to={`/admin/events/${e.id}/edit`}>
                        <Button size="sm" variant="secondary" icon={<Pencil className="h-3.5 w-3.5" />}>Modifier</Button>
                      </Link>
                      <Link to={`/admin/events/${e.id}/seats`}>
                        <Button size="sm" variant="ghost" icon={<Armchair className="h-3.5 w-3.5" />}>Plan</Button>
                      </Link>
                      {e.status === 'draft' && (
                        <Button size="sm" variant="ghost" onClick={() => action.mutate({ action: 'publish', id: e.id })} icon={<Eye className="h-3.5 w-3.5" />}>Publier</Button>
                      )}
                      {e.status === 'published' && (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => action.mutate({ action: 'openSales', id: e.id })} icon={<Unlock className="h-3.5 w-3.5" />}>Ouvrir</Button>
                          <Button size="sm" variant="ghost" onClick={() => action.mutate({ action: 'unpublish', id: e.id })} icon={<EyeOff className="h-3.5 w-3.5" />}>Dépublier</Button>
                        </>
                      )}
                      {e.status === 'sales_open' && (
                        <Button size="sm" variant="ghost" onClick={() => action.mutate({ action: 'closeSales', id: e.id })} icon={<Lock className="h-3.5 w-3.5" />}>Fermer</Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => action.mutate({ action: 'toggleFeatured', id: e.id })} icon={<Star className="h-3.5 w-3.5" />}>À la une</Button>
                      <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setDeleteTarget(e)} icon={<Trash2 className="h-3.5 w-3.5" />}>Annuler</Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
          <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />
        </>
      ) : (
        <EmptyState
          icon={<Calendar className="h-12 w-12" />}
          title="Aucun événement"
          description="Créez votre premier événement."
          action={<Link to="/admin/events/new"><Button icon={<Plus className="h-4 w-4" />}>Créer un événement</Button></Link>}
        />
      )}

      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Annuler l’événement">
        <p className="text-ink-600">
          Êtes-vous sûr de vouloir annuler « {deleteTarget?.name} » ? Cette action est réversible en restaurant le statut, mais les billets déjà vendus restent valides.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Annuler</Button>
          <Button variant="danger" loading={del.isPending} onClick={() => deleteTarget && del.mutate(deleteTarget.id)}>Confirmer l’annulation</Button>
        </div>
      </Modal>
    </div>
  );
}
