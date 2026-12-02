import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  Clapperboard,
  Ticket,
  Wallet,
  Clock,
  Armchair,
  TrendingUp,
  Plus,
  ArrowRight,
} from 'lucide-react';
import { adminApi } from '../../api/client';
import { StatCard, Card, Spinner, Button, PageHeader, Badge, EmptyState } from '../../components/ui';
import { formatPrice, formatDate } from '../../lib/utils';

export function AdminDashboard() {
  const { data: dash, isLoading } = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => adminApi.dashboard(),
  });

  if (isLoading || !dash) {
    return <div className="flex justify-center py-16"><Spinner size={36} /></div>;
  }

  const chartData = dash.salesByDay.map((d) => ({
    date: d._id.slice(5),
    ventes: d.count,
    revenus: d.revenue,
  }));

  return (
    <div>
      <PageHeader
        title="Tableau de bord"
        subtitle="Vue d’ensemble de la plateforme"
        action={<Link to="/admin/events/new"><Button icon={<Plus className="h-4 w-4" />}>Nouvel événement</Button></Link>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
        <StatCard label="Événements" value={dash.totals.events} icon={<Clapperboard className="h-5 w-5" />} color="brand" />
        <StatCard label="Actifs" value={dash.totals.activeEvents} icon={<TrendingUp className="h-5 w-5" />} color="blue" />
        <StatCard label="Billets vendus" value={dash.totals.ticketsSold} icon={<Ticket className="h-5 w-5" />} color="green" />
        <StatCard label="Réservations en attente" value={dash.totals.pendingReservations} icon={<Clock className="h-5 w-5" />} color="amber" />
        <StatCard label="Revenus" value={formatPrice(dash.totals.revenue)} icon={<Wallet className="h-5 w-5" />} color="green" />
        <StatCard label="Places dispo." value={dash.totals.availableSeats} icon={<Armchair className="h-5 w-5" />} color="brand" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales chart */}
        <Card className="p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-brand-600" /> Ventes des 14 derniers jours
          </h2>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                  formatter={(v: any, n: string) => (n === 'revenus' ? formatPrice(v) : v)}
                />
                <Bar dataKey="ventes" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="Pas encore de ventes" description="Les ventes apparaîtront ici." />
          )}
        </Card>

        {/* Popular events */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Événements populaires</h2>
          <div className="space-y-3">
            {dash.popularEvents.length > 0 ? (
              dash.popularEvents.map((e: any, i: number) => (
                <Link
                  key={e.id}
                  to={`/admin/events/${e.id}/edit`}
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-ink-50 transition-colors"
                >
                  <span className="h-7 w-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{e.name}</p>
                    <p className="text-xs text-ink-500">{e.seatsSold} vendus</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-ink-400" />
                </Link>
              ))
            ) : (
              <EmptyState title="Aucun événement" />
            )}
          </div>
        </Card>
      </div>

      {/* Recent sales */}
      <Card className="p-6 mt-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Ventes récentes</h2>
          <Link to="/admin/sales" className="text-sm text-brand-600 font-medium flex items-center gap-1 hover:gap-2 transition-all">
            Tout voir <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {dash.recentSales.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-ink-500 uppercase border-b border-ink-100">
                  <th className="py-2 px-3">Commande</th>
                  <th className="py-2 px-3">Client</th>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3 text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {dash.recentSales.map((s: any) => (
                  <tr key={s.id} className="border-b border-ink-50">
                    <td className="py-3 px-3 font-mono text-xs">{s.orderId}</td>
                    <td className="py-3 px-3">{s.user?.name ?? '—'}<div className="text-xs text-ink-500">{s.user?.email}</div></td>
                    <td className="py-3 px-3 text-ink-600">{s.paidAt ? formatDate(s.paidAt, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                    <td className="py-3 px-3 text-right font-semibold">{formatPrice(s.amount, s.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Aucune vente" />
        )}
      </Card>
    </div>
  );
}
