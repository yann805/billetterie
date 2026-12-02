import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { History as HistoryIcon, Filter } from 'lucide-react';
import { checkinApi } from '../../api/client';
import { Card, Select, Spinner, PageHeader, Badge, EmptyState } from '../../components/ui';
import { formatDateTime } from '../../lib/utils';

const RESULT_STYLES: Record<string, string> = {
  valid: 'bg-green-100 text-green-700',
  already_used: 'bg-amber-100 text-amber-700',
  not_found: 'bg-red-100 text-red-700',
  cancelled: 'bg-red-100 text-red-700',
  unpaid: 'bg-red-100 text-red-700',
  wrong_event: 'bg-amber-100 text-amber-700',
};

const RESULT_LABELS: Record<string, string> = {
  valid: 'Valide',
  already_used: 'Déjà utilisé',
  not_found: 'Inexistant',
  cancelled: 'Annulé',
  unpaid: 'Non payé',
  wrong_event: 'Mauvais événement',
};

export function CheckinHistoryPage() {
  const [eventId, setEventId] = useState('');

  const { data: events } = useQuery({
    queryKey: ['checkin', 'events'],
    queryFn: () => checkinApi.events(),
  });
  const { data, isLoading } = useQuery({
    queryKey: ['checkin', 'history', eventId],
    queryFn: () => checkinApi.history({ eventId: eventId || undefined, limit: 100 }),
  });

  const items = (data?.items ?? []) as any[];

  return (
    <div>
      <PageHeader title="Historique des contrôles" subtitle="Tous vos scans de billets" />

      <div className="mb-4 flex items-center gap-3">
        <Filter className="h-4 w-4 text-ink-400" />
        <Select value={eventId} onChange={(e) => setEventId(e.target.value)} className="sm:w-72">
          <option value="">Tous les événements</option>
          {(events ?? []).map((e: any) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </Select>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-12"><Spinner size={32} /></div>
        ) : items.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-ink-50 text-xs text-ink-500 uppercase">
                <tr>
                  <th className="py-3 px-4 text-left">Billet</th>
                  <th className="py-3 px-4 text-left">Date/Heure</th>
                  <th className="py-3 px-4 text-left">Résultat</th>
                </tr>
              </thead>
              <tbody>
                {items.map((c: any) => (
                  <tr key={c._id} className="border-t border-ink-100 hover:bg-ink-50">
                    <td className="py-3 px-4 font-mono text-xs">{c.ticketCode}</td>
                    <td className="py-3 px-4 text-ink-600">{formatDateTime(c.scannedAt)}</td>
                    <td className="py-3 px-4">
                      <Badge color={RESULT_STYLES[c.result] ?? 'bg-ink-100 text-ink-600'}>
                        {RESULT_LABELS[c.result] ?? c.result}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<HistoryIcon className="h-12 w-12" />} title="Aucun contrôle" description="Vos scans apparaîtront ici." />
        )}
      </Card>
    </div>
  );
}
