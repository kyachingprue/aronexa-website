import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Filter,
  Luggage,
  Moon,
  Plane,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Utensils,
  Wifi,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { LoadingIndicator } from '../components/shared/LoadingIndicator.tsx';
import { FlightSearchWidget } from '../components/flights/FlightSearchWidget.tsx';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import {
  resetAllFilters,
  setSearchParams,
  type DepartureTimeWindow,
  type FlightSortBy,
} from '../store/slices/searchSlice.ts';
import { startBookingFlow } from '../store/slices/bookingSlice.ts';
import {
  useGetAirlinesQuery,
  useGetFlightTicketsQuery,
  useSearchFlightsQuery,
} from '../store/services/api.ts';
import { formatMoney, type CabinClass } from '../lib/business-logic.ts';
import { findBookableInventoryFlight } from '../lib/flight-ticket-booking.ts';
import type { FlightSearchResult } from '../lib/provider-gateway.ts';
import type { FlightTicketRecord } from '../lib/flight-ticket-types.ts';

const POPULAR_CORRIDORS = [
  { label: 'All Corridors', origin: '', destination: '' },
  { label: 'SIN → HND', origin: 'SIN', destination: 'HND' },
  { label: 'JFK → LHR', origin: 'JFK', destination: 'LHR' },
  { label: 'SIN → SYD', origin: 'SIN', destination: 'SYD' },
  { label: 'CDG → JFK', origin: 'CDG', destination: 'JFK' },
  { label: 'DXB → SIN', origin: 'DXB', destination: 'SIN' },
  { label: 'LHR → ZRH', origin: 'LHR', destination: 'ZRH' },
];

const CABIN_OPTIONS: Array<{ id: CabinClass; label: string; short: string }> = [
  { id: 'ECONOMY', label: 'Economy', short: 'Economy' },
  { id: 'PREMIUM_ECONOMY', label: 'Premium Eco', short: 'Premium' },
  { id: 'BUSINESS', label: 'Business Class', short: 'Business' },
  { id: 'FIRST', label: 'First Suites', short: 'First' },
];

const TIME_WINDOWS: Array<{
  id: DepartureTimeWindow;
  label: string;
  range: string;
  icon: typeof Sunrise;
}> = [
  { id: 'early', label: 'Early', range: '00:00–06:00', icon: Moon },
  { id: 'morning', label: 'Morning', range: '06:00–12:00', icon: Sunrise },
  { id: 'afternoon', label: 'Afternoon', range: '12:00–18:00', icon: Sun },
  { id: 'evening', label: 'Evening', range: '18:00–24:00', icon: Sunset },
];

interface FlightsPageResult extends FlightSearchResult {
  bookableFlight?: FlightSearchResult;
  demoOffer?: {
    cabinClass: CabinClass;
    fareAmount: number;
  };
}

function getDepartureWindow(isoTime: string): DepartureTimeWindow {
  const hourMatch = /T(\d{2}):/.exec(isoTime);
  const hour = hourMatch ? Number(hourMatch[1]) : new Date(isoTime).getUTCHours();
  if (hour < 6) return 'early';
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

function getFlightMoment(
  value: string,
  providerSource: string,
  timezone: string
): { date: string; time: string } {
  const localMoment = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(value);
  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value);
  if (providerSource === 'DUFFEL_LIVE' && localMoment && !hasTimezone) {
    return { date: localMoment[1], time: localMoment[2] };
  }

  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    return { date: value.slice(0, 10), time: value.slice(11, 16) };
  }
  if (providerSource === 'DUFFEL_LIVE') {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '';
    return {
      date: `${part('year')}-${part('month')}-${part('day')}`,
      time: `${part('hour')}:${part('minute')}`,
    };
  }
  return {
    date: date.toISOString().slice(0, 10),
    time: date.toISOString().slice(11, 16),
  };
}

function formatProviderMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(amount);
}

function getResultFare(flight: FlightsPageResult, cabin: CabinClass): number {
  if (flight.bookableFlight) return getCabinFare(flight.bookableFlight, cabin);
  return flight.demoOffer?.fareAmount ?? getCabinFare(flight, cabin);
}

function getCabinFare(f: FlightSearchResult, cabin: CabinClass): number {
  if (cabin === 'FIRST') return f.basePriceFirst;
  if (cabin === 'BUSINESS') return f.basePriceBusiness;
  if (cabin === 'PREMIUM_ECONOMY') return f.basePricePremium;
  return f.basePriceEconomy;
}

const CABIN_PRICE_FACTORS: Record<CabinClass, number> = {
  ECONOMY: 1,
  PREMIUM_ECONOMY: 1.6,
  BUSINESS: 4.5,
  FIRST: 8,
};

const AIRLINE_ALLIANCES: Record<string, string> = {
  AF: 'SkyTeam',
  BA: 'oneworld',
  LX: 'Star Alliance',
  NH: 'Star Alliance',
  SQ: 'Star Alliance',
};

const EMPTY_INVENTORY_FLIGHTS: FlightSearchResult[] = [];

function getTicketCabinClass(cabinClass: string): CabinClass {
  const normalized = cabinClass.toLowerCase().replace(/[\s_-]/g, '');
  if (normalized === 'first' || normalized === 'firstclass') return 'FIRST';
  if (normalized === 'business' || normalized === 'businessclass') return 'BUSINESS';
  if (normalized === 'premium' || normalized === 'premiumeconomy') return 'PREMIUM_ECONOMY';
  return 'ECONOMY';
}

