export type CabinClass = 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS' | 'FIRST';

export interface SeatLayoutItem {
  seatNumber: string;
  row: number;
  column: string;
  cabinClass: CabinClass;
  seatType: 'WINDOW' | 'MIDDLE' | 'AISLE';
  extraLegroom: boolean;
  price: number;
  status: 'AVAILABLE' | 'LOCKED' | 'RESERVED' | 'UNAVAILABLE';
  lockedBySessionId?: string;
}

const CURRENCY_RATES: Record<string, { symbol: string; rate: number }> = {
  USD: { symbol: '$', rate: 1.0 },
  EUR: { symbol: '€', rate: 0.92 },
  GBP: { symbol: '£', rate: 0.79 },
  SGD: { symbol: 'S$', rate: 1.34 },
  JPY: { symbol: '¥', rate: 149.5 },
  CHF: { symbol: 'CHF ', rate: 0.88 },
};

export function convertCurrency(amountUsd: number, currency: string): number {
  const entry = CURRENCY_RATES[currency.toUpperCase()] ?? CURRENCY_RATES.USD;
  const converted = amountUsd * entry.rate;
  if (currency.toUpperCase() === 'JPY') {
    return Math.round(converted);
  }
  return Math.round(converted * 100) / 100;
}

export function formatMoney(amountUsd: number, currency = 'USD'): string {
  const code = currency.toUpperCase();
  const entry = CURRENCY_RATES[code] ?? CURRENCY_RATES.USD;
  const value = convertCurrency(amountUsd, code);
  if (code === 'JPY') {
    return `${entry.symbol}${value.toLocaleString('en-US')}`;
  }
  return `${entry.symbol}${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function generatePNR(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export function generateTicketNumber(): string {
  const randomDigits = Math.floor(1000000000 + Math.random() * 9000000000);
  return `176-${randomDigits}`;
}

export interface PricingInput {
  outboundBasePrice: number;
  returnBasePrice?: number;
  adultCount: number;
  childCount: number;
  infantCount: number;
  extraBaggageKgTotal: number;
  seatFeeTotal: number;
  travelInsurance: boolean;
  coupon?: {
    discountType: 'PERCENTAGE' | 'FIXED';
    discountValue: number;
    minSpend: number;
  } | null;
}

export interface PricingBreakdown {
  subtotal: number;
  taxes: number;
  baggageFee: number;
  seatFee: number;
  insuranceFee: number;
  discountAmount: number;
  totalAmount: number;
  loyaltyPointsEarned: number;
}

export function calculateBookingPricing(input: PricingInput): PricingBreakdown {
  const legPrice = input.outboundBasePrice + (input.returnBasePrice ?? 0);
  const adultTotal = input.adultCount * legPrice;
  const childTotal = input.childCount * legPrice * 0.75;
  const infantTotal = input.infantCount * legPrice * 0.15;
  const subtotal = roundMoney(adultTotal + childTotal + infantTotal);

  const taxes = roundMoney(subtotal * 0.12 + (input.adultCount + input.childCount) * 28);
  const baggageFee = roundMoney((input.extraBaggageKgTotal / 10) * 35);
  const seatFee = roundMoney(input.seatFeeTotal);
  const totalPassengers = input.adultCount + input.childCount + input.infantCount;
  const insuranceFee = input.travelInsurance ? roundMoney(totalPassengers * 29) : 0;

  const preDiscount = roundMoney(subtotal + taxes + baggageFee + seatFee + insuranceFee);
  let discountAmount = 0;
  if (input.coupon && preDiscount >= input.coupon.minSpend) {
    if (input.coupon.discountType === 'PERCENTAGE') {
      discountAmount = roundMoney((subtotal * input.coupon.discountValue) / 100);
    } else {
      discountAmount = roundMoney(Math.min(input.coupon.discountValue, preDiscount));
    }
  }

  const totalAmount = roundMoney(Math.max(0, preDiscount - discountAmount));
  const loyaltyPointsEarned = Math.round(totalAmount * 1.5);

  return {
    subtotal,
    taxes,
    baggageFee,
    seatFee,
    insuranceFee,
    discountAmount,
    totalAmount,
    loyaltyPointsEarned,
  };
}

export function calculateRefundAmount(totalAmount: number, hoursBeforeDeparture: number): {
  refundAmount: number;
  policyLabel: string;
  refundRate: number;
} {
  if (hoursBeforeDeparture >= 72) {
    return {
      refundAmount: roundMoney(totalAmount),
      policyLabel: 'Full Refund (72+ hours prior)',
      refundRate: 1,
    };
  }
  if (hoursBeforeDeparture >= 24) {
    return {
      refundAmount: roundMoney(totalAmount * 0.8),
      policyLabel: '80% Standard Refund (24-72 hours prior)',
      refundRate: 0.8,
    };
  }
  if (hoursBeforeDeparture > 0) {
    return {
      refundAmount: roundMoney(totalAmount * 0.5),
      policyLabel: '50% Late Cancellation Refund (<24 hours)',
      refundRate: 0.5,
    };
  }
  return {
    refundAmount: 0,
    policyLabel: 'Non-refundable after departure',
    refundRate: 0,
  };
}

export function calculateAgentCommission(totalAmount: number, commissionRatePercent: number): number {
  return roundMoney((totalAmount * commissionRatePercent) / 100);
}

export function generateSeatMapForFlight(
  activeLocks: Array<{
    seatNumber: string;
    status: string;
    sessionId: string;
    expiresAt: Date;
  }>,
  unavailableSeats: string[] = ['14C', '14D']
): SeatLayoutItem[] {
  const now = new Date();
  const lockMap = new Map<string, { status: string; sessionId: string }>();
  for (const lock of activeLocks) {
    if (lock.status === 'RESERVED') {
      lockMap.set(lock.seatNumber, { status: 'RESERVED', sessionId: lock.sessionId });
    } else if (lock.status === 'LOCKED' && new Date(lock.expiresAt) > now) {
      lockMap.set(lock.seatNumber, { status: 'LOCKED', sessionId: lock.sessionId });
    }
  }

  const seats: SeatLayoutItem[] = [];

  // Rows 1-2: First Class (1-2-1 layout: A, D, G, K)
  for (let row = 1; row <= 2; row++) {
    const cols: Array<{ col: string; type: 'WINDOW' | 'AISLE' }> = [
      { col: 'A', type: 'WINDOW' },
      { col: 'D', type: 'AISLE' },
      { col: 'G', type: 'AISLE' },
      { col: 'K', type: 'WINDOW' },
    ];
    for (const c of cols) {
      const seatNumber = `${row}${c.col}`;
      const lock = lockMap.get(seatNumber);
      seats.push({
        seatNumber,
        row,
        column: c.col,
        cabinClass: 'FIRST',
        seatType: c.type,
        extraLegroom: true,
        price: 120,
        status: unavailableSeats.includes(seatNumber)
          ? 'UNAVAILABLE'
          : (lock?.status as SeatLayoutItem['status']) || 'AVAILABLE',
        lockedBySessionId: lock?.sessionId,
      });
    }
  }

  // Rows 3-6: Business Class (1-2-1 layout: A, D, G, K)
  for (let row = 3; row <= 6; row++) {
    const cols: Array<{ col: string; type: 'WINDOW' | 'AISLE' }> = [
      { col: 'A', type: 'WINDOW' },
      { col: 'D', type: 'AISLE' },
      { col: 'G', type: 'AISLE' },
      { col: 'K', type: 'WINDOW' },
    ];
    for (const c of cols) {
      const seatNumber = `${row}${c.col}`;
      const lock = lockMap.get(seatNumber);
      seats.push({
        seatNumber,
        row,
        column: c.col,
        cabinClass: 'BUSINESS',
        seatType: c.type,
        extraLegroom: true,
        price: 75,
        status: unavailableSeats.includes(seatNumber)
          ? 'UNAVAILABLE'
          : (lock?.status as SeatLayoutItem['status']) || 'AVAILABLE',
        lockedBySessionId: lock?.sessionId,
      });
    }
  }

  // Rows 7-10: Premium Economy (2-3-2 layout: A, C, D, E, G, H, K)
  for (let row = 7; row <= 10; row++) {
    const cols: Array<{ col: string; type: 'WINDOW' | 'MIDDLE' | 'AISLE' }> = [
      { col: 'A', type: 'WINDOW' },
      { col: 'C', type: 'AISLE' },
      { col: 'D', type: 'AISLE' },
      { col: 'E', type: 'MIDDLE' },
      { col: 'G', type: 'AISLE' },
      { col: 'H', type: 'AISLE' },
      { col: 'K', type: 'WINDOW' },
    ];
    for (const c of cols) {
      const seatNumber = `${row}${c.col}`;
      const lock = lockMap.get(seatNumber);
      seats.push({
        seatNumber,
        row,
        column: c.col,
        cabinClass: 'PREMIUM_ECONOMY',
        seatType: c.type,
        extraLegroom: row === 7,
        price: row === 7 ? 55 : 40,
        status: unavailableSeats.includes(seatNumber)
          ? 'UNAVAILABLE'
          : (lock?.status as SeatLayoutItem['status']) || 'AVAILABLE',
        lockedBySessionId: lock?.sessionId,
      });
    }
  }

  // Rows 11-22: Economy (3-3-3 layout simplified to 3-3: A, B, C, D, E, F)
  for (let row = 11; row <= 22; row++) {
    const cols: Array<{ col: string; type: 'WINDOW' | 'MIDDLE' | 'AISLE' }> = [
      { col: 'A', type: 'WINDOW' },
      { col: 'B', type: 'MIDDLE' },
      { col: 'C', type: 'AISLE' },
      { col: 'D', type: 'AISLE' },
      { col: 'E', type: 'MIDDLE' },
      { col: 'F', type: 'WINDOW' },
    ];
    for (const c of cols) {
      const seatNumber = `${row}${c.col}`;
      const lock = lockMap.get(seatNumber);
      const isExitRow = row === 11 || row === 16;
      const baseSeatPrice = isExitRow ? 35 : c.type === 'WINDOW' ? 18 : c.type === 'AISLE' ? 15 : 0;
      seats.push({
        seatNumber,
        row,
        column: c.col,
        cabinClass: 'ECONOMY',
        seatType: c.type,
        extraLegroom: isExitRow,
        price: baseSeatPrice,
        status: unavailableSeats.includes(seatNumber)
          ? 'UNAVAILABLE'
          : (lock?.status as SeatLayoutItem['status']) || 'AVAILABLE',
        lockedBySessionId: lock?.sessionId,
      });
    }
  }

  return seats;
}

export function roundMoney(val: number): number {
  return Math.round(val * 100) / 100;
}
