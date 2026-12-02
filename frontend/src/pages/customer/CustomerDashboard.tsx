import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Ticket, ShoppingCart, Wallet, CalendarDays, ArrowRight, Sparkles } from 'lucide-react';
import { meApi, ticketApi } from '../../api/client';
import { StatCard, Card, EmptyState, Button, PageHeader, Badge } from '../../components/ui';
import { formatPrice, formatDate, formatTime } from '../../lib/utils';

export function CustomerDashboard() {
  const { data: dash, isLoading } = useQuery({
    queryKey: ['me', 'dashboard'],
    queryFn: () => meApi.dashboard(),
  });
  const { data: tickets } = useQuery({
    queryKey: ['tickets', 'recent'],
    queryFn: () => ticketApi.myTickets({ limit: 5 }),
  });

  return (
    <div>
      <PageHeader title="Bonjour 👋" subtitle="Bienvenue dans votre espace acheteur" />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard label="Mes billets" value={dash?.ticketsCount ?? '—'} icon={<Ticket className="h-5 w-5" />} color="brand" />
        <StatCard label="Commandes" value={dash?.ordersCount ?? '—'} icon={<ShoppingCart className="h-5 w-5" />} color="blue" />
        <StatCard label="Total dépensé" value={dash ? formatPrice(dash.totalSpent) : '—'} icon={<Wallet className="h-5 w-5" />} color="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming tickets */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-brand-600" />
              Mes prochains billets
            </h2>
            <Link to="/tickets" className="text-sm text-brand-600 font-medium flex items-center gap-1 hover:gap-2 transition-all">
              Tout voir <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {isLoading || !dash ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <div key={i} className="h-16 skeleton rounded-xl" />)}
            </div>
          ) : dash.upcomingTickets.length > 0 ? (
            <div className="space-y-3">
              {dash.upcomingTickets.map((t) => (
                <div key={t.id} className="flex items-center gap-3 p-3 rounded-xl border border-ink-100 hover:border-brand-200 transition-colors">
                  <div className="h-10 w-10 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center">
                    <Ticket className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{t.eventName}</p>
                    <p className="text-xs text-ink-500">{formatDate(t.eventDate)} · {t.seatLabel}</p>
                  </div>
                  <Badge color={t.status === 'valid' ? 'bg-green-100 text-green-700' : 'bg-ink-100 text-ink-600'}>
                    {t.status === 'valid' ? 'Valide' : t.status}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Sparkles className="h-10 w-10" />}
              title="Aucun billet à venir"
              description="Découvrez nos événements et réservez votre place."
              action={<Link to="/events"><Button size="sm">Voir les événements</Button></Link>}
            />
          )}
        </Card>

        {/* Recent tickets list */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Ticket className="h-5 w-5 text-brand-600" />
              Billets récents
            </h2>
            <Link to="/tickets" className="text-sm text-brand-600 font-medium flex items-center gap-1 hover:gap-2 transition-all">
              Tout voir <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {tickets && tickets.data.length > 0 ? (
            <div className="space-y-3">
              {tickets.data.slice(0, 5).map((t) => (
                <div key={t.id} className="flex items-center justify-between p-3 rounded-xl border border-ink-100">
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{t.eventName}</p>
                    <p className="text-xs text-ink-500">{t.ticketCode} · {t.seatLabel}</p>
                  </div>
                  <span className="text-xs text-ink-500">{formatDate(t.eventDate, { day: '2-digit', month: 'short' })}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<Ticket className="h-10 w-10" />} title="Aucun billet" />
          )}
        </Card>
      </div>
    </div>
  );
}
