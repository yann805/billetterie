import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, CalendarDays, MapPin } from 'lucide-react';
import { useState, useMemo } from 'react';
import { eventsApi } from '../../api/client';
import { EventCard, EventCardSkeleton } from '../../components/public/EventCard';
import { Input, Select, Button, EmptyState, Pagination } from '../../components/ui';

const SORTS = [
  { value: 'soonest', label: 'Plus proches' },
  { value: 'recent', label: 'Plus récents' },
  { value: 'price_asc', label: 'Prix croissant' },
  { value: 'price_desc', label: 'Prix décroissant' },
  { value: 'popular', label: 'Populaires' },
];

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? '');
  const [city, setCity] = useState(searchParams.get('city') ?? '');
  const [sort, setSort] = useState(searchParams.get('sort') ?? 'soonest');
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const { data: categories } = useQuery({
    queryKey: ['events', 'categories'],
    queryFn: () => eventsApi.categories(),
  });

  const params = useMemo(
    () => ({
      search: search || undefined,
      category: category || undefined,
      city: city || undefined,
      sort,
      page,
      limit: 12,
    }),
    [search, category, city, sort, page],
  );

  const { data, isLoading } = useQuery({
    queryKey: ['events', 'list', params],
    queryFn: () => eventsApi.list(params),
  });

  const updateParam = (key: string, value: string) => {
    setPage(1);
    if (value) searchParams.set(key, value);
    else searchParams.delete(key);
    setSearchParams(searchParams, { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Événements</h1>
        <p className="text-ink-500 mt-1">Découvrez tous les événements disponibles</p>
      </div>

      {/* Search + sort bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-ink-400" />
          <input
            className="input pl-11"
            placeholder="Rechercher par nom, lieu…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              updateParam('search', e.target.value);
            }}
          />
        </div>
        <Select value={sort} onChange={(e) => { setSort(e.target.value); updateParam('sort', e.target.value); }} className="sm:w-56">
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
        <Button variant="secondary" icon={<SlidersHorizontal className="h-4 w-4" />} onClick={() => setShowFilters((v) => !v)}>
          Filtres
        </Button>
      </div>

      {/* Filters panel */}
      {showFilters && (
        <div className="card p-4 mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3 animate-slide-up">
          <Select label="Catégorie" value={category} onChange={(e) => { setCategory(e.target.value); updateParam('category', e.target.value); }}>
            <option value="">Toutes</option>
            {(categories ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Input label="Ville" value={city} onChange={(e) => { setCity(e.target.value); updateParam('city', e.target.value); }} placeholder="Abidjan, Bouaké…" />
          <div className="flex items-end">
            <Button
              variant="ghost"
              onClick={() => {
                setSearch(''); setCategory(''); setCity(''); setSort('soonest'); setPage(1);
                setSearchParams({}, { replace: true });
              }}
            >
              Réinitialiser
            </Button>
          </div>
        </div>
      )}

      {/* Active filters chips */}
      {(category || city || search) && (
        <div className="flex flex-wrap gap-2 mb-4">
          {category && <span className="badge bg-brand-50 text-brand-700">Catégorie : {category}</span>}
          {city && <span className="badge bg-brand-50 text-brand-700">Ville : {city}</span>}
          {search && <span className="badge bg-brand-50 text-brand-700">Recherche : « {search} »</span>}
        </div>
      )}

      {/* Results */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, i) => <EventCardSkeleton key={i} />)}
        </div>
      ) : data && data.data.length > 0 ? (
        <>
          <p className="text-sm text-ink-500 mb-4">{data.total} événement{data.total > 1 ? 's' : ''} trouvé{data.total > 1 ? 's' : ''}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {data.data.map((e) => <EventCard key={e.id} event={e} />)}
          </div>
          <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />
        </>
      ) : (
        <EmptyState
          icon={<CalendarDays className="h-12 w-12" />}
          title="Aucun événement trouvé"
          description="Essayez de modifier vos critères de recherche ou de filtrage."
        />
      )}
    </div>
  );
}
