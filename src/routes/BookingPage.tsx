import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Lock, LogIn, ShieldCheck, Ticket, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { LoadingIndicator } from '../components/shared/LoadingIndicator.tsx';
import { InteractiveSeatMap } from '../components/booking/InteractiveSeatMap.tsx';
import {
  assignOutboundSeat,
  setBookingExtras,
  setBookingStep,
  updatePassenger,
} from '../store/slices/bookingSlice.ts';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import {
  useGetFlightSeatsQuery,
  useLockSeatsMutation,
} from '../store/services/api.ts';
import {
  calculateBookingPricing,
  formatMoney,
  type SeatLayoutItem,
} from '../lib/business-logic.ts';
import { soundSystem } from '../lib/sound-system.ts';

const STEPS = [
  '1. Flight Review',
  '2. Passengers',
  '3. Seat Selection',
  '4. Baggage & Extras',
  '5. Payment',
];

function getSeatMapErrorMessage(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    error.status === 404
  ) {
    return 'This flight is not in the bookable schedule. Return to flight search and choose an available flight.';
  }
  return 'Seat availability could not be loaded. Check the PostgreSQL connection and migrations, then retry.';
}

export function BookingPage() {
  const dispatch = useAppDispatch();
  const booking = useAppSelector((s) => s.booking);
  const { user, token } = useAppSelector((s) => s.auth);
  const currency = useAppSelector((s) => s.ui.currency);

  const [activePaxIndex, setActivePaxIndex] = useState(0);
  const [promoInput, setPromoInput] = useState(booking.promoCode || '');
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [authenticationRequired, setAuthenticationRequired] = useState(false);
  const requiresAuthentication = authenticationRequired || !user || !token;

  const flightId = booking.outboundFlight?.id ?? 0;
  const {
    data: seatsData,
    error: seatMapError,
    isLoading: isLoadingSeats,
    isError: seatMapFailed,
    refetch: refetchSeats,
  } = useGetFlightSeatsQuery(flightId, {
    skip: !flightId,
  });
  const [lockSeats, { isLoading: lockingSeats }] = useLockSeatsMutation();

  const seats = useMemo(() => seatsData?.seats ?? [], [seatsData]);

  const seatFeeTotal = useMemo(() => {
    return booking.passengers.reduce((sum, p) => {
      const seat = seats.find((s) => s.seatNumber === p.outboundSeat);
      return sum + (seat?.price ?? 0);
    }, 0);
  }, [booking.passengers, seats]);

  const pricing = useMemo(() => {
    return calculateBookingPricing({
      outboundBasePrice: (() => {
        const f = booking.outboundFlight;
        if (!f) return 0;
        if (booking.cabinClass === 'FIRST') return f.basePriceFirst;
        if (booking.cabinClass === 'BUSINESS') return f.basePriceBusiness;
        if (booking.cabinClass === 'PREMIUM_ECONOMY') return f.basePricePremium;
        return f.basePriceEconomy;
      })(),
      returnBasePrice: (() => {
        const f = booking.returnFlight;
        if (!f) return undefined;
        if (booking.cabinClass === 'FIRST') return f.basePriceFirst;
        if (booking.cabinClass === 'BUSINESS') return f.basePriceBusiness;
        if (booking.cabinClass === 'PREMIUM_ECONOMY') return f.basePricePremium;
        return f.basePriceEconomy;
      })(),
      adultCount: booking.passengers.filter((p) => p.passengerType === 'ADULT').length,
      childCount: booking.passengers.filter((p) => p.passengerType === 'CHILD').length,
      infantCount: booking.passengers.filter((p) => p.passengerType === 'INFANT').length,
      extraBaggageKgTotal: booking.passengers.reduce((a, p) => a + p.extraBaggageKg, 0),
      seatFeeTotal,
      travelInsurance: booking.travelInsurance,
      coupon: booking.appliedCoupon,
    });
  }, [booking, seatFeeTotal]);

  if (!booking.outboundFlight) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 text-center space-y-4 sm:px-6 sm:py-20">
        <Ticket className="mx-auto h-10 w-10 text-sky-600" />
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Select a Flight to Begin Booking
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Choose an outbound schedule from the Flight Search engine to configure passengers and reserve seats.
        </p>
        <Link
          to="/flights"
          className="inline-flex rounded-lg bg-slate-900 dark:bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-950"
        >
          Browse Available Flights
        </Link>
      </div>
    );
  }

  const flight = booking.outboundFlight;

  const handleSeatClick = (seat: SeatLayoutItem) => {
    if (booking.passengers.some((p, i) => i !== activePaxIndex && p.outboundSeat === seat.seatNumber)) {
      toast.info('Seat already assigned to another traveler in your party');
      return;
    }
    dispatch(assignOutboundSeat({ passengerIndex: activePaxIndex, seatNumber: seat.seatNumber }));
    if (activePaxIndex < booking.passengers.length - 1) {
      setActivePaxIndex(activePaxIndex + 1);
    }
  };

  const handleLockAndContinue = async () => {
    if (seatMapFailed || !seatsData) {
      soundSystem.play('error');
      toast.error(getSeatMapErrorMessage(seatMapError));
      return;
    }

    const selected = booking.passengers.map((p) => p.outboundSeat).filter(Boolean);
    if (selected.length < booking.passengers.length) {
      soundSystem.play('error');
      toast.error(`Please select seats for all ${booking.passengers.length} passenger(s)`);
      return;
    }
    try {
      await lockSeats({
        flightId: flight.id,
        seatNumbers: selected,
        sessionId: booking.seatSessionId,
      }).unwrap();
      soundSystem.play('success');
      toast.success('Seats locked for 10 minutes with concurrency protection');
      dispatch(setBookingStep(4));
    } catch (err: unknown) {
      soundSystem.play('error');
      const errorMessage =
        typeof err === 'object' &&
        err !== null &&
        'data' in err &&
        typeof err.data === 'object' &&
        err.data !== null &&
        'error' in err.data &&
        typeof err.data.error === 'string'
          ? err.data.error
          : 'One of your selected seats was just claimed. Please re-select.';
      toast.error(errorMessage);
      refetchSeats();
    }
  };

  const handleValidateCoupon = async () => {
    if (!promoInput.trim()) return;
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: promoInput.trim(), subtotal: pricing.subtotal }),
      });
      const json = await res.json();
      if (!res.ok) {
        soundSystem.play('error');
        toast.error(json.error || 'Invalid promo code');
        return;
      }
      dispatch(setBookingExtras({ promoCode: json.coupon.code, appliedCoupon: json.coupon }));
      soundSystem.play('success');
      toast.success(`Applied promo code ${json.coupon.code}`);
    } catch {
      soundSystem.play('error');
      toast.error('Unable to validate promo code');
    }
  };

  const handleCompletePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !user) {
      setAuthenticationRequired(true);
      return;
    }

    const idempotencyKey = `idem_${booking.seatSessionId}_${flight.id}`;
    setSubmittingBooking(true);
    try {
      const response = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          outboundFlightId: flight.id,
          returnFlightId: booking.returnFlight?.id ?? null,
          cabinClass: booking.cabinClass,
          tripType: booking.tripType,
          sessionId: booking.seatSessionId,
          promoCode: booking.appliedCoupon?.code,
          travelInsurance: booking.travelInsurance,
          currency,
          contactEmail: booking.contactEmail || user.email,
          contactPhone: booking.contactPhone,
          idempotencyKey,
          passengers: booking.passengers,
        }),
      });
      if (response.status === 401) {
        setAuthenticationRequired(true);
        toast.info('Your session expired. Sign in again to finish this booking.');
        setSubmittingBooking(false);
        return;
      }
      const result = await response.json();
      if (!response.ok || typeof result.url !== 'string') {
        throw new Error(result.error || 'Unable to start secure Stripe checkout');
      }
      window.location.assign(result.url);
    } catch (err: unknown) {
      soundSystem.play('error');
      toast.error(err instanceof Error ? err.message : 'Payment could not be started');
      setSubmittingBooking(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-8 sm:px-6 sm:py-10">
      {requiresAuthentication && (
        <section
          aria-labelledby="booking-auth-title"
          className="flex flex-col gap-4 rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-50 to-cyan-50 p-5 dark:border-sky-900/70 dark:from-slate-900 dark:to-sky-950/60 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-sky-700 shadow-sm dark:bg-slate-800 dark:text-cyan-300">
              <Ticket className="h-5 w-5" />
            </span>
            <div>
              <h2 id="booking-auth-title" className="font-display text-base font-bold text-slate-900 dark:text-white">
                Sign in to book this ticket
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-5 text-slate-600 dark:text-slate-300">
                Your selected flight is saved in this session. Sign in or create an account to complete the reservation and receive your e-ticket.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 pl-14 sm:pl-0">
            <Link
              to="/login"
              state={{ from: '/booking' }}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-cyan-400"
            >
              <LogIn className="h-4 w-4" /> Sign in
            </Link>
            <Link
              to="/register"
              state={{ from: '/booking' }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-sky-400 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-700 dark:hover:text-cyan-300"
            >
              <UserPlus className="h-4 w-4" /> Create account
            </Link>
          </div>
        </section>
      )}

      {/* Progress Steps */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
        {STEPS.map((label, idx) => {
          const stepNum = idx + 1;
          const active = booking.step === stepNum;
          const done = booking.step > stepNum;
          return (
            <div
              key={label}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                active
                  ? 'bg-sky-600 text-white'
                  : done
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400'
              }`}
            >
              {label}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Step Viewport */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          {booking.step === 1 && (
            <div className="space-y-6">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Review Selected Flight Itinerary
              </h2>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{flight.airline.name} · {flight.flightNumber}</span>
                  <span>{flight.aircraft.model}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white">{flight.origin.code}</div>
                    <div className="text-xs text-slate-500">{flight.origin.city} · {new Date(flight.departureTime).toUTCString().slice(0, 22)}</div>
                  </div>
                  <div className="text-xs font-medium text-sky-600 dark:text-sky-400">
                    {booking.cabinClass.replace('_', ' ')}
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white">{flight.destination.code}</div>
                    <div className="text-xs text-slate-500">{flight.destination.city} · {new Date(flight.arrivalTime).toUTCString().slice(0, 22)}</div>
                  </div>
                </div>
              </div>

              {booking.returnFlight && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-2">
                  <div className="text-xs font-semibold text-sky-600">Return Sector · {booking.returnFlight.flightNumber}</div>
                  <div className="flex items-center justify-between text-sm">
                    <span>{booking.returnFlight.origin.code} → {booking.returnFlight.destination.code}</span>
                    <span className="font-mono">{new Date(booking.returnFlight.departureTime).toUTCString().slice(0, 22)}</span>
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => dispatch(setBookingStep(2))}
                  className="rounded-lg bg-slate-900 dark:bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-950"
                >
                  Continue to Passenger Details
                </button>
              </div>
            </div>
          )}

          {booking.step === 2 && (
            <div className="space-y-6">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Passenger Manifest & Contact Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Contact Email for e-Ticket
                  </label>
                  <input
                    type="email"
                    required
                    value={booking.contactEmail}
                    onChange={(e) => dispatch(setBookingExtras({ contactEmail: e.target.value }))}
                    placeholder="traveler@domain.com"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Mobile Phone (Flight Alerts)
                  </label>
                  <input
                    type="tel"
                    value={booking.contactPhone}
                    onChange={(e) => dispatch(setBookingExtras({ contactPhone: e.target.value }))}
                    placeholder="+1 415 555 0199"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {booking.passengers.map((pax, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-4"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Passenger {idx + 1} · {pax.passengerType}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      placeholder="First / Given Name"
                      value={pax.firstName}
                      onChange={(e) =>
                        dispatch(updatePassenger({ index: idx, patch: { firstName: e.target.value } }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      placeholder="Last / Family Name"
                      value={pax.lastName}
                      onChange={(e) =>
                        dispatch(updatePassenger({ index: idx, patch: { lastName: e.target.value } }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      placeholder="Passport Number"
                      value={pax.passportNumber}
                      onChange={(e) =>
                        dispatch(updatePassenger({ index: idx, patch: { passportNumber: e.target.value } }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                    <input
                      type="date"
                      value={pax.dateOfBirth}
                      onChange={(e) =>
                        dispatch(updatePassenger({ index: idx, patch: { dateOfBirth: e.target.value } }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                    <select
                      value={pax.mealPreference}
                      onChange={(e) =>
                        dispatch(updatePassenger({ index: idx, patch: { mealPreference: e.target.value } }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                    >
                      <option value="Standard">Standard Meal</option>
                      <option value="Asian Vegetarian">Asian Vegetarian</option>
                      <option value="Halal">Halal</option>
                      <option value="Gluten-Free">Gluten-Free</option>
                    </select>
                  </div>
                </div>
              ))}

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => dispatch(setBookingStep(1))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const invalid = booking.passengers.some(
                      (p) => !p.firstName.trim() || !p.lastName.trim() || p.passportNumber.trim().length < 4
                    );
                    if (invalid || !booking.contactEmail.includes('@')) {
                      toast.error('Please enter valid names, passport numbers, and contact email');
                      return;
                    }
                    dispatch(setBookingStep(3));
                  }}
                  className="rounded-lg bg-slate-900 dark:bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-950"
                >
                  Select Aircraft Seats
                </button>
              </div>
            </div>
          )}

          {booking.step === 3 && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Interactive Aircraft Seat Map
                </h2>
                <div className="flex items-center gap-2">
                  {booking.passengers.map((p, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActivePaxIndex(i)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                        activePaxIndex === i
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {p.firstName || `Pax ${i + 1}`}: {p.outboundSeat || 'Unassigned'}
                    </button>
                  ))}
                </div>
              </div>

              {seatMapFailed ? (
                <p
                  role="alert"
                  className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  {getSeatMapErrorMessage(seatMapError)}{' '}
                  <Link to="/flights" className="font-semibold underline underline-offset-2">
                    Return to flight search
                  </Link>
                </p>
              ) : isLoadingSeats ? (
                <LoadingIndicator className="py-8" />
              ) : seatsData?.seats.length ? (
                <InteractiveSeatMap
                  seats={seats}
                  selectedSeats={booking.passengers.map((p) => p.outboundSeat).filter(Boolean)}
                  activePassengerIndex={activePaxIndex}
                  sessionId={booking.seatSessionId}
                  cabinClass={booking.cabinClass}
                  onSelectSeat={handleSeatClick}
                />
              ) : (
                <p role="alert" className="py-8 text-center text-sm text-amber-700 dark:text-amber-300">
                  No seat availability was returned for this flight.
                </p>
              )}

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => dispatch(setBookingStep(2))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={lockingSeats || isLoadingSeats || seatMapFailed || !seatsData?.seats.length}
                  onClick={handleLockAndContinue}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-950 disabled:opacity-50"
                >
                  <Lock className="h-4 w-4" />
                  {lockingSeats ? 'Locking Seats...' : 'Lock Seats & Continue'}
                </button>
              </div>
            </div>
          )}

          {booking.step === 4 && (
            <div className="space-y-6">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Baggage Allowance, Insurance & Promo Code
              </h2>

              <div className="space-y-3">
                {booking.passengers.map((pax, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-4"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {pax.firstName} {pax.lastName} · Seat {pax.outboundSeat}
                      </div>
                      <div className="text-xs text-slate-500">
                        Included checked baggage: {booking.cabinClass === 'ECONOMY' ? 23 : 40} kg
                      </div>
                    </div>
                    <select
                      value={pax.extraBaggageKg}
                      onChange={(e) =>
                        dispatch(updatePassenger({ index: idx, patch: { extraBaggageKg: Number(e.target.value) } }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
                    >
                      <option value={0}>No Extra Baggage ($0)</option>
                      <option value={10}>+10 kg Extra Bag (+$35)</option>
                      <option value={20}>+20 kg Extra Bag (+$70)</option>
                      <option value={30}>+30 kg Sports / Equipment (+$105)</option>
                    </select>
                  </div>
                ))}
              </div>

              {/* Travel Insurance */}
              <label className="flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <input
                  type="checkbox"
                  checked={booking.travelInsurance}
                  onChange={(e) => dispatch(setBookingExtras({ travelInsurance: e.target.checked }))}
                  className="mt-1 h-4 w-4 accent-sky-600"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between text-sm font-semibold text-slate-900 dark:text-white">
                    <span>AeroNexa Flight Protection & Medical Coverage</span>
                    <span className="font-mono tabular-nums">
                      +{formatMoney(booking.passengers.length * 29, currency)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Covers trip delay reimbursement, missed connections, and emergency medical assistance.
                  </p>
                </div>
              </label>

              {/* Promo Code */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="Promo code (e.g. AERO15 or SKYLOUNGE)"
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white uppercase"
                />
                <button
                  type="button"
                  onClick={handleValidateCoupon}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Apply Code
                </button>
              </div>

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => dispatch(setBookingStep(3))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => dispatch(setBookingStep(5))}
                  className="rounded-lg bg-slate-900 dark:bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-950"
                >
                  Proceed to Payment
                </button>
              </div>
            </div>
          )}

          {booking.step === 5 && (
            <form onSubmit={handleCompletePayment} className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Secure Checkout & Ticket Issuance
                </h2>
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  <ShieldCheck className="h-4 w-4" /> Server-Verified Settlement
                </span>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <CreditCard className="h-4 w-4 text-sky-600" /> Secure Stripe Checkout
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  You will enter payment details on Stripe&apos;s secure checkout page. Card details are never collected by AeroNexa.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  For Stripe test mode, use test card 4242 4242 4242 4242 with any future expiry and CVC.
                </p>
              </div>

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => dispatch(setBookingStep(4))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submittingBooking || requiresAuthentication}
                  className="rounded-lg bg-sky-600 hover:bg-sky-500 px-6 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submittingBooking
                    ? 'Preparing Stripe Checkout...'
                    : requiresAuthentication
                      ? 'Sign in to continue'
                      : `Continue to Stripe · ${formatMoney(pricing.totalAmount, currency)}`}
                </button>
              </div>
            </form>
          )}

        </div>

        {/* Right Fare Summary Card */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Fare Summary
          </h3>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {flight.flightNumber} · {flight.origin.code} → {flight.destination.code} · {booking.passengers.length} Traveler(s)
          </div>

          <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Base Airfare</span>
              <span className="font-mono tabular-nums">{formatMoney(pricing.subtotal, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Airport Taxes & Fees</span>
              <span className="font-mono tabular-nums">{formatMoney(pricing.taxes, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Seat Selection</span>
              <span className="font-mono tabular-nums">{formatMoney(pricing.seatFee, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Extra Baggage</span>
              <span className="font-mono tabular-nums">{formatMoney(pricing.baggageFee, currency)}</span>
            </div>
            {pricing.insuranceFee > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Travel Protection</span>
                <span className="font-mono tabular-nums">{formatMoney(pricing.insuranceFee, currency)}</span>
              </div>
            )}
            {pricing.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Promo ({booking.appliedCoupon?.code})</span>
                <span className="font-mono tabular-nums">-{formatMoney(pricing.discountAmount, currency)}</span>
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 flex items-center justify-between">
            <span className="font-semibold text-slate-900 dark:text-white">Total Due</span>
            <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {formatMoney(pricing.totalAmount, currency)}
            </span>
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            Earns +{pricing.loyaltyPointsEarned.toLocaleString()} AeroNexa Loyalty Points
          </div>
        </aside>
      </div>
    </div>
  );
}
