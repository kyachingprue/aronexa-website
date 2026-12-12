import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpDown,
  Award,
  Check,
  Compass,
  Globe2,
  Luggage,
  Plane,
  Scale,
  Search,
  ShieldCheck,
  Star,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { setSearchParams } from '../store/slices/searchSlice.ts';
import {
  useGetAircraftQuery,
  useGetAirlinesQuery,
  useGetReviewsQuery,
  useSearchFlightsQuery,
} from '../store/services/api.ts';
import { formatMoney, type CabinClass } from '../lib/business-logic.ts';
import { soundSystem } from '../lib/sound-system.ts';

type AllianceFilter = 'ALL' | 'Star Alliance' | 'AeroNexa Alliance' | 'SkyTeam' | 'oneworld';
type AirlineSort = 'rating' | 'routes' | 'fare' | 'alpha';

interface CarrierProfileMeta {
  hubCode: string;
  hubCity: string;
  founded: number;
  onTimePct: string;
  baggageEconomy: string;
  baggageBusiness: string;
  loungeNetwork: string;
  loyaltyProgram: string;
  fleetHighlight: string;
  summary: string;
  cabinHighlights: string[];
}

const CARRIER_METADATA: Record<string, CarrierProfileMeta> = {
  AN: {
    hubCode: 'SIN',
    hubCity: 'Singapore Changi',
    founded: 2018,
    onTimePct: '94.8%',
    baggageEconomy: '1×23 kg + 7 kg Cabin',
    baggageBusiness: '2×32 kg + Priority',
    loungeNetwork: 'AeroNexa Sky Atelier Lounges (Global)',
    loyaltyProgram: 'AeroNexa Horizon Miles',
    fleetHighlight: 'Airbus A350-900 & Boeing 787-9 Dreamliner',
    summary:
      'Flagship digital-native international carrier operating synchronized long-haul banks between Asia-Pacific, Europe, and North America.',
    cabinHighlights: [
      'Direct aisle access in all 1-2-1 Business Suites',
      '10-minute atomic seat reservation guarantee',
      'High-speed Ka-band satellite Wi-Fi across all widebodies',
    ],
  },
  SQ: {
    hubCode: 'SIN',
    hubCity: 'Singapore Changi',
    founded: 1947,
    onTimePct: '95.2%',
    baggageEconomy: '1×25 kg + 7 kg Cabin',
    baggageBusiness: '2×32 kg + SilverKris',
    loungeNetwork: 'SilverKris & KrisFlyer Gold Lounges',
    loyaltyProgram: 'KrisFlyer',
    fleetHighlight: 'Airbus A380-800 & Airbus A350-900',
    summary:
      'Premier Asia-Pacific Star Alliance carrier renowned for double-deck A380 long-haul service, bespoke dining, and seamless Changi transfers.',
    cabinHighlights: [
      'Book the Cook curated pre-flight dining menu',
      'Full-flat leather Business beds with privacy dividers',
      'Complimentary unlimited Wi-Fi for KrisFlyer members',
    ],
  },
  NH: {
    hubCode: 'HND',
    hubCity: 'Tokyo Haneda',
    founded: 1952,
    onTimePct: '96.1%',
    baggageEconomy: '2×23 kg + 10 kg Cabin',
    baggageBusiness: '2×32 kg + ANA Suite',
    loungeNetwork: 'ANA Suite & Star Alliance Gold Lounges',
    loyaltyProgram: 'ANA Mileage Club',
    fleetHighlight: 'Boeing 777-300ER',
    summary:
      'Japan’s flagship Star Alliance operator delivering industry-leading Haneda schedule reliability and Japanese omotenashi cabin hospitality.',
    cabinHighlights: [
      'Sliding-door THE Room Business Suite architecture',
      'Seasonal Washoku and international sommelier pairings',
      'Dual-baggage checked allowance even in Economy',
    ],
  },
  LX: {
    hubCode: 'ZRH',
    hubCity: 'Zurich Airport',
    founded: 2002,
    onTimePct: '94.3%',
    baggageEconomy: '1×23 kg + 8 kg Cabin',
    baggageBusiness: '2×32 kg + Alpine Lounge',
    loungeNetwork: 'SWISS Senator & Alpine Lounges (ZRH Dock E)',
    loyaltyProgram: 'Miles & More',
    fleetHighlight: 'Boeing 777-300ER',
    summary:
      'Switzerland’s national Star Alliance carrier connecting Zurich and European financial centers with long-haul transoceanic routes.',
    cabinHighlights: [
      'Air-cushion adjustable firmness seating in Business',
      'Swiss artisanal chocolates and Mövenpick service',
      '10-minute underground rail transfer directly below ZRH',
    ],
  },
  AF: {
    hubCode: 'CDG',
    hubCity: 'Paris Charles de Gaulle',
    founded: 1933,
    onTimePct: '91.9%',
    baggageEconomy: '1×23 kg + 12 kg Cabin',
    baggageBusiness: '2×32 kg + SkyPriority',
    loungeNetwork: 'Air France Salon Étoile · CDG Terminal 2E',
    loyaltyProgram: 'Flying Blue',
    fleetHighlight: 'Airbus A350-900',
    summary:
      'Founding SkyTeam global carrier linking Paris CDG and integrated French TGV rail stations to North America and Asia.',
    cabinHighlights: [
      'French Michelin-chef curated Business dining menus',
      'Air + Rail unified electronic ticketing through CDG',
      'Clarins wellness spa treatments inside CDG Salon',
    ],
  },
  BA: {
    hubCode: 'LHR',
    hubCity: 'London Heathrow',
    founded: 1974,
    onTimePct: '92.4%',
    baggageEconomy: '1×23 kg + 23 kg Cabin Bag',
    baggageBusiness: '2×32 kg + Concorde Room',
    loungeNetwork: 'Galleries Club & Concorde Room · LHR Terminal 5',
    loyaltyProgram: 'British Airways Executive Club',
    fleetHighlight: 'Boeing 777-300ER & Airbus A350',
    summary:
      'oneworld transatlantic anchor operating high-frequency London Heathrow Terminal 5 corridors between the UK and New York.',
    cabinHighlights: [
      'Club Suite with sliding privacy doors and 4K IFE',
      'Dedicated Terminal 5 First Wing fast-track security',
      'Generous 23 kg carry-on allowance across cabins',
    ],
  },
};

