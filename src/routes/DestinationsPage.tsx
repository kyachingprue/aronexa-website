import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpDown,
  Bookmark,
  Building2,
  Calendar,
  Check,
  Clock,
  Compass,
  Globe2,
  MapPin,
  Navigation,
  Plane,
  PlaneLanding,
  PlaneTakeoff,
  Scale,
  Search,
  TrainFront,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { setSearchParams } from '../store/slices/searchSlice.ts';
import { useGetAirlinesQuery, useGetAirportsQuery, useSearchFlightsQuery } from '../store/services/api.ts';
import { formatMoney } from '../lib/business-logic.ts';
import { soundSystem } from '../lib/sound-system.ts';
import type { FlightSearchResult } from '../lib/provider-gateway.ts';

type RegionFilter = 'ALL' | 'Asia-Pacific' | 'Europe' | 'North America' | 'Middle East';
type DestinationSort = 'connected' | 'cheapest' | 'fastest' | 'alpha';

interface HubEditorialMeta {
  region: Exclude<RegionFilter, 'ALL'>;
  tagline: string;
  image: string;
  bestMonths: string;
  climate: string;
  railTransit: string;
  loungeHighlight: string;
  localCurrency: string;
  highlights: string[];
}

const DESTINATION_MEDIA: Record<string, HubEditorialMeta> = {
  SIN: {
    region: 'Asia-Pacific',
    tagline: 'Flagship transpacific and ASEAN super-hub renowned for rapid 45-minute transfers.',
    image: '/images/dest_singapore_1796527680393.jpg',
    bestMonths: 'Feb – Apr · Jul – Sep',
    climate: 'Tropical Maritime (27–32°C)',
    railTransit: 'Changi MRT East-West Line (28m to Marina Bay)',
    loungeHighlight: 'AeroNexa SilverKris Flagship Suite · T3 Level 3',
    localCurrency: 'SGD (S$)',
    highlights: ['Automated biometric gates', 'Jewel Rain Vortex terminal link', '24-hour Skytrain inter-terminal shuttle'],
  },
  HND: {
    region: 'Asia-Pacific',
    tagline: 'Close-in Tokyo Bay international gateway with 18-minute monorail access to central Tokyo.',
    image: '/images/dest_tokyo_1796527679057.jpg',
    bestMonths: 'Mar – May · Oct – Nov',
    climate: 'Humid Subtropical (10–26°C)',
    railTransit: 'Tokyo Monorail & Keikyu Express (18m to Hamamatsucho)',
    loungeHighlight: 'Haneda Sky Atelier Lounge · T3 Gate 110',
    localCurrency: 'JPY (¥)',
    highlights: ['Ultra-low baggage claim latency', 'Direct Shinkansen transfer via Shinagawa', 'Panoramic Mt. Fuji approach deck'],
  },
  CDG: {
    region: 'Europe',
    tagline: 'Continental Europe’s premier long-haul cultural hub linking Paris with six continents.',
    image: '/images/dest_paris_1796527679367.jpg',
    bestMonths: 'Apr – Jun · Sep – Oct',
    climate: 'Temperate Oceanic (8–24°C)',
    railTransit: 'RER B Express & TGV High-Speed Rail in Terminal 2',
    loungeHighlight: 'Le Salon Étoile · Terminal 2E Hall K',
    localCurrency: 'EUR (€)',
    highlights: ['On-site TGV rail station to Lyon & Brussels', 'Dedicated SkyPriority immigration lanes', 'Artisanal patisserie airside pavilions'],
  },
  ZRH: {
    region: 'Europe',
    tagline: 'Alpine precision gateway connecting European financial centers with long-haul widebodies.',
    image: '/images/dest_zurich_1796527680563.jpg',
    bestMonths: 'May – Sep · Dec – Feb',
    climate: 'Alpine Continental (2–23°C)',
    railTransit: 'SBB InterCity Rail beneath Airport Center (10m to Zurich HB)',
    loungeHighlight: 'Alpine Panorama Terrace Lounge · Dock E',
    localCurrency: 'CHF',
    highlights: ['95% on-time gate turnaround record', 'Direct mountain rail departures every 10 mins', 'Open-air Dock E whisky & watch gallery'],
  },
  LHR: {
    region: 'Europe',
    tagline: 'Transatlantic power corridor hub handling nonstop executive services across four continents.',
    image: '/images/dest_london_1796530509548.jpg',
    bestMonths: 'May – Sep',
    climate: 'Maritime Temperate (7–22°C)',
    railTransit: 'Elizabeth Line & Heathrow Express (15m to Paddington)',
    loungeHighlight: 'Concorde & Windsor Executive Sanctuary · T5',
    localCurrency: 'GBP (£)',
    highlights: ['15-minute express rail to Central London', 'Four-terminal Pod & rail interconnect', 'Dedicated transatlantic fast-track arrivals'],
  },
  JFK: {
    region: 'North America',
    tagline: 'America’s transatlantic flagship linking New York City with Europe, Asia, and the Gulf.',
    image: '/images/dest_new_york_1796530509148.jpg',
    bestMonths: 'Apr – Jun · Sep – Nov',
    climate: 'Humid Continental (3–28°C)',
    railTransit: 'AirTrain JFK to LIRR Penn Station & Grand Central (35m)',
    loungeHighlight: 'Hudson Private Club · Terminal 4 Concourse A',
    localCurrency: 'USD ($)',
    highlights: ['Global Entry & One-Stop arrivals lanes', 'Terminal-to-terminal AirTrain loop', '24-hour Manhattan helicopter & car staging'],
  },
  DXB: {
    region: 'Middle East',
    tagline: 'East-West global bridge operating around the clock between Europe, Asia, and Australasia.',
    image: '/images/dest_dubai_1796530509718.jpg',
    bestMonths: 'Nov – Mar',
    climate: 'Arid Desert (20–38°C)',
    railTransit: 'Dubai Metro Red Line T1 & T3 (22m to Downtown)',
    loungeHighlight: 'Oasis Concourse Suite · T3 Gate C',
    localCurrency: 'AED',
    highlights: ['Peak midnight long-haul bank departures', 'Private chauffeur transfers in Business/First', 'Smart Tunnel 10-second passport clearance'],
  },
  SYD: {
    region: 'Asia-Pacific',
    tagline: 'Australia’s iconic harbourside international gateway with rapid downtown rail connectivity.',
    image: '/images/dest_sydney_1796530509525.jpg',
    bestMonths: 'Sep – Nov · Mar – May',
    climate: 'Sunny Coastal (14–27°C)',
    railTransit: 'Airport Link T8 Train (13m to Circular Quay)',
    loungeHighlight: 'Harbour Horizon First Lounge · T1 Pier B',
    localCurrency: 'AUD (A$)',
    highlights: ['13-minute train to Sydney Opera House precinct', 'Dual domestic-to-international T1/T2 shuttle', 'Scenic Tasman & Pacific approach vectors'],
  },
  SFO: {
    region: 'North America',
    tagline: 'Silicon Valley and Pacific Rim departure hub engineered for smooth transpacific crossings.',
    image: '/images/dest_san_francisco_1796530510249.jpg',
    bestMonths: 'May – Oct',
    climate: 'Coastal Mediterranean (11–21°C)',
    railTransit: 'BART Yellow Line direct from International Terminal (28m)',
    loungeHighlight: 'Bay & Redwood Terrace Lounge · Intl Concourse G',
    localCurrency: 'USD ($)',
    highlights: ['Zero-delay BART rail directly inside Terminal G', 'Quiet-terminal boarding announcements', 'Caltrain & Silicon Valley express transfer'],
  },
  FRA: {
    region: 'Europe',
    tagline: 'Central Europe’s intermodal aviation and ICE high-speed rail nexus.',
    image: '/images/dest_frankfurt_1796530510331.jpg',
    bestMonths: 'May – Sep · Dec',
    climate: 'Temperate Continental (4–24°C)',
    railTransit: 'DB ICE Long-Distance Station & S-Bahn S8/S9 (12m)',
    loungeHighlight: 'Mainhattan Executive Duck Lounge · T1 Pier Z',
    localCurrency: 'EUR (€)',
    highlights: ['Direct ICE rail integration across Germany', 'Rapid Schengen/Non-Schengen transfer corridors', 'Dedicated widebody dual-jetbridge gates'],
  },
};

