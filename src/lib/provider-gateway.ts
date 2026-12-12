import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { aircraft, airlines, airports, flights } from '../db/schema.ts';

export interface GdsFlightQuery {
  originCode?: string;
  destinationCode?: string;
  departureDate?: string;
  cabinClass?: string;
  stops?: 'all' | 'direct' | 'connecting';
  airlineCode?: string;
  maxPrice?: number;
  sortBy?: 'cheapest' | 'fastest' | 'recommended';
}

export interface DuffelOfferDetails {
  offerId: string;
  totalAmount: number;
  currency: string;
  passengerCount: number;
  sliceCount: number;
  expiresAt: string | null;
}

export interface FlightSearchResult {
  id: number;
  flightNumber: string;
  airline: {
    id: number;
    code: string;
    name: string;
    logoColor: string;
    rating: string;
    alliance: string;
  };
  aircraft: {
    id: number;
    model: string;
    registration: string;
  };
  origin: {
    id: number;
    code: string;
    name: string;
    city: string;
    country: string;
    timezone: string;
  };
  destination: {
    id: number;
    code: string;
    name: string;
    city: string;
    country: string;
    timezone: string;
  };
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  stops: number;
  stopoverAirportCode: string | null;
  terminal: string;
  gate: string;
  crewLead: string;
  status: string;
  basePriceEconomy: number;
  basePricePremium: number;
  basePriceBusiness: number;
  basePriceFirst: number;
  availableSeats: number;
  providerSource: string;
  duffelOffer?: DuffelOfferDetails;
}

/**
 * Returns AeroNexa's PostgreSQL schedule inventory for non-live browse queries.
 */
export async function searchInventoryFlights(query: GdsFlightQuery): Promise<FlightSearchResult[]> {
  const allRows = await db
    .select({
      flight: flights,
      airline: airlines,
      plane: aircraft,
    })
    .from(flights)
    .innerJoin(airlines, eq(flights.airlineId, airlines.id))
    .innerJoin(aircraft, eq(flights.aircraftId, aircraft.id));

  const airportRows = await db.select().from(airports);
  const airportById = new Map(airportRows.map((a) => [a.id, a]));

  const providerSource = 'AERONEXA_POSTGRESQL_INVENTORY';

  let results: FlightSearchResult[] = allRows
    .map((r) => {
      const origin = airportById.get(r.flight.originAirportId);
      const destination = airportById.get(r.flight.destinationAirportId);
      if (!origin || !destination) return null;
      return {
        id: r.flight.id,
        flightNumber: r.flight.flightNumber,
        airline: {
          id: r.airline.id,
          code: r.airline.code,
          name: r.airline.name,
          logoColor: r.airline.logoColor,
          rating: r.airline.rating,
          alliance: r.airline.alliance,
        },
        aircraft: {
          id: r.plane.id,
          model: r.plane.model,
          registration: r.plane.registration,
        },
        origin: {
          id: origin.id,
          code: origin.code,
          name: origin.name,
          city: origin.city,
          country: origin.country,
          timezone: origin.timezone,
        },
        destination: {
          id: destination.id,
          code: destination.code,
          name: destination.name,
          city: destination.city,
          country: destination.country,
          timezone: destination.timezone,
        },
        departureTime: r.flight.departureTime.toISOString(),
        arrivalTime: r.flight.arrivalTime.toISOString(),
        durationMinutes: r.flight.durationMinutes,
        stops: r.flight.stops,
        stopoverAirportCode: r.flight.stopoverAirportCode,
        terminal: r.flight.terminal,
        gate: r.flight.gate,
        crewLead: r.flight.crewLead,
        status: r.flight.status,
        basePriceEconomy: Number(r.flight.basePriceEconomy),
        basePricePremium: Number(r.flight.basePricePremium),
        basePriceBusiness: Number(r.flight.basePriceBusiness),
        basePriceFirst: Number(r.flight.basePriceFirst),
        availableSeats: r.flight.availableSeats,
        providerSource,
      };
    })
    .filter((item): item is FlightSearchResult => item !== null);

  if (query.originCode) {
    const o = query.originCode.trim().toUpperCase();
    results = results.filter((f) => f.origin.code === o);
  }
  if (query.destinationCode) {
    const d = query.destinationCode.trim().toUpperCase();
    results = results.filter((f) => f.destination.code === d);
  }
  if (query.departureDate) {
    const targetDay = query.departureDate.slice(0, 10);
    const exactDayMatches = results.filter((f) => f.departureTime.slice(0, 10) === targetDay);
    if (exactDayMatches.length > 0) {
      results = exactDayMatches;
    }
  }
  if (query.stops === 'direct') {
    results = results.filter((f) => f.stops === 0);
  } else if (query.stops === 'connecting') {
    results = results.filter((f) => f.stops > 0);
  }
  if (query.airlineCode) {
    results = results.filter((f) => f.airline.code === query.airlineCode?.toUpperCase());
  }
  if (query.maxPrice) {
    results = results.filter((f) => {
      const price =
        query.cabinClass === 'FIRST'
          ? f.basePriceFirst
          : query.cabinClass === 'BUSINESS'
            ? f.basePriceBusiness
            : query.cabinClass === 'PREMIUM_ECONOMY'
              ? f.basePricePremium
              : f.basePriceEconomy;
      return price <= query.maxPrice!;
    });
  }

  if (query.sortBy === 'cheapest') {
    results.sort((a, b) => a.basePriceEconomy - b.basePriceEconomy);
  } else if (query.sortBy === 'fastest') {
    results.sort((a, b) => a.durationMinutes - b.durationMinutes);
  } else {
    results.sort((a, b) => {
      const scoreA = a.basePriceEconomy * 0.5 + a.durationMinutes * 0.4 + a.stops * 180;
      const scoreB = b.basePriceEconomy * 0.5 + b.durationMinutes * 0.4 + b.stops * 180;
      return scoreA - scoreB;
    });
  }

  return results;
}
