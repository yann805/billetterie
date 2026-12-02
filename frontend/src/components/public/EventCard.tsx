import { Link } from 'react-router-dom';
import { CalendarDays, MapPin, Ticket, ArrowRight } from 'lucide-react';
import type { EventSummary } from '../../api/types';
import { formatPrice, formatCompactDate, availabilityLabel, availabilityColor, cn } from '../../lib/utils';
import { Badge } from '../ui';

export function EventCard({ event }: { event: EventSummary }) {
  const cover = event.coverImage?.url;
  return (
    <Link
      to={`/events/${event.id}`}
      className="card group overflow-hidden hover:shadow-soft transition-all duration-300 hover:-translate-y-1 animate-fade-in flex flex-col"
    >
      <div className="relative aspect-[16/10] bg-ink-100 overflow-hidden">
        {cover ? (
          <img
            src={cover}
            alt={event.name}
            loading="lazy"
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-brand-100 to-brand-200">
            <CalendarDays className="h-12 w-12 text-brand-400" />
          </div>
        )}
        <div className="absolute top-3 left-3">
          <Badge className={cn('backdrop-blur', availabilityColor(event.availability))}>
            {availabilityLabel(event.availability)}
          </Badge>
        </div>
        {event.isFeatured && (
          <div className="absolute top-3 right-3">
            <Badge className="bg-amber-400 text-amber-950">À la une</Badge>
          </div>
        )}
      </div>
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center gap-2 text-xs text-brand-600 font-medium mb-1">
          <span>{event.category}</span>
        </div>
        <h3 className="font-semibold text-ink-900 line-clamp-2 group-hover:text-brand-700 transition-colors">
          {event.name}
        </h3>
        <div className="mt-2 space-y-1 text-xs text-ink-500">
          <div className="flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" />
            <span>{formatCompactDate(event.startDate)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" />
            <span className="truncate">{event.venue}{event.city ? `, ${event.city}` : ''}</span>
          </div>
        </div>
        <div className="mt-auto pt-3 flex items-center justify-between">
          <div>
            <p className="text-[10px] text-ink-400 uppercase tracking-wide">À partir de</p>
            <p className="font-bold text-ink-900 flex items-center gap-1">
              <Ticket className="h-3.5 w-3.5 text-brand-500" />
              {formatPrice(event.priceFrom, event.currency)}
            </p>
          </div>
          <span className="text-brand-600 text-sm font-medium flex items-center gap-1 group-hover:gap-2 transition-all">
            Détails <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function EventCardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="aspect-[16/10] skeleton" />
      <div className="p-4 space-y-2">
        <div className="h-3 w-20 skeleton" />
        <div className="h-4 w-full skeleton" />
        <div className="h-3 w-2/3 skeleton" />
        <div className="h-8 w-1/2 skeleton mt-3" />
      </div>
    </div>
  );
}