const REGION_TABS: RegionFilter[] = ['ALL', 'Asia-Pacific', 'Europe', 'North America', 'Middle East'];

const SAVED_STORAGE_KEY = 'aeronexa_saved_destinations';

function formatFlightMinutes(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

function getLocalClock(timezone: string, now: Date): { time: string; zone: string } {
  try {
    const time = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(now);
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'shortOffset',
    }).formatToParts(now);
    const zone = parts.find((p) => p.type === 'timeZoneName')?.value ?? timezone;
    return { time, zone };
  } catch {
    return { time: '--:--', zone: 'UTC' };
  }
}

// Map WGS84 lat/lon onto SVG equirectangular canvas (880 x 400)
function projectCoords(lat: number, lon: number): { x: number; y: number } {
  const x = ((lon + 180) / 360) * 880;
  const y = ((90 - lat) / 180) * 400;
  return { x, y };
}

function buildArcPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 - Math.min(72, dist * 0.24);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

// Simplified stylized continent outlines calibrated to 880x400 equirectangular projection
const CONTINENT_SILHOUETTES = [
  // North America
  'M 96 68 L 195 58 L 258 84 L 285 118 L 245 148 L 224 180 L 200 185 L 182 162 L 152 140 L 116 116 L 86 92 Z',
  // South America
  'M 235 202 L 298 206 L 330 245 L 308 308 L 274 366 L 252 362 L 246 300 L 222 246 Z',
  // Europe
  'M 405 66 L 478 58 L 512 82 L 496 118 L 444 128 L 412 115 L 402 90 Z',
  // Africa
  'M 412 136 L 492 134 L 542 174 L 538 228 L 498 298 L 466 304 L 448 242 L 408 192 Z',
  // Asia + Middle East
  'M 505 70 L 642 54 L 748 68 L 792 102 L 758 148 L 716 186 L 664 198 L 620 188 L 574 176 L 534 158 L 510 124 Z',
  // Australia / Oceania
  'M 728 248 L 812 242 L 832 288 L 798 318 L 732 308 L 716 276 Z',
];

