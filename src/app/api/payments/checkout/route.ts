import { createHash } from 'node:crypto';
import { and, eq, gt, inArray } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import {
  bookingPassengers,
  bookings,
  coupons,
  flights,
  payments,
  seatLocks,
} from '@/db/schema.ts';
import { calculateBookingPricing, convertCurrency, generatePNR } from '@/lib/business-logic.ts';
import { resolveUserFromToken } from '@/lib/auth-server.ts';
import { getStripeClient } from '@/lib/stripe-client.ts';

type PassengerInput = {
  firstName: string;
  lastName: string;
  passengerType: 'ADULT' | 'CHILD' | 'INFANT';
  dateOfBirth: string;
  passportNumber: string;
  nationality: string;
  outboundSeat: string;
  returnSeat?: string | null;
  extraBaggageKg: number;
  mealPreference: string;
};

type CheckoutInput = {
  outboundFlightId: number;
  returnFlightId?: number | null;
  cabinClass: 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS' | 'FIRST';
  tripType: 'ONE_WAY' | 'ROUND_TRIP' | 'MULTI_CITY';
  sessionId: string;
  promoCode?: string;
  travelInsurance: boolean;
  currency: string;
  contactEmail?: string;
  contactPhone?: string;
  idempotencyKey: string;
  passengers: PassengerInput[];
};

const CABIN_CLASSES = ['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST'];
const CURRENCIES = ['USD', 'EUR', 'GBP', 'SGD', 'JPY', 'CHF'];
const PASSENGER_TYPES = ['ADULT', 'CHILD', 'INFANT'];

function isPassengerInput(value: unknown): value is PassengerInput {
  if (typeof value !== 'object' || value === null) return false;
  const passenger = value as Record<string, unknown>;
  return (
    typeof passenger.firstName === 'string' &&
    passenger.firstName.trim().length > 0 &&
    passenger.firstName.trim().length <= 100 &&
    typeof passenger.lastName === 'string' &&
    passenger.lastName.trim().length > 0 &&
    passenger.lastName.trim().length <= 100 &&
    typeof passenger.passengerType === 'string' &&
    PASSENGER_TYPES.includes(passenger.passengerType) &&
    typeof passenger.dateOfBirth === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(passenger.dateOfBirth) &&
    typeof passenger.passportNumber === 'string' &&
    passenger.passportNumber.trim().length > 0 &&
    passenger.passportNumber.trim().length <= 50 &&
    typeof passenger.nationality === 'string' &&
    /^[A-Za-z]{2}$/.test(passenger.nationality) &&
    typeof passenger.outboundSeat === 'string' &&
    passenger.outboundSeat.trim().length > 0 &&
    typeof passenger.extraBaggageKg === 'number' &&
    Number.isFinite(passenger.extraBaggageKg) &&
    passenger.extraBaggageKg >= 0 &&
    passenger.extraBaggageKg <= 100 &&
    typeof passenger.mealPreference === 'string' &&
    passenger.mealPreference.length <= 100
  );
}

function parseInput(value: unknown): CheckoutInput | null {
  if (typeof value !== 'object' || value === null) return null;
  const input = value as Record<string, unknown>;
  if (
    typeof input.outboundFlightId !== 'number' ||
    !Number.isSafeInteger(input.outboundFlightId) ||
    (input.returnFlightId != null &&
      (typeof input.returnFlightId !== 'number' || !Number.isSafeInteger(input.returnFlightId))) ||
    typeof input.cabinClass !== 'string' ||
    !CABIN_CLASSES.includes(input.cabinClass) ||
    typeof input.tripType !== 'string' ||
    !['ONE_WAY', 'ROUND_TRIP', 'MULTI_CITY'].includes(input.tripType) ||
    typeof input.sessionId !== 'string' ||
    input.sessionId.length < 8 ||
    input.sessionId.length > 128 ||
    typeof input.travelInsurance !== 'boolean' ||
    typeof input.currency !== 'string' ||
    !CURRENCIES.includes(input.currency.toUpperCase()) ||
    typeof input.idempotencyKey !== 'string' ||
    input.idempotencyKey.length < 8 ||
    input.idempotencyKey.length > 255 ||
    !Array.isArray(input.passengers) ||
    input.passengers.length < 1 ||
    input.passengers.length > 9 ||
    !input.passengers.every(isPassengerInput) ||
    (input.promoCode != null && typeof input.promoCode !== 'string') ||
    (input.contactEmail != null && typeof input.contactEmail !== 'string') ||
    (input.contactPhone != null && typeof input.contactPhone !== 'string')
  ) {
    return null;
  }

  const passengers = input.passengers as PassengerInput[];
  const outboundSeats = passengers.map((passenger) => passenger.outboundSeat.trim());
  if (new Set(outboundSeats).size !== outboundSeats.length) return null;
  if (input.tripType === 'ROUND_TRIP' && !input.returnFlightId) return null;

  return {
    outboundFlightId: input.outboundFlightId,
    returnFlightId: input.returnFlightId as number | null | undefined,
    cabinClass: input.cabinClass as CheckoutInput['cabinClass'],
    tripType: input.tripType as CheckoutInput['tripType'],
    sessionId: input.sessionId,
    promoCode: input.promoCode as string | undefined,
    travelInsurance: input.travelInsurance,
    currency: input.currency.toUpperCase(),
    contactEmail: input.contactEmail as string | undefined,
    contactPhone: input.contactPhone as string | undefined,
    idempotencyKey: input.idempotencyKey,
    passengers,
  };
}

