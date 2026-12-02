import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Ticket, Download, CalendarDays, MapPin, Armchair, User, CheckCircle2, XCircle } from 'lucide-react';
import { ticketApi } from '../../api/client';
import { Card, EmptyState, Button, Badge, Spinner, Select } from '../../components/ui';
import { formatDate, formatTime, formatPrice } from '../../lib/utils';
import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';

export function MyTicketsPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['tickets', 'list', status],
    queryFn: () => ticketApi.myTickets({ limit: 50, status: status || undefined }),
  });

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Mes billets</h1>
          <p className="text-sm text-ink-500 mt-1">Téléchargez et présentez vos billets à l’entrée</p>
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-48">
          <option value="">Tous les statuts</option>
          <option value="valid">Valides</option>
          <option value="used">Utilisés</option>
          <option value="cancelled">Annulés</option>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner size={36} /></div>
      ) : data && data.data.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {data.data.map((t) => <TicketCard key={t.id} ticket={t} userName={user?.fullName ?? ''} />)}
        </div>
      ) : (
        <EmptyState
          icon={<Ticket className="h-12 w-12" />}
          title="Aucun billet"
          description="Vous n’avez pas encore de billet. Découvrez nos événements."
          action={<Link to="/events"><Button>Voir les événements</Button></Link>}
        />
      )}
    </div>
  );
}

function TicketCard({ ticket, userName }: { ticket: any; userName: string }) {
  const statusBadge = {
    valid: { color: 'bg-green-100 text-green-700', icon: <CheckCircle2 className="h-3 w-3" />, label: 'Valide' },
    used: { color: 'bg-ink-200 text-ink-700', icon: <CheckCircle2 className="h-3 w-3" />, label: 'Utilisé' },
    cancelled: { color: 'bg-red-100 text-red-700', icon: <XCircle className="h-3 w-3" />, label: 'Annulé' },
    refunded: { color: 'bg-amber-100 text-amber-700', icon: <XCircle className="h-3 w-3" />, label: 'Remboursé' },
  }[ticket.status as string] ?? { color: 'bg-ink-100 text-ink-600', icon: null, label: ticket.status };

  return (
    <Card className="overflow-hidden">
      <div className="bg-gradient-to-r from-brand-600 to-brand-800 text-white p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs opacity-80">BILLET N°</span>
          <Badge className={statusBadge.color}>{statusBadge.icon}{statusBadge.label}</Badge>
        </div>
        <p className="font-mono text-sm font-bold mt-1">{ticket.ticketCode}</p>
      </div>
      <div className="p-4 space-y-3">
        <div>
          <h3 className="font-semibold text-ink-900">{ticket.eventName}</h3>
        </div>
        <div className="space-y-1.5 text-sm text-ink-600">
          <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-brand-500" />{formatDate(ticket.eventDate)} · {formatTime(ticket.eventDate)}</div>
          <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-brand-500" />{ticket.eventVenue}</div>
          <div className="flex items-center gap-2"><Armchair className="h-4 w-4 text-brand-500" />Place {ticket.seatLabel} · {ticket.categoryName}</div>
          <div className="flex items-center gap-2"><User className="h-4 w-4 text-brand-500" />{ticket.participantName}</div>
        </div>
        {ticket.qrDataUrl && (
          <div className="flex justify-center py-2">
            <img src={ticket.qrDataUrl} alt="QR Code" className="h-32 w-32" />
          </div>
        )}
        <div className="flex items-center justify-between pt-2 border-t border-ink-100">
          <span className="font-bold text-ink-900">{formatPrice(ticket.price, ticket.currency)}</span>
          {ticket.status === 'valid' && (
            <a href={ticketApi.pdfUrl(ticket.id)} target="_blank" rel="noreferrer">
              <Button size="sm" variant="secondary" icon={<Download className="h-4 w-4" />}>PDF</Button>
            </a>
          )}
        </div>
      </div>
    </Card>
  );
}
