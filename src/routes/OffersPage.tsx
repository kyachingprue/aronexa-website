import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpDown,
  BadgePercent,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Plane,
  ShieldCheck,
  Tag,
  Ticket,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { setSearchParams } from '../store/slices/searchSlice.ts';
import { setPreferredPromoCode } from '../store/slices/bookingSlice.ts';
import { useGetCouponsQuery, useSearchFlightsQuery } from '../store/services/api.ts';
import { formatMoney, type CabinClass } from '../lib/business-logic.ts';
import { soundSystem } from '../lib/sound-system.ts';
import type { FlightSearchResult } from '../lib/provider-gateway.ts';

type OfferTypeFilter = 'ALL' | 'PERCENTAGE' | 'FIXED' | 'PREMIUM';
type OfferSort = 'savings' | 'minSpend' | 'remaining' | 'expiry';

interface EditorialPrivilege {
  code: string;
  title: string;
  subtitle: string;
  recommendedCabin: CabinClass;
  image: string;
  perks: string[];
}

const EDITORIAL_PRIVILEGES: EditorialPrivilege[] = [
  {
    code: 'FIRSTCLASS10',
    title: 'Executive Business & First Suite Privilege',
    subtitle: '10% reduction applied across lie-flat Business Studios and enclosed First Class Suites.',
    recommendedCabin: 'BUSINESS',
    image: '/images/offers_cabin_dining_1796531128198.jpg',
    perks: ['Direct aisle 1-2-1 suite seating', '2×32 kg checked baggage included', 'Flagship airport lounge access'],
  },
  {
    code: 'SKYLOUNGE',
    title: 'International Corridor Instant Credit',
    subtitle: 'Instant $75 fare deduction on eligible international departures meeting minimum fare spend.',
    recommendedCabin: 'ECONOMY',
    image: '/images/offers_priority_boarding_1796531129395.jpg',
    perks: ['Valid across all 6 partner carriers', 'Stacks with multi-traveler bookings', 'Zero blackout dates on scheduled banks'],
  },
  {
    code: 'AERO15',
    title: 'Global Seasonal Airfare Reduction',
    subtitle: '15% savings across international Economy, Premium Economy, and long-haul widebody routes.',
    recommendedCabin: 'PREMIUM_ECONOMY',
    image: '/images/cabin_business_class_1796527679481.jpg',
    perks: ['Lowest $250 minimum spend threshold', 'Instant atomic seat-lock protection', 'Full automated refund tier eligibility'],
  },
];

const CABIN_LABELS: Array<{ id: CabinClass; label: string }> = [
  { id: 'ECONOMY', label: 'Economy' },
  { id: 'PREMIUM_ECONOMY', label: 'Premium Eco' },
  { id: 'BUSINESS', label: 'Business' },
  { id: 'FIRST', label: 'First Class' },
];

function getFlightCabinBase(f: FlightSearchResult, cabin: CabinClass): number {
  if (cabin === 'FIRST') return f.basePriceFirst;
  if (cabin === 'BUSINESS') return f.basePriceBusiness;
  if (cabin === 'PREMIUM_ECONOMY') return f.basePricePremium;
  return f.basePriceEconomy;
}

function formatExpiryDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Active';
  }
}

