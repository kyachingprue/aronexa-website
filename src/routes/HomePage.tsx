import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Globe2, Plane, ShieldCheck, Ticket } from 'lucide-react';
import { toast } from 'sonner';
import { FlightSearchWidget } from '../components/flights/FlightSearchWidget.tsx';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { setSearchParams } from '../store/slices/searchSlice.ts';
import { useGetAirlinesQuery, useGetCouponsQuery, useGetReviewsQuery } from '../store/services/api.ts';
import { formatMoney } from '../lib/business-logic.ts';
import { t } from '../lib/i18n.ts';

const DESTINATIONS = [
  {
    code: 'HND',
    city: 'Tokyo',
    country: 'Japan',
    from: 'SIN',
    fareUsd: 480,
    duration: '6h 50m',
    image: '/images/dest_tokyo_1796527679057.jpg',
  },
  {
    code: 'CDG',
    city: 'Paris',
    country: 'France',
    from: 'SIN',
    fareUsd: 780,
    duration: '13h 10m',
    image: '/images/dest_paris_1796527679367.jpg',
  },
  {
    code: 'SIN',
    city: 'Singapore',
    country: 'Singapore',
    from: 'HND',
    fareUsd: 495,
    duration: '7h 10m',
    image: '/images/dest_singapore_1796527680393.jpg',
  },
  {
    code: 'ZRH',
    city: 'Zurich',
    country: 'Switzerland',
    from: 'SIN',
    fareUsd: 760,
    duration: '12h 55m',
    image: '/images/dest_zurich_1796527680563.jpg',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { currency, language } = useAppSelector((s) => s.ui);
  const { data: airlineData } = useGetAirlinesQuery();
  const { data: couponData } = useGetCouponsQuery();
  const { data: reviewData } = useGetReviewsQuery();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [subscribing, setSubscribing] = useState(false);

  const handleDestinationBook = (origin: string, destination: string) => {
    dispatch(setSearchParams({ origin, destination, tripType: 'ONE_WAY' }));
    navigate('/flights');
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubscribing(true);
    try {
      const response = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      });
      const result: unknown = await response.json();
      const errorMessage =
        typeof result === 'object' && result !== null && 'error' in result && typeof result.error === 'string'
          ? result.error
          : 'Subscription could not be saved.';
      if (!response.ok) throw new Error(errorMessage);
      setSubscribed(true);
      setNewsletterEmail('');
      toast.success('Subscribed to AeroNexa route alerts and seasonal fare releases');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Subscription could not be saved.');
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div className="absolute inset-0">
          <img
            src="/images/hero_aeronexa_jet_1796527679217.jpg"
            alt="AeroNexa twin-aisle commercial aircraft banking above twilight clouds"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center opacity-65"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/65 to-slate-950/35" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 sm:pt-16 sm:pb-20 lg:pt-24 lg:pb-24">
          <div className="max-w-3xl space-y-5">
            <p className="text-xs font-medium text-sky-300 tracking-wide">
              Global Airline Distribution · Real-Time Seat Inventory · Multi-Role Aviation SaaS
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white [text-wrap:balance] leading-[1.08]">
              {t(language, 'heroHeadline')}
            </h1>
            <p className="text-base sm:text-lg text-slate-200 max-w-2xl leading-relaxed">
              {t(language, 'heroSub')}
            </p>
          </div>

          <div className="mt-10">
            <FlightSearchWidget />
          </div>
        </div>
      </section>

      {/* Popular Destinations */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Popular International Corridors
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Direct twin-aisle departures with confirmed seat locking and digital boarding passes.
            </p>
          </div>
          <Link
            to="/destinations"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
          >
            Explore all destinations <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {DESTINATIONS.map((d) => (
            <button
              key={d.code}
              type="button"
              onClick={() => handleDestinationBook(d.from, d.code)}
              className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden transition-colors hover:border-sky-400 dark:hover:border-sky-600"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                <img
                  src={d.image}
                  alt={`${d.city}, ${d.country}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
                  <div>
                    <div className="font-display text-lg font-bold">{d.city}</div>
                    <div className="text-xs text-slate-200">{d.country}</div>
                  </div>
                  <div className="font-mono text-sm font-semibold tabular-nums">
                    {d.from} → {d.code}
                  </div>
                </div>
              </div>
              <div className="p-4 flex items-center justify-between text-sm">
                <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                  Nonstop · {d.duration}
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                  From {formatMoney(d.fareUsd, currency)}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Cabin Experience & Partner Airlines */}
      <section className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
            <img
              src="/images/cabin_business_class_1796527679481.jpg"
              alt="AeroNexa Business Class lie-flat cabin suite"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover min-h-[300px]"
            />
          </div>

          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div>
              <p className="text-xs font-medium text-sky-600 dark:text-sky-400">
                Fleet Architecture · Partner Carriers
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white [text-wrap:balance]">
                One reservation engine across six premier international carriers
              </h2>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Compare Economy, Premium Economy, lie-flat Business Suites, and First Class cabins with unified seat-locking guarantees and instant PNR issuance.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {(airlineData?.airlines ?? []).slice(0, 6).map((airline) => (
                <Link
                  key={airline.id}
                  to="/airlines"
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3.5 hover:border-sky-400 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                      {airline.code}
                    </span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {airline.rating}★
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {airline.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {airline.alliance}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Special Offers & Coupons */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Active Fare Promotions
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Apply verified promotional codes directly at checkout.
            </p>
          </div>
          <Link to="/offers" className="text-sm font-semibold text-sky-600 dark:text-sky-400 hover:underline">
            View all offers
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(couponData?.coupons ?? []).map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{c.discountType === 'PERCENTAGE' ? `${c.discountValue}% Fare Discount` : `$${c.discountValue} Instant Credit`}</span>
                  <span className="tabular-nums">Min {formatMoney(Number(c.minSpend), currency)}</span>
                </div>
                <div className="mt-2 font-mono text-xl font-bold text-slate-900 dark:text-white">
                  {c.code}
                </div>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  {c.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(c.code);
                  toast.success(`Copied promo code ${c.code}`);
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Copy Promo Code
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Why Choose AeroNexa & 3-Step Process */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-2xl mb-12">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              End-to-End Flight Lifecycle
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Engineered for passengers, corporate travel agencies, airline operators, and support desks.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              {
                num: '01.',
                icon: Globe2,
                title: 'Search Global Schedules',
                desc: 'Filter nonstop and connecting routes across ten international hubs with live seat inventory.',
              },
              {
                num: '02.',
                icon: Plane,
                title: 'Atomic Seat Locking',
                desc: 'Reserve your exact cabin seat with 10-minute concurrency protection preventing double booking.',
              },
              {
                num: '03.',
                icon: ShieldCheck,
                title: 'Verified Settlement',
                desc: 'Idempotent checkout with automated taxes, baggage calculations, and tiered refund rules.',
              },
              {
                num: '04.',
                icon: Ticket,
                title: 'Digital Boarding & PDF',
                desc: 'Instant 6-character PNR, scannable QR boarding pass, and downloadable PDF itinerary.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.num}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
                      {item.num}
                    </span>
                    <Icon className="h-4 w-4 text-slate-400" />
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Verified Passenger Reviews + Newsletter */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Verified Traveler Feedback
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(reviewData?.reviews ?? []).slice(0, 2).map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{rev.airlineName} · {rev.flightNumber}</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">{rev.rating}.0 / 5</span>
                </div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {rev.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {rev.comment}
                </p>
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 pt-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{rev.reviewerName} · Verified Passenger</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-white p-7 space-y-4">
          <h2 className="font-display text-xl font-bold">Route & Fare Alerts</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Receive direct notifications when new nonstop schedules or promotional fares open on your preferred corridors.
          </p>
          {subscribed ? (
            <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 p-4 text-sm text-emerald-200">
              Your alert subscription is active. Manage route preferences anytime from your Passenger workspace.
            </div>
          ) : (
            <form onSubmit={handleNewsletter} className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="traveler@company.com"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                disabled={subscribing}
                className="rounded-lg bg-sky-500 hover:bg-sky-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors whitespace-nowrap shrink-0"
              >
                {subscribing ? 'Saving...' : 'Subscribe'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
