import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarPlus,
  ChartColumn,
  CircleAlert,
  ClipboardList,
  Clock3,
  LayoutDashboard,
  MapPin,
  Plane,
  Route,
  Sliders,
  UserRound,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { DashboardShell, useDashboardRoute, type NavItem } from '../../components/dashboard/DashboardShell.tsx';
import { AccountProfilePage } from '../../components/dashboard/AccountProfilePage.tsx';
import {
  useCreateFlightMutation,
  useGetAircraftQuery,
  useGetAirlinesQuery,
  useGetAirportsQuery,
  useGetAllFlightsQuery,
  useGetManifestQuery,
  useUpdateFlightMutation,
  type AircraftRecord,
  type AirlineRecord,
  type AirportRecord,
  type OperatorManifestRecord,
} from '../../store/services/api.ts';

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Operations Overview', icon: LayoutDashboard },
  { id: 'schedule', label: 'Flight Operations', icon: Sliders },
  { id: 'create', label: 'Schedule New Flight', icon: CalendarPlus },
  { id: 'manifest', label: 'Passenger Manifest', icon: ClipboardList },
  { id: 'fleet', label: 'Fleet & Airlines', icon: Building2 },
  { id: 'routes', label: 'Route Network', icon: Route },
  { id: 'analytics', label: 'Traffic Analytics', icon: ChartColumn },
  { id: 'profile', label: 'Profile Settings', icon: UserRound },
];

