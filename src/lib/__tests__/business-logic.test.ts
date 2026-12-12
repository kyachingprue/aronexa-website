import { describe, expect, it } from 'vitest';
import {
  calculateAgentCommission,
  calculateBookingPricing,
  calculateRefundAmount,
  convertCurrency,
  generatePNR,
  generateSeatMapForFlight,
  generateTicketNumber,
} from '../business-logic.ts';

describe('AeroNexa Aviation Business Logic', () => {
  it('generates valid 6-char PNR and 13-digit ticket numbers', () => {
    const pnr = generatePNR();
    const ticket = generateTicketNumber();
    expect(pnr).toMatch(/^[A-Z2-9]{6}$/);
    expect(ticket).toMatch(/^176-\d{10}$/);
  });

  it('calculates multi-passenger pricing with coupon and travel insurance accurately', () => {
    const pricing = calculateBookingPricing({
      outboundBasePrice: 500,
      returnBasePrice: 400,
      adultCount: 2,
      childCount: 1,
      infantCount: 1,
      extraBaggageKgTotal: 20,
      seatFeeTotal: 55,
      travelInsurance: true,
      coupon: {
        discountType: 'PERCENTAGE',
        discountValue: 10,
        minSpend: 500,
      },
    });

    // Leg = 900. 2 adults = 1800, 1 child (0.75) = 675, 1 infant (0.15) = 135 -> subtotal 2610
    expect(pricing.subtotal).toBe(2610);
    expect(pricing.baggageFee).toBe(70); // (20/10)*35
    expect(pricing.seatFee).toBe(55);
    expect(pricing.insuranceFee).toBe(116); // 4 * 29
    expect(pricing.discountAmount).toBe(261); // 10% of 2610
    expect(pricing.totalAmount).toBeGreaterThan(2500);
    expect(pricing.loyaltyPointsEarned).toBe(Math.round(pricing.totalAmount * 1.5));
  });

  it('enforces tiered airline refund cancellation rules', () => {
    expect(calculateRefundAmount(1000, 96).refundAmount).toBe(1000);
    expect(calculateRefundAmount(1000, 36).refundAmount).toBe(800);
    expect(calculateRefundAmount(1000, 10).refundAmount).toBe(500);
    expect(calculateRefundAmount(1000, -2).refundAmount).toBe(0);
  });

  it('computes agent commission accurately', () => {
    expect(calculateAgentCommission(1659.8, 6.5)).toBe(107.89);
  });

  it('converts USD to supported currencies', () => {
    expect(convertCurrency(100, 'USD')).toBe(100);
    expect(convertCurrency(100, 'EUR')).toBe(92);
    expect(convertCurrency(100, 'JPY')).toBe(14950);
  });

  it('respects active seat locks and ignores expired seat locks', () => {
    const future = new Date(Date.now() + 600_000);
    const past = new Date(Date.now() - 600_000);
    const seats = generateSeatMapForFlight([
      { seatNumber: '4A', status: 'RESERVED', sessionId: 's1', expiresAt: future },
      { seatNumber: '4D', status: 'LOCKED', sessionId: 's2', expiresAt: future },
      { seatNumber: '4G', status: 'LOCKED', sessionId: 's3', expiresAt: past },
    ]);

    expect(seats.find((s) => s.seatNumber === '4A')?.status).toBe('RESERVED');
    expect(seats.find((s) => s.seatNumber === '4D')?.status).toBe('LOCKED');
    expect(seats.find((s) => s.seatNumber === '4G')?.status).toBe('AVAILABLE');
  });
});
