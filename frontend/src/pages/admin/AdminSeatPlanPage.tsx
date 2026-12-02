import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save, Plus, Trash2, Lock, Unlock, RefreshCw, Armchair } from 'lucide-react';
import { adminApi } from '../../api/client';
import { Button, Card, Select, Input, Spinner, PageHeader, Badge, EmptyState } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';

const statusColors: Record<string, string> = {
  available: 'bg-green-100 text-green-700 border-green-300',
  reserved: 'bg-amber-100 text-amber-700 border-amber-300',
  sold: 'bg-red-100 text-red-700 border-red-300',
  blocked: 'bg-ink-200 text-ink-500 border-ink-300',
};

export function AdminSeatPlanPage() {
  const { id } = useParams();
  const toast = useToast();
  const qc = useQueryClient();

  const { data: categories } = useQuery({
    queryKey: ['admin', 'event', id, 'categories'],
    queryFn: () => adminApi.listCategories(id!),
  });
  const { data: plan, isLoading } = useQuery({
    queryKey: ['admin', 'event', id, 'seatplan'],
    queryFn: () => adminApi.getSeatPlan(id!),
  });

  const [rows, setRows] = useState([{ rowLabel: 'A', categoryId: '', fromNumber: 1, toNumber: 50 }]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [generating, setGenerating] = useState(false);

  const generate = useMutation({
    mutationFn: () => adminApi.generateSeatPlan(id!, { rows: rows.filter((r) => r.categoryId) }),
    onSuccess: () => {
      toast.success('Plan de salle généré');
      qc.invalidateQueries({ queryKey: ['admin', 'event', id, 'seatplan'] });
    },
    onError: (err: any) => toast.error(err.message ?? 'Échec'),
  });

  const toggleBlock = useMutation({
    mutationFn: ({ blocked }: { blocked: boolean }) => adminApi.toggleBlocked(id!, Array.from(selected), blocked),
    onSuccess: () => {
      toast.success(selected.size > 0 ? `${selected.size} place(s) ${selected.size > 1 ? 's' : ''} ${'modifiées'}` : 'Modifié');
      setSelected(new Set());
      qc.invalidateQueries({ queryKey: ['admin', 'event', id, 'seatplan'] });
    },
    onError: (err: any) => toast.error(err.message ?? 'Échec'),
  });

  const toggleSelect = (seatId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(seatId)) next.delete(seatId);
      else next.add(seatId);
      return next;
    });
  };

  return (
    <div>
      <PageHeader
        title="Plan de salle"
        subtitle="Générez et gérez les places numérotées"
        action={<Link to={`/admin/events/${id}/edit`}><Button variant="secondary" icon={<ArrowLeft className="h-4 w-4" />}>Retour à l’événement</Button></Link>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Generator */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><RefreshCw className="h-5 w-5 text-brand-600" /> Générer le plan</h2>
          <div className="space-y-3">
            {rows.map((r, i) => (
              <div key={i} className="space-y-2 p-3 rounded-xl border border-ink-100">
                <div className="flex items-center gap-2">
                  <Input placeholder="Rangée (A)" value={r.rowLabel} onChange={(e) => setRows((rs) => rs.map((x, idx) => idx === i ? { ...x, rowLabel: e.target.value } : x))} className="w-20" />
                  <Select value={r.categoryId} onChange={(e) => setRows((rs) => rs.map((x, idx) => idx === i ? { ...x, categoryId: e.target.value } : x))}>
                    <option value="">Catégorie…</option>
                    {(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                  <button onClick={() => setRows((rs) => rs.filter((_, idx) => idx !== i))} className="text-red-500"><Trash2 className="h-4 w-4" /></button>
                </div>
                <div className="flex items-center gap-2">
                  <Input type="number" placeholder="De" value={r.fromNumber} onChange={(e) => setRows((rs) => rs.map((x, idx) => idx === i ? { ...x, fromNumber: +e.target.value } : x))} className="w-20" />
                  <span className="text-ink-400">→</span>
                  <Input type="number" placeholder="À" value={r.toNumber} onChange={(e) => setRows((rs) => rs.map((x, idx) => idx === i ? { ...x, toNumber: +e.target.value } : x))} className="w-20" />
                </div>
              </div>
            ))}
            <Button variant="secondary" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setRows((rs) => [...rs, { rowLabel: String.fromCharCode(65 + rs.length), categoryId: '', fromNumber: 1, toNumber: 50 }])}>
              Ajouter une rangée
            </Button>
            <Button className="w-full" loading={generate.isPending} onClick={() => generate.mutate()} disabled={!rows.some((r) => r.categoryId)} icon={<Save className="h-4 w-4" />}>
              Générer le plan
            </Button>
            <p className="text-xs text-ink-500">⚠️ Régénérer remplace le plan existant. Impossible si des places sont déjà vendues.</p>
          </div>
        </Card>

        {/* Seat plan visualizer */}
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2"><Armchair className="h-5 w-5 text-brand-600" /> Places</h2>
            {selected.size > 0 && (
              <div className="flex items-center gap-2">
                <Badge color="bg-brand-100 text-brand-700">{selected.size} sélectionnée{selected.size > 1 ? 's' : ''}</Badge>
                <Button size="sm" variant="secondary" icon={<Lock className="h-3.5 w-3.5" />} onClick={() => toggleBlock.mutate({ blocked: true })}>Bloquer</Button>
                <Button size="sm" variant="secondary" icon={<Unlock className="h-3.5 w-3.5" />} onClick={() => toggleBlock.mutate({ blocked: false })}>Débloquer</Button>
              </div>
            )}
          </div>
          {isLoading ? (
            <div className="flex justify-center py-12"><Spinner size={32} /></div>
          ) : plan && plan.seats.length > 0 ? (
            <div>
              <div className="text-center mb-4">
                <div className="inline-block px-8 py-1.5 bg-ink-900 text-white text-xs font-semibold rounded tracking-widest">SCÈNE</div>
              </div>
              <div className="space-y-1.5 overflow-x-auto pb-2">
                {groupByRow(plan.seats).map((row) => (
                  <div key={row.row} className="flex items-center gap-1 justify-center min-w-max">
                    <span className="w-5 text-center text-[10px] font-bold text-ink-500">{row.row}</span>
                    <div className="flex gap-0.5">
                      {row.seats.map((s: any) => {
                        const status = s.isBlocked ? 'blocked' : s.status;
                        const isSel = selected.has(s.id);
                        return (
                          <button
                            key={s.id}
                            onClick={() => toggleSelect(s.id)}
                            disabled={s.status === 'sold'}
                            className={`h-5 w-5 rounded text-[8px] font-medium border transition-all ${isSel ? 'bg-brand-500 border-brand-600 text-white scale-110' : statusColors[status] ?? statusColors.available} ${s.status === 'sold' ? 'cursor-not-allowed' : 'cursor-pointer hover:scale-110'}`}
                            title={`${s.label} · ${status}`}
                          >
                            {s.number}
                          </button>
                        );
                      })}
                    </div>
                    <span className="w-5 text-center text-[10px] font-bold text-ink-500">{row.row}</span>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
                {Object.entries(statusColors).map(([k, v]) => (
                  <div key={k} className="flex items-center gap-1.5">
                    <div className={`h-3.5 w-3.5 rounded border ${v}`} />
                    <span className="text-ink-600 capitalize">{k}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState icon={<Armchair className="h-12 w-12" />} title="Aucune place" description="Générez un plan de salle à partir du panneau de gauche." />
          )}
        </Card>
      </div>
    </div>
  );
}

function groupByRow(seats: any[]) {
  const map = new Map<string, any[]>();
  for (const s of seats) {
    if (!map.has(s.row)) map.set(s.row, []);
    map.get(s.row)!.push(s);
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([row, seats]) => ({ row, seats: seats.sort((a, b) => a.number - b.number) }));
}
