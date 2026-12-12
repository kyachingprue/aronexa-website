export interface FlightTicketData {
  flightNumber: string;
  airline: { code: string; name: string };
  aircraft: { model: string; registration: string };
  origin: { code: string; city: string; country: string };
  destination: { code: string; city: string; country: string };
  departureAt: string;
  arrivalAt: string;
  durationMinutes: number;
  stops: number;
  cabinClass: string;
  fare: { amount: number; currency: string };
  seatsAvailable: number;
  baggageAllowance: string;
  status: string;
  imageUrl: string;
  isDemo: boolean;
}

export interface FlightTicketRecord {
  id: number;
  code: string;
  data: FlightTicketData;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasStringFields(value: unknown, fields: string[]): boolean {
  return isRecord(value) && fields.every((field) => typeof value[field] === 'string');
}

export function isFlightTicketData(value: unknown): value is FlightTicketData {
  if (!isRecord(value)) return false;

  return (
    typeof value.flightNumber === 'string' &&
    hasStringFields(value.airline, ['code', 'name']) &&
    hasStringFields(value.aircraft, ['model', 'registration']) &&
    hasStringFields(value.origin, ['code', 'city', 'country']) &&
    hasStringFields(value.destination, ['code', 'city', 'country']) &&
    typeof value.departureAt === 'string' &&
    typeof value.arrivalAt === 'string' &&
    typeof value.durationMinutes === 'number' &&
    typeof value.stops === 'number' &&
    typeof value.cabinClass === 'string' &&
    isRecord(value.fare) &&
    typeof value.fare.amount === 'number' &&
    typeof value.fare.currency === 'string' &&
    typeof value.seatsAvailable === 'number' &&
    typeof value.baggageAllowance === 'string' &&
    typeof value.status === 'string' &&
    typeof value.imageUrl === 'string' &&
    typeof value.isDemo === 'boolean'
  );
}

export function isFlightTicketRecord(value: unknown): value is FlightTicketRecord {
  return (
    isRecord(value) &&
    typeof value.id === 'number' &&
    typeof value.code === 'string' &&
    isFlightTicketData(value.data)
  );
}
