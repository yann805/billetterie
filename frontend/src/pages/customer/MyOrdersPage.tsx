import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Receipt, Ticket, Calendar } from 'lucide-react';
import { meApi } from '../../api/client';
import { Card, EmptyState, Button, Spinner, Badge, PageHeader } from '../../components/ui';
import { formatPrice, formatDateTime } from '../../lib/utils';

export function MyOrdersPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['me', 'orders'],
    queryFn: () => meApi.orders({ limit: 50 }),
  });

  return (
    <div>
      <PageHeader title="Mes commandes" subtitle="Historique de vos achats" />
      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner size={36} /></div>
      ) : data && data.data.length > 0 ? (
        <div className="space-y-4">
          {data.data.map((o) => (
            <Card key={o.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                  <Receipt className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold text-ink-900">{o.orderId}</p>
                  <p className="text-xs text-ink-500">{formatDateTime(o.paidAt)}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <Badge color="bg-green-100 text-green-700">{o.ticketCount} billet{o.ticketCount > 1 ? 's' : ''}</Badge>
                    <Badge color="bg-ink-100 text-ink-600">{o.provider}</Badge>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-xs text-ink-500">Montant</p>
                  <p className="font-bold text-ink-900">{formatPrice(o.amount, o.currency)}</p>
                </div>
                <Link to="/tickets">
                  <Button size="sm" variant="secondary" icon={<Ticket className="h-4 w-4" />}>Billets</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Calendar className="h-12 w-12" />}
          title="Aucune commande"
          description="Vous n’avez pas encore effectué d’achat."
          action={<Link to="/events"><Button>Découvrir les événements</Button></Link>}
        />
      )}
    </div>
  );
}
