import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ScanLine, CheckCircle2, Clock, Users, CalendarDays, ArrowRight, History } from 'lucide-react';
import { checkinApi } from '../../api/client';
import { StatCard, Card, Spinner, Button, PageHeader, EmptyState, Badge } from '../../components/ui';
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

export function CheckinDashboard() {
  const { data: dash, isLoading } = useQuery({
    queryKey: ['checkin', 'dashboard'],
    queryFn: () => checkinApi.dashboard(),
  });
  const { data: events } = useQuery({
    queryKey: ['checkin', 'events'],
    queryFn: () => checkinApi.events(),
  });

  if (isLoading || !dash) {
    return <div className="flex justify-center py-16"><Spinner size={36} /></div>;
  }

  return (
    <div>
      <PageHeader
        title="Tableau de bord agent"
        subtitle="Contrôle des accès aux événements"
        action={<Link to="/check-in/scanner"><Button icon={<ScanLine className="h-4 w-4" />}>Scanner un billet</Button></Link>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Événements assignés" value={dash.assignedEvents} icon={<CalendarDays className="h-5 w-5" />} color="brand" />
        <StatCard label="Entrées validées" value={dash.validatedTotal} icon={<CheckCircle2 className="h-5 w-5" />} color="green" />
        <StatCard label="Contrôles récents" value={dash.recentCheckins.length} icon={<Clock className="h-5 w-5" />} color="blue" />
        <StatCard label="Total contrôles" value={Object.values(dash.resultsBreakdown).reduce((a, b) => a + b, 0)} icon={<Users className="h-5 w-5" />} color="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><CalendarDays className="h-5 w-5 text-emerald-600" /> Mes événements</h2>
          {events && events.length > 0 ? (
            <div className="space-y-2">
              {events.map((e: any) => (
                <Link key={e.id} to={`/check-in/scanner?event=${e.id}`} className="flex items-center justify-between p-3 rounded-xl border border-ink-100 hover:border-emerald-200 transition-colors">
                  <div>
                    <p className="font-medium text-sm">{e.name}</p>
                    <p className="text-xs text-ink-500">{formatDateTime(e.startDate)} · {e.venue}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-ink-400" />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState title="Aucun événement assigné" description="Contactez un administrateur." />
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2"><History className="h-5 w-5 text-emerald-600" /> Derniers contrôles</h2>
            <Link to="/check-in/history" className="text-sm text-emerald-600 font-medium">Tout voir</Link>
          </div>
          {dash.recentCheckins.length > 0 ? (
            <div className="space-y-2">
              {dash.recentCheckins.map((c: any) => (
                <div key={c._id} className="flex items-center justify-between p-3 rounded-xl border border-ink-100">
                  <div className="min-w-0">
                    <p className="font-mono text-xs">{c.ticketCode}</p>
                    <p className="text-xs text-ink-500">{formatDateTime(c.scannedAt)}</p>
                  </div>
                  <Badge color={RESULT_STYLES[c.result] ?? 'bg-ink-100 text-ink-600'}>{RESULT_LABELS[c.result] ?? c.result}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="Aucun contrôle" description="Commencez à scanner des billets." />
          )}
        </Card>
      </div>

      {/* Breakdown */}
      <Card className="p-6 mt-6">
        <h2 className="text-lg font-semibold mb-4">Répartition des résultats</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {Object.entries(dash.resultsBreakdown).map(([k, v]) => (
            <div key={k} className="p-3 rounded-xl border border-ink-100 text-center">
              <p className="text-2xl font-bold">{v as number}</p>
              <Badge color={RESULT_STYLES[k] ?? 'bg-ink-100 text-ink-600'}>{RESULT_LABELS[k] ?? k}</Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
