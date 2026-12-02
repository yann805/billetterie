import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend, Area, AreaChart,
} from 'recharts';
import { TrendingUp, Clock, Percent, Timer, CheckCircle2, BarChart3 } from 'lucide-react';
import { adminApi } from '../../api/client';
import { Card, Select, Spinner, StatCard, PageHeader, EmptyState } from '../../components/ui';
import { formatPrice } from '../../lib/utils';

const PIE_COLORS = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export function AdminAnalyticsPage() {
  const [eventId, setEventId] = useState('');
  const [days, setDays] = useState(30);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'analytics', eventId, days],
    queryFn: () => adminApi.analytics({ eventId: eventId || undefined, days }),
  });
  const { data: events } = useQuery({
    queryKey: ['admin', 'events', 'all'],
    queryFn: () => adminApi.events({ limit: 100 }),
  });

  if (isLoading || !data) {
    return <div className="flex justify-center py-16"><Spinner size={36} /></div>;
  }

  const hourData = data.salesByHour.map((h) => ({ hour: `${h.hour}h`, ventes: h.count, revenus: h.revenue }));
  const catData = data.salesByCategory.map((c) => ({ name: c.category, value: c.count, revenus: c.revenue }));

  return (
    <div>
      <PageHeader title="Statistiques" subtitle="Analyse des ventes et performances" />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Select value={eventId} onChange={(e) => setEventId(e.target.value)} className="sm:w-72">
          <option value="">Tous les événements</option>
          {(events?.data ?? []).map((e: any) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </Select>
        <Select value={String(days)} onChange={(e) => setDays(+e.target.value)} className="w-40">
          <option value="7">7 derniers jours</option>
          <option value="30">30 derniers jours</option>
          <option value="90">90 derniers jours</option>
        </Select>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Chiffre d’affaires" value={formatPrice(data.revenue)} icon={<TrendingUp className="h-5 w-5" />} color="green" />
        <StatCard label="Ventes" value={data.salesCount} icon={<BarChart3 className="h-5 w-5" />} color="brand" />
        <StatCard label="Taux d’abandon" value={`${(data.abandonmentRate * 100).toFixed(1)}%`} icon={<Percent className="h-5 w-5" />} color="amber" />
        <StatCard label="Durée moy. achat" value={`${Math.round(data.avgPurchaseSec)}s`} icon={<Timer className="h-5 w-5" />} color="blue" />
        <StatCard label="Réservations expirées" value={data.expiredReservations} icon={<Clock className="h-5 w-5" />} color="red" />
        <StatCard label="Taux de remplissage" value={`${(data.fillRate * 100).toFixed(1)}%`} icon={<TrendingUp className="h-5 w-5" />} color="green" />
        <StatCard label="Billets contrôlés" value={data.checkins} icon={<CheckCircle2 className="h-5 w-5" />} color="brand" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sales by hour */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Ventes par heure</h2>
          {hourData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={hourData}>
                <defs>
                  <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="hour" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Area type="monotone" dataKey="ventes" stroke="#4f46e5" fill="url(#g)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : <EmptyState title="Pas de données" />}
        </Card>

        {/* Sales by category */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Ventes par catégorie</h2>
          {catData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={catData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={(e: any) => e.name}>
                  {catData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <EmptyState title="Pas de données" />}
        </Card>

        {/* Revenue by category */}
        <Card className="p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold mb-4">Revenus par catégorie</h2>
          {catData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={catData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} formatter={(v: any) => formatPrice(v)} />
                <Bar dataKey="revenus" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <EmptyState title="Pas de données" />}
        </Card>
      </div>
    </div>
  );
}