function toFlightSearchResult(
  ticket: FlightTicketRecord,
  bookableFlight?: FlightSearchResult
): FlightsPageResult {
  const { data } = ticket;
  const ticketCabin = getTicketCabinClass(data.cabinClass);
  const economyFare = data.fare.amount / CABIN_PRICE_FACTORS[ticketCabin];
  const cabinFare = (cabin: CabinClass) =>
    Math.round(
      (ticketCabin === cabin ? data.fare.amount : economyFare * CABIN_PRICE_FACTORS[cabin]) * 100
    ) / 100;

  if (bookableFlight) {
    return {
      ...bookableFlight,
      providerSource: 'POSTGRESQL_DEMO_TICKETS',
      bookableFlight,
    };
  }

  return {
    id: -ticket.id,
    flightNumber: data.flightNumber,
    airline: {
      id: ticket.id,
      code: data.airline.code,
      name: data.airline.name,
      logoColor: '#0284C7',
      rating: '—',
      alliance: AIRLINE_ALLIANCES[data.airline.code] ?? 'Independent',
    },
    aircraft: {
      id: ticket.id,
      model: data.aircraft.model,
      registration: data.aircraft.registration,
    },
    origin: {
      id: ticket.id * 2,
      code: data.origin.code,
      name: `${data.origin.city} Airport`,
      city: data.origin.city,
      country: data.origin.country,
      timezone: 'UTC',
    },
    destination: {
      id: ticket.id * 2 + 1,
      code: data.destination.code,
      name: `${data.destination.city} Airport`,
      city: data.destination.city,
      country: data.destination.country,
      timezone: 'UTC',
    },
    departureTime: data.departureAt,
    arrivalTime: data.arrivalAt,
    durationMinutes: data.durationMinutes,
    stops: data.stops,
    stopoverAirportCode: null,
    terminal: 'Demo',
    gate: '—',
    crewLead: 'Demo',
    status: data.status,
    basePriceEconomy: cabinFare('ECONOMY'),
    basePricePremium: cabinFare('PREMIUM_ECONOMY'),
    basePriceBusiness: cabinFare('BUSINESS'),
    basePriceFirst: cabinFare('FIRST'),
    availableSeats: data.seatsAvailable,
    providerSource: 'POSTGRESQL_DEMO_TICKETS',
    demoOffer: {
      cabinClass: ticketCabin,
      fareAmount: data.fare.amount,
    },
  };
}

function getCabinPerks(cabin: CabinClass) {
  if (cabin === 'FIRST') {
    return { baggage: '2×32 kg + Carry-on', meal: 'Private Chef Tasting', wifi: 'Unlimited High-Speed Wi-Fi' };
  }
  if (cabin === 'BUSINESS') {
    return { baggage: '2×32 kg + Carry-on', meal: 'Multi-Course Dining', wifi: 'Complimentary Wi-Fi' };
  }
  if (cabin === 'PREMIUM_ECONOMY') {
    return { baggage: '2×23 kg + Carry-on', meal: 'Elevated Bistro Meal', wifi: 'Messaging + Stream Pass' };
  }
  return { baggage: '1×23 kg + 7 kg Cabin', meal: 'Hot Meal & Beverages', wifi: 'Onboard Wi-Fi Available' };
}

