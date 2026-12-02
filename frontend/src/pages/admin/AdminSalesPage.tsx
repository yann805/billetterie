import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Receipt, Filter } from 'lucide-react';
import { adminApi } from '../../api/client';
import { Card, Select, Button, Spinner, PageHeader, EmptyState, Pagination, Badge } from '../../components/ui';
import { formatPrice, formatDateTime } from '../../lib/utils';

export function AdminSalesPage() {
  const [page, setPage] = useState(1);
  const [eventId, setEventId] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'sales', page, eventId],
    queryFn: () => adminApi.sales({ page, limit: 20, eventId: eventId || undefined }),
  });
  const { data: events } = useQuery({
    queryKey: ['admin', 'events', 'all'],
    queryFn: () => adminApi.events({ limit: 100 }),
  });

  return (
    <div>
      <PageHeader
        title="Ventes"
        subtitle="Historique des paiements confirmés"
        action={
          <a href={adminApi.salesCsvUrl(eventId || undefined)} target="_blank" rel="noreferrer">
            <Button variant="secondary" icon={<Download className="h-4 w-4" />}>Exporter CSV</Button>
          </a>
        }
      />

      <div className="mb-4 flex items-center gap-3">
        <Filter className="h-4 w-4 text-ink-400" />
        <Select value={eventId} onChange={(e) => { setEventId(e.target.value); setPage(1); }} className="sm:w-72">
          <option value="">Tous les événements</option>
          {(events?.data ?? []).map((e: any) => <option key={e.id} value={e.id}>{e.name}</option>)}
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
                  <th className="py-3 px-4 text-left">Commande</th>
                  <th className="py-3 px-4 text-left">Client</th>
                  <th className="py-3 px-4 text-left">Date</th>
                  <th className="py-3 px-4 text-left">Fournisseur</th>
                  <th className="py-3 px-4 text-right">Montant</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((s: any) => (
                  <tr key={s.id} className="border-t border-ink-100 hover:bg-ink-50">
                    <td className="py-3 px-4 font-mono text-xs">{s.orderId}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium">{s.user?.name ?? '—'}</p>
                      <p className="text-xs text-ink-500">{s.user?.email}</p>
                    </td>
                    <td className="py-3 px-4 text-ink-600">{s.paidAt ? formatDateTime(s.paidAt) : '—'}</td>
                    <td className="py-3 px-4"><Badge color="bg-ink-100 text-ink-600">{s.provider}</Badge></td>
                    <td className="py-3 px-4 text-right font-semibold">{formatPrice(s.amount, s.currency)}</td>
                    <td className="py-3 px-4 text-right">
                      <a href={adminApi.eventReportPdfUrl(s.eventId)} target="_blank" rel="noreferrer">
                        <Button size="sm" variant="ghost" icon={<Receipt className="h-3.5 w-3.5" />}>PDF</Button>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<Receipt className="h-12 w-12" />} title="Aucune vente" description="Les ventes confirmées apparaîtront ici." />
        )}
      </Card>
      {data && <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />}
    </div>
  );
}