function priceForCabin(
  flight: typeof flights.$inferSelect,
  cabinClass: CheckoutInput['cabinClass']
): number {
  if (cabinClass === 'FIRST') return Number(flight.basePriceFirst);
  if (cabinClass === 'BUSINESS') return Number(flight.basePriceBusiness);
  if (cabinClass === 'PREMIUM_ECONOMY') return Number(flight.basePricePremium);
  return Number(flight.basePriceEconomy);
}

function majorAmountInMinorUnits(amount: number, currency: string): number {
  return Math.round(amount * (currency === 'JPY' ? 1 : 100));
}

function readCheckoutSessionId(metadataJson: string | null): string | null {
  if (!metadataJson) return null;
  try {
    const metadata: unknown = JSON.parse(metadataJson);
    if (typeof metadata !== 'object' || metadata === null || Array.isArray(metadata)) return null;
    const sessionId = (metadata as Record<string, unknown>).checkoutSessionId;
    return typeof sessionId === 'string' ? sessionId : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length).trim()
    : '';
  if (!token) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const user = await resolveUserFromToken(token);
  if (!user) {
    return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
  }

  let input: CheckoutInput | null;
  try {
    input = parseInput(await request.json());
  } catch {
    input = null;
  }
  if (!input) {
    return NextResponse.json({ error: 'Invalid checkout details' }, { status: 400 });
  }

  const appUrl = process.env.APP_URL?.replace(/\/+$/, '');
  if (!appUrl) {
    return NextResponse.json({ error: 'APP_URL is not configured on the server' }, { status: 503 });
  }
  const bookingDashboardUrl = `${appUrl}/dashboard/${user.role.toLowerCase()}/bookings`;
  const checkoutSuccessUrl = (sessionId: string) =>
    `${bookingDashboardUrl}?checkout=success&session_id=${sessionId}`;

  let stripe;
  try {
    stripe = getStripeClient();
  } catch (error) {
    console.error('Stripe checkout configuration error:', error);
    return NextResponse.json({ error: 'Stripe payments are not configured' }, { status: 503 });
  }

  try {
    const flightIds = [input.outboundFlightId, ...(input.returnFlightId ? [input.returnFlightId] : [])];
    const flightRows = await db.select().from(flights).where(inArray(flights.id, flightIds));
    const outboundFlight = flightRows.find((flight) => flight.id === input.outboundFlightId);
    const returnFlight = input.returnFlightId
      ? flightRows.find((flight) => flight.id === input.returnFlightId)
      : undefined;
    if (!outboundFlight || outboundFlight.status === 'CANCELLED') {
      return NextResponse.json({ error: 'Selected outbound flight is unavailable' }, { status: 409 });
    }
    if (input.returnFlightId && (!returnFlight || returnFlight.status === 'CANCELLED')) {
      return NextResponse.json({ error: 'Selected return flight is unavailable' }, { status: 409 });
    }
    if (
      returnFlight &&
      (returnFlight.originAirportId !== outboundFlight.destinationAirportId ||
        returnFlight.destinationAirportId !== outboundFlight.originAirportId)
    ) {
      return NextResponse.json({ error: 'Return flight does not match the outbound itinerary' }, { status: 400 });
    }

    const passengerSeats = input.passengers.map((passenger) => passenger.outboundSeat.trim());
    const now = new Date();
    const locks = await db
      .select()
      .from(seatLocks)
      .where(
        and(
          eq(seatLocks.flightId, input.outboundFlightId),
          eq(seatLocks.sessionId, input.sessionId),
          eq(seatLocks.userId, user.id),
          inArray(seatLocks.seatNumber, passengerSeats),
          gt(seatLocks.expiresAt, now)
        )
      );
    if (
      locks.length !== passengerSeats.length ||
      locks.some((lock) => !['LOCKED', 'RESERVED'].includes(lock.status))
    ) {
      return NextResponse.json({ error: 'One or more selected seats are no longer reserved' }, { status: 409 });
    }

    let coupon: typeof coupons.$inferSelect | undefined;
    if (input.promoCode?.trim()) {
      const [foundCoupon] = await db
        .select()
        .from(coupons)
        .where(
          and(
            eq(coupons.code, input.promoCode.trim().toUpperCase()),
            eq(coupons.isActive, true),
            gt(coupons.expiresAt, now)
          )
        )
        .limit(1);
      if (!foundCoupon || foundCoupon.usedCount >= foundCoupon.maxUses) {
        return NextResponse.json({ error: 'Promo code is invalid or expired' }, { status: 400 });
      }
      coupon = foundCoupon;
    }

    const pricing = calculateBookingPricing({
      outboundBasePrice: priceForCabin(outboundFlight, input.cabinClass),
      returnBasePrice: returnFlight ? priceForCabin(returnFlight, input.cabinClass) : undefined,
      adultCount: input.passengers.filter((passenger) => passenger.passengerType === 'ADULT').length,
      childCount: input.passengers.filter((passenger) => passenger.passengerType === 'CHILD').length,
      infantCount: input.passengers.filter((passenger) => passenger.passengerType === 'INFANT').length,
      extraBaggageKgTotal: input.passengers.reduce((sum, passenger) => sum + passenger.extraBaggageKg, 0),
      seatFeeTotal: locks.reduce((sum, lock) => sum + Number(lock.price), 0),
      travelInsurance: input.travelInsurance,
      coupon: coupon
        ? {
            discountType: coupon.discountType as 'PERCENTAGE' | 'FIXED',
            discountValue: Number(coupon.discountValue),
            minSpend: Number(coupon.minSpend),
          }
        : null,
    });
    if (coupon && pricing.discountAmount === 0) {
      return NextResponse.json({ error: 'Booking does not meet the promo code minimum spend' }, { status: 400 });
    }

    const chargeAmount = convertCurrency(pricing.totalAmount, input.currency);
    const amountInMinorUnits = majorAmountInMinorUnits(chargeAmount, input.currency);
    if (amountInMinorUnits < 1) {
      return NextResponse.json({ error: 'The calculated payment amount is invalid' }, { status: 400 });
    }

    const paymentKey = createHash('sha256')
      .update(`${user.id}:${input.idempotencyKey}`)
      .digest('hex');
    const [existingPayment] = await db
      .select()
      .from(payments)
      .where(eq(payments.idempotencyKey, paymentKey))
      .limit(1);
    let bookingId: number;
    const expiryDate = new Date(Date.now() + 35 * 60 * 1000);
    if (existingPayment) {
      if (existingPayment.status !== 'PENDING') {
        const paidSessionId = readCheckoutSessionId(existingPayment.metadataJson);
        if (existingPayment.status === 'SUCCEEDED' && paidSessionId) {
          return NextResponse.json({
            url: checkoutSuccessUrl(encodeURIComponent(paidSessionId)),
          });
        }
        return NextResponse.json({ error: 'This payment attempt has already ended' }, { status: 409 });
      }
      if (
        existingPayment.currency !== input.currency ||
        Number(existingPayment.amount) !== Number(chargeAmount.toFixed(2))
      ) {
        return NextResponse.json({ error: 'Checkout details changed; start a new booking' }, { status: 409 });
      }
      const existingSessionId = readCheckoutSessionId(existingPayment.metadataJson);
      if (existingSessionId) {
        const existingSession = await stripe.checkout.sessions.retrieve(existingSessionId);
        if (existingSession.payment_status === 'paid') {
          return NextResponse.json({
            url: checkoutSuccessUrl(encodeURIComponent(existingSession.id)),
          });
        }
        if (existingSession.url) return NextResponse.json({ url: existingSession.url });
        return NextResponse.json({ error: 'This checkout session is no longer available' }, { status: 409 });
      }
      bookingId = existingPayment.bookingId;
    } else {
      const contactEmail = input.contactEmail?.trim() || user.email;
      if (!contactEmail.includes('@') || contactEmail.length > 254) {
        return NextResponse.json({ error: 'A valid contact email is required' }, { status: 400 });
      }
      bookingId = await db.transaction(async (tx) => {
        const [booking] = await tx
          .insert(bookings)
          .values({
            pnr: generatePNR(),
            userId: user.id,
            agentId: user.role === 'AGENT' ? user.id : null,
            outboundFlightId: outboundFlight.id,
            returnFlightId: returnFlight?.id ?? null,
            cabinClass: input.cabinClass,
            tripType: input.tripType,
            status: 'PENDING',
            paymentStatus: 'PENDING',
            subtotal: pricing.subtotal.toFixed(2),
            taxes: pricing.taxes.toFixed(2),
            baggageFee: pricing.baggageFee.toFixed(2),
            seatFee: pricing.seatFee.toFixed(2),
            insuranceFee: pricing.insuranceFee.toFixed(2),
            discountAmount: pricing.discountAmount.toFixed(2),
            totalAmount: pricing.totalAmount.toFixed(2),
            currency: 'USD',
            promoCode: coupon?.code ?? null,
            travelInsurance: input.travelInsurance,
            loyaltyPointsEarned: pricing.loyaltyPointsEarned,
            contactEmail,
            contactPhone: input.contactPhone?.trim() || null,
            expiresAt: expiryDate,
          })
          .returning({ id: bookings.id });
        if (!booking) throw new Error('Could not create pending booking');

        await tx.insert(bookingPassengers).values(
          input.passengers.map((passenger) => ({
            bookingId: booking.id,
            firstName: passenger.firstName.trim(),
            lastName: passenger.lastName.trim(),
            passengerType: passenger.passengerType,
            dateOfBirth: passenger.dateOfBirth,
            passportNumber: passenger.passportNumber.trim(),
            nationality: passenger.nationality.toUpperCase(),
            outboundSeat: passenger.outboundSeat.trim(),
            returnSeat: passenger.returnSeat?.trim() || null,
            baggageAllowanceKg: input.cabinClass === 'ECONOMY' ? 23 : 40,
            extraBaggageKg: passenger.extraBaggageKg,
            mealPreference: passenger.mealPreference.trim().slice(0, 100),
          }))
        );
        await tx.insert(payments).values({
          bookingId: booking.id,
          userId: user.id,
          provider: 'STRIPE',
          providerIntentId: `pending_${paymentKey}`,
          amount: chargeAmount.toFixed(2),
          currency: input.currency,
          status: 'PENDING',
          idempotencyKey: paymentKey,
          metadataJson: JSON.stringify({ seatSessionId: input.sessionId }),
        });
        await tx
          .update(seatLocks)
          .set({ expiresAt: expiryDate })
          .where(
            and(
              eq(seatLocks.flightId, input.outboundFlightId),
              eq(seatLocks.sessionId, input.sessionId),
              inArray(seatLocks.seatNumber, passengerSeats)
            )
          );
        return booking.id;
      });
    }

    const checkoutSession = await stripe.checkout.sessions.create(
      {
        mode: 'payment',
        customer_email: input.contactEmail?.trim() || user.email,
        client_reference_id: String(bookingId),
        metadata: { bookingId: String(bookingId), userId: String(user.id) },
        payment_intent_data: {
          metadata: { bookingId: String(bookingId), userId: String(user.id) },
        },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: input.currency.toLowerCase(),
              unit_amount: amountInMinorUnits,
              product_data: {
                name: `AeroNexa airfare: ${outboundFlight.flightNumber}`,
                description: `${input.passengers.length} traveler(s), ${input.cabinClass.replaceAll('_', ' ')}`,
              },
            },
          },
        ],
        success_url: checkoutSuccessUrl('{CHECKOUT_SESSION_ID}'),
        cancel_url: `${appUrl}/?checkout=cancelled`,
        expires_at: Math.floor(expiryDate.getTime() / 1000),
      },
      { idempotencyKey: paymentKey }
    );
    await db
      .update(payments)
      .set({
        providerIntentId: checkoutSession.id,
        metadataJson: JSON.stringify({
          seatSessionId: input.sessionId,
          checkoutSessionId: checkoutSession.id,
        }),
        updatedAt: new Date(),
      })
      .where(and(eq(payments.idempotencyKey, paymentKey), eq(payments.status, 'PENDING')));

    if (!checkoutSession.url) {
      if (checkoutSession.payment_status === 'paid') {
        return NextResponse.json({
          url: checkoutSuccessUrl(encodeURIComponent(checkoutSession.id)),
        });
      }
      throw new Error('Stripe did not return a checkout URL');
    }
    return NextResponse.json({ url: checkoutSession.url });
  } catch (error) {
    console.error('Could not create Stripe checkout session:', error);
    return NextResponse.json({ error: 'Unable to start secure checkout' }, { status: 500 });
  }
}