const CABIN_EXPERIENCE_CARDS: Array<{
  cabin: CabinClass;
  title: string;
  seatLayout: string;
  pitch: string;
  recline: string;
  baggage: string;
  image: string;
  summary: string;
}> = [
  {
    cabin: 'FIRST',
    title: 'First Class Suites',
    seatLayout: '1-2-1 Enclosed Private Suites (8 Seats)',
    pitch: '82" Suite Pitch · 32" Wide',
    recline: '180° Full-Flat Bed + Turn-Down',
    baggage: '2×32 kg + Chauffeur & Flagship Lounge',
    image: '/images/cabin_first_suite_1796530857276.jpg',
    summary:
      'Enclosed acoustic privacy suites with artisanal dining on demand, cashmere bedding, and dedicated fast-track terminal concierge.',
  },
  {
    cabin: 'BUSINESS',
    title: 'Business Class Studio',
    seatLayout: '1-2-1 Direct Aisle Access (16 Seats)',
    pitch: '78" Lie-Flat Bed · 22" Wide',
    recline: '180° Lie-Flat Position',
    baggage: '2×32 kg + Priority Lounge Access',
    image: '/images/cabin_business_class_1796527679481.jpg',
    summary:
      'Every guest enjoys direct aisle access, dual USB-C/AC power, multi-course plated service, and complimentary satellite Wi-Fi.',
  },
  {
    cabin: 'PREMIUM_ECONOMY',
    title: 'Premium Economy',
    seatLayout: '2-3-2 Dedicated Cabin (28 Seats)',
    pitch: '38" Legroom · 19.5" Wide',
    recline: '8" Deep Cradle + Calf Rest',
    baggage: '2×23 kg + Priority Boarding',
    image: '/images/cabin_premium_eco_1796530857784.jpg',
    summary:
      'Quiet forward cabin separation with elevated leather headrests, legrests, bistro porcelain dining, and double checked baggage.',
  },
  {
    cabin: 'ECONOMY',
    title: 'Main Cabin & Widebody Craft',
    seatLayout: '3-3 Ergonomic Main Cabin (72 Seats)',
    pitch: '32" Legroom · Articulating Headrest',
    recline: '6" Recline + 13.3" 4K Screen',
    baggage: '1×23 kg + 7 kg Cabin Included',
    image: '/images/widebody_wing_horizon_1796530857906.jpg',
    summary:
      'Pressurized carbon-composite widebodies engineered for lower cabin altitude, quieter acoustics, and complimentary hot meals.',
  },
];

const ALLIANCE_TABS: AllianceFilter[] = [
  'ALL',
  'Star Alliance',
  'AeroNexa Alliance',
  'SkyTeam',
  'oneworld',
];

