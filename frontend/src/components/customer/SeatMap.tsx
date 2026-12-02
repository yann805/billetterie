import { useMemo } from 'react';
import { Armchair } from 'lucide-react';
import type { SeatPlan, SeatInfo } from '../../api/types';
import { cn } from '../../lib/utils';

interface SeatMapProps {
  plan: SeatPlan;
  categoryColors: Record<string, string>;
  selected: Set<string>;
  onToggle: (seat: SeatInfo) => void;
  maxSeats?: number;
}

const statusStyles: Record<string, string> = {
  available: 'bg-white border-ink-300 text-ink-600 hover:border-brand-500 hover:bg-brand-50 cursor-pointer',
  reserved: 'bg-amber-100 border-amber-300 text-amber-700 cursor-not-allowed',
  sold: 'bg-red-100 border-red-300 text-red-700 cursor-not-allowed',
  blocked: 'bg-ink-200 border-ink-300 text-ink-400 cursor-not-allowed',
};

export function SeatMap({ plan, categoryColors, selected, onToggle, maxSeats = 10 }: SeatMapProps) {
  const legend = [
    { label: 'Disponible', className: 'bg-white border-ink-300' },
    { label: 'Sélectionnée', className: 'bg-brand-500 border-brand-600 text-white' },
    { label: 'Réservée', className: 'bg-amber-100 border-amber-300' },
    { label: 'Vendue', className: 'bg-red-100 border-red-300' },
    { label: 'Bloquée', className: 'bg-ink-200 border-ink-300' },
  ];

  return (
    <div>
      {/* Stage */}
      <div className="text-center mb-6">
        <div className="inline-block px-12 py-2 bg-ink-900 text-white text-sm font-semibold rounded-lg tracking-widest">
          SCÈNE
        </div>
      </div>

      {/* Seat rows */}
      <div className="space-y-2 overflow-x-auto pb-2">
        {plan.rows.map((row) => (
          <div key={row.row} className="flex items-center gap-2 justify-center min-w-max">
            <span className="w-6 text-center text-xs font-bold text-ink-500">{row.row}</span>
            <div className="flex gap-1">
              {row.seats.map((seat) => {
                const isSel = selected.has(seat.id);
                const catColor = categoryColors[seat.categoryId] ?? '#2563eb';
                const disabled = seat.status !== 'available' && !isSel;
                const atMax = !isSel && selected.size >= maxSeats;
                return (
                  <button
                    key={seat.id}
                    type="button"
                    disabled={disabled || atMax}
                    onClick={() => onToggle(seat)}
                    title={`${seat.label} · ${seat.status}`}
                    className={cn(
                      'h-7 w-7 sm:h-8 sm:w-8 rounded-md border-2 text-[10px] font-medium transition-all flex items-center justify-center',
                      isSel
                        ? 'bg-brand-500 border-brand-600 text-white scale-110 shadow'
                        : statusStyles[seat.status] ?? statusStyles.available,
                      atMax && !isSel && 'opacity-40',
                    )}
                    style={!isSel && seat.status === 'available' ? { borderColor: catColor } : undefined}
                  >
                    {seat.number}
                  </button>
                );
              })}
            </div>
            <span className="w-6 text-center text-xs font-bold text-ink-500">{row.row}</span>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {legend.map((l) => (
          <div key={l.label} className="flex items-center gap-1.5">
            <div className={cn('h-4 w-4 rounded border-2', l.className)} />
            <span className="text-xs text-ink-600">{l.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
