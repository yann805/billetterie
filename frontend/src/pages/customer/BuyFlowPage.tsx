import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  Users,
  Ticket,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ArrowLeft,
  CreditCard,
  ShieldCheck,
  Loader2,
  Hash,
} from 'lucide-react';
import { eventsApi, queueApi, reservationApi, paymentApi } from '../../api/client';
import { SeatMap } from '../../components/customer/SeatMap';
import { Button, Card, Spinner, Badge, Modal } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { formatPrice, countdown } from '../../lib/utils';
import { ApiError } from '../../api/client';
import type { SeatInfo } from '../../api/types';

type Step = 'queue' | 'seats' | 'checkout' | 'processing' | 'success';

export function BuyFlowPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();

  const [step, setStep] = useState<Step>('queue');
  const [queueSessionId, setQueueSessionId] = useState<string | null>(null);
  const [position, setPosition] = useState<number>(0);
  const [totalWaiting, setTotalWaiting] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [reservation, setReservation] = useState<any>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [payment, setPayment] = useState<any>(null);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<any>(null);

  const { data: event } = useQuery({
    queryKey: ['event', id],
    queryFn: () => eventsApi.get(id!),
    enabled: !!id,
  });
  const { data: seatPlan } = useQuery({
    queryKey: ['event', id, 'seats'],
    queryFn: () => eventsApi.seats(id!),
    enabled: !!id && step === 'seats',
  });

  const categoryColors = useMemo(() => {
    const m: Record<string, string> = {};
    event?.categories?.forEach((c) => (m[c.id] = c.color ?? '#2563eb'));
    return m;
  }, [event]);

  // ---- Queue join ----
  const joinQueue = useMutation({
    mutationFn: () => queueApi.join(id!),
    onSuccess: (data) => {
      setQueueSessionId(data.sessionId);
      setPosition(data.position);
      setTotalWaiting(data.totalWaiting);
      if (data.status === 'active') {
        setStep('seats');
      }
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Échec';
      toast.error(msg);
    },
  });

  useEffect(() => {
    if (!id) return;
    joinQueue.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // ---- Poll position while waiting ----
  useEffect(() => {
    if (step !== 'queue' || !queueSessionId || !id) return;
    const poll = async () => {
      try {
        const p = await queueApi.position(queueSessionId, id);
        setPosition(p.position);
        setTotalWaiting(p.totalWaiting);
        if (p.status === 'active') {
          setStep('seats');
          toast.success('À vous ! Vous pouvez sélectionner vos places.');
        }
      } catch {
        /* ignore */
      }
    };
    const interval = setInterval(poll, 2000);
    return () => clearInterval(interval);
  }, [step, queueSessionId, id, toast]);

  // ---- Reservation countdown ----
  useEffect(() => {
    if (step !== 'checkout' || !reservation) return;
    setSecondsLeft(reservation.secondsRemaining);
    const interval = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(interval);
          toast.error('Votre réservation a expiré.');
          setReservation(null);
          setSelected(new Set());
          setStep('seats');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [step, reservation, toast]);

  // ---- Seat toggle ----
  const toggleSeat = useCallback(
    (seat: SeatInfo) => {
      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(seat.id)) next.delete(seat.id);
        else if (next.size < 10) next.add(seat.id);
        return next;
      });
    },
    [],
  );

  // ---- Create reservation ----
  const createReservation = useMutation({
    mutationFn: () =>
      reservationApi.create({
        eventId: id!,
        seatIds: Array.from(selected),
        queueSessionId: queueSessionId ?? undefined,
      }),
    onSuccess: (res) => {
      setReservation(res);
      setStep('checkout');
      toast.success('Places réservées. Finalisez votre paiement.');
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Échec de la réservation';
      toast.error(msg);
    },
  });

  // ---- Initiate payment ----
  const initiatePayment = useMutation({
    mutationFn: () => paymentApi.initiate(reservation.reservationCode),
    onSuccess: (p) => {
      setPayment(p);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Échec'),
  });

  useEffect(() => {
    if (step === 'checkout' && reservation && !payment) {
      initiatePayment.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, reservation]);

  // ---- Confirm payment ----
  const confirmPayment = async () => {
    if (!payment) return;
    setConfirming(true);
    setStep('processing');
    try {
      const r = await paymentApi.confirm(payment.paymentRef, '0000');
      setResult(r);
      setStep('success');
      qc.invalidateQueries({ queryKey: ['tickets'] });
      qc.invalidateQueries({ queryKey: ['me'] });
      toast.success('Paiement confirmé ! Vos billets sont prêts.');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Échec du paiement';
      toast.error(msg);
      setStep('checkout');
    } finally {
      setConfirming(false);
    }
  };

  if (!event) {
    return <div className="flex justify-center py-32"><Spinner size={36} /></div>;
  }

  return (
    <div className="min-h-screen bg-ink-50">
      {/* Top bar */}
      <header className="bg-white border-b border-ink-100 sticky top-0 z-30">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between">
          <Link to={`/events/${event.id}`} className="flex items-center gap-2 text-sm text-ink-600 hover:text-brand-600">
            <ArrowLeft className="h-4 w-4" /> Retour à l’événement
          </Link>
          <Stepper step={step} />
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">{event.name}</h1>
          <p className="text-sm text-ink-500">{event.venue} · {formatPrice(event.priceFrom, event.currency)}</p>
        </div>

        {/* QUEUE STEP */}
        {step === 'queue' && (
          <Card className="p-8 text-center max-w-md mx-auto">
            <div className="h-16 w-16 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center mx-auto mb-4">
              <Clock className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-bold">File d’attente</h2>
            <p className="text-sm text-ink-500 mt-1 mb-6">
              Pour garantir une expérience fluide, vous êtes dans une file d’attente virtuelle.
            </p>
            {joinQueue.isPending ? (
              <Spinner size={32} />
            ) : (
              <>
                <div className="text-5xl font-bold text-brand-600 mb-2">{position}</div>
                <p className="text-sm text-ink-600">votre position dans la file</p>
                <div className="mt-4 flex items-center justify-center gap-2 text-sm text-ink-500">
                  <Users className="h-4 w-4" />
                  {totalWaiting} personne{totalWaiting > 1 ? 's' : ''} en attente
                </div>
                <Loader2 className="h-5 w-5 animate-spin mx-auto mt-6 text-brand-500" />
                <p className="text-xs text-ink-400 mt-2">Veuillez patienter, vous serez admis automatiquement.</p>
              </>
            )}
          </Card>
        )}

        {/* SEATS STEP */}
        {step === 'seats' && (
          <div className="space-y-6">
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <Ticket className="h-5 w-5 text-brand-600" /> Choisissez vos places
                </h2>
                <Badge color={selected.size > 0 ? 'bg-brand-100 text-brand-700' : 'bg-ink-100 text-ink-600'}>
                  {selected.size} sélectionnée{selected.size > 1 ? 's' : ''}
                </Badge>
              </div>
              {seatPlan ? (
                <SeatMap
                  plan={seatPlan}
                  categoryColors={categoryColors}
                  selected={selected}
                  onToggle={toggleSeat}
                />
              ) : (
                <div className="flex justify-center py-12"><Spinner size={32} /></div>
              )}
            </Card>

            <Card className="p-6 sticky bottom-4">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <p className="text-sm text-ink-500">Places sélectionnées</p>
                  <p className="font-semibold">
                    {selected.size > 0 ? `${selected.size} place${selected.size > 1 ? 's' : ''}` : 'Aucune place sélectionnée'}
                  </p>
                </div>
                <Button
                  size="lg"
                  disabled={selected.size === 0 || createReservation.isPending}
                  loading={createReservation.isPending}
                  onClick={() => createReservation.mutate()}
                  icon={<ArrowRight className="h-4 w-4" />}
                >
                  Réserver {selected.size > 0 && `· ${formatPrice(computeTotal(event, seatPlan, selected), event.currency)}`}
                </Button>
              </div>
            </Card>
          </div>
        )}

        {/* CHECKOUT STEP */}
        {step === 'checkout' && reservation && payment && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Countdown banner */}
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-center gap-3">
                <Clock className="h-5 w-5 text-amber-600" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-amber-800">
                    Temps restant pour finaliser : <span className="font-mono text-lg">{countdown(secondsLeft)}</span>
                  </p>
                </div>
              </div>

              <Card className="p-6">
                <h2 className="text-lg font-semibold mb-4">Récapitulatif</h2>
                <div className="space-y-2">
                  {reservation.seats.map((s: any) => (
                    <div key={s.seatId} className="flex items-center justify-between py-2 border-b border-ink-100 last:border-0">
                      <div className="flex items-center gap-2">
                        <Hash className="h-4 w-4 text-ink-400" />
                        <span className="font-medium">Place {s.label}</span>
                      </div>
                      <span className="font-medium">{formatPrice(s.price, reservation.currency)}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 pt-4 border-t border-ink-200 flex items-center justify-between">
                  <span className="font-semibold">Total</span>
                  <span className="text-xl font-bold text-brand-700">{formatPrice(reservation.totalAmount, reservation.currency)}</span>
                </div>
              </Card>

              <Card className="p-6">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-brand-600" /> Paiement
                </h2>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl border border-ink-200">
                    <span className="text-sm text-ink-600">Fournisseur</span>
                    <Badge color="bg-ink-100 text-ink-700">{payment.provider}</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl border border-ink-200">
                    <span className="text-sm text-ink-600">Montant à payer</span>
                    <span className="font-bold">{formatPrice(payment.amount, payment.currency)}</span>
                  </div>
                  <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-sm text-blue-800">
                    {payment.simulator?.message}
                  </div>
                </div>
                <Button
                  className="w-full mt-4"
                  size="lg"
                  onClick={confirmPayment}
                  loading={confirming}
                  icon={<ShieldCheck className="h-5 w-5" />}
                >
                  Payer {formatPrice(payment.amount, payment.currency)}
                </Button>
                <button
                  className="w-full mt-2 text-sm text-ink-500 hover:text-red-600"
                  onClick={async () => {
                    if (reservation) {
                      await reservationApi.cancel(reservation.reservationCode);
                      toast.info('Réservation annulée');
                      setSelected(new Set());
                      setReservation(null);
                      setPayment(null);
                      setStep('seats');
                    }
                  }}
                >
                  Annuler la réservation
                </button>
              </Card>
            </div>

            <div>
              <Card className="p-5 bg-brand-50 border-brand-100 sticky top-20">
                <div className="flex items-start gap-2 text-sm text-brand-800">
                  <ShieldCheck className="h-5 w-5 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold mb-1">Paiement sécurisé</p>
                    <p className="text-xs">Aucune survente garantie. Vos billets électroniques avec QR Code seront générés après confirmation.</p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        )}

        {/* PROCESSING STEP */}
        {step === 'processing' && (
          <Card className="p-12 text-center max-w-md mx-auto">
            <Loader2 className="h-12 w-12 animate-spin mx-auto text-brand-600 mb-4" />
            <h2 className="text-xl font-bold">Traitement du paiement…</h2>
            <p className="text-sm text-ink-500 mt-1">Veuillez patienter, ne fermez pas cette page.</p>
          </Card>
        )}

        {/* SUCCESS STEP */}
        {step === 'success' && result && (
          <Card className="p-8 text-center max-w-lg mx-auto">
            <div className="h-16 w-16 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="text-2xl font-bold">Paiement confirmé !</h2>
            <p className="text-ink-500 mt-2">
              {result.ticketIds.length} billet{result.ticketIds.length > 1 ? 's' : ''} généré{result.ticketIds.length > 1 ? 's' : ''}.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
              <Link to="/tickets"><Button icon={<Ticket className="h-4 w-4" />}>Voir mes billets</Button></Link>
              <Link to="/events"><Button variant="secondary">Autres événements</Button></Link>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function Stepper({ step }: { step: Step }) {
  const steps = [
    { key: 'queue', label: 'File' },
    { key: 'seats', label: 'Places' },
    { key: 'checkout', label: 'Paiement' },
    { key: 'success', label: 'Confirmation' },
  ];
  const activeIdx = steps.findIndex((s) => s.key === step);
  return (
    <div className="hidden sm:flex items-center gap-2">
      {steps.map((s, i) => (
        <div key={s.key} className="flex items-center gap-2">
          <div className={`flex items-center gap-1.5 text-xs font-medium ${i <= activeIdx ? 'text-brand-600' : 'text-ink-400'}`}>
            <div className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] ${i < activeIdx ? 'bg-brand-600 text-white' : i === activeIdx ? 'bg-brand-100 text-brand-700 ring-2 ring-brand-500' : 'bg-ink-100 text-ink-400'}`}>
              {i < activeIdx ? '✓' : i + 1}
            </div>
            {s.label}
          </div>
          {i < steps.length - 1 && <div className={`h-px w-4 ${i < activeIdx ? 'bg-brand-600' : 'bg-ink-200'}`} />}
        </div>
      ))}
    </div>
  );
}

function computeTotal(event: any, plan: any, selected: Set<string>): number {
  if (!event || !plan) return 0;
  let total = 0;
  const catMap: Record<string, any> = {};
  for (const c of event.categories ?? []) catMap[c.id] = c;
  for (const row of plan.rows) {
    for (const seat of row.seats) {
      if (selected.has(seat.id)) {
        const cat = catMap[seat.categoryId];
        if (cat) total += cat.price;
      }
    }
  }
  return total;
}

