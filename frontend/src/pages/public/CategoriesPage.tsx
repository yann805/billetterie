import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Music, Mic2, Theater, PartyPopper, Palette, Trophy, Sparkles, ArrowRight } from 'lucide-react';
import { eventsApi } from '../../api/client';
import { Spinner } from '../../components/ui';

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

const GRADIENTS = [
  'from-blue-500 to-indigo-600',
  'from-purple-500 to-pink-600',
  'from-amber-500 to-orange-600',
  'from-emerald-500 to-teal-600',
  'from-rose-500 to-red-600',
  'from-cyan-500 to-blue-600',
  'from-violet-500 to-purple-600',
  'from-fuchsia-500 to-pink-600',
];

export function CategoriesPage() {
  const { data: categories, isLoading } = useQuery({
    queryKey: ['events', 'categories'],
    queryFn: () => eventsApi.categories(),
  });

  if (isLoading) {
    return <div className="flex items-center justify-center py-32"><Spinner size={36} /></div>;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Catégories</h1>
        <p className="text-ink-500 mt-1">Explorez les événements par catégorie</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {(categories ?? []).map((cat, i) => {
          const Icon = CATEGORY_ICONS[cat] ?? Sparkles;
          const gradient = GRADIENTS[i % GRADIENTS.length];
          return (
            <Link
              key={cat}
              to={`/events?category=${encodeURIComponent(cat)}`}
              className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${gradient} text-white p-6 hover:shadow-soft transition-all hover:-translate-y-1`}
            >
              <div className="absolute top-0 right-0 opacity-20 -mr-4 -mt-4">
                <Icon className="h-32 w-32" />
              </div>
              <div className="relative">
                <div className="h-12 w-12 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center mb-4">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold">{cat}</h3>
                <p className="text-sm text-white/80 mt-1">Découvrir les événements</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium group-hover:gap-2 transition-all">
                  Explorer <ArrowRight className="h-4 w-4" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