export function DestinationsPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const currency = useAppSelector((s) => s.ui.currency);

  const { data: airportData, isLoading: loadingAirports } = useGetAirportsQuery();
  const { data: flightData, isLoading: loadingFlights } = useSearchFlightsQuery({});
  const { data: airlineData } = useGetAirlinesQuery();

  const [originHub, setOriginHub] = useState<string>('ALL');
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<DestinationSort>('connected');
  const [directOnly, setDirectOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [focusedCode, setFocusedCode] = useState<string>('HND');
  const [guideCode, setGuideCode] = useState<string | null>(null);
  const [compareCodes, setCompareCodes] = useState<string[]>([]);
  const [compareDrawerOpen, setCompareDrawerOpen] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [mapMode, setMapMode] = useState<'all' | 'focused'>('all');
  const [now, setNow] = useState(() => new Date());

  const [savedCodes, setSavedCodes] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_STORAGE_KEY);
      return raw ? JSON.parse(raw) : ['HND', 'CDG'];
    } catch {
      return ['HND', 'CDG'];
    }
  });

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedCodes));
    } catch {
      // ignore storage quota failures
    }
  }, [savedCodes]);

  const airports = useMemo(() => airportData?.airports ?? [], [airportData]);
  const flights = useMemo(() => flightData?.flights ?? [], [flightData]);
  const airlines = useMemo(() => airlineData?.airlines ?? [], [airlineData]);

  // Enrich each airport with live schedule analytics & editorial intelligence
  const enrichedHubs = useMemo(() => {
    return airports.map((ap) => {
      const code = String(ap.code);
      const editorial = DESTINATION_MEDIA[code] ?? {
        region: 'Europe' as const,
        tagline: `International commercial aviation hub serving ${ap.city}.`,
        image: '/images/hero_aeronexa_jet_1796527679217.jpg',
        bestMonths: 'Year-Round',
        climate: 'Temperate',
        railTransit: 'Express Airport Rail',
        loungeHighlight: 'AeroNexa Partner Lounge',
        localCurrency: 'USD',
        highlights: ['Direct international arrivals', 'Fast-track baggage handling'],
      };

      const inboundFlights = flights.filter((f) => f.destination.code === code);
      const outboundFlights = flights.filter((f) => f.origin.code === code);

      // Flights matching originHub filter if selected
      const matchingFlights =
        originHub === 'ALL'
          ? [...inboundFlights, ...outboundFlights]
          : flights.filter(
              (f) => f.origin.code === originHub && f.destination.code === code
            );

      // Prefer inbound prices to this destination (or from selected origin)
      const fareSourceFlights =
        originHub !== 'ALL'
          ? matchingFlights
          : inboundFlights.length > 0
            ? inboundFlights
            : outboundFlights;

      const nonstopCount = fareSourceFlights.filter((f) => f.stops === 0).length;
      const lowestFareUsd =
        fareSourceFlights.length > 0
          ? Math.min(...fareSourceFlights.map((f) => f.basePriceEconomy))
          : null;
      const shortestMinutes =
        fareSourceFlights.length > 0
          ? Math.min(...fareSourceFlights.map((f) => f.durationMinutes))
          : null;

      const connectedAirlines = Array.from(
        new Set([...inboundFlights, ...outboundFlights].map((f) => f.airline.code))
      );

      const clock = getLocalClock(String(ap.timezone || 'UTC'), now);

      return {
        id: Number(ap.id),
        code,
        name: String(ap.name),
        city: String(ap.city),
        country: String(ap.country),
        timezone: String(ap.timezone),
        terminals: String(ap.terminals),
        terminalCount: String(ap.terminals).split(',').length,
        lat: Number(ap.latitude ?? 0),
        lon: Number(ap.longitude ?? 0),
        ...editorial,
        clock,
        inboundFlights,
        outboundFlights,
        matchingFlights,
        totalConnections: inboundFlights.length + outboundFlights.length,
        hasDirectFromOrigin:
          originHub === 'ALL'
            ? inboundFlights.some((f) => f.stops === 0)
            : matchingFlights.some((f) => f.stops === 0),
        nonstopCount,
        lowestFareUsd,
        shortestMinutes,
        connectedAirlines,
      };
    });
  }, [airports, flights, originHub, now]);

  const hubMap = useMemo(() => new Map(enrichedHubs.map((h) => [h.code, h])), [enrichedHubs]);

  const spotlightHub = useMemo(() => {
    return hubMap.get(focusedCode) ?? enrichedHubs[0] ?? null;
  }, [hubMap, focusedCode, enrichedHubs]);

  const guideHub = useMemo(() => {
    return guideCode ? hubMap.get(guideCode) ?? null : null;
  }, [hubMap, guideCode]);

  const compareHubs = useMemo(() => {
    return compareCodes.map((c) => hubMap.get(c)).filter(Boolean) as typeof enrichedHubs;
  }, [compareCodes, hubMap]);

  // Network-level metrics
  const networkStats = useMemo(() => {
    const uniqueCorridors = new Set(
      flights.map((f) => `${f.origin.code}-${f.destination.code}`)
    );
    const activeCarriers = new Set(flights.map((f) => f.airline.code));
    const minFare =
      flights.length > 0 ? Math.min(...flights.map((f) => f.basePriceEconomy)) : 440;
    return {
      hubCount: airports.length || 10,
      corridorCount: uniqueCorridors.size,
      carrierCount: activeCarriers.size || airlines.length || 6,
      lowestFareUsd: minFare,
    };
  }, [airports.length, flights, airlines.length]);

  // Regional hub counts for filter tabs
  const regionCounts = useMemo(() => {
    const counts: Record<RegionFilter, number> = {
      ALL: enrichedHubs.length,
      'Asia-Pacific': 0,
      Europe: 0,
      'North America': 0,
      'Middle East': 0,
    };
    enrichedHubs.forEach((h) => {
      counts[h.region] += 1;
    });
    return counts;
  }, [enrichedHubs]);

  // Filtered & sorted hubs for directory grid
  const filteredHubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = enrichedHubs.filter((h) => {
      if (originHub !== 'ALL' && h.code === originHub) return false;
      if (regionFilter !== 'ALL' && h.region !== regionFilter) return false;
      if (savedOnly && !savedCodes.includes(h.code)) return false;
      if (directOnly && !h.hasDirectFromOrigin) return false;
      if (q) {
        const matches =
          h.city.toLowerCase().includes(q) ||
          h.country.toLowerCase().includes(q) ||
          h.code.toLowerCase().includes(q) ||
          h.name.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'cheapest') {
        return (a.lowestFareUsd ?? 99999) - (b.lowestFareUsd ?? 99999);
      }
      if (sortBy === 'fastest') {
        return (a.shortestMinutes ?? 99999) - (b.shortestMinutes ?? 99999);
      }
      if (sortBy === 'alpha') {
        return a.city.localeCompare(b.city);
      }
      // 'connected'
      return b.totalConnections - a.totalConnections || (a.lowestFareUsd ?? 9999) - (b.lowestFareUsd ?? 9999);
    });

    return list;
  }, [enrichedHubs, originHub, regionFilter, savedOnly, savedCodes, directOnly, searchQuery, sortBy]);

  // SVG map corridor lines
  const mapArcs = useMemo(() => {
    const seen = new Set<string>();
    const arcs: Array<{
      id: string;
      from: string;
      to: string;
      d: string;
      highlighted: boolean;
      lowestUsd: number;
    }> = [];

    for (const f of flights) {
      const from = f.origin.code;
      const to = f.destination.code;
      const key = [from, to].sort().join('-');
      if (seen.has(key)) continue;
      seen.add(key);

      const h1 = hubMap.get(from);
      const h2 = hubMap.get(to);
      if (!h1 || !h2) continue;

      const p1 = projectCoords(h1.lat, h1.lon);
      const p2 = projectCoords(h2.lat, h2.lon);
      const touchesFocus = from === focusedCode || to === focusedCode || (originHub !== 'ALL' && (from === originHub || to === originHub));

      if (mapMode === 'focused' && !touchesFocus) continue;

      arcs.push({
        id: key,
        from,
        to,
        d: buildArcPath(p1.x, p1.y, p2.x, p2.y),
        highlighted: touchesFocus,
        lowestUsd: f.basePriceEconomy,
      });
    }
    return arcs;
  }, [flights, hubMap, focusedCode, originHub, mapMode]);

  const handleBookDestination = (destinationCode: string, customOrigin?: string) => {
    const resolvedOrigin =
      customOrigin ??
      (originHub !== 'ALL' && originHub !== destinationCode
        ? originHub
        : destinationCode === 'SIN'
          ? ''
          : '');
    soundSystem.play('route');
    dispatch(
      setSearchParams({
        origin: resolvedOrigin,
        destination: destinationCode,
        tripType: 'ONE_WAY',
      })
    );
    navigate('/flights');
  };

  const handleBookCorridor = (fromCode: string, toCode: string) => {
    soundSystem.play('route');
    dispatch(
      setSearchParams({
        origin: fromCode,
        destination: toCode,
        tripType: 'ONE_WAY',
      })
    );
    navigate('/flights');
  };

  const toggleSaveHub = (code: string) => {
    soundSystem.play('toggle');
    setSavedCodes((prev) => {
      const exists = prev.includes(code);
      const next = exists ? prev.filter((c) => c !== code) : [...prev, code];
      toast.success(exists ? `Removed ${code} from saved hubs` : `Saved ${code} to your travel shortlist`);
      return next;
    });
  };

  const toggleCompareHub = (code: string) => {
    soundSystem.play('toggle');
    setCompareCodes((prev) => {
      if (prev.includes(code)) {
        return prev.filter((c) => c !== code);
      }
      if (prev.length >= 3) {
        toast.error('You can compare up to 3 hubs side-by-side');
        return prev;
      }
      return [...prev, code];
    });
  };

  const showAsymmetricFeature =
    regionFilter === 'ALL' && !searchQuery.trim() && !savedOnly && !directOnly && filteredHubs.length >= 4;

  return (
    <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* 1. Editorial Hero Split */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left Proposition & Origin Hub Selector */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
              <div className="space-y-4">
                <p className="text-xs font-medium tracking-wide text-sky-600 dark:text-sky-400">
                  AeroNexa International Route Network · 10 Global Gateways
                </p>
                <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance] leading-[1.08]">
                  Precision Aviation Hubs Across Four Continents
                </h1>
                <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  Compare live schedules, local hub clocks, rail transfers, and lowest verified fares from your departure airport before locking seats.
                </p>
              </div>

              {/* Interactive Origin Selector & Primary Action */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <label
                      htmlFor="origin-hub-select"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Calculate fares and durations from your departure hub
                    </label>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Cards and corridor quotes update dynamically as you switch origin airports.
                    </p>
                  </div>
                  {originHub !== 'ALL' && (
                    <button
                      type="button"
                      data-sound="toggle"
                      onClick={() => setOriginHub('ALL')}
                      className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 self-start sm:self-center"
                    >
                      Show all hubs
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="relative flex-1">
                    <PlaneTakeoff className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <select
                      id="origin-hub-select"
                      value={originHub}
                      data-sound="toggle"
                      onChange={(e) => setOriginHub(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="ALL">All Global Origins (Network Wide)</option>
                      {enrichedHubs.map((ap) => (
                        <option key={ap.code} value={ap.code}>
                          {ap.code} — {ap.city}, {ap.country}
                        </option>
                      ))}
                    </select>
                  </div>

                  {spotlightHub && (
                    <button
                      type="button"
                      data-sound="route"
                      onClick={() => handleBookDestination(spotlightHub.code)}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0"
                    >
                      Find Flights to {spotlightHub.code}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right Dominant Hero Visual Card */}
            <div className="lg:col-span-6">
              {spotlightHub ? (
                <div className="relative h-full min-h-[320px] lg:min-h-[390px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
                  {!failedImages[spotlightHub.code] ? (
                    <img
                      src={spotlightHub.image}
                      alt={`${spotlightHub.city}, ${spotlightHub.country} — ${spotlightHub.name}`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [spotlightHub.code]: true }))
                      }
                      className="h-full w-full object-cover object-center transition-opacity duration-300"
                    />
                  ) : (
                    <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-sky-950 to-slate-900 text-slate-200 p-8">
                      <Compass className="h-12 w-12 text-sky-400 mb-3" />
                      <div className="font-mono text-2xl font-bold">{spotlightHub.code}</div>
                      <div className="text-sm text-slate-300">{spotlightHub.name}</div>
                    </div>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />

                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-3">
                    <div className="text-xs font-medium text-slate-100 bg-slate-950/65 backdrop-blur-sm px-3 py-1.5 rounded-md tabular-nums">
                      Featured Gateway · {spotlightHub.region}
                    </div>
                    <div className="font-mono text-xs font-semibold text-white bg-slate-950/65 backdrop-blur-sm px-3 py-1.5 rounded-md tabular-nums">
                      Local {spotlightHub.clock.time} ({spotlightHub.clock.zone})
                    </div>
                  </div>

                  <div className="absolute bottom-5 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
                    <div className="space-y-1">
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono text-2xl font-bold text-sky-300">
                          {spotlightHub.code}
                        </span>
                        <h2 className="font-display text-2xl font-bold tracking-tight">
                          {spotlightHub.city}
                        </h2>
                      </div>
                      <p className="text-xs text-slate-200 max-w-md line-clamp-2">
                        {spotlightHub.name} · {spotlightHub.railTransit}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-[11px] text-slate-300">Lowest Fare</div>
                        <div className="font-mono text-lg font-bold tabular-nums">
                          {spotlightHub.lowestFareUsd != null
                            ? formatMoney(spotlightHub.lowestFareUsd, currency)
                            : 'On Request'}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-sound="button"
                        onClick={() => setGuideCode(spotlightHub.code)}
                        className="rounded-lg bg-white/95 hover:bg-white text-slate-900 px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        Hub Guide
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-full min-h-[320px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 animate-pulse" />
              )}
            </div>
          </div>

          {/* 4-Column Quantitative Network Summary Strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-200 dark:border-slate-800 pt-8">
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Active International Hubs</div>
              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {networkStats.hubCount} Gateways
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">4 Global Aviation Regions</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Live Scheduled Corridors</div>
              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {networkStats.corridorCount} Direct Pairings
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">PostgreSQL Live Inventory</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Partner Carrier Network</div>
              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {networkStats.carrierCount} Airlines
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Star, SkyTeam, oneworld & AN</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Entry Economy Tariff</div>
              <div className="font-mono text-2xl font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                {formatMoney(networkStats.lowestFareUsd, currency)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Verified Base Ticket Rate</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Great-Circle Network Map & Live Hub Brief */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Interactive Global Corridor Map
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Select any airport marker on the chart to inspect live local times, terminals, and active flight connections.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 p-1 self-start md:self-auto">
            <button
              type="button"
              data-sound="toggle"
              onClick={() => setMapMode('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mapMode === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Network Arcs
            </button>
            <button
              type="button"
              data-sound="toggle"
              onClick={() => setMapMode('focused')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mapMode === 'focused'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Corridors via {focusedCode}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Interactive Vector Flight Map */}
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col justify-between">
            <div className="relative w-full overflow-hidden rounded-lg bg-slate-950 border border-slate-800">
              <svg
                viewBox="0 0 880 400"
                className="w-full h-auto block select-none"
                role="img"
                aria-label="Global aviation corridor map showing 10 AeroNexa hub airports"
              >
                <defs>
                  <radialGradient id="hubGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Graticule grid */}
                {[80, 160, 200, 240, 320].map((y) => (
                  <line
                    key={`lat-${y}`}
                    x1={0}
                    y1={y}
                    x2={880}
                    y2={y}
                    stroke={y === 200 ? 'rgba(56,189,248,0.16)' : 'rgba(148,163,184,0.08)'}
                    strokeDasharray={y === 200 ? '4 4' : undefined}
                  />
                ))}
                {[110, 220, 330, 440, 550, 660, 770].map((x) => (
                  <line
                    key={`lon-${x}`}
                    x1={x}
                    y1={0}
                    x2={x}
                    y2={400}
                    stroke="rgba(148,163,184,0.08)"
                  />
                ))}

                {/* Stylized landmasses */}
                <g fill="rgba(51,65,85,0.48)" stroke="rgba(100,116,139,0.3)" strokeWidth="0.9">
                  {CONTINENT_SILHOUETTES.map((d, idx) => (
                    <path key={idx} d={d} />
                  ))}
                </g>

                {/* Great-circle flight paths */}
                <g fill="none">
                  {mapArcs.map((arc) => (
                    <path
                      key={arc.id}
                      d={arc.d}
                      stroke={arc.highlighted ? '#38bdf8' : 'rgba(148,163,184,0.28)'}
                      strokeWidth={arc.highlighted ? 2 : 1.1}
                      strokeDasharray={arc.highlighted ? undefined : '3 3'}
                    />
                  ))}
                </g>

                {/* Airport hub pins */}
                {enrichedHubs.map((hub) => {
                  const { x, y } = projectCoords(hub.lat, hub.lon);
                  const isFocused = hub.code === focusedCode;
                  const isOrigin = originHub === hub.code;
                  const labelOffsetRight = hub.code === 'HND' || hub.code === 'FRA' || hub.code === 'SYD';
                  return (
                    <g
                      key={hub.code}
                      className="cursor-pointer"
                      onClick={() => {
                        soundSystem.play('toggle');
                        setFocusedCode(hub.code);
                      }}
                    >
                      {isFocused && <circle cx={x} cy={y} r={18} fill="url(#hubGlow)" />}
                      <circle
                        cx={x}
                        cy={y}
                        r={isFocused ? 6 : isOrigin ? 5.5 : 4.2}
                        fill={isFocused ? '#38bdf8' : isOrigin ? '#f59e0b' : '#f8fafc'}
                        stroke="#0f172a"
                        strokeWidth={1.6}
                      />
                      <text
                        x={labelOffsetRight ? x + 9 : x - 9}
                        y={hub.code === 'ZRH' ? y + 12 : hub.code === 'FRA' ? y - 8 : y + 4}
                        textAnchor={labelOffsetRight ? 'start' : 'end'}
                        className="font-mono text-[10px] font-bold fill-slate-100"
                        style={{ paintOrder: 'stroke', stroke: '#020617', strokeWidth: 3 }}
                      >
                        {hub.code}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-4">
                <span>Selected Hub: <strong className="font-mono text-sky-600 dark:text-sky-400">{focusedCode}</strong></span>
                <span aria-hidden="true">·</span>
                <span>Arcs plotted from live scheduled departures</span>
              </div>
              <div className="font-mono tabular-nums">
                {spotlightHub ? `${spotlightHub.lat.toFixed(2)}° N/S, ${spotlightHub.lon.toFixed(2)}° E/W` : ''}
              </div>
            </div>
          </div>

          {/* Right Live Hub Flight Brief Panel */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-5">
            {spotlightHub ? (
              <>
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {spotlightHub.region} · {spotlightHub.country}
                      </div>
                      <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                        {spotlightHub.city} ({spotlightHub.code})
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                        {spotlightHub.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-sound="toggle"
                      aria-label={`Bookmark ${spotlightHub.city}`}
                      onClick={() => toggleSaveHub(spotlightHub.code)}
                      className={`p-2 rounded-lg border transition-colors shrink-0 ${
                        savedCodes.includes(spotlightHub.code)
                          ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Bookmark
                        className="h-4 w-4"
                        fill={savedCodes.includes(spotlightHub.code) ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 border-y border-slate-200 dark:border-slate-800 py-3 text-xs">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Local Hub Time</div>
                      <div className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                        {spotlightHub.clock.time} · {spotlightHub.clock.zone}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Terminals</div>
                      <div className="font-mono text-sm font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                        {spotlightHub.terminals}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Best Season</div>
                      <div className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                        {spotlightHub.bestMonths}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Lowest Economy</div>
                      <div className="font-mono text-sm font-semibold text-sky-600 dark:text-sky-400 tabular-nums mt-0.5">
                        {spotlightHub.lowestFareUsd != null
                          ? formatMoney(spotlightHub.lowestFareUsd, currency)
                          : 'N/A'}
                      </div>
                    </div>
                  </div>

                  {/* Live Corridors touching this hub */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Direct Connections ({spotlightHub.totalConnections} flights)
                    </div>
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {[...spotlightHub.inboundFlights, ...spotlightHub.outboundFlights]
                        .slice(0, 5)
                        .map((f: FlightSearchResult) => (
                          <button
                            key={f.id}
                            type="button"
                            data-sound="route"
                            onClick={() =>
                              handleBookCorridor(f.origin.code, f.destination.code)
                            }
                            className="w-full flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-left text-xs hover:border-sky-400 dark:hover:border-sky-600 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-semibold text-slate-900 dark:text-white">
                                {f.origin.code} → {f.destination.code} · {f.flightNumber}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {f.airline.name} · {formatFlightMinutes(f.durationMinutes)}
                              </div>
                            </div>
                            <span className="font-mono font-semibold text-sky-600 dark:text-sky-400 tabular-nums shrink-0 ml-2">
                              {formatMoney(f.basePriceEconomy, currency)}
                            </span>
                          </button>
                        ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    data-sound="route"
                    onClick={() => handleBookDestination(spotlightHub.code)}
                    className="flex-1 rounded-lg bg-slate-900 dark:bg-sky-500 py-2.5 px-4 text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors whitespace-nowrap"
                  >
                    Search Flights to {spotlightHub.code}
                  </button>
                  <button
                    type="button"
                    data-sound="button"
                    onClick={() => setGuideCode(spotlightHub.code)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 py-2.5 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Full Guide
                  </button>
                </div>
              </>
            ) : (
              <div className="text-sm text-slate-500">Loading hub telemetry...</div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Filter Toolbar & Asymmetric Destination Directory */}
      <section className="mx-auto max-w-7xl px-4 pb-12 space-y-6 sm:px-6 sm:pb-16">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          {/* Region Tabs Row */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
              {REGION_TABS.map((region) => {
                const active = regionFilter === region;
                return (
                  <button
                    key={region}
                    type="button"
                    data-sound="toggle"
                    onClick={() => setRegionFilter(region)}
                    className={`relative rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="dest-region-indicator"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-md bg-white dark:bg-slate-950 shadow-sm"
                      />
                    )}
                    <span className="relative z-10 tabular-nums">
                      {region === 'ALL' ? 'All Regions' : region} ({regionCounts[region]})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Secondary Filter Toggles */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-sound="toggle"
                onClick={() => setDirectOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  directOnly
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Plane className="h-3.5 w-3.5" />
                Nonstop Service
              </button>

              <button
                type="button"
                data-sound="toggle"
                onClick={() => setSavedOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  savedOnly
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                Saved ({savedCodes.length})
              </button>

              {compareCodes.length > 0 && (
                <button
                  type="button"
                  data-sound="button"
                  onClick={() => setCompareDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 whitespace-nowrap shrink-0 tabular-nums"
                >
                  <Scale className="h-3.5 w-3.5" />
                  Compare ({compareCodes.length}/3)
                </button>
              )}
            </div>
          </div>

          {/* Search Input & Sort Row */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by city, country, airport name, or IATA code (e.g. Tokyo, HND, Europe)..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-9 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear destination search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <ArrowUpDown className="h-4 w-4 text-slate-400" />
              <label htmlFor="dest-sort" className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Sort by
              </label>
              <select
                id="dest-sort"
                value={sortBy}
                data-sound="toggle"
                onChange={(e) => setSortBy(e.target.value as DestinationSort)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="connected">Most Flight Connections</option>
                <option value="cheapest">Lowest Starting Fare</option>
                <option value="fastest">Shortest Flight Time</option>
                <option value="alpha">City Name (A–Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Loading / Empty States */}
        {(loadingAirports || loadingFlights) && filteredHubs.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
              />
            ))}
          </div>
        ) : filteredHubs.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
            <Compass className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              No Destinations Match Current Filters
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Clear your search term or reset region and nonstop filters to browse all 10 global aviation gateways.
            </p>
            <button
              type="button"
              data-sound="toggle"
              onClick={() => {
                setRegionFilter('ALL');
                setSearchQuery('');
                setDirectOnly(false);
                setSavedOnly(false);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950"
            >
              Reset Destination Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredHubs.map((hub, idx) => {
              const isFeaturedCard = showAsymmetricFeature && idx === 0;
              const isSaved = savedCodes.includes(hub.code);
              const isCompared = compareCodes.includes(hub.code);
              const isFocused = focusedCode === hub.code;

              return (
                <article
                  key={hub.id}
                  className={`group rounded-xl border bg-white dark:bg-slate-900 overflow-hidden flex flex-col transition-colors ${
                    isFeaturedCard ? 'md:col-span-2 lg:col-span-2 lg:flex-row' : ''
                  } ${
                    isFocused
                      ? 'border-sky-500 dark:border-sky-500'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {/* Visual Media Container */}
                  <div
                    onClick={() => {
                      soundSystem.play('toggle');
                      setFocusedCode(hub.code);
                    }}
                    className={`relative overflow-hidden bg-slate-900 cursor-pointer ${
                      isFeaturedCard
                        ? 'aspect-[16/10] lg:aspect-auto lg:w-1/2 lg:min-h-[300px]'
                        : 'aspect-[4/3] w-full'
                    }`}
                  >
                    {!failedImages[hub.code] ? (
                      <img
                        src={hub.image}
                        alt={`${hub.city}, ${hub.country}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [hub.code]: true }))
                        }
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-sky-950 text-slate-200 p-6">
                        <Globe2 className="h-9 w-9 text-sky-400 mb-2" />
                        <span className="font-mono text-xl font-bold">{hub.code}</span>
                      </div>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />

                    {/* Top corner controls */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-100 bg-slate-950/60 backdrop-blur-sm px-2.5 py-1 rounded">
                        {hub.region} · {hub.clock.time} Local
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-sound="toggle"
                          title={isCompared ? 'Remove from comparison' : 'Compare destination'}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCompareHub(hub.code);
                          }}
                          className={`rounded px-2 py-1 text-[11px] font-semibold backdrop-blur-sm transition-colors ${
                            isCompared
                              ? 'bg-sky-500 text-slate-950'
                              : 'bg-slate-950/60 text-slate-100 hover:bg-slate-950/85'
                          }`}
                        >
                          {isCompared ? 'Comparing' : 'Compare'}
                        </button>
                        <button
                          type="button"
                          data-sound="toggle"
                          aria-label={`Bookmark ${hub.city}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSaveHub(hub.code);
                          }}
                          className={`rounded p-1.5 backdrop-blur-sm transition-colors ${
                            isSaved
                              ? 'bg-sky-500 text-slate-950'
                              : 'bg-slate-950/60 text-slate-100 hover:bg-slate-950/85'
                          }`}
                        >
                          <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </div>

                    {/* Bottom Photography Caption */}
                    <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between text-white">
                      <div>
                        <h3 className="font-display text-xl font-bold leading-tight">
                          {hub.city}
                        </h3>
                        <p className="text-xs text-slate-200">{hub.country}</p>
                      </div>
                      <span className="font-mono text-lg font-bold text-sky-300 tabular-nums">
                        {hub.code}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className={`p-5 flex flex-col justify-between flex-1 space-y-4 ${isFeaturedCard ? 'lg:p-6' : ''}`}>
                    <div className="space-y-2.5">
                      {/* Zero-pill unboxed metadata */}
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-slate-700 dark:text-slate-300">{hub.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{hub.terminalCount} Terminals</span>
                        <span aria-hidden="true">·</span>
                        <span>{hub.hasDirectFromOrigin ? 'Nonstop' : 'Connecting'}</span>
                      </div>

                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {hub.tagline}
                      </p>

                      <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1 pt-1">
                        <div className="flex items-center gap-2">
                          <TrainFront className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{hub.railTransit}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>Peak Season: {hub.bestMonths}</span>
                        </div>
                      </div>
                    </div>

                    {/* Footer Metric + Actions */}
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {originHub === 'ALL' ? 'Starting Economy Fare' : `From ${originHub} to ${hub.code}`}
                          </div>
                          <div className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                            {hub.lowestFareUsd != null
                              ? formatMoney(hub.lowestFareUsd, currency)
                              : 'Via Connection'}
                          </div>
                        </div>
                        <div className="text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          <div>{hub.totalConnections} flights scheduled</div>
                          <div>
                            {hub.shortestMinutes != null
                              ? `Shortest: ${formatFlightMinutes(hub.shortestMinutes)}`
                              : hub.clock.zone}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          data-sound="route"
                          onClick={() => handleBookDestination(hub.code)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors whitespace-nowrap"
                        >
                          Find Flights to {hub.code}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          data-sound="button"
                          onClick={() => setGuideCode(hub.code)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                        >
                          Hub Guide
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Corridor Logistics & Seasonal Reference Table */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
        <div className="mx-auto max-w-7xl px-4 py-10 space-y-6 sm:px-6 sm:py-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Global Corridor Schedule Matrix
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Direct route benchmark across terminals, block times, partner carriers, and published base tariffs.
              </p>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Showing top {Math.min(flights.length, 10)} verified international departures
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Corridor</th>
                  <th className="px-4 py-3 font-semibold">Carrier & Flight</th>
                  <th className="px-4 py-3 font-semibold">Departure Gate</th>
                  <th className="px-4 py-3 font-semibold">Block Time</th>
                  <th className="px-4 py-3 font-semibold">Economy Fare</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {flights.slice(0, 10).map((f) => (
                  <tr
                    key={f.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      <span className="font-mono font-bold">{f.origin.code}</span>
                      <span className="mx-1.5 text-slate-400">→</span>
                      <span className="font-mono font-bold">{f.destination.code}</span>
                      <span className="ml-2 text-slate-500 dark:text-slate-400 font-normal">
                        {f.origin.city} to {f.destination.city}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {f.airline.name} · <span className="font-mono">{f.flightNumber}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                      {f.terminal} / {f.gate}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                      {formatFlightMinutes(f.durationMinutes)} · {f.stops === 0 ? 'Nonstop' : `${f.stops} Stop`}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap tabular-nums">
                      {formatMoney(f.basePriceEconomy, currency)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        data-sound="route"
                        onClick={() => handleBookCorridor(f.origin.code, f.destination.code)}
                        className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                      >
                        Book Corridor
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Hub Guide Slide-Over Drawer */}
      <AnimatePresence>
        {guideHub && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setGuideCode(null)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative z-10 w-full max-w-xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full overflow-y-auto flex flex-col"
            >
              <div className="relative h-56 shrink-0 bg-slate-900">
                {!failedImages[guideHub.code] ? (
                  <img
                    src={guideHub.image}
                    alt={`${guideHub.city}, ${guideHub.country}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-slate-800 to-sky-950" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
                <button
                  type="button"
                  data-sound="button"
                  aria-label="Close hub guide"
                  onClick={() => setGuideCode(null)}
                  className="absolute top-4 right-4 rounded-lg bg-slate-950/70 p-2 text-white hover:bg-slate-950"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="absolute bottom-4 left-6 right-6 text-white">
                  <div className="font-mono text-sm font-bold text-sky-300">
                    {guideHub.code} · {guideHub.region}
                  </div>
                  <h2 className="font-display text-2xl font-bold">
                    {guideHub.city}, {guideHub.country}
                  </h2>
                  <p className="text-xs text-slate-200 mt-0.5">{guideHub.name}</p>
                </div>
              </div>

              <div className="p-6 space-y-6 flex-1">
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {guideHub.tagline}
                </p>

                {/* Essential Specs */}
                <div className="grid grid-cols-2 gap-4 border-y border-slate-200 dark:border-slate-800 py-4 text-xs">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" /> Local Time
                    </div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
                      {guideHub.clock.time} ({guideHub.clock.zone})
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5" /> Terminals
                    </div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-white mt-1">
                      {guideHub.terminals}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" /> Coordinates
                    </div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
                      {guideHub.lat.toFixed(3)}, {guideHub.lon.toFixed(3)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Navigation className="h-3.5 w-3.5" /> Local Currency
                    </div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-1">
                      {guideHub.localCurrency}
                    </div>
                  </div>
                </div>

                {/* Transit & Lounge Intelligence */}
                <div className="space-y-3 text-xs">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Airport Transit & Lounge Access
                  </h3>
                  <div className="space-y-2 text-slate-600 dark:text-slate-300">
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white">City Rail Link: </span>
                      {guideHub.railTransit}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white">Flagship Lounge: </span>
                      {guideHub.loungeHighlight}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white">Seasonal Climate: </span>
                      {guideHub.climate} · Best Months: {guideHub.bestMonths}
                    </div>
                  </div>
                  <ul className="space-y-1.5 pt-1 text-slate-600 dark:text-slate-300">
                    {guideHub.highlights.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Live Flights at This Hub */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Scheduled Flights at {guideHub.code}
                    </h3>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {guideHub.totalConnections} total flights
                    </span>
                  </div>
                  <div className="space-y-2">
                    {[...guideHub.inboundFlights, ...guideHub.outboundFlights].map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 font-mono font-bold text-slate-900 dark:text-white">
                            {f.origin.code === guideHub.code ? (
                              <PlaneTakeoff className="h-3.5 w-3.5 text-sky-500" />
                            ) : (
                              <PlaneLanding className="h-3.5 w-3.5 text-emerald-500" />
                            )}
                            <span>
                              {f.origin.code} → {f.destination.code}
                            </span>
                            <span className="text-slate-400 font-normal">({f.flightNumber})</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {f.airline.name} · {formatFlightMinutes(f.durationMinutes)} · {f.terminal} Gate {f.gate}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-sound="route"
                          onClick={() => {
                            setGuideCode(null);
                            handleBookCorridor(f.origin.code, f.destination.code);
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

              <div className="sticky bottom-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center gap-3">
                <button
                  type="button"
                  data-sound="route"
                  onClick={() => {
                    const code = guideHub.code;
                    setGuideCode(null);
                    handleBookDestination(code);
                  }}
                  className="flex-1 rounded-lg bg-slate-900 dark:bg-sky-500 py-2.5 text-xs font-semibold text-white dark:text-slate-950"
                >
                  Explore All Flights to {guideHub.code}
                </button>
                <button
                  type="button"
                  data-sound="route"
                  onClick={() => {
                    const code = guideHub.code;
                    setGuideCode(null);
                    setOriginHub(code);
                    toast.success(`Origin set to ${code}`);
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Set as Origin
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Side-by-Side Destination Comparison Modal */}
      <AnimatePresence>
        {compareDrawerOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCompareDrawerOpen(false)}
              className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-4xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Hub-to-Hub Operational Comparison
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Compare fares, flight counts, rail transfers, and local windows side by side.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-sound="toggle"
                    onClick={() => {
                      setCompareCodes([]);
                      setCompareDrawerOpen(false);
                    }}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white px-2 py-1"
                  >
                    Clear All
                  </button>
                  <button
                    type="button"
                    data-sound="button"
                    aria-label="Close comparison"
                    onClick={() => setCompareDrawerOpen(false)}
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
                      <th className="py-2.5 pr-4 font-semibold text-slate-500 dark:text-slate-400 w-40">Metric</th>
                      {compareHubs.map((h) => (
                        <th key={h.code} className="py-2.5 px-4">
                          <div className="font-mono text-base font-bold text-sky-600 dark:text-sky-400">{h.code}</div>
                          <div className="font-display text-sm font-bold text-slate-900 dark:text-white">{h.city}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Lowest Fare</td>
                      {compareHubs.map((h) => (
                        <td key={h.code} className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {h.lowestFareUsd != null ? formatMoney(h.lowestFareUsd, currency) : 'Via Connection'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Shortest Flight</td>
                      {compareHubs.map((h) => (
                        <td key={h.code} className="py-3 px-4 font-mono tabular-nums">
                          {h.shortestMinutes != null ? formatFlightMinutes(h.shortestMinutes) : '—'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Scheduled Flights</td>
                      {compareHubs.map((h) => (
                        <td key={h.code} className="py-3 px-4 font-mono tabular-nums">
                          {h.totalConnections} flights
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Local Time</td>
                      {compareHubs.map((h) => (
                        <td key={h.code} className="py-3 px-4 font-mono tabular-nums">
                          {h.clock.time} ({h.clock.zone})
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Terminals</td>
                      {compareHubs.map((h) => (
                        <td key={h.code} className="py-3 px-4 font-mono">
                          {h.terminals}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Rail Transfer</td>
                      {compareHubs.map((h) => (
                        <td key={h.code} className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {h.railTransit}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Best Travel Window</td>
                      {compareHubs.map((h) => (
                        <td key={h.code} className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {h.bestMonths}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-medium text-slate-500">Action</td>
                      {compareHubs.map((h) => (
                        <td key={h.code} className="py-3 px-4">
                          <button
                            type="button"
                            data-sound="route"
                            onClick={() => {
                              setCompareDrawerOpen(false);
                              handleBookDestination(h.code);
                            }}
                            className="rounded-lg bg-slate-900 dark:bg-sky-500 px-3 py-1.5 font-semibold text-white dark:text-slate-950"
                          >
                            Book {h.code}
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
