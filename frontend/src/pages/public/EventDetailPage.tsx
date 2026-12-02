import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  MapPin,
  Clock,
  Users,
  Ticket,
  Play,
  Info,
  ShieldCheck,
  ArrowLeft,
  ImageIcon,
} from 'lucide-react';
import { eventsApi } from '../../api/client';
import { Button, Spinner, Badge, EmptyState, Card } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import {
  formatPrice,
  formatDate,
  formatTime,
  availabilityLabel,
  availabilityColor,
  cn,
} from '../../lib/utils';

export function EventDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: event, isLoading } = useQuery({
    queryKey: ['event', id],
    queryFn: () => eventsApi.get(id!),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner size={36} />
      </div>
    );
  }

  if (!event) {
    return (
      <EmptyState
        icon={<Ticket className="h-12 w-12" />}
        title="Événement introuvable"
        description="Cet événement n'existe pas ou n'est plus disponible."
        action={<Link to="/events"><Button>Retour aux événements</Button></Link>}
      />
    );
  }

  const handleBuy = () => {
    if (!user) {
      navigate('/login', { state: { from: `/events/${event.id}/buy` } });
    } else {
      navigate(`/events/${event.id}/buy`);
    }
  };

  const cover = event.coverImage?.url;
  const isBuyable = event.availability === 'available' || event.availability === 'almost_sold_out';

  return (
    <div>
      {/* Hero cover */}
      <div className="relative h-[40vh] sm:h-[50vh] bg-ink-900">
        {cover ? (
          <img src={cover} alt={event.name} className="h-full w-full object-cover opacity-70" />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-brand-700 to-ink-900" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/40 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-6">
            <Link to="/events" className="inline-flex items-center gap-1 text-white/80 hover:text-white text-sm mb-3">
              <ArrowLeft className="h-4 w-4" /> Retour aux événements
            </Link>
            <div className="flex flex-wrap gap-2 mb-3">
              <Badge className={cn('backdrop-blur', availabilityColor(event.availability))}>
                {availabilityLabel(event.availability)}
              </Badge>
              <Badge className="bg-white/20 backdrop-blur text-white">{event.category}</Badge>
              {event.isFeatured && <Badge className="bg-amber-400 text-amber-950">À la une</Badge>}
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white max-w-3xl">{event.name}</h1>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left: details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Quick facts */}
            <Card className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Fact icon={<CalendarDays className="h-5 w-5" />} label="Date" value={formatDate(event.startDate)} />
              <Fact icon={<Clock className="h-5 w-5" />} label="Heure" value={formatTime(event.startDate)} />
              <Fact icon={<MapPin className="h-5 w-5" />} label="Lieu" value={event.venue} />
              <Fact icon={<Users className="h-5 w-5" />} label="Places" value={`${event.totalSeats}`} />
            </Card>

            {/* Description */}
            <Card className="p-6">
              <h2 className="text-xl font-bold mb-3">À propos de l’événement</h2>
              <p className="text-ink-700 leading-relaxed">{event.longDescription || event.description}</p>
              {event.tags && event.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {event.tags.map((t) => <Badge key={t} className="bg-ink-100 text-ink-600">#{t}</Badge>)}
                </div>
              )}
            </Card>

            {/* Promo video */}
            {event.promoVideo?.url && (
              <Card className="p-2 overflow-hidden">
                <div className="aspect-video bg-ink-900 rounded-xl overflow-hidden">
                  <video src={event.promoVideo.url} controls className="h-full w-full" poster={cover} />
                </div>
              </Card>
            )}

            {/* Gallery */}
            {event.galleryImages && event.galleryImages.length > 0 && (
              <Card className="p-6">
                <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <ImageIcon className="h-5 w-5" /> Galerie
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {event.galleryImages.map((img, i) => (
                    <div key={i} className="aspect-square rounded-xl overflow-hidden bg-ink-100">
                      <img src={img.url} alt={img.name} loading="lazy" className="h-full w-full object-cover hover:scale-105 transition-transform" />
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Practical info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {event.practicalInfo && (
                <Card className="p-5">
                  <h3 className="font-semibold mb-2 flex items-center gap-2"><Info className="h-4 w-4 text-brand-600" /> Informations pratiques</h3>
                  <p className="text-sm text-ink-600">{event.practicalInfo}</p>
                </Card>
              )}
              {event.conditionsAccess && (
                <Card className="p-5">
                  <h3 className="font-semibold mb-2 flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-brand-600" /> Conditions d’accès</h3>
                  <p className="text-sm text-ink-600">{event.conditionsAccess}</p>
                </Card>
              )}
            </div>
          </div>

          {/* Right: buy panel */}
          <div className="lg:col-span-1">
            <div className="sticky top-20 space-y-4">
              <Card className="p-6">
                <p className="text-xs text-ink-500 uppercase tracking-wide">À partir de</p>
                <p className="text-3xl font-bold text-ink-900 flex items-center gap-2">
                  <Ticket className="h-6 w-6 text-brand-500" />
                  {formatPrice(event.priceFrom, event.currency)}
                </p>
                <p className="text-sm text-ink-500 mt-1">
                  {event.seatsAvailable} place{event.seatsAvailable > 1 ? 's' : ''} disponible{event.seatsAvailable > 1 ? 's' : ''}
                </p>

                <div className="mt-4 space-y-2">
                  <Button
                    className="w-full"
                    size="lg"
                    disabled={!isBuyable}
                    onClick={handleBuy}
                    icon={<Ticket className="h-5 w-5" />}
                  >
                    {isBuyable ? 'Acheter un billet' : availabilityLabel(event.availability)}
                  </Button>
                  {!user && isBuyable && (
                    <p className="text-xs text-ink-500 text-center">
                      <Link to="/login" className="text-brand-600 font-medium">Connectez-vous</Link> pour acheter
                    </p>
                  )}
                </div>
              </Card>

              {/* Categories */}
              <Card className="p-6">
                <h3 className="font-semibold mb-3">Catégories de billets</h3>
                <div className="space-y-2">
                  {event.categories.map((c) => (
                    <div key={c.id} className="flex items-center justify-between p-3 rounded-xl border border-ink-100">
                      <div className="flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full" style={{ background: c.color }} />
                        <div>
                          <p className="font-medium text-sm">{c.name}</p>
                          <p className="text-xs text-ink-500">{c.seatsAvailable} / {c.totalSeats} places</p>
                        </div>
                      </div>
                      <p className="font-semibold text-sm">{formatPrice(c.price, c.currency)}</p>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-4 bg-brand-50 border-brand-100">
                <div className="flex items-start gap-2 text-sm text-brand-800">
                  <ShieldCheck className="h-5 w-5 flex-shrink-0 mt-0.5" />
                  <p>Réservation sécurisée. Aucune survente garantie. Billets électroniques avec QR Code.</p>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <div className="text-brand-600 mt-0.5">{icon}</div>
      <div>
        <p className="text-xs text-ink-500">{label}</p>
        <p className="text-sm font-medium text-ink-900 capitalize">{value}</p>
      </div>
    </div>
  );
}
