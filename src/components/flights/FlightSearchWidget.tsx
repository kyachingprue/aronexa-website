import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Calendar, MapPin, Search, Users } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { setSearchParams, swapAirports, type TripType } from '../../store/slices/searchSlice.ts';
import { useGetAirportsQuery, useGetFlightTicketsQuery } from '../../store/services/api.ts';
import type { CabinClass } from '../../lib/business-logic.ts';

interface FlightSearchWidgetProps {
  compact?: boolean;
  onSearchSubmit?: () => void;
}

export function FlightSearchWidget({ compact = false, onSearchSubmit }: FlightSearchWidgetProps) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const search = useAppSelector((s) => s.search);
  const { data: airportData } = useGetAirportsQuery();
  const { data: ticketData } = useGetFlightTicketsQuery();
  const demoAirports = useMemo(() => {
    const airportByCode = new Map<string, { code: string; city: string }>();
    for (const { data } of ticketData?.tickets ?? []) {
      airportByCode.set(data.origin.code, { code: data.origin.code, city: data.origin.city });
      airportByCode.set(data.destination.code, {
        code: data.destination.code,
        city: data.destination.city,
      });
    }
    return Array.from(airportByCode.values());
  }, [ticketData]);
  const airports = airportData?.airports?.length ? airportData.airports : demoAirports;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearchSubmit) {
      onSearchSubmit();
    } else {
      navigate('/flights');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg ${
        compact ? 'p-3 sm:p-4' : 'p-4 sm:p-6'
      }`}
    >
      {/* Segmented Trip Type Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {(
            [
              { id: 'ONE_WAY', label: 'One-Way' },
              { id: 'ROUND_TRIP', label: 'Round-Trip' },
              { id: 'MULTI_CITY', label: 'Multi-City' },
            ] as Array<{ id: TripType; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => dispatch(setSearchParams({ tripType: tab.id }))}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                search.tripType === tab.id
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <select
            aria-label="Cabin Class"
            value={search.cabinClass}
            onChange={(e) => dispatch(setSearchParams({ cabinClass: e.target.value as CabinClass }))}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            <option value="ECONOMY">Economy</option>
            <option value="PREMIUM_ECONOMY">Premium Economy</option>
            <option value="BUSINESS">Business Class</option>
            <option value="FIRST">First Class</option>
          </select>
        </div>
      </div>

      {/* Main Search Inputs */}
      <div className="mt-4 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:col-span-7">
          <div className="min-w-0">
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Departure Airport
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <select
                aria-label="Departure Airport"
                value={search.origin}
                onChange={(e) => dispatch(setSearchParams({ origin: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">All Origins</option>
                {airports.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} · {a.city}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-end justify-end sm:justify-center">
            <button
              type="button"
              aria-label="Swap departure and destination"
              onClick={() => dispatch(swapAirports())}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          <div className="min-w-0">
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Destination Airport
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-sky-500" />
              <select
                aria-label="Destination Airport"
                value={search.destination}
                onChange={(e) => dispatch(setSearchParams({ destination: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">All Destinations</option>
                {airports.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} · {a.city}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Dates */}
        <div className="min-w-0 sm:col-span-1 lg:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
            Departure Date
          </label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="date"
              value={search.departureDate}
              onChange={(e) => dispatch(setSearchParams({ departureDate: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-2 py-2 text-sm text-slate-900 dark:text-white tabular-nums"
            />
          </div>
        </div>

        {/* Passengers */}
        <div className="min-w-0 sm:col-span-1 lg:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
            Travelers
          </label>
          <div className="relative flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2">
            <Users className="h-4 w-4 text-slate-400 shrink-0" />
            <select
              aria-label="Adult passengers"
              value={search.adults}
              onChange={(e) => dispatch(setSearchParams({ adults: Number(e.target.value) }))}
              className="w-full bg-transparent text-sm font-medium text-slate-900 dark:text-white focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n} className="dark:bg-slate-900">
                  {n} Adult{n > 1 ? 's' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Submit */}
        <div className="sm:col-span-2 lg:col-span-1">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Search className="h-4 w-4" />
            <span className="lg:hidden">Search Flights</span>
          </button>
        </div>
      </div>

      {search.tripType === 'ROUND_TRIP' && (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Return Date
            </label>
            <input
              type="date"
              value={search.returnDate}
              onChange={(e) => dispatch(setSearchParams({ returnDate: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Children (2-11y)
            </label>
            <select
              value={search.children}
              onChange={(e) => dispatch(setSearchParams({ children: Number(e.target.value) }))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-white"
            >
              {[0, 1, 2, 3].map((n) => (
                <option key={n} value={n}>{n} Children</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Infants (&lt;2y)
            </label>
            <select
              value={search.infants}
              onChange={(e) => dispatch(setSearchParams({ infants: Number(e.target.value) }))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-white"
            >
              {[0, 1, 2].map((n) => (
                <option key={n} value={n}>{n} Infants</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {search.tripType === 'MULTI_CITY' && (
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Multi-City Sector 2 (Connecting Leg)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={search.multiCityLegs[1]?.origin || 'HND'}
              onChange={(e) =>
                dispatch(
                  setSearchParams({
                    multiCityLegs: [
                      search.multiCityLegs[0],
                      { ...search.multiCityLegs[1], origin: e.target.value },
                    ],
                  })
                )
              }
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-white"
            >
              {airports.map((a) => (
                <option key={a.code} value={a.code}>From {a.code} · {a.city}</option>
              ))}
            </select>
            <select
              value={search.multiCityLegs[1]?.destination || 'ZRH'}
              onChange={(e) =>
                dispatch(
                  setSearchParams({
                    multiCityLegs: [
                      search.multiCityLegs[0],
                      { ...search.multiCityLegs[1], destination: e.target.value },
                    ],
                  })
                )
              }
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-white"
            >
              {airports.map((a) => (
                <option key={a.code} value={a.code}>To {a.code} · {a.city}</option>
              ))}
            </select>
            <input
              type="date"
              value={search.multiCityLegs[1]?.date || search.returnDate}
              onChange={(e) =>
                dispatch(
                  setSearchParams({
                    multiCityLegs: [
                      search.multiCityLegs[0],
                      { ...search.multiCityLegs[1], date: e.target.value },
                    ],
                  })
                )
              }
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-white tabular-nums"
            />
          </div>
        </div>
      )}
    </form>
  );
}
