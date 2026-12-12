import type { FlightSearchResult } from './provider-gateway.ts';

export interface DuffelSearchSlice {
  origin: string;
  destination: string;
  departureDate: string;
}

export type DuffelPassengerType = 'adult' | 'child' | 'infant_without_seat';
export type DuffelCabinClass = 'economy' | 'premium_economy' | 'business' | 'first';

export interface DuffelSearchInput {
  slices: DuffelSearchSlice[];
  passengers: DuffelPassengerType[];
  cabinClass: DuffelCabinClass;
}

type JsonRecord = Record<string, unknown>;

export class DuffelConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DuffelConfigurationError';
  }
}

export class DuffelProviderError extends Error {
  readonly statusCode?: number;

  constructor(
    message: string,
    statusCode?: number
  ) {
    super(message);
    this.name = 'DuffelProviderError';
    this.statusCode = statusCode;
  }
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(record: JsonRecord, key: string): string | null {
  const value = record[key];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function readRecord(value: unknown): JsonRecord | null {
  return isRecord(value) ? value : null;
}

function readArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function parseDurationMinutes(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(value);
  if (!match) return null;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const seconds = Number(match[4] ?? 0);
  return Math.round(days * 1440 + hours * 60 + minutes + seconds / 60);
}

function mapAirport(value: unknown, fallbackCode: string, id: number): FlightSearchResult['origin'] {
  const airport = readRecord(value) ?? {};
  const code = readString(airport, 'iata_code') ?? fallbackCode;
  return {
    id,
    code,
    name: readString(airport, 'name') ?? code,
    city: readString(airport, 'city_name') ?? code,
    country: readString(airport, 'iata_country_code') ?? '',
    timezone: readString(airport, 'time_zone') ?? 'UTC',
  };
}

export function createDuffelOfferRequestBody(input: DuffelSearchInput) {
  return {
    data: {
      slices: input.slices.map((slice) => ({
        origin: slice.origin,
        destination: slice.destination,
        departure_date: slice.departureDate,
      })),
      passengers: input.passengers.map((type) => ({ type })),
      cabin_class: input.cabinClass,
    },
  };
}

export function normalizeDuffelOffers(
  payload: unknown,
  passengerCount: number
): FlightSearchResult[] {
  const root = readRecord(payload);
  const data = readRecord(root?.data);
  const offers = readArray(data?.offers);
  const results: FlightSearchResult[] = [];

  for (const candidate of offers) {
    const offer = readRecord(candidate);
    if (!offer) continue;

    const offerId = readString(offer, 'id');
    const totalAmount = Number(offer.total_amount);
    const currency = readString(offer, 'total_currency');
    const slices = readArray(offer.slices);
    const firstSlice = readRecord(slices[0]);
    const segments = readArray(firstSlice?.segments)
      .map(readRecord)
      .filter((segment): segment is JsonRecord => segment !== null);
    const firstSegment = segments[0];
    const lastSegment = segments[segments.length - 1];

    if (
      !offerId ||
      !Number.isFinite(totalAmount) ||
      !currency ||
      !/^[A-Z]{3}$/.test(currency) ||
      !firstSlice ||
      !firstSegment ||
      !lastSegment
    ) {
      continue;
    }

    const originCode = readString(readRecord(firstSlice.origin) ?? {}, 'iata_code') ?? '';
    const destinationCode = readString(readRecord(firstSlice.destination) ?? {}, 'iata_code') ?? '';
    if (!originCode || !destinationCode) continue;
    const origin = mapAirport(firstSlice.origin, originCode, results.length * 2 + 1);
    const destination = mapAirport(firstSlice.destination, destinationCode, results.length * 2 + 2);
    const carrier =
      readRecord(firstSegment.marketing_carrier) ??
      readRecord(firstSegment.operating_carrier) ??
      readRecord(offer.owner) ??
      {};
    const airlineCode = readString(carrier, 'iata_code') ?? '—';
    const airlineName = readString(carrier, 'name') ?? airlineCode;
    const carrierFlightNumber = readString(firstSegment, 'marketing_carrier_flight_number');
    const flightNumber = carrierFlightNumber ? `${airlineCode}${carrierFlightNumber}` : `Offer ${offerId}`;
    const departureTime = readString(firstSegment, 'departing_at');
    const arrivalTime = readString(lastSegment, 'arriving_at');
    if (!departureTime || !arrivalTime) continue;

    const farePerPassenger = totalAmount / Math.max(1, passengerCount);
    const durationMinutes =
      parseDurationMinutes(firstSlice.duration) ??
      segments.reduce((sum, segment) => sum + (parseDurationMinutes(segment.duration) ?? 0), 0);
    const firstDestinationCode =
      readString(readRecord(firstSegment.destination) ?? {}, 'iata_code') ?? null;

    results.push({
      id: -(results.length + 1),
      flightNumber,
      airline: {
        id: results.length + 1,
        code: airlineCode,
        name: airlineName,
        logoColor: '#0284C7',
        rating: '—',
        alliance: 'Independent',
      },
      aircraft: {
        id: results.length + 1,
        model: readString(readRecord(firstSegment.aircraft) ?? {}, 'name') ?? 'Aircraft details unavailable',
        registration: '—',
      },
      origin,
      destination,
      departureTime,
      arrivalTime,
      durationMinutes,
      stops: Math.max(0, segments.length - 1),
      stopoverAirportCode: segments.length > 1 ? firstDestinationCode : null,
      terminal: '—',
      gate: '—',
      crewLead: '—',
      status: 'SCHEDULED',
      basePriceEconomy: farePerPassenger,
      basePricePremium: farePerPassenger,
      basePriceBusiness: farePerPassenger,
      basePriceFirst: farePerPassenger,
      availableSeats: passengerCount,
      providerSource: 'DUFFEL_LIVE',
      duffelOffer: {
        offerId,
        totalAmount,
        currency,
        passengerCount,
        sliceCount: slices.length,
        expiresAt: readString(offer, 'expires_at'),
      },
    });
  }

  return results;
}

export async function searchDuffelFlights(input: DuffelSearchInput): Promise<FlightSearchResult[]> {
  const accessToken = process.env.DUFFEL_ACCESS_TOKEN?.trim();
  if (!accessToken || accessToken === 'duffel_test_your_actual_token') {
    throw new DuffelConfigurationError('Duffel access token is not configured.');
  }

  const configuredUrl = process.env.DUFFEL_API_URL?.trim() || 'https://api.duffel.com';
  let endpoint: URL;
  try {
    const baseUrl = new URL(configuredUrl);
    if (baseUrl.protocol !== 'https:' || baseUrl.username || baseUrl.password || baseUrl.search || baseUrl.hash) {
      throw new Error('Unsupported Duffel API URL.');
    }
    baseUrl.pathname = `${baseUrl.pathname.replace(/\/+$/, '')}/`;
    endpoint = new URL('air/offer_requests', baseUrl);
  } catch {
    throw new DuffelConfigurationError('Duffel API URL must be a valid HTTPS URL.');
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Duffel-Version': 'v2',
      },
      body: JSON.stringify(createDuffelOfferRequestBody(input)),
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new DuffelProviderError('Duffel flight search request failed.');
  }

  if (!response.ok) {
    throw new DuffelProviderError('Duffel rejected the flight search request.', response.status);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new DuffelProviderError('Duffel returned an invalid response.', response.status);
  }

  return normalizeDuffelOffers(payload, input.passengers.length);
}
