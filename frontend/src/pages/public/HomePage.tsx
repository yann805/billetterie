import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarDays,
  MapPin,
  Search,
  Music,
  Mic2,
  Theater,
  PartyPopper,
  Palette,
  Trophy,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { eventsApi } from '../../api/client';
import { EventCard, EventCardSkeleton } from '../../components/public/EventCard';
import { Button } from '../../components/ui';

const CATEGORY_ICONS: Record<string, typeof Music> = {
  Musique: Music,
  'Festivals culturels': PartyPopper,
  Concerts: Mic2,
  Danse: Palette,
  Théâtre: Theater,
  Conférences: Mic2,
  'Événements sportifs': Trophy,
  Expositions: Palette,
  Autres: Sparkles,
};

export function HomePage() {
  const { data: featured, isLoading: featLoading } = useQuery({
    queryKey: ['events', 'featured'],
    queryFn: () => eventsApi.featured(),
  });

  const { data: upcoming } = useQuery({
    queryKey: ['events', 'upcoming'],
    queryFn: () => eventsApi.upcoming(6),
  });

  const { data: categories } = useQuery({
    queryKey: ['events', 'categories'],
    queryFn: () => eventsApi.categories(),
  });

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-ink-900 via-brand-900 to-brand-700 text-white">
        <div className="absolute inset-0 opacity-20" style={{
          backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.3) 0, transparent 40%), radial-gradient(circle at 80% 60%, rgba(255,255,255,0.2) 0, transparent 40%)',
        }} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-32">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur px-3 py-1 text-xs font-medium mb-5">
              <Sparkles className="h-3.5 w-3.5" />
              Festival Culturel 2026 — Billetterie en ligne
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold font-display leading-tight">
              Vivez les événements <span className="text-brand-300">culturels</span> qui marquent.
            </h1>
            <p className="mt-5 text-lg text-ink-200 max-w-xl">
              Concerts, festivals, théâtre, danse… Découvrez, réservez et achetez vos billets
              en quelques clics, en toute sécurité.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Link to="/events">
                <Button size="lg" icon={<Search className="h-5 w-5" />}>
                  Découvrir les événements
                </Button>
              </Link>
              <Link to="/events?sort=soonest">
                <Button size="lg" variant="secondary" icon={<CalendarDays className="h-5 w-5" />}>
                  Événements à venir
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold">Catégories</h2>
          <Link to="/categories" className="text-brand-600 text-sm font-medium flex items-center gap-1 hover:gap-2 transition-all">
            Tout voir <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {(categories ?? []).slice(0, 8).map((cat) => {
            const Icon = CATEGORY_ICONS[cat] ?? Sparkles;
            return (
              <Link
                key={cat}
                to={`/events?category=${encodeURIComponent(cat)}`}
                className="card p-5 hover:shadow-soft transition-all hover:-translate-y-0.5 group"
              >
                <div className="h-10 w-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center mb-3 group-hover:bg-brand-600 group-hover:text-white transition-colors">
                  <Icon className="h-5 w-5" />
                </div>
                <p className="font-semibold text-ink-900 text-sm">{cat}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured events */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <TrendingUp className="h-6 w-6 text-brand-600" />
              Événements à la une
            </h2>
            <p className="text-sm text-ink-500 mt-1">Notre sélection d’événements mis en avant</p>
          </div>
          <Link to="/events" className="text-brand-600 text-sm font-medium flex items-center gap-1 hover:gap-2 transition-all">
            Tous les événements <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featLoading
            ? Array.from({ length: 4 }).map((_, i) => <EventCardSkeleton key={i} />)
            : (featured ?? []).map((e) => <EventCard key={e.id} event={e} />)}
        </div>
      </section>

      {/* Upcoming */}
      <section className="bg-ink-100/50 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
            <CalendarDays className="h-6 w-6 text-brand-600" />
            Prochains événements
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {(upcoming ?? []).map((e) => <EventCard key={e.id} event={e} />)}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="rounded-3xl bg-gradient-to-r from-brand-600 to-brand-800 text-white p-8 sm:p-12 text-center">
          <h2 className="text-3xl font-bold mb-3">Prêt à vivre l’expérience ?</h2>
          <p className="text-brand-100 max-w-xl mx-auto mb-6">
            Créez votre compte en moins d’une minute et réservez vos places numérotées
            avec un système de réservation sécurisé.
          </p>
          <Link to="/register">
            <Button size="lg" variant="secondary">Créer un compte gratuitement</Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