export function OperatorDashboard() {
  const [activeTab, setActiveTab] = useDashboardRoute('/dashboard/operator', NAV_ITEMS);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFlightId, setSelectedFlightId] = useState<number | null>(null);
  const [newFlight, setNewFlight] = useState({
    flightNumber: 'AN 920',
    airlineId: 1,
    aircraftId: 1,
    originAirportId: 1,
    destinationAirportId: 2,
    departureTime: '',
    durationMinutes: 420,
    terminal: 'T3',
    gate: 'A18',
    crewLead: 'Capt. Elena Rostova',
    basePriceEconomy: 510,
    basePricePremium: 940,
    basePriceBusiness: 2290,
    basePriceFirst: 4400,
  });

  const needsFlights = ['overview', 'schedule', 'manifest', 'routes', 'analytics'].includes(activeTab);
  const needsAirlines = activeTab === 'create' || activeTab === 'fleet';
  const needsAircraft = ['overview', 'create', 'fleet', 'analytics'].includes(activeTab);
  const needsAirports = activeTab === 'create';
  const { data: flightsData, isLoading: loadingFlights } = useGetAllFlightsQuery(undefined, {
    skip: !needsFlights,
  });
  const { data: airlinesData, isLoading: loadingAirlines } = useGetAirlinesQuery(undefined, {
    skip: !needsAirlines,
  });
  const { data: aircraftData, isLoading: loadingAircraft } = useGetAircraftQuery(undefined, {
    skip: !needsAircraft,
  });
  const { data: airportsData, isLoading: loadingAirports } = useGetAirportsQuery(undefined, {
    skip: !needsAirports,
  });
  const airlines: AirlineRecord[] = airlinesData?.airlines ?? [];
  const aircraft: AircraftRecord[] = aircraftData?.aircraft ?? [];
  const airports: AirportRecord[] = airportsData?.airports ?? [];
  const allFlights = flightsData?.flights ?? [];
  const flights = allFlights.filter(
    (f) =>
      !searchQuery ||
      f.flightNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.origin.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.destination.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.origin.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.destination.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.airline.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.status.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const manifestFlightId = allFlights.some((flight) => flight.id === selectedFlightId)
    ? selectedFlightId
    : allFlights[0]?.id ?? null;
  const { data: manifestData, isLoading: loadingManifest } = useGetManifestQuery(
    manifestFlightId ?? 0,
    { skip: activeTab !== 'manifest' || manifestFlightId === null }
  );
  const manifest: OperatorManifestRecord[] = manifestData?.manifest ?? [];

  const [createFlight, { isLoading: creating }] = useCreateFlightMutation();
  const [updateFlight] = useUpdateFlightMutation();
  const aircraftById = new Map(aircraft.map((item) => [item.id, item]));
  const airlineById = new Map(airlines.map((item) => [item.id, item]));
  const defaultAirlineId = airlines.some((airline) => airline.id === newFlight.airlineId)
    ? newFlight.airlineId
    : airlines[0]?.id ?? 0;
  const defaultAircraftId = aircraft.some((item) => item.id === newFlight.aircraftId)
    ? newFlight.aircraftId
    : aircraft[0]?.id ?? 0;
  const defaultOriginId = airports.some((airport) => airport.id === newFlight.originAirportId)
    ? newFlight.originAirportId
    : airports[0]?.id ?? 0;
  const destinationAirports = airports.filter((airport) => airport.id !== defaultOriginId);
  const defaultDestinationId = destinationAirports.some(
    (airport) => airport.id === newFlight.destinationAirportId
  )
    ? newFlight.destinationAirportId
    : destinationAirports[0]?.id ?? 0;
  const routeGroups = new Map<
    string,
    {
      key: string;
      origin: string;
      destination: string;
      originCity: string;
      destinationCity: string;
      flights: number;
      delayed: number;
      available: number;
      occupied: number;
      capacity: number;
    }
  >();

  allFlights.forEach((flight) => {
    const key = `${flight.origin.code}-${flight.destination.code}`;
    const capacity = Number(aircraftById.get(flight.aircraft.id)?.totalSeats ?? flight.availableSeats);
    const available = Math.min(flight.availableSeats, capacity);
    const route = routeGroups.get(key) ?? {
      key,
      origin: flight.origin.code,
      destination: flight.destination.code,
      originCity: flight.origin.city,
      destinationCity: flight.destination.city,
      flights: 0,
      delayed: 0,
      available: 0,
      occupied: 0,
      capacity: 0,
    };
    route.flights += 1;
    route.delayed += flight.status === 'DELAYED' ? 1 : 0;
    route.available += available;
    route.occupied += Math.max(0, capacity - available);
    route.capacity += capacity;
    routeGroups.set(key, route);
  });
  const routes = Array.from(routeGroups.values()).sort((a, b) => b.flights - a.flights);

  const capacityChart = allFlights.slice(0, 8).map((f) => {
    const totalSeats = Number(aircraftById.get(f.aircraft.id)?.totalSeats ?? f.availableSeats);
    const available = Math.min(f.availableSeats, totalSeats);
    return {
      flight: f.flightNumber,
      available,
      occupied: Math.max(0, totalSeats - available),
    };
  });
  const statusChart = ['SCHEDULED', 'BOARDING', 'IN_AIR', 'DELAYED', 'LANDED'].map((status) => ({
    status: status.replace('_', ' '),
    flights: allFlights.filter((flight) => flight.status === status).length,
  }));
  const totalCapacity = routes.reduce((total, route) => total + route.capacity, 0);
  const totalOccupied = routes.reduce((total, route) => total + route.occupied, 0);
  const occupancyRate = totalCapacity ? Math.round((totalOccupied / totalCapacity) * 100) : 0;
  const airportCount = new Set(
    allFlights.flatMap((flight) => [flight.origin.code, flight.destination.code])
  ).size;

  const handleStatusChange = async (id: number, status: string, gate?: string) => {
    try {
      await updateFlight({ id, patch: { status, gate } }).unwrap();
      toast.success('Flight operational status updated');
    } catch {
      toast.error('Failed to update flight');
    }
  };

  const handleCreateFlight = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createFlight({
        ...newFlight,
        airlineId: defaultAirlineId,
        aircraftId: defaultAircraftId,
        originAirportId: defaultOriginId,
        destinationAirportId: defaultDestinationId,
      }).unwrap();
      toast.success(`Scheduled flight ${newFlight.flightNumber}`);
      setActiveTab('schedule');
    } catch (error: unknown) {
      const message =
        typeof error === 'object' &&
        error !== null &&
        'data' in error &&
        typeof error.data === 'object' &&
        error.data !== null &&
        'error' in error.data &&
        typeof error.data.error === 'string'
          ? error.data.error
          : 'Could not schedule flight';
      toast.error(message);
    }
  };

  return (
    <DashboardShell
      roleLabel="Airline Operations"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      isLoadingData={
        loadingFlights || loadingAirlines || loadingAircraft || loadingAirports || loadingManifest
      }
    >
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 p-6 text-white sm:p-8">
            <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-sky-300/10" />
            <div className="pointer-events-none absolute -right-1 -top-11 h-44 w-44 rounded-full border border-sky-300/10" />
            <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  Live operations
                </div>
                <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  Airline operations center
                </h1>
                <p className="mt-2 max-w-xl text-sm text-slate-300">
                  Your flight network at a glance. Monitor schedules, passenger capacity, and route performance in one place.
                </p>
              </div>
              <button
                type="button"
                data-sound="dashboardRoute"
                onClick={() => setActiveTab('create')}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-950/30 transition-colors hover:bg-sky-400"
              >
                <CalendarPlus className="h-4 w-4" />
                Schedule a flight
              </button>
            </div>
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('schedule')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-sky-500/60 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Flights in network</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{allFlights.length}</div>
              <div className="mt-2 text-[11px] text-slate-500">{routes.length} active route pairs</div>
            </button>
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('fleet')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-sky-500/60 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Active Aircraft</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{aircraft.length}</div>
              <div className="mt-2 text-[11px] text-slate-500">{airportCount} airports served</div>
            </button>
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('manifest')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-sky-500/60 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Boarding / In-Air</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-sky-600 tabular-nums">
                {allFlights.filter((f) => f.status === 'BOARDING' || f.status === 'IN_AIR').length}
              </div>
              <div className="mt-2 text-[11px] text-slate-500">Flights boarding or airborne</div>
            </button>
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('schedule')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-sky-500/60 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Delayed Sectors</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-600 tabular-nums">
                {allFlights.filter((f) => f.status === 'DELAYED').length}
              </div>
              <div className="mt-2 text-[11px] text-slate-500">{occupancyRate}% network seat utilization</div>
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold">Seat capacity by flight</h2>
                  <p className="mt-1 text-xs text-slate-500">Occupied and remaining seats from current fleet capacity</p>
                </div>
                <button type="button" onClick={() => setActiveTab('analytics')} className="text-xs font-semibold text-sky-600 hover:text-sky-700 dark:text-sky-400">
                  View analytics <ArrowRight className="ml-1 inline h-3 w-3" />
                </button>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={capacityChart}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                    <XAxis dataKey="flight" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="occupied" stackId="a" fill="#0284C7" />
                    <Bar dataKey="available" stackId="a" fill="#94A3B8" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold">Route network</h2>
                  <p className="mt-1 text-xs text-slate-500">Most active city pairs</p>
                </div>
                <MapPin className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              </div>
              <div className="space-y-2">
                {routes.slice(0, 4).map((route) => (
                  <button
                    key={route.key}
                    type="button"
                    onClick={() => setActiveTab('routes')}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-100 px-3 py-3 text-left transition-colors hover:border-sky-300 hover:bg-sky-50/70 dark:border-slate-800 dark:hover:border-sky-800 dark:hover:bg-sky-950/30"
                  >
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 font-mono text-xs font-bold">
                        {route.origin}<span className="text-sky-500">→</span>{route.destination}
                      </span>
                      <span className="mt-1 block truncate text-[11px] text-slate-500">{route.originCity} to {route.destinationCity}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-mono text-sm font-semibold">{route.flights}</span>
                      <span className="text-[10px] text-slate-500">flights</span>
                    </span>
                  </button>
                ))}
                {routes.length === 0 && <p className="py-8 text-center text-xs text-slate-500">No route data available yet.</p>}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {NAV_ITEMS.filter((item) => !['overview', 'schedule', 'create'].includes(item.id)).map((item) => {
              const Icon = item.icon;
              return (
                <button key={item.id} type="button" onClick={() => setActiveTab(item.id)} className="group flex min-h-16 items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition-all hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-800">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{item.label}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-500">{item.id === 'manifest' ? 'Review ticketed passengers' : item.id === 'fleet' ? 'Aircraft and airline inventory' : item.id === 'routes' ? 'Explore destinations and sectors' : 'Performance and capacity trends'}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-sky-600" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'schedule' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3">Flight</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Terminal / Gate</th>
                <th className="px-4 py-3">Captain</th>
                <th className="px-4 py-3">Operational Status</th>
                <th className="px-4 py-3 text-right">Seats Left</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {allFlights.map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-3 font-mono font-bold text-sky-600">{f.flightNumber}</td>
                  <td className="px-4 py-3 font-mono">{f.origin.code} → {f.destination.code}</td>
                  <td className="px-4 py-3">
                    <input
                      type="text"
                      defaultValue={f.gate}
                      onBlur={(e) => {
                        if (e.target.value !== f.gate) handleStatusChange(f.id, f.status, e.target.value);
                      }}
                      className="w-16 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 font-mono text-xs"
                    />
                  </td>
                  <td className="px-4 py-3 text-xs">{f.crewLead}</td>
                  <td className="px-4 py-3">
                    <select
                      value={f.status}
                      onChange={(e) => handleStatusChange(f.id, e.target.value)}
                      className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-medium"
                    >
                      {['SCHEDULED', 'BOARDING', 'DEPARTED', 'IN_AIR', 'LANDED', 'DELAYED', 'CANCELLED'].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{f.availableSeats}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'create' && (
        <form
          onSubmit={handleCreateFlight}
          className="max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-bold">Schedule New Flight Sector</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              required
              placeholder="Flight Number (e.g. AN 920)"
              value={newFlight.flightNumber}
              onChange={(e) => setNewFlight({ ...newFlight, flightNumber: e.target.value })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Crew Lead"
              value={newFlight.crewLead}
              onChange={(e) => setNewFlight({ ...newFlight, crewLead: e.target.value })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <select
              value={defaultAirlineId}
              onChange={(e) => setNewFlight({ ...newFlight, airlineId: Number(e.target.value) })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            >
              {airlines.map((a) => (
                <option key={a.id} value={a.id}>{a.code} · {a.name}</option>
              ))}
            </select>
            <select
              value={defaultAircraftId}
              onChange={(e) => setNewFlight({ ...newFlight, aircraftId: Number(e.target.value) })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            >
              {aircraft.map((ac) => (
                <option key={ac.id} value={ac.id}>{ac.registration} · {ac.model}</option>
              ))}
            </select>
            <select
              value={defaultOriginId}
              onChange={(e) => setNewFlight({ ...newFlight, originAirportId: Number(e.target.value) })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            >
              {airports.map((ap) => (
                <option key={ap.id} value={ap.id}>Origin: {ap.code} · {ap.city}</option>
              ))}
            </select>
            <select
              value={defaultDestinationId}
              onChange={(e) => setNewFlight({ ...newFlight, destinationAirportId: Number(e.target.value) })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            >
              {destinationAirports.map((ap) => (
                <option key={ap.id} value={ap.id}>Dest: {ap.code} · {ap.city}</option>
              ))}
            </select>
            <input
              required
              type="datetime-local"
              value={newFlight.departureTime}
              onChange={(e) => setNewFlight({ ...newFlight, departureTime: e.target.value })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <input
              required
              type="number"
              min={30}
              max={2160}
              placeholder="Flight duration (minutes)"
              value={newFlight.durationMinutes}
              onChange={(e) => setNewFlight({ ...newFlight, durationMinutes: Number(e.target.value) })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Terminal"
              value={newFlight.terminal}
              onChange={(e) => setNewFlight({ ...newFlight, terminal: e.target.value })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Gate"
              value={newFlight.gate}
              onChange={(e) => setNewFlight({ ...newFlight, gate: e.target.value })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={1}
              placeholder="Economy Base Fare ($)"
              value={newFlight.basePriceEconomy}
              onChange={(e) => setNewFlight({ ...newFlight, basePriceEconomy: Number(e.target.value) })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            {([
              ['basePricePremium', 'Premium economy fare ($)'],
              ['basePriceBusiness', 'Business fare ($)'],
              ['basePriceFirst', 'First class fare ($)'],
            ] as const).map(([field, label]) => (
              <input
                key={field}
                type="number"
                min={1}
                placeholder={label}
                value={newFlight[field]}
                onChange={(e) => setNewFlight({ ...newFlight, [field]: Number(e.target.value) })}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            ))}
          </div>
          <button
            type="submit"
            disabled={creating || !defaultAirlineId || !defaultAircraftId || !defaultOriginId || !defaultDestinationId}
            className="rounded-lg bg-sky-600 px-5 py-2.5 text-xs font-semibold text-white"
          >
            {creating ? 'Publishing Schedule...' : 'Publish Flight Schedule'}
          </button>
        </form>
      )}

      {activeTab === 'manifest' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <label className="text-sm font-semibold">Select Flight Manifest:</label>
            <select
              value={manifestFlightId ?? ''}
              onChange={(e) => setSelectedFlightId(e.target.value ? Number(e.target.value) : null)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            >
              {flights.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.flightNumber} · {f.origin.code} → {f.destination.code}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3">Seat</th>
                  <th className="px-4 py-3">Passenger</th>
                  <th className="px-4 py-3">PNR</th>
                  <th className="px-4 py-3">Ticket Number</th>
                  <th className="px-4 py-3">Meal</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {manifest.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500 text-xs">
                      No passengers ticketed on this sector yet.
                    </td>
                  </tr>
                ) : (
                  manifest.map((row) => (
                    <tr key={row.ticketNumber}>
                      <td className="px-4 py-3 font-mono font-bold">{row.seatNumber}</td>
                      <td className="px-4 py-3">{row.passengerName}</td>
                      <td className="px-4 py-3 font-mono text-sky-600">{row.pnr}</td>
                      <td className="px-4 py-3 font-mono text-xs">{row.ticketNumber}</td>
                      <td className="px-4 py-3 text-xs">{row.mealPreference}</td>
                      <td className="px-4 py-3">{row.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'fleet' && (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-xl font-bold">Fleet & airline inventory</h1>
            <p className="mt-1 text-sm text-slate-500">Aircraft availability and partner airlines from your operations inventory.</p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {aircraft.map((ac) => {
              const assignedFlights = allFlights.filter((flight) => flight.aircraft.id === ac.id).length;
              return (
                <div key={ac.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">{ac.registration} · {airlineById.get(ac.airlineId)?.code ?? '—'}</div>
                      <div className="mt-1 font-display text-base font-bold">{ac.model}</div>
                    </div>
                    <Plane className="h-5 w-5 shrink-0 text-slate-400" />
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <div><div className="font-mono text-lg font-bold">{ac.totalSeats}</div><div className="text-[11px] text-slate-500">Total seats</div></div>
                    <div><div className="font-mono text-lg font-bold">{assignedFlights}</div><div className="text-[11px] text-slate-500">Scheduled flights</div></div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Aircraft status</span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{ac.status}</span>
                  </div>
                </div>
              );
            })}
            {aircraft.length === 0 && <p className="col-span-full rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">No aircraft are available in the fleet inventory.</p>}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 font-display text-base font-semibold">Airline partners</h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {airlines.map((airline) => (
                <div key={airline.id} className="flex items-center gap-3 rounded-lg border border-slate-100 p-3 dark:border-slate-800">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">{airline.code}</span>
                  <span className="min-w-0"><span className="block truncate text-sm font-semibold">{airline.name}</span><span className="block truncate text-[11px] text-slate-500">{airline.alliance || 'Independent'}</span></span>
                </div>
              ))}
              {airlines.length === 0 && <p className="text-sm text-slate-500">No airline partners are available.</p>}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'routes' && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-display text-xl font-bold">Route network</h1>
              <p className="mt-1 text-sm text-slate-500">Explore active city pairs, flight frequency, and available seat inventory.</p>
            </div>
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 dark:bg-sky-950/40 dark:text-sky-300">
              <MapPin className="h-3.5 w-3.5" /> {airportCount} airports · {routes.length} routes
            </span>
          </div>
          {routes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">Route data will appear when flights are added to the schedule.</div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {routes.map((route) => {
                const utilization = route.capacity ? Math.round((route.occupied / route.capacity) * 100) : 0;
                const routeFlights = allFlights.filter((flight) => `${flight.origin.code}-${flight.destination.code}` === route.key);
                return (
                  <section key={route.key} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 font-mono text-base font-bold">
                          {route.origin}<span className="text-sky-500">→</span>{route.destination}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{route.originCity} to {route.destinationCity}</p>
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{route.flights} flights</span>
                    </div>
                    <div className="mt-5 grid grid-cols-3 gap-3">
                      <div><div className="font-mono text-lg font-bold">{route.available}</div><div className="text-[10px] text-slate-500 sm:text-xs">Seats open</div></div>
                      <div><div className="font-mono text-lg font-bold">{utilization}%</div><div className="text-[10px] text-slate-500 sm:text-xs">Seat utilization</div></div>
                      <div><div className="font-mono text-lg font-bold">{route.delayed}</div><div className="text-[10px] text-slate-500 sm:text-xs">Delayed</div></div>
                    </div>
                    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400" style={{ width: `${utilization}%` }} />
                    </div>
                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      {routeFlights.slice(0, 3).map((flight) => (
                        <div key={flight.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-semibold text-sky-700 dark:text-sky-300">{flight.flightNumber}</span>
                          <span className="text-slate-500">{new Date(flight.departureTime).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold dark:bg-slate-800">{flight.status.replace('_', ' ')}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-xl font-bold">Traffic analytics</h1>
            <p className="mt-1 text-sm text-slate-500">Live operational mix and capacity trends derived from your current flight schedule.</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center justify-between text-xs text-slate-500">Seat utilization <Activity className="h-4 w-4 text-sky-600" /></div><div className="mt-2 font-mono text-2xl font-bold">{occupancyRate}%</div><div className="mt-1 text-xs text-slate-500">{totalOccupied} occupied of {totalCapacity} total seats</div></div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center justify-between text-xs text-slate-500">Delayed sectors <CircleAlert className="h-4 w-4 text-amber-500" /></div><div className="mt-2 font-mono text-2xl font-bold">{allFlights.filter((flight) => flight.status === 'DELAYED').length}</div><div className="mt-1 text-xs text-slate-500">Across {routes.length} active routes</div></div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center justify-between text-xs text-slate-500">Scheduled sectors <Clock3 className="h-4 w-4 text-violet-500" /></div><div className="mt-2 font-mono text-2xl font-bold">{allFlights.filter((flight) => flight.status === 'SCHEDULED').length}</div><div className="mt-1 text-xs text-slate-500">Ready for upcoming operations</div></div>
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-semibold">Flight status mix</h2>
              <p className="mt-1 text-xs text-slate-500">Current counts by operational state</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusChart}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                    <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="flights" fill="#0284C7" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-semibold">Route seat capacity</h2>
              <p className="mt-1 text-xs text-slate-500">Available seats on the busiest sectors</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={routes.slice(0, 7).map((route) => ({ route: `${route.origin}–${route.destination}`, available: route.available, occupied: route.occupied }))}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                    <XAxis dataKey="route" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="occupied" stackId="seats" fill="#0284C7" />
                    <Bar dataKey="available" stackId="seats" fill="#94A3B8" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'profile' && <AccountProfilePage />}
    </DashboardShell>
  );
}