export function OffersPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const currency = useAppSelector((s) => s.ui.currency);

  const { data: couponData, isLoading: loadingCoupons } = useGetCouponsQuery();
  const { data: flightData } = useSearchFlightsQuery({});

  const [typeFilter, setTypeFilter] = useState<OfferTypeFilter>('ALL');
  const [sortBy, setSortBy] = useState<OfferSort>('savings');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Live server-side promo eligibility checker state
  const [validatorCode, setValidatorCode] = useState('AERO15');
  const [validatorSubtotalUsd, setValidatorSubtotalUsd] = useState(650);
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    message: string;
    coupon?: {
      code: string;
      description: string;
      discountType: 'PERCENTAGE' | 'FIXED';
      discountValue: number;
      minSpend: number;
    };
  } | null>(null);

  // Route savings simulator controls
  const [simCode, setSimCode] = useState('AERO15');
  const [simCabin, setSimCabin] = useState<CabinClass>('ECONOMY');
  const [simTravelers, setSimTravelers] = useState(1);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const coupons = useMemo(() => couponData?.coupons ?? [], [couponData]);
  const flights = useMemo(() => flightData?.flights ?? [], [flightData]);

  const enrichedCoupons = useMemo(() => {
    return coupons.map((c) => {
      const code = String(c.code);
      const discountType = String(c.discountType) as 'PERCENTAGE' | 'FIXED';
      const discountValue = Number(c.discountValue);
      const minSpend = Number(c.minSpend);
      const maxUses = Number(c.maxUses);
      const usedCount = Number(c.usedCount);
      const remainingUses = Math.max(0, maxUses - usedCount);
      const usageRatio = maxUses > 0 ? Math.min(100, Math.round((usedCount / maxUses) * 100)) : 0;
      const isPremiumFocused = code.includes('FIRST') || minSpend >= 1000;

      // Match best live route example from database
      const preferredCabin: CabinClass = isPremiumFocused ? 'BUSINESS' : 'ECONOMY';
      const eligibleFlights = flights
        .filter((f) => getFlightCabinBase(f, preferredCabin) >= minSpend)
        .sort(
          (a, b) => getFlightCabinBase(a, preferredCabin) - getFlightCabinBase(b, preferredCabin)
        );
      const sampleFlight = eligibleFlights[0] ?? flights[0] ?? null;
      const sampleBase = sampleFlight ? getFlightCabinBase(sampleFlight, preferredCabin) : null;
      const sampleDiscount =
        sampleBase != null && sampleBase >= minSpend
          ? discountType === 'PERCENTAGE'
            ? Math.round(sampleBase * (discountValue / 100) * 100) / 100
            : Math.min(discountValue, sampleBase)
          : 0;

      return {
        id: Number(c.id),
        code,
        description: String(c.description),
        discountType,
        discountValue,
        minSpend,
        maxUses,
        usedCount,
        remainingUses,
        usageRatio,
        expiresAt: String(c.expiresAt),
        isPremiumFocused,
        preferredCabin,
        sampleFlight,
        sampleBase,
        sampleDiscount,
        eligibleCount: eligibleFlights.length,
      };
    });
  }, [coupons, flights]);

  const activeSimCoupon = useMemo(
    () => enrichedCoupons.find((c) => c.code === simCode) ?? enrichedCoupons[0] ?? null,
    [enrichedCoupons, simCode]
  );

  const filteredCoupons = useMemo(() => {
    const list = enrichedCoupons.filter((c) => {
      if (typeFilter === 'PERCENTAGE') return c.discountType === 'PERCENTAGE';
      if (typeFilter === 'FIXED') return c.discountType === 'FIXED';
      if (typeFilter === 'PREMIUM') return c.isPremiumFocused;
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'minSpend') return a.minSpend - b.minSpend;
      if (sortBy === 'remaining') return b.remainingUses - a.remainingUses;
      if (sortBy === 'expiry') {
        return new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime();
      }
      // 'savings'
      return b.discountValue - a.discountValue;
    });

    return list;
  }, [enrichedCoupons, typeFilter, sortBy]);

  const offerMetrics = useMemo(() => {
    const totalRemaining = enrichedCoupons.reduce((acc, c) => acc + c.remainingUses, 0);
    const maxPct = enrichedCoupons
      .filter((c) => c.discountType === 'PERCENTAGE')
      .reduce((max, c) => Math.max(max, c.discountValue), 15);
    const lowestThreshold =
      enrichedCoupons.length > 0
        ? Math.min(...enrichedCoupons.map((c) => c.minSpend))
        : 250;
    return {
      activeCount: enrichedCoupons.length || 3,
      maxPct,
      totalRemaining,
      lowestThreshold,
    };
  }, [enrichedCoupons]);

  // Simulated savings breakdown across top 8 scheduled routes
  const simulatedRoutes = useMemo(() => {
    if (!activeSimCoupon) return [];
    return flights.slice(0, 8).map((f) => {
      const unitFare = getFlightCabinBase(f, simCabin);
      const subtotal = unitFare * simTravelers;
      const eligible = subtotal >= activeSimCoupon.minSpend;
      const savings = eligible
        ? activeSimCoupon.discountType === 'PERCENTAGE'
          ? Math.round(subtotal * (activeSimCoupon.discountValue / 100) * 100) / 100
          : Math.min(activeSimCoupon.discountValue, subtotal)
        : 0;
      const netFare = Math.max(0, subtotal - savings);
      return {
        flight: f,
        unitFare,
        subtotal,
        eligible,
        savings,
        netFare,
      };
    });
  }, [flights, activeSimCoupon, simCabin, simTravelers]);

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    soundSystem.play('success');
    toast.success(`Copied promo code ${code}`);
    window.setTimeout(() => {
      setCopiedCode((curr) => (curr === code ? null : curr));
    }, 2200);
  };

  const handleApplyAndSearch = (
    code: string,
    cabin?: CabinClass,
    origin = '',
    destination = ''
  ) => {
    soundSystem.play('route');
    dispatch(setPreferredPromoCode(code));
    dispatch(
      setSearchParams({
        origin,
        destination,
        airline: '',
        ...(cabin ? { cabinClass: cabin } : {}),
      })
    );
    toast.success(`${code} staged for checkout — choose your flight`);
    navigate('/flights');
  };

  const handleServerValidate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = validatorCode.trim().toUpperCase();
    if (!cleanCode) {
      toast.error('Enter a promotional code to validate');
      return;
    }
    setValidating(true);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleanCode,
          subtotal: validatorSubtotalUsd,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        soundSystem.play('error');
        setValidationResult({
          valid: false,
          message: data.error || 'Code did not pass eligibility rules',
        });
      } else {
        soundSystem.play('success');
        setValidationResult({
          valid: true,
          message: `${data.coupon.code} verified on server — ready for booking checkout.`,
          coupon: data.coupon,
        });
      }
    } catch {
      soundSystem.play('error');
      setValidationResult({
        valid: false,
        message: 'Unable to reach validation endpoint right now.',
      });
    } finally {
      setValidating(false);
    }
  };

  const spotlightOffer = enrichedCoupons[0] ?? null;

  return (
    <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* 1. Editorial Campaign Hero + Live Promo Eligibility Checker */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 sm:py-14 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left Copy & Live Server Validator */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <p className="text-xs font-medium tracking-wide text-sky-600 dark:text-sky-400">
                  AeroNexa Fare Privileges · Direct Server-Validated Promotions
                </p>
                <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance] leading-[1.08]">
                  Published Fare Offers &amp; Cabin Upgrades
                </h1>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  Stage verified promo codes directly into your reservation flow across Economy, Premium Economy, Business Studio, and First Suites with transparent minimum-spend rules.
                </p>
              </div>

              {/* Interactive Live Server-Side Promo Checker */}
              <form
                onSubmit={handleServerValidate}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Test Promo Code Eligibility
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {enrichedCoupons.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        data-sound="toggle"
                        onClick={() => {
                          setValidatorCode(c.code);
                          setValidationResult(null);
                        }}
                        className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors ${
                          validatorCode.toUpperCase() === c.code
                            ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                            : 'bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {c.code}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5">
                    <label
                      htmlFor="promo-checker-input"
                      className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
                    >
                      Promo Code
                    </label>
                    <input
                      id="promo-checker-input"
                      type="text"
                      value={validatorCode}
                      onChange={(e) => setValidatorCode(e.target.value.toUpperCase())}
                      placeholder="e.g. AERO15"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label
                      htmlFor="promo-subtotal-input"
                      className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
                    >
                      Estimated Fare (USD)
                    </label>
                    <input
                      id="promo-subtotal-input"
                      type="number"
                      min={0}
                      step={50}
                      value={validatorSubtotalUsd}
                      onChange={(e) => setValidatorSubtotalUsd(Number(e.target.value || 0))}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div className="sm:col-span-3 flex items-end">
                    <button
                      type="submit"
                      data-sound="button"
                      disabled={validating}
                      className="w-full rounded-lg bg-slate-900 dark:bg-sky-500 py-2.5 px-3 text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      {validating ? 'Checking...' : 'Verify Code'}
                    </button>
                  </div>
                </div>

                {validationResult && (
                  <div
                    className={`rounded-lg border px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      validationResult.valid
                        ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
                        : 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {validationResult.valid ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      )}
                      <span>{validationResult.message}</span>
                    </div>

                    {validationResult.valid && validationResult.coupon && (
                      <button
                        type="button"
                        data-sound="route"
                        onClick={() =>
                          handleApplyAndSearch(
                            validationResult.coupon!.code,
                            validationResult.coupon!.code.includes('FIRST') ? 'BUSINESS' : undefined
                          )
                        }
                        className="font-semibold underline whitespace-nowrap shrink-0 self-start sm:self-center"
                      >
                        Apply &amp; Search Flights →
                      </button>
                    )}
                  </div>
                )}
              </form>
            </div>

            {/* Right Dominant Architectural Lounge Hero */}
            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[290px] sm:min-h-[350px] lg:min-h-[400px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
                {!heroImgFailed ? (
                  <img
                    src="/images/offers_lounge_hero_1796531127240.jpg"
                    alt="Executive airport departure lounge at golden sunset overlooking commercial airliners"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover object-center"
                  />
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-sky-950 to-slate-900 text-slate-200 p-8">
                    <Ticket className="h-12 w-12 text-sky-400 mb-3" />
                    <div className="font-display text-xl font-bold">AeroNexa Fare Privileges</div>
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />

                {spotlightOffer && (
                  <>
                    <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-100 bg-slate-950/65 backdrop-blur-sm px-3 py-1.5 rounded-md">
                        Featured Fare Offer · Server Verified
                      </span>
                      <span className="font-mono text-xs font-semibold text-white bg-slate-950/65 backdrop-blur-sm px-3 py-1.5 rounded-md tabular-nums">
                        {spotlightOffer.remainingUses} Redemptions Left
                      </span>
                    </div>

                    <div className="absolute bottom-5 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
                      <div className="space-y-1">
                        <div className="font-mono text-2xl font-bold text-sky-300">
                          {spotlightOffer.code} ·{' '}
                          {spotlightOffer.discountType === 'PERCENTAGE'
                            ? `${spotlightOffer.discountValue}% Off`
                            : `${formatMoney(spotlightOffer.discountValue, currency)} Credit`}
                        </div>
                        <p className="text-xs text-slate-200 max-w-md">
                          {spotlightOffer.description} (Min. fare{' '}
                          {formatMoney(spotlightOffer.minSpend, currency)})
                        </p>
                      </div>

                      <button
                        type="button"
                        data-sound="route"
                        onClick={() =>
                          handleApplyAndSearch(
                            spotlightOffer.code,
                            spotlightOffer.preferredCabin
                          )
                        }
                        className="inline-flex items-center gap-2 rounded-lg bg-white/95 hover:bg-white text-slate-900 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start sm:self-end"
                      >
                        Apply {spotlightOffer.code}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Quantitative Offer Summary */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-5 border-t border-slate-200 dark:border-slate-800 pt-8">
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Active Voucher Programs</div>
              <div className="font-mono text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {offerMetrics.activeCount} Codes
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">PostgreSQL Live Inventory</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Maximum Airfare Saving</div>
              <div className="font-mono text-xl sm:text-2xl font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                Up to {offerMetrics.maxPct}% Off
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Applied at Checkout Settlement</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Remaining Quota Pool</div>
              <div className="font-mono text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {offerMetrics.totalRemaining.toLocaleString()} Uses
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Real-Time Redemption Tracking</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Lowest Qualifying Spend</div>
              <div className="font-mono text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {formatMoney(offerMetrics.lowestThreshold, currency)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Across All 4 Cabin Classes</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Active Promo Vouchers Filter & Card Grid */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
            {(
              [
                { id: 'ALL', label: 'All Offers' },
                { id: 'PERCENTAGE', label: 'Percentage Off' },
                { id: 'FIXED', label: 'Instant Credit' },
                { id: 'PREMIUM', label: 'Business & First' },
              ] as const
            ).map((tab) => {
              const active = typeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-sound="toggle"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`relative rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="offers-filter-tab"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-md bg-white dark:bg-slate-950 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ArrowUpDown className="h-4 w-4 text-slate-400" />
            <label
              htmlFor="offers-sort"
              className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
            >
              Sort by
            </label>
            <select
              id="offers-sort"
              value={sortBy}
              data-sound="toggle"
              onChange={(e) => setSortBy(e.target.value as OfferSort)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="savings">Highest Discount Value</option>
              <option value="minSpend">Lowest Minimum Spend</option>
              <option value="remaining">Most Remaining Quota</option>
              <option value="expiry">Expiring Soonest</option>
            </select>
          </div>
        </div>

        {/* Voucher Grid */}
        {loadingCoupons && filteredCoupons.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
              />
            ))}
          </div>
        ) : filteredCoupons.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
            <Tag className="mx-auto h-9 w-9 text-slate-400" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              No Offers in This Category
            </h2>
            <button
              type="button"
              data-sound="toggle"
              onClick={() => setTypeFilter('ALL')}
              className="rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950"
            >
              Show All Active Offers
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCoupons.map((offer) => {
              const isCopied = copiedCode === offer.code;
              return (
                <article
                  key={offer.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-5 hover:border-sky-400 dark:hover:border-sky-600 transition-colors"
                >
                  <div className="space-y-4">
                    {/* Top Benefit Headline & Unboxed Metadata */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {offer.discountType === 'PERCENTAGE' ? 'Percentage Fare Offer' : 'Instant Credit'} · Expires{' '}
                          {formatExpiryDate(offer.expiresAt)}
                        </div>
                        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                          {offer.discountType === 'PERCENTAGE'
                            ? `${offer.discountValue}% Off Airfare`
                            : `${formatMoney(offer.discountValue, currency)} Instant Off`}
                        </h2>
                      </div>
                      <BadgePercent className="h-6 w-6 text-sky-600 dark:text-sky-400 shrink-0" />
                    </div>

                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {offer.description}
                    </p>

                    {/* Copyable Promo Code Strip */}
                    <div className="flex items-center justify-between rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3">
                      <div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Voucher Code</div>
                        <div className="font-mono text-lg font-bold tracking-wider text-sky-600 dark:text-sky-400">
                          {offer.code}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-sound="button"
                        onClick={() => handleCopyCode(offer.code)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>

                    {/* Real Quota & Minimum Spend */}
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 tabular-nums">
                        <span>Min. Spend: {formatMoney(offer.minSpend, currency)}</span>
                        <span>
                          {offer.usedCount} / {offer.maxUses} claimed
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-600 dark:bg-sky-400 transition-all"
                          style={{ width: `${Math.max(4, offer.usageRatio)}%` }}
                        />
                      </div>
                    </div>

                    {/* Sample Eligible Flight Preview */}
                    {offer.sampleFlight && offer.sampleBase != null && (
                      <div className="border-t border-slate-200 dark:border-slate-800 pt-3 text-xs space-y-1">
                        <div className="text-slate-500 dark:text-slate-400">
                          Sample Eligible Route ({offer.eligibleCount} active departures)
                        </div>
                        <div className="flex items-center justify-between font-medium text-slate-900 dark:text-white">
                          <span className="font-mono">
                            {offer.sampleFlight.origin.code} → {offer.sampleFlight.destination.code} (
                            {offer.sampleFlight.flightNumber})
                          </span>
                          <span className="font-mono tabular-nums">
                            <span className="line-through text-slate-400 mr-1.5">
                              {formatMoney(offer.sampleBase, currency)}
                            </span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {formatMoney(Math.max(0, offer.sampleBase - offer.sampleDiscount), currency)}
                            </span>
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Primary Action */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      data-sound="route"
                      onClick={() => handleApplyAndSearch(offer.code, offer.preferredCabin)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2.5 text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors whitespace-nowrap"
                    >
                      Apply &amp; Search Flights
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      data-sound="toggle"
                      onClick={() => {
                        setSimCode(offer.code);
                        if (offer.isPremiumFocused) setSimCabin('BUSINESS');
                        document
                          .getElementById('savings-simulator')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      Simulate
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Curated Cabin & Seasonal Privilege Campaigns */}
      <section className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Cabin-Specific Privilege Programs
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Pair published voucher codes with direct-aisle Business cabins, Premium Economy extra legroom, or global Economy savings.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {EDITORIAL_PRIVILEGES.map((priv) => (
              <div
                key={priv.code}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] w-full bg-slate-900 overflow-hidden relative">
                    <img
                      src={priv.image}
                      alt={priv.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white">
                      <span className="font-mono text-sm font-bold text-sky-300">{priv.code}</span>
                      <span className="text-xs text-slate-200">
                        {priv.recommendedCabin.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                  <div className="p-5 space-y-3">
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {priv.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {priv.subtitle}
                    </p>
                    <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-1">
                      {priv.perks.map((perk) => (
                        <li key={perk} className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="px-5 pb-5">
                  <button
                    type="button"
                    data-sound="route"
                    onClick={() => handleApplyAndSearch(priv.code, priv.recommendedCabin)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-semibold text-slate-900 dark:text-white hover:bg-slate-900 hover:text-white dark:hover:bg-sky-500 dark:hover:text-slate-950 transition-colors"
                  >
                    Book {priv.recommendedCabin.replace('_', ' ')} with {priv.code}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Interactive Route Fare Savings Simulator */}
      <section id="savings-simulator" className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Live Route Fare &amp; Discount Simulator
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Preview exact savings across live scheduled flights before entering checkout.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label htmlFor="sim-code" className="sr-only">Promo Code</label>
              <select
                id="sim-code"
                value={simCode}
                data-sound="toggle"
                onChange={(e) => setSimCode(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs font-bold text-slate-900 dark:text-white"
              >
                {enrichedCoupons.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} (
                    {c.discountType === 'PERCENTAGE'
                      ? `${c.discountValue}% Off`
                      : `$${c.discountValue} Off`}
                    )
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sim-cabin" className="sr-only">Cabin Class</label>
              <select
                id="sim-cabin"
                value={simCabin}
                data-sound="toggle"
                onChange={(e) => setSimCabin(e.target.value as CabinClass)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white"
              >
                {CABIN_LABELS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sim-pax" className="sr-only">Travelers</label>
              <select
                id="sim-pax"
                value={simTravelers}
                data-sound="toggle"
                onChange={(e) => setSimTravelers(Number(e.target.value))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white tabular-nums"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n} Traveler{n > 1 ? 's' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Route &amp; Flight</th>
                <th className="px-4 py-3 font-semibold">Carrier</th>
                <th className="px-4 py-3 font-semibold">Base Subtotal</th>
                <th className="px-4 py-3 font-semibold">Promo Savings</th>
                <th className="px-4 py-3 font-semibold">Estimated Net Fare</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {simulatedRoutes.map(({ flight, subtotal, eligible, savings, netFare }) => (
                <tr
                  key={flight.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-mono font-bold text-slate-900 dark:text-white">
                      {flight.origin.code} → {flight.destination.code} · {flight.flightNumber}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {flight.origin.city} to {flight.destination.city}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {flight.airline.name}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                    {formatMoney(subtotal, currency)}
                  </td>
                  <td className="px-4 py-3 font-mono whitespace-nowrap tabular-nums">
                    {eligible ? (
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        -{formatMoney(savings, currency)}
                      </span>
                    ) : (
                      <span className="text-slate-400">
                        Min. {formatMoney(activeSimCoupon?.minSpend ?? 0, currency)} required
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-sky-600 dark:text-sky-400 whitespace-nowrap tabular-nums">
                    {formatMoney(netFare, currency)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      data-sound="route"
                      onClick={() =>
                        handleApplyAndSearch(
                          activeSimCoupon?.code || 'AERO15',
                          simCabin,
                          flight.origin.code,
                          flight.destination.code
                        )
                      }
                      className="rounded-md bg-slate-900 dark:bg-sky-500 px-3 py-1.5 font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors"
                    >
                      Book Route
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. Transparent Fare & Redemption Policy Summary */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2">
              <ShieldCheck className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Server-Enforced Redemption
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Every code is re-verified inside the transactional booking API against expiration dates, active quota limits, and qualifying itinerary spend.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2">
              <CreditCard className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Multi-Currency Fare Accuracy
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Discounts calculate cleanly across USD, EUR, GBP, SGD, JPY, and CHF while still earning full Horizon Loyalty points on settled bookings.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2">
              <Calendar className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Automated Refund Protection
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Promotional tickets retain standard tier refund eligibility: 100% at 72+ hours, 80% between 24–72 hours, and 50% under 24 hours prior to departure.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