function formatMinutes(mins: number): string {
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export function AirlinesPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const currency = useAppSelector((s) => s.ui.currency);

  const { data: airlineData, isLoading: loadingAirlines } = useGetAirlinesQuery();
  const { data: aircraftData } = useGetAircraftQuery();
  const { data: flightData } = useSearchFlightsQuery({});
  const { data: reviewData } = useGetReviewsQuery();

  const [allianceFilter, setAllianceFilter] = useState<AllianceFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<AirlineSort>('rating');
  const [spotlightCode, setSpotlightCode] = useState<string>('AN');
  const [dossierCode, setDossierCode] = useState<string | null>(null);
  const [compareCodes, setCompareCodes] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [activeCabinIdx, setActiveCabinIdx] = useState(0);
  const [reviewCarrierFilter, setReviewCarrierFilter] = useState<string>('ALL');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const airlines = useMemo(() => airlineData?.airlines ?? [], [airlineData]);
  const fleet = useMemo(() => aircraftData?.aircraft ?? [], [aircraftData]);
  const flights = useMemo(() => flightData?.flights ?? [], [flightData]);
  const reviews = useMemo(() => reviewData?.reviews ?? [], [reviewData]);

  // Enrich each airline with live PostgreSQL fleet, flight routes, pricing, and reviews
  const enrichedAirlines = useMemo(() => {
    return airlines.map((al) => {
      const code = String(al.code);
      const profile = CARRIER_METADATA[code] ?? {
        hubCode: 'SIN',
        hubCity: String(al.country),
        founded: 2000,
        onTimePct: '93.5%',
        baggageEconomy: '1×23 kg + 7 kg Cabin',
        baggageBusiness: '2×32 kg + Lounge',
        loungeNetwork: `${al.name} Partner Lounges`,
        loyaltyProgram: `${al.name} Rewards`,
        fleetHighlight: 'Modern Widebody Fleet',
        summary: `Full-service international partner operating across the AeroNexa route network.`,
        cabinHighlights: ['Real-time seat map selection', 'Digital boarding pass issuance'],
      };

      const carrierFlights = flights.filter((f) => f.airline.code === code);
      const carrierFleet = fleet.filter((a) => a.airlineId === al.id);
      const carrierReviews = reviews.filter((r) => String(r.airlineCode) === code);

      const destinationsServed = Array.from(
        new Set(
          carrierFlights.flatMap((f) => [f.origin.code, f.destination.code])
        )
      );

      const lowestEconomyUsd =
        carrierFlights.length > 0
          ? Math.min(...carrierFlights.map((f) => f.basePriceEconomy))
          : null;
      const lowestBusinessUsd =
        carrierFlights.length > 0
          ? Math.min(...carrierFlights.map((f) => f.basePriceBusiness))
          : null;

      return {
        id: Number(al.id),
        code,
        name: String(al.name),
        country: String(al.country),
        alliance: String(al.alliance) as Exclude<AllianceFilter, 'ALL'>,
        logoColor: String(al.logoColor || '#0284C7'),
        rating: Number(al.rating || 4.8),
        ...profile,
        flights: carrierFlights,
        fleet: carrierFleet,
        reviews: carrierReviews,
        destinationsServed,
        lowestEconomyUsd,
        lowestBusinessUsd,
      };
    });
  }, [airlines, flights, fleet, reviews]);

  const carrierMap = useMemo(
    () => new Map(enrichedAirlines.map((c) => [c.code, c])),
    [enrichedAirlines]
  );

  const spotlightCarrier = useMemo(
    () => carrierMap.get(spotlightCode) ?? enrichedAirlines[0] ?? null,
    [carrierMap, spotlightCode, enrichedAirlines]
  );

  const dossierCarrier = useMemo(
    () => (dossierCode ? carrierMap.get(dossierCode) ?? null : null),
    [carrierMap, dossierCode]
  );

  const compareCarriers = useMemo(
    () => compareCodes.map((c) => carrierMap.get(c)).filter(Boolean) as typeof enrichedAirlines,
    [compareCodes, carrierMap]
  );

  const allianceCounts = useMemo(() => {
    const counts: Record<AllianceFilter, number> = {
      ALL: enrichedAirlines.length,
      'Star Alliance': 0,
      'AeroNexa Alliance': 0,
      SkyTeam: 0,
      oneworld: 0,
    };
    enrichedAirlines.forEach((c) => {
      if (counts[c.alliance] !== undefined) counts[c.alliance] += 1;
    });
    return counts;
  }, [enrichedAirlines]);

  const filteredAirlines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = enrichedAirlines.filter((c) => {
      if (allianceFilter !== 'ALL' && c.alliance !== allianceFilter) return false;
      if (q) {
        const matchesFleet = c.fleet.some((a) =>
          String(a.model).toLowerCase().includes(q)
        );
        const matches =
          c.name.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          c.country.toLowerCase().includes(q) ||
          c.alliance.toLowerCase().includes(q) ||
          c.hubCity.toLowerCase().includes(q) ||
          matchesFleet;
        if (!matches) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'routes') {
        return b.flights.length - a.flights.length || b.rating - a.rating;
      }
      if (sortBy === 'fare') {
        return (a.lowestEconomyUsd ?? 99999) - (b.lowestEconomyUsd ?? 99999);
      }
      if (sortBy === 'alpha') {
        return a.name.localeCompare(b.name);
      }
      return b.rating - a.rating;
    });

    return list;
  }, [enrichedAirlines, allianceFilter, searchQuery, sortBy]);

  const filteredReviews = useMemo(() => {
    if (reviewCarrierFilter === 'ALL') return reviews;
    return reviews.filter((r) => String(r.airlineCode) === reviewCarrierFilter);
  }, [reviews, reviewCarrierFilter]);

  const networkTotals = useMemo(() => {
    const avgRating =
      enrichedAirlines.length > 0
        ? (
            enrichedAirlines.reduce((acc, c) => acc + c.rating, 0) /
            enrichedAirlines.length
          ).toFixed(2)
        : '4.81';
    const totalSeats = fleet.reduce((sum, a) => sum + Number(a.totalSeats || 0), 0);
    return {
      carrierCount: enrichedAirlines.length || 6,
      aircraftCount: fleet.length || 6,
      scheduledCount: flights.length,
      avgRating,
      totalSeats,
    };
  }, [enrichedAirlines, fleet, flights.length]);

  const handleViewCarrierFlights = (code: string, cabinClass?: CabinClass) => {
    soundSystem.play('route');
    dispatch(
      setSearchParams({
        airline: code,
        origin: '',
        destination: '',
        ...(cabinClass ? { cabinClass } : {}),
      })
    );
    navigate('/flights');
  };

  const handleBookRoute = (origin: string, destination: string, airlineCode: string) => {
    soundSystem.play('route');
    dispatch(
      setSearchParams({
        origin,
        destination,
        airline: airlineCode,
        tripType: 'ONE_WAY',
      })
    );
    navigate('/flights');
  };

  const toggleCompare = (code: string) => {
    soundSystem.play('toggle');
    setCompareCodes((prev) => {
      if (prev.includes(code)) return prev.filter((c) => c !== code);
      if (prev.length >= 3) {
        toast.error('You can compare up to 3 partner airlines side-by-side');
        return prev;
      }
      return [...prev, code];
    });
  };

  const activeCabin = CABIN_EXPERIENCE_CARDS[activeCabinIdx] ?? CABIN_EXPERIENCE_CARDS[0];

  return (
    <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* 1. Hero Showcase Split */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 sm:py-14 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left Copy & Carrier Spotlight Selector */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <p className="text-xs font-medium tracking-wide text-sky-600 dark:text-sky-400">
                  AeroNexa Partner Carrier Network · Global Alliance Interline
                </p>
                <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance] leading-[1.08]">
                  Partner Airlines, Widebody Fleets &amp; Verified Service
                </h1>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  Inspect live aircraft registrations, 4-cabin seat maps, baggage standards, and verified passenger ratings across every carrier operating on AeroNexa.
                </p>
              </div>

              {/* Quick Carrier Selector Bar */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Inspect Carrier Dossier
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Click a code to preview alliance specs
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {enrichedAirlines.map((c) => {
                    const active = spotlightCarrier?.code === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        data-sound="toggle"
                        onClick={() => setSpotlightCode(c.code)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'border-sky-500 bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:border-sky-400'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: c.logoColor }}
                        />
                        <span className="font-mono font-bold">{c.code}</span>
                        <span className="hidden sm:inline opacity-80">{c.name.split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>

                {spotlightCarrier && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {spotlightCarrier.name}
                      </span>{' '}
                      · {spotlightCarrier.alliance} · On-Time {spotlightCarrier.onTimePct}
                    </div>
                    <button
                      type="button"
                      data-sound="route"
                      onClick={() => handleViewCarrierFlights(spotlightCarrier.code)}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2.5 text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0"
                    >
                      View {spotlightCarrier.code} Schedules
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right Dominant Hero Aviation Visual */}
            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] sm:min-h-[340px] lg:min-h-[400px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
                {!heroImgFailed ? (
                  <img
                    src="/images/airline_fleet_tarmac_1796530856978.jpg"
                    alt="Widebody commercial partner aircraft parked at twilight airport terminal gates"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover object-center"
                  />
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-sky-950 to-slate-900 text-slate-200 p-8">
                    <Plane className="h-12 w-12 text-sky-400 mb-3" />
                    <div className="font-display text-xl font-bold">AeroNexa Partner Fleet</div>
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />

                {spotlightCarrier && (
                  <>
                    <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-100 bg-slate-950/65 backdrop-blur-sm px-3 py-1.5 rounded-md">
                        {spotlightCarrier.alliance} · Hub {spotlightCarrier.hubCode}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-white bg-slate-950/65 backdrop-blur-sm px-3 py-1.5 rounded-md tabular-nums">
                        <Star className="h-3.5 w-3.5 text-amber-400 fill-amber-400" />
                        {spotlightCarrier.rating.toFixed(2)} / 5.0
                      </span>
                    </div>

                    <div className="absolute bottom-5 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md font-mono text-xs font-bold text-white shrink-0"
                            style={{ backgroundColor: spotlightCarrier.logoColor }}
                          >
                            {spotlightCarrier.code}
                          </span>
                          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                            {spotlightCarrier.name}
                          </h2>
                        </div>
                        <p className="text-xs text-slate-200 max-w-md">
                          {spotlightCarrier.fleetHighlight} · {spotlightCarrier.loungeNetwork}
                        </p>
                      </div>

                      <button
                        type="button"
                        data-sound="button"
                        onClick={() => setDossierCode(spotlightCarrier.code)}
                        className="rounded-lg bg-white/95 hover:bg-white text-slate-900 px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start sm:self-end"
                      >
                        Open Carrier Dossier
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Quantitative Carrier Metrics Strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-5 border-t border-slate-200 dark:border-slate-800 pt-8">
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Partner Airlines</div>
              <div className="font-mono text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {networkTotals.carrierCount} Carriers
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Across 4 Global Alliances</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Active Widebody Fleet</div>
              <div className="font-mono text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {networkTotals.aircraftCount} Aircraft
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {networkTotals.totalSeats} Verified Cabin Seats
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Scheduled Departures</div>
              <div className="font-mono text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {networkTotals.scheduledCount} Flights
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Atomic Seat-Lock Enabled</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Average Carrier Rating</div>
              <div className="font-mono text-xl sm:text-2xl font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                {networkTotals.avgRating} / 5.00
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Verified Passenger Audits</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Alliance Filter Bar, Carrier Search & Grid */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Responsive Alliance Tabs */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
              {ALLIANCE_TABS.map((alliance) => {
                const active = allianceFilter === alliance;
                return (
                  <button
                    key={alliance}
                    type="button"
                    data-sound="toggle"
                    onClick={() => setAllianceFilter(alliance)}
                    className={`relative rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="airline-alliance-tab"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-md bg-white dark:bg-slate-950 shadow-sm"
                      />
                    )}
                    <span className="relative z-10 tabular-nums">
                      {alliance === 'ALL' ? 'All Alliances' : alliance} ({allianceCounts[alliance]})
                    </span>
                  </button>
                );
              })}
            </div>

            {compareCodes.length > 0 && (
              <button
                type="button"
                data-sound="button"
                onClick={() => setCompareOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 whitespace-nowrap shrink-0 tabular-nums self-start lg:self-auto"
              >
                <Scale className="h-3.5 w-3.5" />
                Compare Carriers ({compareCodes.length}/3)
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search carrier, IATA code, hub city, alliance, or aircraft (e.g. SQ, A350, Star Alliance)..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-9 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear airline search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <ArrowUpDown className="h-4 w-4 text-slate-400" />
              <label
                htmlFor="airline-sort"
                className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
              >
                Sort by
              </label>
              <select
                id="airline-sort"
                value={sortBy}
                data-sound="toggle"
                onChange={(e) => setSortBy(e.target.value as AirlineSort)}
                className="flex-1 sm:flex-none rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="rating">Highest Passenger Rating</option>
                <option value="routes">Most Scheduled Routes</option>
                <option value="fare">Lowest Starting Fare</option>
                <option value="alpha">Airline Name (A–Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Carrier Grid */}
        {loadingAirlines && filteredAirlines.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
              />
            ))}
          </div>
        ) : filteredAirlines.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
            <Compass className="mx-auto h-10 w-10 text-slate-400" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              No Carriers Match Your Filters
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Reset the alliance tab or clear the search input to view all six partner carriers.
            </p>
            <button
              type="button"
              data-sound="toggle"
              onClick={() => {
                setAllianceFilter('ALL');
                setSearchQuery('');
              }}
              className="rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950"
            >
              Reset Carrier Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAirlines.map((carrier) => {
              const isCompared = compareCodes.includes(carrier.code);
              const isSpotlight = spotlightCarrier?.code === carrier.code;

              return (
                <article
                  key={carrier.id}
                  onClick={() => {
                    soundSystem.play('toggle');
                    setSpotlightCode(carrier.code);
                  }}
                  className={`rounded-xl border bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-5 transition-colors cursor-pointer ${
                    isSpotlight
                      ? 'border-sky-500 dark:border-sky-500'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-4">
                    {/* Top Brand Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="h-11 w-11 rounded-lg flex items-center justify-center font-mono text-sm font-bold text-white shrink-0"
                          style={{ backgroundColor: carrier.logoColor }}
                        >
                          {carrier.code}
                        </div>
                        <div className="min-w-0">
                          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
                            {carrier.name}
                          </h2>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {carrier.alliance} · {carrier.country}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="inline-flex items-center gap-1 font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                          <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                          {carrier.rating.toFixed(2)}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          OTP {carrier.onTimePct}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {carrier.summary}
                    </p>

                    {/* Operational Specs Grid */}
                    <div className="grid grid-cols-2 gap-3 border-y border-slate-200 dark:border-slate-800 py-3 text-xs">
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Primary Hub</div>
                        <div className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                          {carrier.hubCode} · {carrier.hubCity}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Active Fleet</div>
                        <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                          {carrier.fleet.length || 1} Widebodies · {carrier.flights.length} Flights
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Economy Baggage</div>
                        <div className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 truncate">
                          {carrier.baggageEconomy}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Lowest Economy</div>
                        <div className="font-mono font-semibold text-sky-600 dark:text-sky-400 tabular-nums mt-0.5">
                          {carrier.lowestEconomyUsd != null
                            ? formatMoney(carrier.lowestEconomyUsd, currency)
                            : 'Scheduled'}
                        </div>
                      </div>
                    </div>

                    {/* Connected Hubs */}
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                      <Globe2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span>Active Hubs:</span>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                        {carrier.destinationsServed.length > 0
                          ? carrier.destinationsServed.join(' · ')
                          : carrier.hubCode}
                      </span>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      data-sound="route"
                      onClick={() => handleViewCarrierFlights(carrier.code)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 px-3.5 py-2.5 text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors whitespace-nowrap"
                    >
                      View {carrier.code} Schedules
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      data-sound="button"
                      onClick={() => setDossierCode(carrier.code)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      Dossier
                    </button>

                    <button
                      type="button"
                      data-sound="toggle"
                      title={isCompared ? 'Remove from comparison' : 'Compare airline'}
                      aria-label={`Compare ${carrier.name}`}
                      onClick={() => toggleCompare(carrier.code)}
                      className={`rounded-lg border p-2.5 transition-colors shrink-0 ${
                        isCompared
                          ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Scale className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Interactive 4-Cabin Standards & Aircraft Experience */}
      <section className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Partner Fleet Cabin Architecture
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Uniform 124-seat widebody zoning across Airbus A350-900, A380-800, Boeing 787-9, and 777-300ER fleets.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 self-start md:self-auto">
              {CABIN_EXPERIENCE_CARDS.map((item, idx) => (
                <button
                  key={item.cabin}
                  type="button"
                  data-sound="toggle"
                  onClick={() => setActiveCabinIdx(idx)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    activeCabinIdx === idx
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.title.split(' ')[0]}
                  {item.cabin === 'PREMIUM_ECONOMY' ? ' Eco' : ''}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="lg:col-span-6 aspect-[16/10] lg:aspect-auto lg:min-h-[320px] bg-slate-900 relative overflow-hidden">
              <img
                src={activeCabin.image}
                alt={activeCabin.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 text-white">
                <div className="font-mono text-xs text-sky-300">{activeCabin.seatLayout}</div>
                <div className="font-display text-xl font-bold mt-0.5">{activeCabin.title}</div>
              </div>
            </div>

            <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {activeCabin.title} Specifications
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeCabin.summary}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Dimensions &amp; Pitch</div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-white mt-1">
                      {activeCabin.pitch}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Seat Ergonomics</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-1">
                      {activeCabin.recline}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Baggage &amp; Ground Priority</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-1">
                      {activeCabin.baggage}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Seat Map Allocation</div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-white mt-1">
                      {activeCabin.seatLayout}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Wifi className="h-3.5 w-3.5 text-sky-500" /> Satellite Wi-Fi
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Luggage className="h-3.5 w-3.5 text-sky-500" /> Checked Included
                  </span>
                </div>

                <button
                  type="button"
                  data-sound="route"
                  onClick={() => handleViewCarrierFlights('', activeCabin.cabin)}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0"
                >
                  Search {activeCabin.title}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Live Fleet Registry & Verified Passenger Reviews */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-12">
        {/* Live Fleet Table */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Registered Widebody Fleet Directory
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Live airframes pulled from PostgreSQL fleet operations with verified 4-cabin seat layouts.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {fleet.length} Active Airframes
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tail Registration</th>
                  <th className="px-4 py-3 font-semibold">Aircraft Model</th>
                  <th className="px-4 py-3 font-semibold">Operating Carrier</th>
                  <th className="px-4 py-3 font-semibold">First / Bus / Prem / Eco</th>
                  <th className="px-4 py-3 font-semibold">Total Capacity</th>
                  <th className="px-4 py-3 font-semibold text-right">Schedules</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {fleet.map((plane) => {
                  const airline = airlines.find((carrier) => carrier.id === plane.airlineId);
                  return (
                    <tr
                      key={plane.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {plane.registration}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {plane.model}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        <span className="font-mono font-semibold text-sky-600 dark:text-sky-400 mr-1.5">
                          {airline?.code ?? '—'}
                        </span>
                        {airline?.name ?? 'Unknown airline'}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {plane.firstClassSeats}F · {plane.businessSeats}J · {plane.premiumEconomySeats}W · {plane.economySeats}Y
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap tabular-nums">
                        {plane.totalSeats} Seats ({plane.status})
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          data-sound="route"
                          disabled={!airline}
                          onClick={() => airline && handleViewCarrierFlights(airline.code)}
                          className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {airline?.code ?? 'Airline'} Flights
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Verified Passenger Reviews */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Verified Passenger Reviews
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Feedback submitted by authenticated passengers after ticketed flight completion.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-sound="toggle"
                onClick={() => setReviewCarrierFilter('ALL')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  reviewCarrierFilter === 'ALL'
                    ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                All Carriers
              </button>
              {enrichedAirlines.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  data-sound="toggle"
                  onClick={() => setReviewCarrierFilter(c.code)}
                  className={`rounded-md px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
                    reviewCarrierFilter === c.code
                      ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {c.code}
                </button>
              ))}
            </div>
          </div>

          {filteredReviews.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No passenger reviews published for {reviewCarrierFilter} yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredReviews.slice(0, 6).map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">
                        {rev.airlineCode} · {rev.flightNumber}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                        {rev.rating}.0
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {rev.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {rev.reviewerName}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                      {rev.verifiedBooking ? 'Verified Flight' : 'Passenger'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Carrier Dossier Slide-Over Drawer */}
      <AnimatePresence>
        {dossierCarrier && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDossierCode(null)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative z-10 w-full max-w-xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full overflow-y-auto flex flex-col"
            >
              <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div
                    className="h-12 w-12 rounded-xl flex items-center justify-center font-mono text-base font-bold text-white shrink-0"
                    style={{ backgroundColor: dossierCarrier.logoColor }}
                  >
                    {dossierCarrier.code}
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {dossierCarrier.alliance} · Est. {dossierCarrier.founded}
                    </div>
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      {dossierCarrier.name}
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  data-sound="button"
                  aria-label="Close carrier dossier"
                  onClick={() => setDossierCode(null)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-6 space-y-6 flex-1">
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {dossierCarrier.summary}
                </p>

                <div className="grid grid-cols-2 gap-4 border-y border-slate-200 dark:border-slate-800 py-4 text-xs">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Primary Hub</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-1">
                      {dossierCarrier.hubCode} · {dossierCarrier.hubCity}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Loyalty Program</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-1">
                      {dossierCarrier.loyaltyProgram}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Economy Baggage</div>
                    <div className="font-medium text-slate-900 dark:text-white mt-1">
                      {dossierCarrier.baggageEconomy}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Business Baggage</div>
                    <div className="font-medium text-slate-900 dark:text-white mt-1">
                      {dossierCarrier.baggageBusiness}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Service Standards &amp; Lounges
                  </h3>
                  <div className="text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-white">Flagship Lounge: </span>
                    {dossierCarrier.loungeNetwork}
                  </div>
                  <ul className="space-y-1.5 pt-1 text-slate-600 dark:text-slate-300">
                    {dossierCarrier.cabinHighlights.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Carrier Fleet */}
                <div className="space-y-2.5">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Assigned Fleet ({dossierCarrier.fleet.length})
                  </h3>
                  {dossierCarrier.fleet.length === 0 ? (
                    <div className="text-xs text-slate-500">
                      Partner codeshare widebody equipment ({dossierCarrier.fleetHighlight}).
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {dossierCarrier.fleet.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {p.model}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                              Reg: {p.registration} · {p.status}
                            </div>
                          </div>
                          <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                            {p.totalSeats} Seats
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Live Scheduled Flights */}
                <div className="space-y-2.5">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Active Routes ({dossierCarrier.flights.length})
                  </h3>
                  <div className="space-y-2">
                    {dossierCarrier.flights.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-mono font-bold text-slate-900 dark:text-white">
                            {f.flightNumber} · {f.origin.code} → {f.destination.code}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {f.origin.city} to {f.destination.city} · {formatMinutes(f.durationMinutes)}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-sound="route"
                          onClick={() => {
                            setDossierCode(null);
                            handleBookRoute(f.origin.code, f.destination.code, dossierCarrier.code);
                          }}
                          className="rounded-md bg-slate-900 dark:bg-sky-500 px-3 py-1.5 font-semibold text-white dark:text-slate-950 whitespace-nowrap shrink-0 tabular-nums"
                        >
                          {formatMoney(f.basePriceEconomy, currency)}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="sticky bottom-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <button
                  type="button"
                  data-sound="route"
                  onClick={() => {
                    const code = dossierCarrier.code;
                    setDossierCode(null);
                    handleViewCarrierFlights(code);
                  }}
                  className="w-full rounded-lg bg-slate-900 dark:bg-sky-500 py-2.5 text-xs font-semibold text-white dark:text-slate-950"
                >
                  Browse All {dossierCarrier.code} Flights
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Side-by-Side Airline Comparison Modal */}
      <AnimatePresence>
        {compareOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCompareOpen(false)}
              className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Carrier-to-Carrier Comparison
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Compare passenger scores, fleet inventory, baggage allowances, and starting fares.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-sound="toggle"
                    onClick={() => {
                      setCompareCodes([]);
                      setCompareOpen(false);
                    }}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white px-2 py-1"
                  >
                    Clear All
                  </button>
                  <button
                    type="button"
                    data-sound="button"
                    aria-label="Close airline comparison"
                    onClick={() => setCompareOpen(false)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto p-6">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2.5 pr-4 font-semibold text-slate-500 dark:text-slate-400 w-36">
                        Specification
                      </th>
                      {compareCarriers.map((c) => (
                        <th key={c.code} className="py-2.5 px-4">
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-flex h-6 w-6 items-center justify-center rounded font-mono text-[11px] font-bold text-white"
                              style={{ backgroundColor: c.logoColor }}
                            >
                              {c.code}
                            </span>
                            <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                              {c.name}
                            </span>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Alliance</td>
                      {compareCarriers.map((c) => (
                        <td key={c.code} className="py-3 px-4 font-semibold">
                          {c.alliance}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Passenger Rating</td>
                      {compareCarriers.map((c) => (
                        <td key={c.code} className="py-3 px-4 font-mono font-bold tabular-nums">
                          {c.rating.toFixed(2)} / 5.00
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">On-Time Record</td>
                      {compareCarriers.map((c) => (
                        <td key={c.code} className="py-3 px-4 font-mono tabular-nums">
                          {c.onTimePct}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Primary Hub</td>
                      {compareCarriers.map((c) => (
                        <td key={c.code} className="py-3 px-4">
                          {c.hubCode} · {c.hubCity}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Scheduled Flights</td>
                      {compareCarriers.map((c) => (
                        <td key={c.code} className="py-3 px-4 font-mono tabular-nums">
                          {c.flights.length} routes ({c.fleet.length || 1} aircraft)
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Lowest Economy</td>
                      {compareCarriers.map((c) => (
                        <td
                          key={c.code}
                          className="py-3 px-4 font-mono font-bold text-sky-600 dark:text-sky-400 tabular-nums"
                        >
                          {c.lowestEconomyUsd != null
                            ? formatMoney(c.lowestEconomyUsd, currency)
                            : '—'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Lowest Business</td>
                      {compareCarriers.map((c) => (
                        <td key={c.code} className="py-3 px-4 font-mono tabular-nums">
                          {c.lowestBusinessUsd != null
                            ? formatMoney(c.lowestBusinessUsd, currency)
                            : '—'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Economy Baggage</td>
                      {compareCarriers.map((c) => (
                        <td key={c.code} className="py-3 px-4">
                          {c.baggageEconomy}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Loyalty Program</td>
                      {compareCarriers.map((c) => (
                        <td key={c.code} className="py-3 px-4">
                          {c.loyaltyProgram}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Action</td>
                      {compareCarriers.map((c) => (
                        <td key={c.code} className="py-3 px-4">
                          <button
                            type="button"
                            data-sound="route"
                            onClick={() => {
                              setCompareOpen(false);
                              handleViewCarrierFlights(c.code);
                            }}
                            className="rounded-lg bg-slate-900 dark:bg-sky-500 px-3 py-1.5 font-semibold text-white dark:text-slate-950"
                          >
                            View {c.code} Flights
                          </button>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
