import {
  DuffelConfigurationError,
  DuffelProviderError,
  searchDuffelFlights,
  type DuffelCabinClass,
  type DuffelPassengerType,
  type DuffelSearchSlice,
} from '@/lib/duffel-flight-search';
import { searchInventoryFlights, type GdsFlightQuery } from '@/lib/provider-gateway';

const CABIN_CLASSES: Record<string, DuffelCabinClass> = {
  ECONOMY: 'economy',
  PREMIUM_ECONOMY: 'premium_economy',
  BUSINESS: 'business',
  FIRST: 'first',
};

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function readCount(params: URLSearchParams, name: string, defaultValue: number): number | null {
  const value = params.get(name);
  if (value === null) return defaultValue;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseMultiCitySlices(raw: string | null): DuffelSearchSlice[] | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(value) || value.length < 2 || value.length > 6) return null;

  const slices: DuffelSearchSlice[] = [];
  for (const leg of value) {
    if (!isRecord(leg)) return null;
    const record = leg;
    if (
      typeof record.origin !== 'string' ||
      typeof record.destination !== 'string' ||
      typeof record.date !== 'string'
    ) {
      return null;
    }
    slices.push({
      origin: record.origin.trim().toUpperCase(),
      destination: record.destination.trim().toUpperCase(),
      departureDate: record.date,
    });
  }
  return slices;
}

function isValidSlice(slice: DuffelSearchSlice): boolean {
  return (
    /^[A-Z]{3}$/.test(slice.origin) &&
    /^[A-Z]{3}$/.test(slice.destination) &&
    slice.origin !== slice.destination &&
    isValidDate(slice.departureDate)
  );
}

function readLocalInventoryQuery(params: URLSearchParams): GdsFlightQuery {
  const stops = params.get('stops');
  const sortBy = params.get('sortBy');
  const maxPriceValue = Number(params.get('maxPrice'));
  return {
    originCode: params.get('origin') ?? undefined,
    destinationCode: params.get('destination') ?? undefined,
    departureDate: params.get('date') ?? undefined,
    cabinClass: params.get('cabin') ?? undefined,
    stops: stops === 'direct' || stops === 'connecting' ? stops : 'all',
    airlineCode: params.get('airline') ?? undefined,
    maxPrice: Number.isFinite(maxPriceValue) && maxPriceValue > 0 ? maxPriceValue : undefined,
    sortBy:
      sortBy === 'cheapest' || sortBy === 'fastest' || sortBy === 'recommended'
        ? sortBy
        : 'recommended',
  };
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const origin = params.get('origin')?.trim().toUpperCase() ?? '';
  const destination = params.get('destination')?.trim().toUpperCase() ?? '';
  const departureDate = params.get('date') ?? '';

  if (params.get('source') === 'local' || !origin || !destination || !departureDate) {
    try {
      const flights = await searchInventoryFlights(readLocalInventoryQuery(params));
      return Response.json(
        {
          flights,
          total: flights.length,
          providerSource: 'AERONEXA_POSTGRESQL_INVENTORY',
        },
        { headers: { 'Cache-Control': 'private, max-age=5, stale-while-revalidate=15' } }
      );
    } catch (error) {
      console.error('Could not search PostgreSQL flight inventory:', error);
      return Response.json({ error: 'Flight inventory is temporarily unavailable.' }, { status: 500 });
    }
  }

  if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination) || origin === destination) {
    return Response.json({ error: 'Enter valid, different three-letter airport codes.' }, { status: 400 });
  }
  if (!isValidDate(departureDate)) {
    return Response.json({ error: 'Enter a valid departure date.' }, { status: 400 });
  }

  const tripType = params.get('tripType') ?? 'ONE_WAY';
  const cabinClass = CABIN_CLASSES[params.get('cabin')?.toUpperCase() ?? 'ECONOMY'];
  const adults = readCount(params, 'adults', 1);
  const children = readCount(params, 'children', 0);
  const infants = readCount(params, 'infants', 0);
  if (
    !cabinClass ||
    (tripType !== 'ONE_WAY' && tripType !== 'ROUND_TRIP' && tripType !== 'MULTI_CITY') ||
    adults === null ||
    children === null ||
    infants === null ||
    adults < 1 ||
    infants > adults ||
    adults + children + infants > 9
  ) {
    return Response.json({ error: 'The flight search details are invalid.' }, { status: 400 });
  }

  let slices: DuffelSearchSlice[] = [{ origin, destination, departureDate }];
  if (tripType === 'ROUND_TRIP') {
    const returnDate = params.get('returnDate') ?? '';
    if (!isValidDate(returnDate) || returnDate <= departureDate) {
      return Response.json({ error: 'Choose a return date after the departure date.' }, { status: 400 });
    }
    slices.push({ origin: destination, destination: origin, departureDate: returnDate });
  } else if (tripType === 'MULTI_CITY') {
    const multiCitySlices = parseMultiCitySlices(params.get('legs'));
    if (!multiCitySlices || multiCitySlices[0].origin !== origin || multiCitySlices[0].destination !== destination) {
      return Response.json({ error: 'Enter valid multi-city flight sectors.' }, { status: 400 });
    }
    slices = multiCitySlices;
  }

  if (!slices.every(isValidSlice)) {
    return Response.json({ error: 'One or more flight sectors are invalid.' }, { status: 400 });
  }

  const passengers: DuffelPassengerType[] = [
    ...Array.from({ length: adults }, () => 'adult' as const),
    ...Array.from({ length: children }, () => 'child' as const),
    ...Array.from({ length: infants }, () => 'infant_without_seat' as const),
  ];

  try {
    const flights = await searchDuffelFlights({ slices, passengers, cabinClass });
    return Response.json({ flights, total: flights.length, providerSource: 'DUFFEL_LIVE' });
  } catch (error) {
    if (error instanceof DuffelConfigurationError) {
      return Response.json({ error: 'Duffel flight search is not configured on the server.' }, { status: 503 });
    }
    if (error instanceof DuffelProviderError) {
      console.error('Duffel flight search failed:', { statusCode: error.statusCode });
      return Response.json(
        { error: 'Duffel flight search could not be completed. Please try again.' },
        { status: error.statusCode === 429 ? 503 : 502 }
      );
    }
    console.error('Unexpected Duffel flight search error:', error);
    return Response.json({ error: 'Duffel flight search could not be completed.' }, { status: 502 });
  }
}
