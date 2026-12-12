import { Check, Lock, Minus, UserCheck } from 'lucide-react';
import { AutoHideScroll } from '../shared/AutoHideScroll.tsx';
import { formatMoney, type CabinClass, type SeatLayoutItem } from '../../lib/business-logic.ts';
import { useAppSelector } from '../../store/hooks.ts';

interface InteractiveSeatMapProps {
  seats: SeatLayoutItem[];
  selectedSeats: string[];
  activePassengerIndex: number;
  sessionId: string;
  cabinClass: CabinClass;
  onSelectSeat: (seat: SeatLayoutItem) => void;
}

export function InteractiveSeatMap({
  seats,
  selectedSeats,
  activePassengerIndex,
  sessionId,
  cabinClass,
  onSelectSeat,
}: InteractiveSeatMapProps) {
  const currency = useAppSelector((s) => s.ui.currency);

  const rowsMap = new Map<number, SeatLayoutItem[]>();
  for (const seat of seats) {
    const arr = rowsMap.get(seat.row) ?? [];
    arr.push(seat);
    rowsMap.set(seat.row, arr);
  }
  const sortedRows = Array.from(rowsMap.entries()).sort((a, b) => a[0] - b[0]);

  const getStatusClass = (seat: SeatLayoutItem) => {
    const isSelectedByMe = selectedSeats.includes(seat.seatNumber);
    const isLockedByMe = seat.status === 'LOCKED' && seat.lockedBySessionId === sessionId;

    if (isSelectedByMe || isLockedByMe) {
      return 'bg-sky-600 text-white border-sky-700 shadow-sm ring-2 ring-sky-400/40';
    }
    if (seat.status === 'RESERVED') {
      return 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 border-slate-300 dark:border-slate-700 cursor-not-allowed';
    }
    if (seat.status === 'LOCKED') {
      return 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-800 cursor-not-allowed';
    }
    if (seat.status === 'UNAVAILABLE') {
      return 'bg-slate-100 dark:bg-slate-900 text-slate-300 dark:text-slate-700 border-slate-200 dark:border-slate-800 cursor-not-allowed';
    }
    if (seat.cabinClass === cabinClass) {
      return 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-sky-300 dark:border-sky-800 hover:border-sky-500 hover:bg-sky-50 dark:hover:bg-sky-950/40';
    }
    return 'bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400';
  };

  return (
    <div className="space-y-5">
      {/* Legend (Color + Icon + Label — Accessible) */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 pb-4">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900" />
          Available ({cabinClass.replace('_', ' ')})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-sky-600 text-white">
            <Check className="h-3 w-3" />
          </span>
          Selected (Passenger {activePassengerIndex + 1})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-amber-300 bg-amber-100 dark:bg-amber-950/60 text-amber-700">
            <Lock className="h-3 w-3" />
          </span>
          Temp Locked
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-slate-300 bg-slate-200 dark:bg-slate-800 text-slate-500">
            <UserCheck className="h-3 w-3" />
          </span>
          Reserved
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-slate-200 bg-slate-100 dark:bg-slate-900 text-slate-400">
            <Minus className="h-3 w-3" />
          </span>
          Unavailable
        </span>
      </div>

      {/* Fuselage Seat Grid */}
      <AutoHideScroll className="mx-auto max-h-[540px] max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-slate-50/70 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950/70 sm:p-6">
        <div className="text-center text-xs font-medium text-slate-500 dark:text-slate-400 mb-4">
          Cockpit Forward · Airbus / Boeing Twin-Aisle Configuration
        </div>

        <div className="space-y-2">
          {sortedRows.map(([rowNum, rowSeats]) => {
            const cabinLabel =
              rowNum === 1
                ? 'First Class Suites'
                : rowNum === 3
                  ? 'Business Class Lie-Flat'
                  : rowNum === 7
                    ? 'Premium Economy'
                    : rowNum === 11
                      ? 'Economy Cabin'
                      : null;

            return (
              <div key={rowNum}>
                {cabinLabel && (
                  <div className="mt-4 mb-2 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 border-t border-slate-200 dark:border-slate-800 pt-3">
                    <span>{cabinLabel}</span>
                    <span className="font-mono text-slate-500">
                      +{formatMoney(rowSeats[0]?.price ?? 0, currency)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-center gap-2">
                  <span className="w-6 text-right font-mono text-xs text-slate-400 tabular-nums">
                    {rowNum}
                  </span>

                  <div className="flex items-center gap-1.5 flex-wrap justify-center">
                    {rowSeats.map((seat, idx) => {
                      const isAisleGap =
                        (rowSeats.length === 4 && idx === 2) ||
                        (rowSeats.length === 7 && (idx === 2 || idx === 5)) ||
                        (rowSeats.length === 6 && idx === 3);

                      const disabled =
                        seat.status === 'RESERVED' ||
                        seat.status === 'UNAVAILABLE' ||
                        (seat.status === 'LOCKED' && seat.lockedBySessionId !== sessionId);

                      return (
                        <div key={seat.seatNumber} className={`flex items-center ${isAisleGap ? 'ml-4' : ''}`}>
                          <button
                            type="button"
                            data-sound="seat"
                            disabled={disabled}
                            onClick={() => onSelectSeat(seat)}
                            title={`${seat.seatNumber} · ${seat.cabinClass} · ${seat.seatType} · ${
                              seat.price > 0 ? formatMoney(seat.price, currency) : 'Included'
                            }`}
                            className={`h-9 w-9 rounded-md border text-xs font-mono font-medium transition-all flex items-center justify-center ${getStatusClass(
                              seat
                            )}`}
                          >
                            {selectedSeats.includes(seat.seatNumber) ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : seat.status === 'LOCKED' && seat.lockedBySessionId !== sessionId ? (
                              <Lock className="h-3 w-3" />
                            ) : (
                              seat.seatNumber
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </AutoHideScroll>
    </div>
  );
}