export function FlightsPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const search = useAppSelector((s) => s.search);
  const { user, token } = useAppSelector((s) => s.auth);
  const currency = useAppSelector((s) => s.ui.currency);
  const isDuffelSearchRequested = Boolean(search.origin && search.destination && search.departureDate);

  const [selectedReturnCandidate, setSelectedReturnCandidate] = useState<FlightSearchResult | null>(null);
  const [expandedFlightId, setExpandedFlightId] = useState<number | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [onlyAvailableSeats, setOnlyAvailableSeats] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 6;

  // Query base origin/destination/date from API, then apply multi-facet client filtering & counts seamlessly
  const { data, isLoading: isFlightsLoading, isError: isFlightsError } =
    useSearchFlightsQuery({
      origin: search.origin || undefined,
      destination: search.destination || undefined,
      date: search.departureDate || undefined,
      returnDate: search.tripType === 'ROUND_TRIP' ? search.returnDate : undefined,
      cabin: search.cabinClass,
      tripType: search.tripType,
      adults: search.adults,
      children: search.children,
      infants: search.infants,
      legs:
        search.tripType === 'MULTI_CITY'
          ? [
              {
                origin: search.origin || search.multiCityLegs[0]?.origin || '',
                destination: search.destination || search.multiCityLegs[0]?.destination || '',
                date: search.departureDate || search.multiCityLegs[0]?.date || '',
              },
              ...search.multiCityLegs.slice(1),
            ]
          : undefined,
    });

  const { data: returnData } = useSearchFlightsQuery(
    {
      origin: search.destination || undefined,
      destination: search.origin || undefined,
      date: search.returnDate || undefined,
      cabin: search.cabinClass,
      tripType: 'ONE_WAY',
      adults: search.adults,
      children: search.children,
      infants: search.infants,
      source: 'local',
    },
    { skip: search.tripType !== 'ROUND_TRIP' || isDuffelSearchRequested }
  );

  const { data: ticketData, isLoading: areTicketsLoading } = useGetFlightTicketsQuery();
  const { data: airlinesData } = useGetAirlinesQuery();
  const liveFlights: FlightsPageResult[] = data?.flights ?? EMPTY_INVENTORY_FLIGHTS;
  const demoFlights = useMemo(
    () =>
      (ticketData?.tickets ?? []).map((ticket) =>
        toFlightSearchResult(
          ticket,
          findBookableInventoryFlight(ticket.data.flightNumber, liveFlights)
        )
      ),
    [liveFlights, ticketData]
  );
  const isShowingDemoFlights =
    !isDuffelSearchRequested && (demoFlights.length > 0 || areTicketsLoading);
  const baseFlights = isDuffelSearchRequested
    ? liveFlights
    : isShowingDemoFlights
      ? demoFlights
      : liveFlights;
  const isLoading = isDuffelSearchRequested
    ? isFlightsLoading
    : baseFlights.length === 0 && (isFlightsLoading || areTicketsLoading);
  const allAirlines = isShowingDemoFlights
    ? Array.from(
        new Map<string, FlightSearchResult['airline']>(
          baseFlights.map((flight) => [flight.airline.code, flight.airline])
        ).values()
      )
    : (airlinesData?.airlines ?? []).flatMap((airline) =>
        typeof airline.code === 'string' && typeof airline.name === 'string'
          ? [
              {
                code: airline.code,
                name: airline.name,
                logoColor: typeof airline.logoColor === 'string' ? airline.logoColor : '#0284C7',
                alliance: typeof airline.alliance === 'string' ? airline.alliance : '',
              },
            ]
          : []
      );
  const travelerCount = Math.max(1, search.adults + search.children);

  // Derive unique alliances & counts dynamically
  const alliancesList = useMemo(() => {
    const set = new Set<string>();
    for (const a of allAirlines) {
      if (a.alliance) set.add(String(a.alliance));
    }
    return Array.from(set);
  }, [allAirlines]);

  // Pre-filter without stops/airlines so facet counts stay informative
  const facetCounts = useMemo(() => {
    const airlineCounts = new Map<string, number>();
    let directCount = 0;
    let connectingCount = 0;
    for (const f of baseFlights) {
      airlineCounts.set(f.airline.code, (airlineCounts.get(f.airline.code) ?? 0) + 1);
      if (f.stops === 0) directCount += 1;
      else connectingCount += 1;
    }
    return { airlineCounts, directCount, connectingCount };
  }, [baseFlights]);

  // Apply rich multi-facet filters + accurate cabin-aware sorting
  const filteredFlights = useMemo(() => {
    const q = search.flightQuery.trim().toLowerCase();

    const list = baseFlights.filter((f) => {
      if (isShowingDemoFlights) {
        if (search.origin && f.origin.code !== search.origin.toUpperCase()) return false;
        if (search.destination && f.destination.code !== search.destination.toUpperCase()) return false;
        if (search.departureDate && f.departureTime.slice(0, 10) !== search.departureDate.slice(0, 10)) {
          return false;
        }
      }

      if (search.stops === 'direct' && f.stops !== 0) return false;
      if (search.stops === 'connecting' && f.stops === 0) return false;

      if (search.airlines.length > 0 && !search.airlines.includes(f.airline.code)) return false;
      if (search.alliances.length > 0 && !search.alliances.includes(f.airline.alliance)) return false;

      if (search.departureWindows.length > 0) {
        const win = getDepartureWindow(f.departureTime);
        if (!search.departureWindows.includes(win)) return false;
      }

      if (f.durationMinutes > search.maxDurationMinutes) return false;

      const fare = getResultFare(f, search.cabinClass);
      if (fare > search.maxPrice) return false;

      if (onlyAvailableSeats && f.availableSeats < travelerCount) return false;

      if (q) {
        const haystack = [
          f.flightNumber,
          f.airline.name,
          f.airline.code,
          f.origin.code,
          f.origin.city,
          f.destination.code,
          f.destination.city,
          f.aircraft.model,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    const sorted = [...list];
    if (search.sortBy === 'cheapest') {
      sorted.sort((a, b) => getResultFare(a, search.cabinClass) - getResultFare(b, search.cabinClass));
    } else if (search.sortBy === 'fastest') {
      sorted.sort((a, b) => a.durationMinutes - b.durationMinutes);
    } else if (search.sortBy === 'earliest') {
      sorted.sort((a, b) => new Date(a.departureTime).getTime() - new Date(b.departureTime).getTime());
    } else {
      sorted.sort((a, b) => {
        const scoreA = getResultFare(a, search.cabinClass) * 0.5 + a.durationMinutes * 0.4 + a.stops * 180;
        const scoreB = getResultFare(b, search.cabinClass) * 0.5 + b.durationMinutes * 0.4 + b.stops * 180;
        return scoreA - scoreB;
      });
    }
    return sorted;
  }, [baseFlights, isShowingDemoFlights, search, onlyAvailableSeats, travelerCount]);

  // Insights derived from filtered flights
  const insights = useMemo(() => {
    if (filteredFlights.length === 0) {
      return { lowestFare: 0, lowestDuffelOffer: null, fastestMins: 0, directCount: 0 };
    }
    let cheapestFlight = filteredFlights[0];
    let fastestMins = Infinity;
    let directCount = 0;
    for (const f of filteredFlights) {
      if (getResultFare(f, search.cabinClass) < getResultFare(cheapestFlight, search.cabinClass)) {
        cheapestFlight = f;
      }
      fastestMins = Math.min(fastestMins, f.durationMinutes);
      if (f.stops === 0) directCount += 1;
    }
    return {
      lowestFare: getResultFare(cheapestFlight, search.cabinClass),
      lowestDuffelOffer: cheapestFlight.duffelOffer ?? null,
      fastestMins,
      directCount,
    };
  }, [filteredFlights, search.cabinClass]);

  const totalPages = Math.max(1, Math.ceil(filteredFlights.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedFlights = filteredFlights.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleArrayItem = <T extends string>(arr: T[], item: T): T[] =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ id: string; label: string; onRemove: () => void }> = [];
    if (search.origin) {
      chips.push({
        id: 'origin',
        label: `From: ${search.origin}`,
        onRemove: () => dispatch(setSearchParams({ origin: '' })),
      });
    }
    if (search.destination) {
      chips.push({
        id: 'destination',
        label: `To: ${search.destination}`,
        onRemove: () => dispatch(setSearchParams({ destination: '' })),
      });
    }
    if (search.departureDate) {
      chips.push({
        id: 'date',
        label: `Date: ${search.departureDate}`,
        onRemove: () => dispatch(setSearchParams({ departureDate: '' })),
      });
    }
    if (search.stops !== 'all') {
      chips.push({
        id: 'stops',
        label: search.stops === 'direct' ? 'Direct Nonstop' : 'Connecting Only',
        onRemove: () => dispatch(setSearchParams({ stops: 'all' })),
      });
    }
    for (const code of search.airlines) {
      chips.push({
        id: `al-${code}`,
        label: `Airline: ${code}`,
        onRemove: () =>
          dispatch(setSearchParams({ airlines: search.airlines.filter((c) => c !== code) })),
      });
    }
    for (const alliance of search.alliances) {
      chips.push({
        id: `all-${alliance}`,
        label: alliance,
        onRemove: () =>
          dispatch(setSearchParams({ alliances: search.alliances.filter((a) => a !== alliance) })),
      });
    }
    for (const win of search.departureWindows) {
      chips.push({
        id: `win-${win}`,
        label: `${win.charAt(0).toUpperCase() + win.slice(1)} Dep`,
        onRemove: () =>
          dispatch(
            setSearchParams({
              departureWindows: search.departureWindows.filter((w) => w !== win),
            })
          ),
      });
    }
    if (search.maxPrice < 8000) {
      chips.push({
        id: 'price',
        label: `Max ${formatMoney(search.maxPrice, currency)}`,
        onRemove: () => dispatch(setSearchParams({ maxPrice: 8000 })),
      });
    }
    if (search.maxDurationMinutes < 1440) {
      chips.push({
        id: 'duration',
        label: `Max ${Math.floor(search.maxDurationMinutes / 60)}h`,
        onRemove: () => dispatch(setSearchParams({ maxDurationMinutes: 1440 })),
      });
    }
    if (search.flightQuery.trim()) {
      chips.push({
        id: 'query',
        label: `"${search.flightQuery.trim()}"`,
        onRemove: () => dispatch(setSearchParams({ flightQuery: '' })),
      });
    }
    return chips;
  }, [search, currency, dispatch]);

  const handleSelectFlight = (flight: FlightsPageResult, overrideCabin?: CabinClass) => {
    if (flight.providerSource === 'DUFFEL_LIVE') {
      toast.info('Duffel live offers are search-only and cannot be booked through this checkout.');
      return;
    }
    const bookableFlight =
      flight.providerSource === 'POSTGRESQL_DEMO_TICKETS' ? flight.bookableFlight : flight;
    if (!bookableFlight) {
      toast.info('This sample ticket is not linked to a bookable flight schedule.');
      return;
    }
    const chosenCabin = overrideCabin ?? search.cabinClass;
    dispatch(
      startBookingFlow({
        outboundFlight: bookableFlight,
        returnFlight: search.tripType === 'ROUND_TRIP' ? selectedReturnCandidate : null,
        cabinClass: chosenCabin,
        tripType: search.tripType,
        adults: search.adults,
        children: search.children,
        infants: search.infants,
        contactEmail: user?.email || '',
      })
    );
    navigate('/booking');
  };

  const handleJoinWaitlist = async (flightId: number, flightNumber: string) => {
    if (!token) {
      toast.info('Please sign in to join a flight waitlist');
      navigate('/login');
      return;
    }
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          flightId,
          cabinClass: search.cabinClass,
          passengerCount: travelerCount,
        }),
      });
      if (!res.ok) throw new Error('Failed to join waitlist');
      toast.success(`Added to priority waitlist for ${flightNumber}`);
    } catch {
      toast.error('Could not join waitlist');
    }
  };

  const formatDuration = (mins: number) => `${Math.floor(mins / 60)}h ${mins % 60}m`;

  const renderFiltersContent = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-3">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <Filter className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <span>Refine Flights</span>
          {activeFilterChips.length > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-sky-600 px-1.5 text-[10px] font-bold text-white tabular-nums">
              {activeFilterChips.length}
            </span>
          )}
        </span>
        <button
          type="button"
          data-sound="toggle"
          onClick={() => {
            dispatch(resetAllFilters());
            setPage(1);
          }}
          className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
        >
          <RotateCcw className="h-3 w-3" /> Reset
        </button>
      </div>

      {/* Quick Keyword Search */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Flight, City, or Aircraft
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="search"
            value={search.flightQuery}
            onChange={(e) => {
              dispatch(setSearchParams({ flightQuery: e.target.value }));
              setPage(1);
            }}
            placeholder="e.g. AN 101, A350, Tokyo..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>

      {/* Cabin Class Selector */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Cabin Class</div>
        <div className="grid grid-cols-2 gap-1.5">
          {CABIN_OPTIONS.map((cab) => {
            const active = search.cabinClass === cab.id;
            return (
              <button
                key={cab.id}
                type="button"
                data-sound="toggle"
                onClick={() => {
                  dispatch(setSearchParams({ cabinClass: cab.id }));
                  setPage(1);
                }}
                className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-all ${
                  active
                    ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700 font-semibold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {cab.short}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stops with Live Counts */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Stops</div>
        <div className="flex flex-col gap-1.5">
          {(
            [
              { id: 'all', label: 'All Flights', count: baseFlights.length },
              { id: 'direct', label: 'Direct Nonstop', count: facetCounts.directCount },
              { id: 'connecting', label: '1+ Stops', count: facetCounts.connectingCount },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-sound="toggle"
              onClick={() => {
                dispatch(setSearchParams({ stops: opt.id }));
                setPage(1);
              }}
              className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                search.stops === opt.id
                  ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span>{opt.label}</span>
              <span className="font-mono text-[11px] opacity-75 tabular-nums">{opt.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Departure Time Windows */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Departure Time</div>
        <div className="grid grid-cols-2 gap-1.5">
          {TIME_WINDOWS.map((win) => {
            const Icon = win.icon;
            const active = search.departureWindows.includes(win.id);
            return (
              <button
                key={win.id}
                type="button"
                data-sound="toggle"
                onClick={() => {
                  dispatch(
                    setSearchParams({
                      departureWindows: toggleArrayItem(search.departureWindows, win.id),
                    })
                  );
                  setPage(1);
                }}
                className={`flex flex-col items-start gap-0.5 rounded-lg border p-2 text-left transition-all ${
                  active
                    ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <Icon className="h-3.5 w-3.5" />
                  <span>{win.label}</span>
                </span>
                <span className="font-mono text-[10px] opacity-75">{win.range}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Max Fare Slider + Budget Presets */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
          <span>Max Cabin Fare</span>
          <span className="font-mono text-sky-600 dark:text-sky-400 tabular-nums">
            {formatMoney(search.maxPrice, currency)}
          </span>
        </div>
        <input
          type="range"
          min={300}
          max={8000}
          step={100}
          value={search.maxPrice}
          onChange={(e) => {
            dispatch(setSearchParams({ maxPrice: Number(e.target.value) }));
            setPage(1);
          }}
          className="w-full accent-sky-600"
        />
        <div className="flex items-center gap-1.5">
          {[800, 2000, 8000].map((cap) => (
            <button
              key={cap}
              type="button"
              data-sound="toggle"
              onClick={() => {
                dispatch(setSearchParams({ maxPrice: cap }));
                setPage(1);
              }}
              className={`flex-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                search.maxPrice === cap
                  ? 'border-sky-400 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {cap === 8000 ? 'Any' : `≤ ${formatMoney(cap, currency)}`}
            </button>
          ))}
        </div>
      </div>

      {/* Max Flight Duration */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
          <span>Max Flight Duration</span>
          <span className="font-mono text-sky-600 dark:text-sky-400 tabular-nums">
            {Math.floor(search.maxDurationMinutes / 60)}h
          </span>
        </div>
        <input
          type="range"
          min={180}
          max={1440}
          step={60}
          value={search.maxDurationMinutes}
          onChange={(e) => {
            dispatch(setSearchParams({ maxDurationMinutes: Number(e.target.value) }));
            setPage(1);
          }}
          className="w-full accent-sky-600"
        />
      </div>

      {/* Partner Airlines Multi-Select */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
          <span>Airlines</span>
          {search.airlines.length > 0 && (
            <button
              type="button"
              data-sound="toggle"
              onClick={() => dispatch(setSearchParams({ airlines: [], airline: '' }))}
              className="text-[11px] font-medium text-sky-600 hover:underline"
            >
              Clear
            </button>
          )}
        </div>
        <div className="space-y-1 max-h-48 overflow-y-auto pr-1 sidebar-scroll" data-overflow="true">
          {allAirlines.map((a) => {
            const checked = search.airlines.includes(a.code);
            const count = facetCounts.airlineCounts.get(a.code) ?? 0;
            return (
              <button
                key={a.code}
                type="button"
                data-sound="toggle"
                onClick={() => {
                  dispatch(setSearchParams({ airlines: toggleArrayItem(search.airlines, a.code) }));
                  setPage(1);
                }}
                className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-colors ${
                  checked
                    ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      checked
                        ? 'bg-sky-600 border-sky-600 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: a.logoColor || '#0284C7' }}
                  />
                  <span className="truncate">{a.name}</span>
                </span>
                <span className="font-mono text-[11px] opacity-70 ml-2 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Alliances */}
      {alliancesList.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Alliance</div>
          <div className="flex flex-wrap gap-1.5">
            {alliancesList.map((al) => {
              const active = search.alliances.includes(al);
              return (
                <button
                  key={al}
                  type="button"
                  data-sound="toggle"
                  onClick={() => {
                    dispatch(setSearchParams({ alliances: toggleArrayItem(search.alliances, al) }));
                    setPage(1);
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {al}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Seat Availability Check */}
      <button
        type="button"
        data-sound="toggle"
        role="switch"
        aria-checked={onlyAvailableSeats}
        onClick={() => setOnlyAvailableSeats((v) => !v)}
        className="w-full flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70"
      >
        <span>Fits {travelerCount} traveler(s)</span>
        <span
          className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
            onlyAvailableSeats ? 'bg-sky-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
          }`}
        >
          <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
        </span>
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Executive Route Header Band */}
      <section className="border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-b from-white to-slate-50 dark:from-slate-900 dark:to-slate-950">
        <div className="mx-auto max-w-7xl px-4 py-6 space-y-6 sm:px-6 sm:py-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 mb-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {isDuffelSearchRequested
                    ? 'Duffel Live Flight Search'
                    : isShowingDemoFlights
                      ? 'PostgreSQL Demo Flight Inventory'
                      : 'PostgreSQL Flight Schedules'}
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                {search.origin && search.destination
                  ? `Flights from ${search.origin} to ${search.destination}`
                  : 'Explore Global Flights & Instant Seat Fares'}
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {isDuffelSearchRequested
                  ? 'Compare current offers from Duffel. Prices cover the complete itinerary and traveler group; live offers are not bookable in this search-only integration.'
                  : isShowingDemoFlights
                    ? 'Explore sample routes and fares from the saved flight-ticket data using the existing search and filters.'
                    : 'Explore scheduled routes from the PostgreSQL flight inventory.'}
              </p>
            </div>

            {/* Quick Corridor Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {POPULAR_CORRIDORS.map((c) => {
                const active = search.origin === c.origin && search.destination === c.destination;
                return (
                  <button
                    key={c.label}
                    type="button"
                    data-sound="toggle"
                    onClick={() => {
                      dispatch(
                        setSearchParams({
                          origin: c.origin,
                          destination: c.destination,
                          departureDate: '',
                        })
                      );
                      setPage(1);
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all ${
                      active
                        ? 'bg-slate-900 dark:bg-sky-500 border-slate-900 dark:border-sky-500 text-white dark:text-slate-950 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-sky-400'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          <FlightSearchWidget compact onSearchSubmit={() => setPage(1)} />
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-6 space-y-6 sm:px-6 sm:py-8">
        {/* Summary Insights Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Matching Flights</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
              {isLoading ? '—' : filteredFlights.length}
            </div>
          </div>

          <button
            type="button"
            data-sound="toggle"
            onClick={() => dispatch(setSearchParams({ sortBy: 'cheapest' }))}
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-400 transition-colors"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isDuffelSearchRequested
                ? 'Lowest itinerary total'
                : `Lowest ${search.cabinClass.replace('_', ' ')}`}
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {filteredFlights.length
                ? insights.lowestDuffelOffer
                  ? formatProviderMoney(
                      insights.lowestDuffelOffer.totalAmount,
                      insights.lowestDuffelOffer.currency
                    )
                  : formatMoney(insights.lowestFare, currency)
                : '—'}
            </div>
          </button>

          <button
            type="button"
            data-sound="toggle"
            onClick={() => dispatch(setSearchParams({ sortBy: 'fastest' }))}
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-400 transition-colors"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">Shortest Flight Time</div>
            <div className="mt-1 font-mono text-xl font-bold text-sky-600 dark:text-sky-400 tabular-nums">
              {filteredFlights.length ? formatDuration(insights.fastestMins) : '—'}
            </div>
          </button>

          <button
            type="button"
            data-sound="toggle"
            onClick={() => {
              dispatch(setSearchParams({ stops: search.stops === 'direct' ? 'all' : 'direct' }));
              setPage(1);
            }}
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-400 transition-colors"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">Direct Nonstop Options</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
              {filteredFlights.length ? insights.directCount : '0'}
            </div>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Desktop Sticky Filters Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 sticky top-24 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
            {renderFiltersContent()}
          </aside>

          {/* Main Results Column */}
          <div className="lg:col-span-9 space-y-4">
            {/* Mobile Filter Trigger + Sort Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 shadow-sm">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  data-sound="toggle"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="lg:hidden inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-sky-600" />
                  <span>Filters</span>
                  {activeFilterChips.length > 0 && (
                    <span className="rounded-full bg-sky-600 px-1.5 text-[10px] text-white">
                      {activeFilterChips.length}
                    </span>
                  )}
                </button>

                <div className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  {isLoading
                    ? <LoadingIndicator size="small" className="h-6" />
                    : `Showing ${pagedFlights.length} of ${filteredFlights.length} matching ${
                        isDuffelSearchRequested ? 'offers' : 'flights'
                      }`}
                </div>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-x-auto">
                {(
                  [
                    { id: 'recommended', label: 'Recommended' },
                    { id: 'cheapest', label: 'Cheapest' },
                    { id: 'fastest', label: 'Fastest' },
                    { id: 'earliest', label: 'Earliest' },
                  ] as Array<{ id: FlightSortBy; label: string }>
                ).map((s) => {
                  const active = search.sortBy === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      data-sound="toggle"
                      onClick={() => dispatch(setSearchParams({ sortBy: s.id }))}
                      className={`relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'text-slate-900 dark:text-white font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="flight-sort-indicator"
                          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-white dark:bg-slate-950 shadow-sm"
                        />
                      )}
                      <span className="relative z-10">{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Filter Tags Bar */}
            {activeFilterChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {activeFilterChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    data-sound="toggle"
                    onClick={() => {
                      chip.onRemove();
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 dark:border-sky-800/80 bg-sky-50/80 dark:bg-sky-950/50 px-2.5 py-1 text-xs font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors"
                  >
                    <span>{chip.label}</span>
                    <X className="h-3 w-3" />
                  </button>
                ))}
                <button
                  type="button"
                  data-sound="toggle"
                  onClick={() => {
                    dispatch(resetAllFilters());
                    setPage(1);
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white px-2 py-1"
                >
                  Clear all
                </button>
              </div>
            )}

            {isDuffelSearchRequested && (
              <div className="rounded-xl border border-sky-200 dark:border-sky-900 bg-sky-50/70 dark:bg-sky-950/30 p-4 text-xs text-slate-700 dark:text-slate-200">
                Live fares are provided by Duffel. They are for search and comparison only; booking these offers is not enabled.
              </div>
            )}

            {/* Round-Trip Return Sector Picker */}
            {search.tripType === 'ROUND_TRIP' &&
              !isDuffelSearchRequested &&
              (returnData?.flights?.length ?? 0) > 0 && (
              <div className="rounded-xl border border-sky-200 dark:border-sky-900 bg-sky-50/70 dark:bg-sky-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-700 dark:text-slate-200">
                  <span className="font-semibold">Round-Trip Return Sector:</span>{' '}
                  {selectedReturnCandidate
                    ? `${selectedReturnCandidate.flightNumber} (${selectedReturnCandidate.origin.code} → ${selectedReturnCandidate.destination.code})`
                    : 'Choose an optional return sector before checkout'}
                </div>
                <select
                  value={selectedReturnCandidate?.id || ''}
                  onChange={(e) => {
                    const found = returnData?.flights.find((rf) => rf.id === Number(e.target.value)) ?? null;
                    setSelectedReturnCandidate(found);
                  }}
                  className="rounded-lg border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100"
                >
                  <option value="">Select return flight</option>
                  {(returnData?.flights ?? []).map((rf) => (
                    <option key={rf.id} value={rf.id}>
                      {rf.flightNumber} · {new Date(rf.departureTime).toISOString().slice(0, 10)} ·{' '}
                      {formatMoney(getCabinFare(rf, search.cabinClass), currency)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Results List */}
            {isLoading ? (
              <LoadingIndicator
                size="large"
                className="min-h-[24rem] rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              />
            ) : pagedFlights.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400">
                  <Plane className="h-6 w-6" />
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {isDuffelSearchRequested && isFlightsError
                    ? 'Live flight search is unavailable'
                    : isDuffelSearchRequested
                      ? 'No live offers match this search'
                      : 'No scheduled flights match all active filters'}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                  {isDuffelSearchRequested && isFlightsError
                    ? 'Duffel could not complete this search. Check the server-side Duffel settings and try again.'
                    : isDuffelSearchRequested
                      ? 'Try another route, travel date, or cabin class to find available Duffel offers.'
                      : 'Relax your fare ceiling, departure window, or airline selection to view available global corridors.'}
                </p>
                <button
                  type="button"
                  data-sound="toggle"
                  onClick={() => {
                    dispatch(resetAllFilters());
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset All Filters
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {pagedFlights.map((flight) => {
                  const cardCabin = flight.demoOffer?.cabinClass ?? search.cabinClass;
                  const fare = getResultFare(flight, search.cabinClass);
                  const totalTravelersFare = fare * travelerCount;
                  const isDuffelOffer = Boolean(flight.duffelOffer);
                  const isUnbookableDemo =
                    flight.providerSource === 'POSTGRESQL_DEMO_TICKETS' &&
                    !flight.bookableFlight;
                  const fareDisplay = flight.duffelOffer
                    ? formatProviderMoney(
                        flight.duffelOffer.totalAmount,
                        flight.duffelOffer.currency
                      )
                    : formatMoney(fare, currency);
                  const duffelFareLabel =
                    search.tripType === 'ROUND_TRIP'
                      ? 'Round-trip total'
                      : search.tripType === 'MULTI_CITY'
                        ? 'Multi-city total'
                        : 'Total fare';
                  const depMoment = getFlightMoment(
                    flight.departureTime,
                    flight.providerSource,
                    flight.origin.timezone
                  );
                  const arrMoment = getFlightMoment(
                    flight.arrivalTime,
                    flight.providerSource,
                    flight.destination.timezone
                  );
                  const isExpanded = expandedFlightId === flight.id;
                  const perks = getCabinPerks(cardCabin);

                  const statusStyle =
                    flight.status === 'DELAYED'
                      ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                      : flight.status === 'BOARDING'
                        ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800'
                        : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';

                  return (
                    <motion.div
                      layout
                      key={flight.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden hover:border-sky-300 dark:hover:border-sky-700 hover:shadow-md transition-all"
                    >
                      <div className="p-5 sm:p-6">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                          {/* Airline Emblem & Flight Info */}
                          <div className="flex items-start gap-3.5 min-w-[210px]">
                            <div
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-mono font-bold text-white shadow-sm"
                              style={{ backgroundColor: flight.airline.logoColor || '#0284C7' }}
                            >
                              {flight.airline.code}
                            </div>
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold text-sm text-slate-900 dark:text-white">
                                  {flight.airline.name}
                                </span>
                                {!isDuffelOffer && (
                                  <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-amber-500">
                                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                    {flight.airline.rating}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
                                  {flight.flightNumber}
                                </span>
                                <span>·</span>
                                <span className="truncate">{flight.aircraft.model}</span>
                              </div>
                              <div className="flex items-center gap-2 pt-0.5">
                                <span
                                  className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusStyle}`}
                                >
                                  {flight.status}
                                </span>
                                {flight.providerSource === 'POSTGRESQL_DEMO_TICKETS' && (
                                  <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                    {isUnbookableDemo ? 'Demo only' : 'Demo'}
                                  </span>
                                )}
                                {isDuffelOffer ? (
                                  <span className="inline-flex items-center rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                                    Duffel Live
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {flight.terminal} · Gate {flight.gate}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Flight Timeline */}
                          <div className="flex-1 flex items-center justify-between gap-4">
                            <div>
                              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                                {depMoment.time}
                              </div>
                              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                {flight.origin.code} · {flight.origin.city}
                              </div>
                              <div className="text-[11px] text-slate-400 tabular-nums">
                                {depMoment.date}
                              </div>
                            </div>

                            <div className="flex-1 max-w-[190px] text-center space-y-1.5">
                              <div className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                                <Clock className="h-3 w-3" /> {formatDuration(flight.durationMinutes)}
                              </div>
                              <div className="relative flex items-center">
                                <span className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                                <div className="flex-1 border-t border-dashed border-slate-300 dark:border-slate-700 mx-1" />
                                <Plane className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                                <div className="flex-1 border-t border-dashed border-slate-300 dark:border-slate-700 mx-1" />
                                <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                              </div>
                              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                {flight.stops === 0
                                  ? 'Direct Nonstop'
                                  : flight.stopoverAirportCode
                                    ? `${flight.stops} Stop · ${flight.stopoverAirportCode}`
                                    : `${flight.stops} Stop${flight.stops > 1 ? 's' : ''}`}
                              </div>
                            </div>

                            <div className="text-right">
                              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                                {arrMoment.time}
                              </div>
                              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                {flight.destination.code} · {flight.destination.city}
                              </div>
                              <div className="text-[11px] text-slate-400 tabular-nums">
                                {arrMoment.date}
                              </div>
                            </div>
                          </div>

                          {/* Price & Select Action */}
                          <div className="flex md:flex-col items-center md:items-end justify-between gap-2.5 border-t md:border-t-0 md:border-l border-slate-100 dark:border-slate-800 pt-4 md:pt-0 md:pl-6 min-w-[180px]">
                            <div className="md:text-right">
                              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                {isDuffelOffer
                                  ? `${duffelFareLabel} · ${flight.duffelOffer?.passengerCount} traveler(s)`
                                  : `${cardCabin.replace('_', ' ')} · per guest`}
                              </div>
                              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                                {fareDisplay}
                              </div>
                              {!isDuffelOffer && travelerCount > 1 && (
                                <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                                  Total ({travelerCount}): {formatMoney(totalTravelersFare, currency)}
                                </div>
                              )}
                              <div
                                className={`text-[11px] font-medium mt-0.5 ${
                                  !isDuffelOffer && flight.availableSeats <= 8
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {isDuffelOffer
                                  ? 'Available for this passenger group'
                                  : `${flight.availableSeats} seats available`}
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {!isDuffelOffer &&
                                flight.availableSeats < 10 &&
                                flight.providerSource !== 'POSTGRESQL_DEMO_TICKETS' && (
                                <button
                                  type="button"
                                  onClick={() => handleJoinWaitlist(flight.id, flight.flightNumber)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-800 px-2.5 py-2 text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                >
                                  <ShieldAlert className="h-3.5 w-3.5" /> Waitlist
                                </button>
                              )}
                              <button
                                type="button"
                                data-sound="route"
                                onClick={() => handleSelectFlight(flight)}
                                disabled={isDuffelOffer || isUnbookableDemo}
                                title={
                                  isDuffelOffer
                                    ? 'Duffel offers are search-only'
                                    : isUnbookableDemo
                                      ? 'This sample ticket is not linked to a bookable flight'
                                      : undefined
                                }
                                className={`inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 hover:bg-slate-800 dark:hover:bg-sky-400 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 transition-colors whitespace-nowrap shrink-0 ${
                                  isDuffelOffer || isUnbookableDemo ? 'cursor-not-allowed opacity-60' : ''
                                }`}
                              >
                                <span>
                                  {isDuffelOffer
                                    ? 'Search only'
                                    : isUnbookableDemo
                                      ? 'Demo only'
                                      : 'Select Flight'}
                                </span>
                                {!isDuffelOffer && !isUnbookableDemo && <ArrowRight className="h-3.5 w-3.5" />}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Expandable Details Bar */}
                        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                          <div className="flex flex-wrap items-center gap-4">
                            {isDuffelOffer ? (
                              <span>Live provider offer; baggage and fare rules are not included in this search-only view.</span>
                            ) : (
                              <>
                                <span className="inline-flex items-center gap-1">
                                  <Luggage className="h-3.5 w-3.5 text-sky-500" /> {perks.baggage}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Utensils className="h-3.5 w-3.5 text-sky-500" /> {perks.meal}
                                </span>
                                <span className="hidden sm:inline-flex items-center gap-1">
                                  <Wifi className="h-3.5 w-3.5 text-sky-500" /> {perks.wifi}
                                </span>
                              </>
                            )}
                          </div>
                          {!isDuffelOffer && (
                            <button
                              type="button"
                              data-sound="toggle"
                              aria-expanded={isExpanded}
                              onClick={() => setExpandedFlightId(isExpanded ? null : flight.id)}
                              className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                            >
                              <span>{isExpanded ? 'Hide Cabin & Aircraft Details' : 'Cabin Fares & Aircraft Details'}</span>
                              <ChevronDown
                                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Expanded Drawer: Aircraft Details & All-Cabin Instant Selector */}
                      <AnimatePresence initial={false}>
                        {isExpanded && !isDuffelOffer && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60"
                          >
                            <div className="p-5 sm:p-6 space-y-4">
                              <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-300">
                                <div>
                                  Aircraft: <span className="font-semibold">{flight.aircraft.model}</span> ({flight.aircraft.registration})
                                </div>
                                <div>
                                  Alliance: <span className="font-semibold">{flight.airline.alliance}</span>
                                </div>
                                <div>
                                  Command: <span className="font-semibold">{flight.crewLead}</span>
                                </div>
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                {CABIN_OPTIONS.map((cab) => {
                                  const cabFare = getCabinFare(flight, cab.id);
                                  const isSelectedCab = search.cabinClass === cab.id;
                                  return (
                                    <button
                                      key={cab.id}
                                      type="button"
                                      data-sound="route"
                                      onClick={() => handleSelectFlight(flight, cab.id)}
                                      disabled={isUnbookableDemo}
                                      title={
                                        isUnbookableDemo
                                          ? 'This sample ticket is not linked to a bookable flight'
                                          : undefined
                                      }
                                      className={`text-left rounded-xl border p-3 transition-all hover:border-sky-500 ${
                                        isUnbookableDemo
                                          ? 'cursor-not-allowed opacity-60 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70'
                                          : isSelectedCab
                                          ? 'border-sky-500 bg-white dark:bg-slate-900 ring-1 ring-sky-500/30'
                                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70'
                                      }`}
                                    >
                                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                        {cab.label}
                                      </div>
                                      <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                                        {formatMoney(cabFare, currency)}
                                      </div>
                                      <div className="mt-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                                        Book {cab.short} →
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })}

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium disabled:opacity-40 hover:border-sky-400"
                    >
                      Previous
                    </button>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      Page {safePage} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium disabled:opacity-40 hover:border-sky-400"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Slide-Over Filter Drawer */}
      <AnimatePresence>
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileFiltersOpen(false)}
              className="fixed inset-0 bg-slate-950/60"
            />
            <motion.div
              initial={{ x: 320 }}
              animate={{ x: 0 }}
              exit={{ x: 320 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative z-10 w-80 max-w-full h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col"
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
                <span className="font-display font-bold text-slate-900 dark:text-white">Flight Filters</span>
                <button
                  type="button"
                  data-sound="toggle"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 sidebar-scroll" data-overflow="true">
                {renderFiltersContent()}
              </div>
              <div className="border-t border-slate-200 dark:border-slate-800 p-4">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="w-full rounded-lg bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-500"
                >
                  Show {filteredFlights.length} Flight(s)
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
