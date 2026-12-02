import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Html5Qrcode } from 'html5-qrcode';
import {
  ScanLine,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Camera,
  CameraOff,
  Keyboard,
  Ticket as TicketIcon,
  CalendarDays,
  MapPin,
  Armchair,
  User,
} from 'lucide-react';
import { checkinApi } from '../../api/client';
import { Card, Button, Select, Input, Spinner, PageHeader, Badge } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { formatDate, formatTime } from '../../lib/utils';

type ScanState =
  | { kind: 'idle' }
  | { kind: 'scanning' }
  | { kind: 'result'; result: any }
  | { kind: 'error'; message: string };

const RESULT_UI: Record<string, { icon: any; color: string; bg: string }> = {
  valid: { icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-50 border-green-200' },
  already_used: { icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' },
  not_found: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-50 border-red-200' },
  cancelled: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-50 border-red-200' },
  unpaid: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-50 border-red-200' },
  wrong_event: { icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' },
};

const RESULT_LABELS: Record<string, string> = {
  valid: 'Billet valide',
  already_used: 'Billet déjà utilisé',
  not_found: 'Billet inexistant',
  cancelled: 'Billet annulé',
  unpaid: 'Billet non payé',
  wrong_event: 'Billet associé à un autre événement',
};

export function CheckinScannerPage() {
  const [params, setParams] = useSearchParams();
  const eventId = params.get('event') ?? '';
  const [state, setState] = useState<ScanState>({ kind: 'idle' });
  const [cameraOn, setCameraOn] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerId = 'qr-reader';
  const toast = useToast();

  const { data: events } = useQuery({
    queryKey: ['checkin', 'events'],
    queryFn: () => checkinApi.events(),
  });

  const validate = useMutation({
    mutationFn: (payload: { token?: string; ticketCode?: string; eventId: string }) =>
      checkinApi.validate(payload),
    onSuccess: (result) => {
      setState({ kind: 'result', result });
      // Sound feedback
      beep(result.result === 'valid' ? 880 : 220, 200);
    },
    onError: (err: any) => {
      setState({ kind: 'error', message: err.message ?? 'Erreur de validation' });
      beep(220, 300);
    },
  });

  const handleValidate = (token?: string, ticketCode?: string) => {
    if (!eventId) {
      toast.error('Sélectionnez un événement');
      return;
    }
    setState({ kind: 'scanning' });
    validate.mutate({ token, ticketCode, eventId });
  };

  // Camera scanner
  const startCamera = async () => {
    try {
      const scanner = new Html5Qrcode(containerId);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => {
          // On scan, validate immediately and stop camera briefly
          scanner.pause();
          handleValidate(decodedText);
        },
        () => {},
      );
      setCameraOn(true);
      setState({ kind: 'idle' });
    } catch (err) {
      toast.error('Impossible d’accéder à la caméra. Utilisez la saisie manuelle.');
      setCameraOn(false);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        await scannerRef.current.clear();
      } catch {
        /* ignore */
      }
      scannerRef.current = null;
      setCameraOn(false);
    }
  };

  useEffect(() => {
    return () => { stopCamera(); };
  }, []);

  const reset = () => {
    setState({ kind: 'idle' });
    if (cameraOn && scannerRef.current) {
      scannerRef.current.resume();
    }
  };

  const selectedEvent = events?.find((e: any) => e.id === eventId);

  return (
    <div>
      <PageHeader title="Scanner QR Code" subtitle="Validez les billets à l’entrée" />

      {/* Event selector */}
      <Card className="p-5 mb-6">
        <Select
          label="Événement"
          value={eventId}
          onChange={(e) => { setParams({ event: e.target.value }); setState({ kind: 'idle' }); }}
        >
          <option value="">Sélectionnez un événement…</option>
          {(events ?? []).map((e: any) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </Select>
        {selectedEvent && (
          <div className="mt-3 flex items-center gap-3 text-sm text-ink-600">
            <CalendarDays className="h-4 w-4 text-emerald-500" />
            {formatDate(selectedEvent.startDate)} · {formatTime(selectedEvent.startDate)}
          </div>
        )}
      </Card>

      {!eventId ? (
        <Card className="p-12 text-center">
          <ScanLine className="h-12 w-12 mx-auto text-ink-300 mb-3" />
          <p className="text-ink-600">Sélectionnez un événement pour commencer le contrôle.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Scanner */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold flex items-center gap-2"><Camera className="h-5 w-5 text-emerald-600" /> Caméra</h2>
              {cameraOn ? (
                <Button size="sm" variant="secondary" icon={<CameraOff className="h-4 w-4" />} onClick={stopCamera}>Arrêter</Button>
              ) : (
                <Button size="sm" icon={<Camera className="h-4 w-4" />} onClick={startCamera}>Démarrer</Button>
              )}
            </div>
            <div id={containerId} className="w-full aspect-square max-w-sm mx-auto rounded-2xl overflow-hidden bg-ink-900 flex items-center justify-center">
              {!cameraOn && (
                <div className="text-center text-ink-400">
                  <Camera className="h-12 w-12 mx-auto mb-2" />
                  <p className="text-sm">Caméra arrêtée</p>
                </div>
              )}
            </div>
            <p className="text-xs text-ink-500 text-center mt-3">Pointez la caméra vers le QR Code du billet.</p>
          </Card>

          {/* Result + manual entry */}
          <div className="space-y-6">
            {/* Manual entry */}
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><Keyboard className="h-5 w-5 text-emerald-600" /> Saisie manuelle</h2>
              <div className="flex gap-2">
                <Input
                  placeholder="Code du billet (TK-XXXX)"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && manualCode && handleValidate(undefined, manualCode)}
                />
                <Button loading={validate.isPending} onClick={() => manualCode && handleValidate(undefined, manualCode)}>Vérifier</Button>
              </div>
            </Card>

            {/* Result */}
            {state.kind === 'scanning' && (
              <Card className="p-6 text-center">
                <Spinner size={32} />
                <p className="text-sm text-ink-500 mt-2">Vérification…</p>
              </Card>
            )}

            {state.kind === 'result' && (
              <ResultCard result={state.result} onReset={reset} />
            )}

            {state.kind === 'error' && (
              <Card className={`p-6 border ${'bg-red-50 border-red-200'}`}>
                <div className="flex items-center gap-3 text-red-700">
                  <XCircle className="h-8 w-8" />
                  <div>
                    <p className="font-semibold">Erreur</p>
                    <p className="text-sm">{state.message}</p>
                  </div>
                </div>
                <Button className="mt-4 w-full" variant="secondary" onClick={reset}>Réessayer</Button>
              </Card>
            )}

            {state.kind === 'idle' && (
              <Card className="p-6 text-center">
                <TicketIcon className="h-10 w-10 mx-auto text-ink-300 mb-2" />
                <p className="text-sm text-ink-500">En attente d’un scan…</p>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ResultCard({ result, onReset }: { result: any; onReset: () => void }) {
  const ui = RESULT_UI[result.result] ?? RESULT_UI.not_found;
  const Icon = ui.icon;
  const ticket = result.ticket;
  return (
    <Card className={`p-6 border ${ui.bg} animate-scale-in`}>
      <div className="flex items-center gap-3 mb-4">
        <Icon className={`h-10 w-10 ${ui.color}`} />
        <div>
          <p className={`text-xl font-bold ${ui.color}`}>{RESULT_LABELS[result.result] ?? result.result}</p>
          <p className="text-sm text-ink-600">{result.message}</p>
        </div>
      </div>
      {ticket && (
        <div className="space-y-2 p-4 rounded-xl bg-white border border-ink-100">
          <div className="flex items-center gap-2 text-sm"><TicketIcon className="h-4 w-4 text-ink-400" /><span className="font-mono">{ticket.ticketCode}</span></div>
          <div className="flex items-center gap-2 text-sm"><CalendarDays className="h-4 w-4 text-ink-400" />{ticket.eventName}</div>
          <div className="flex items-center gap-2 text-sm"><MapPin className="h-4 w-4 text-ink-400" />{ticket.eventVenue}</div>
          <div className="flex items-center gap-2 text-sm"><Armchair className="h-4 w-4 text-ink-400" />Place {ticket.seatLabel} · {ticket.categoryName}</div>
          <div className="flex items-center gap-2 text-sm"><User className="h-4 w-4 text-ink-400" />{ticket.participantName}</div>
        </div>
      )}
      <Button className="mt-4 w-full" variant="secondary" onClick={onReset}>Scanner le suivant</Button>
    </Card>
  );
}

function beep(freq: number, duration: number) {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + duration / 1000);
  } catch {
    /* no audio */
  }
}
