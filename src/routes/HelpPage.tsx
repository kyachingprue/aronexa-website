import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Briefcase,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  HelpCircle,
  LifeBuoy,
  Luggage,
  Search,
  Send,
  ShieldCheck,
  ThumbsUp,
  Ticket,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAppSelector } from '../store/hooks.ts';
import {
  useCreateSupportTicketMutation,
  useGetBookingsQuery,
} from '../store/services/api.ts';
import { formatMoney } from '../lib/business-logic.ts';
import { soundSystem } from '../lib/sound-system.ts';

type TopicCategory =
  | 'ALL'
  | 'BOOKINGS'
  | 'REFUNDS'
  | 'BAGGAGE'
  | 'LOYALTY'
  | 'OPERATIONS';

interface KnowledgeArticle {
  id: string;
  category: Exclude<TopicCategory, 'ALL'>;
  categoryLabel: string;
  question: string;
  summary: string;
  details: string[];
  actionLabel?: string;
  actionTo?: string;
  scrollTarget?: string;
}

const KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    id: 'seat-lock-ttl',
    category: 'BOOKINGS',
    categoryLabel: 'Bookings & Seat Locks',
    question: 'How does AeroNexa’s 10-minute atomic seat lock protect my selection?',
    summary:
      'When you choose seats on the interactive cabin map and proceed to checkout, PostgreSQL records a 10-minute atomic seat lock bound to your session ID.',
    details: [
      'No concurrent traveler or agency terminal can book or overwrite your locked seat numbers during the 10-minute timer.',
      'Locks automatically release back to open inventory if checkout is abandoned or the countdown expires.',
      'Confirmed reservations transition seats permanently from LOCKED to RESERVED with an issued digital ticket.',
    ],
    actionLabel: 'Search Live Flights',
    actionTo: '/flights',
  },
  {
    id: 'multi-pax-checkout',
    category: 'BOOKINGS',
    categoryLabel: 'Bookings & Seat Locks',
    question: 'Can I book mixed passenger types (Adults, Children, Infants) in one PNR?',
    summary:
      'Yes. AeroNexa calculates age-tiered fares automatically: 100% adult fare, 75% child fare, and 15% infant lap fare under a single 6-character PNR.',
    details: [
      'Up to 6 travelers can be configured directly from the Flight Search bar before choosing flights.',
      'Each passenger receives an individual e-ticket number (176-XXXXXXXXXX) and scannable boarding pass payload.',
      'Dietary preferences and extra checked baggage allocations are stored per passenger.',
    ],
  },
  {
    id: 'refund-tiers',
    category: 'REFUNDS',
    categoryLabel: 'Refunds & Changes',
    question: 'How are automated cancellation refunds calculated across departure windows?',
    summary:
      'Refund eligibility scales transparently by hours remaining before scheduled departure: 100% at 72+ hours, 80% between 24–72 hours, and 50% under 24 hours.',
    details: [
      'Cancel directly inside the Passenger or Agent Dashboard without calling an agent desk.',
      'The backend computes your exact refund amount against total paid settlement and records a formal refund audit item.',
      'Support Specialists and Admins review and settle flagged exceptions with full notification alerts.',
    ],
    actionLabel: 'Open Refund Calculator',
    scrollTarget: 'refund-calculator',
  },
  {
    id: 'delayed-disruption',
    category: 'REFUNDS',
    categoryLabel: 'Refunds & Changes',
    question: 'What happens if an airline operator delays or changes my departure gate?',
    summary:
      'Flight Operators update real-time status, terminal, and gate assignments directly in the Operations Console, triggering instant passenger notifications.',
    details: [
      'Check your live boarding pass and notification center in the Passenger Dashboard before arriving at the terminal.',
      'For carrier-initiated disruptions exceeding 3 hours, open a Priority Support Ticket under FLIGHT_CHANGE for fee-waived rebooking review.',
    ],
  },
  {
    id: 'baggage-allowances',
    category: 'BAGGAGE',
    categoryLabel: 'Baggage & Cabins',
    question: 'What checked and carry-on baggage limits apply to each cabin class?',
    summary:
      'Economy includes 1×23 kg checked bag, Premium Economy includes 2×23 kg, and Business/First Suites include 2×32 kg plus priority tag handling.',
    details: [
      'Additional 10 kg baggage blocks can be added per traveler during Step 3 (Extras & Promo) of checkout for $35 per block.',
      'Cabin carry-on baggage is 7 kg in Economy/Premium (up to 10–14 kg dual-piece across Business & First partner rules).',
    ],
    actionLabel: 'View Baggage Matrix',
    scrollTarget: 'baggage-matrix',
  },
  {
    id: 'airport-cutoffs',
    category: 'BAGGAGE',
    categoryLabel: 'Baggage & Cabins',
    question: 'When do international bag drop counters and departure gates close?',
    summary:
      'International checked baggage drop closes 60 minutes before scheduled departure; boarding gates close strictly 20 minutes prior to pushback.',
    details: [
      'Recommended terminal arrival is 3 hours prior for long-haul widebody flights and 2 hours for regional links.',
      'Digital boarding passes generated by AeroNexa contain verified QR payloads compatible with automated biometric gates.',
    ],
    actionLabel: 'Explore Hub Terminals',
    actionTo: '/destinations',
  },
  {
    id: 'promo-stacking',
    category: 'LOYALTY',
    categoryLabel: 'Loyalty & Promos',
    question: 'How do promotional codes and Horizon Loyalty points interact?',
    summary:
      'Server-validated promo codes reduce your checkout total immediately while confirmed paid tickets continue awarding Horizon Loyalty points.',
    details: [
      'Visit the Offers page to verify code eligibility and minimum spend thresholds before searching.',
      'Loyalty tiers (Silver, Gold, Platinum) are automatically updated in PostgreSQL upon booking settlement.',
    ],
    actionLabel: 'Browse Active Offers',
    actionTo: '/offers',
  },
  {
    id: 'agent-commissions',
    category: 'OPERATIONS',
    categoryLabel: 'Agencies & Ops',
    question: 'How do corporate Travel Agents earn commissions and manage client PNRs?',
    summary:
      'Authenticated Travel Agents earn an automatic commission record calculated at booking settlement and tracked inside the Agent Dashboard ledger.',
    details: [
      'Standard corporate agency rate defaults to 6.50% on qualifying airfare settlements.',
      'Agents can issue tickets on behalf of corporate travelers, monitor payout status, and download booking statements.',
    ],
    actionLabel: 'Partner Airlines & Fleets',
    actionTo: '/airlines',
  },
  {
    id: 'rbac-security',
    category: 'OPERATIONS',
    categoryLabel: 'Agencies & Ops',
    question: 'How does AeroNexa isolate Passenger, Agent, Operator, Support, and Admin data?',
    summary:
      'Every protected API endpoint verifies Firebase identity tokens alongside PostgreSQL role-based access control (RBAC) before returning records.',
    details: [
      'Authentication tokens stay strictly in memory/Firebase SDK session state and are never written to insecure localStorage.',
      'Support and Admin audit logs record every refund approval, role update, and flight schedule modification.',
    ],
  },
];

const CATEGORY_TABS: Array<{ id: TopicCategory; label: string }> = [
  { id: 'ALL', label: 'All Topics' },
  { id: 'BOOKINGS', label: 'Bookings & Seat Locks' },
  { id: 'REFUNDS', label: 'Refunds & Changes' },
  { id: 'BAGGAGE', label: 'Baggage & Cabins' },
  { id: 'LOYALTY', label: 'Loyalty & Promos' },
  { id: 'OPERATIONS', label: 'Agencies & Ops' },
];

const CABIN_POLICY_ROWS = [
  {
    cabin: 'Economy',
    checked: '1 × 23 kg',
    carryOn: '1 × 7 kg',
    seatLock: '10 Min Atomic',
    bagCutoff: 'T-60 mins',
    lounge: 'Paid Add-On',
  },
  {
    cabin: 'Premium Economy',
    checked: '2 × 23 kg',
    carryOn: '1 × 10 kg',
    seatLock: '10 Min Atomic',
    bagCutoff: 'T-50 mins',
    lounge: 'Priority Boarding',
  },
  {
    cabin: 'Business Class',
    checked: '2 × 32 kg',
    carryOn: '2 × 7 kg',
    seatLock: '10 Min Atomic',
    bagCutoff: 'T-45 mins',
    lounge: 'Flagship Included',
  },
  {
    cabin: 'First Suites',
    checked: '2 × 32 kg',
    carryOn: '2 × 10 kg',
    seatLock: '10 Min Atomic',
    bagCutoff: 'T-40 mins',
    lounge: 'Private Suite + Fast-Track',
  },
];

export function HelpPage() {
  const { user, token } = useAppSelector((s) => s.auth);
  const currency = useAppSelector((s) => s.ui.currency);

  const { data: bookingData } = useGetBookingsQuery(undefined, {
    skip: !token,
  });
  const [createSupportTicket, { isLoading: submittingTicket }] =
    useCreateSupportTicketMutation();

  const [category, setCategory] = useState<TopicCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [openArticleId, setOpenArticleId] = useState<string>('seat-lock-ttl');
  const [helpfulVotes, setHelpfulVotes] = useState<Record<string, boolean>>({});

  // Refund tier calculator state
  const [ticketPaidUsd, setTicketPaidUsd] = useState(850);
  const [hoursBeforeDep, setHoursBeforeDep] = useState(84);

  // Support ticket form state
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState<
    'BOOKING' | 'REFUND' | 'BAGGAGE' | 'FLIGHT_CHANGE' | 'COMPLAINT' | 'OTHER'
  >('BOOKING');
  const [ticketPriority, setTicketPriority] = useState<
    'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
  >('MEDIUM');
  const [selectedBookingId, setSelectedBookingId] = useState<string>('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [submittedTicketId, setSubmittedTicketId] = useState<number | null>(null);

  const myBookings = useMemo(() => bookingData?.bookings ?? [], [bookingData]);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return KNOWLEDGE_ARTICLES.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.details.some((d) => d.toLowerCase().includes(q)) ||
        item.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [category, searchQuery]);

  const refundEstimate = useMemo(() => {
    let rate = 0;
    let tierLabel = 'Post-Departure / No-Show';
    let tierNote = 'Departed flights are non-refundable unless disrupted by carrier operations.';
    if (hoursBeforeDep >= 72) {
      rate = 1.0;
      tierLabel = 'Tier 1 · Full Refund (72+ hours prior)';
      tierNote = 'Qualifies for 100% automated settlement back to original payment method.';
    } else if (hoursBeforeDep >= 24) {
      rate = 0.8;
      tierLabel = 'Tier 2 · Standard Window (24–72 hours prior)';
      tierNote = 'Qualifies for 80% refund with 20% inventory release retention.';
    } else if (hoursBeforeDep > 0) {
      rate = 0.5;
      tierLabel = 'Tier 3 · Late Window (< 24 hours prior)';
      tierNote = 'Qualifies for 50% refund prior to scheduled gate departure.';
    }
    const refundUsd = Math.round(ticketPaidUsd * rate * 100) / 100;
    const retainedUsd = Math.max(0, Math.round((ticketPaidUsd - refundUsd) * 100) / 100);
    return {
      ratePct: Math.round(rate * 100),
      tierLabel,
      tierNote,
      refundUsd,
      retainedUsd,
    };
  }, [ticketPaidUsd, hoursBeforeDep]);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !user) {
      toast.error('Please sign in to log a tracked support ticket');
      return;
    }
    if (ticketSubject.trim().length < 4 || ticketMessage.trim().length < 5) {
      toast.error('Please enter a descriptive subject and message');
      return;
    }
    try {
      const res = await createSupportTicket({
        subject: ticketSubject.trim(),
        category: ticketCategory,
        priority: ticketPriority,
        message: ticketMessage.trim(),
        bookingId: selectedBookingId ? Number(selectedBookingId) : undefined,
      }).unwrap();
      soundSystem.play('success');
      setSubmittedTicketId(Number(res.ticket?.id ?? res.id ?? 1));
      setTicketSubject('');
      setTicketMessage('');
      setSelectedBookingId('');
      toast.success('Support ticket logged to resolution queue');
    } catch (err: unknown) {
      soundSystem.play('error');
      const apiError = err as { data?: { error?: string } };
      toast.error(apiError.data?.error || 'Could not submit support ticket');
    }
  };

  const roleDashboardPath = user ? `/dashboard/${user.role.toLowerCase()}` : '/login';

  return (
    <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* 1. Editorial Help Header & Instant Search */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs font-medium tracking-wide text-sky-600 dark:text-sky-400">
                AeroNexa Knowledge Base · Live Policy Tools &amp; Resolution Desk
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance] leading-[1.08]">
                Passenger, Ticketing &amp; Operations Help Center
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                Search seat-locking rules, simulate exact refund tiers, review cabin baggage standards, or submit a tracked ticket directly to AeroNexa Support.
              </p>

              {/* Unified Search Bar */}
              <div className="space-y-2.5 max-w-2xl">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search seat locks, 72h refunds, 32 kg baggage, agent commissions..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-10 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label="Clear help search"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>Quick queries:</span>
                  {['seat lock', 'refund', 'baggage', 'commission'].map((term) => (
                    <button
                      key={term}
                      type="button"
                      data-sound="toggle"
                      onClick={() => {
                        setCategory('ALL');
                        setSearchQuery(term);
                      }}
                      className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 font-medium text-slate-700 dark:text-slate-300 hover:border-sky-500 transition-colors"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Quick Tools & Role Workspace Card */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                    Self-Service Tools
                  </div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    Immediate Resolution Shortcuts
                  </h2>
                </div>
                <LifeBuoy className="h-5 w-5 text-sky-600 dark:text-sky-400 shrink-0" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-sound="button"
                  onClick={() => scrollToSection('refund-calculator')}
                  className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-sky-500 transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Calculator className="h-3.5 w-3.5 text-sky-500" />
                    Refund Calculator
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </button>

                <button
                  type="button"
                  data-sound="button"
                  onClick={() => scrollToSection('baggage-matrix')}
                  className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-sky-500 transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Luggage className="h-3.5 w-3.5 text-sky-500" />
                    Baggage Rules
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </button>

                <button
                  type="button"
                  data-sound="button"
                  onClick={() => scrollToSection('support-desk')}
                  className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-sky-500 transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Ticket className="h-3.5 w-3.5 text-sky-500" />
                    Open Ticket
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </button>

                <Link
                  to={roleDashboardPath}
                  data-sound="route"
                  className="flex items-center justify-between rounded-lg bg-slate-900 dark:bg-sky-500 px-3.5 py-2.5 text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Briefcase className="h-3.5 w-3.5" />
                    {user ? `${user.role} Portal` : 'Sign In Portal'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>Seat Lock Window: 10 mins</span>
                <span>·</span>
                <span>Full Refund: ≥ 72h prior</span>
                <span>·</span>
                <span>24/7 Support Desk</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Searchable Knowledge Base & Interactive Accordion */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1">
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-sound="toggle"
                  onClick={() => setCategory(tab.id)}
                  className={`relative rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-white dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="help-category-tab"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-md bg-slate-900 dark:bg-sky-500"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {filteredArticles.length} of {KNOWLEDGE_ARTICLES.length} operational articles
          </span>
        </div>

        {filteredArticles.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
            <HelpCircle className="mx-auto h-9 w-9 text-slate-400" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              No Help Articles Match “{searchQuery}”
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Clear your search filter or submit your specific question to the resolution desk below.
            </p>
            <button
              type="button"
              data-sound="toggle"
              onClick={() => {
                setSearchQuery('');
                setCategory('ALL');
              }}
              className="rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950"
            >
              Reset Knowledge Base Filter
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredArticles.map((item) => {
              const isOpen = openArticleId === item.id;
              const voted = helpfulVotes[item.id];
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                >
                  <button
                    type="button"
                    data-sound="toggle"
                    onClick={() => setOpenArticleId(isOpen ? '' : item.id)}
                    className="w-full px-5 sm:px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-[11px] font-medium text-sky-600 dark:text-sky-400">
                        {item.categoryLabel}
                      </div>
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {item.question}
                      </h3>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-sky-500' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden border-t border-slate-200 dark:border-slate-800"
                      >
                        <div className="px-5 sm:px-6 py-5 space-y-4">
                          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                            {item.summary}
                          </p>
                          <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                            {item.details.map((line) => (
                              <li key={line} className="flex items-start gap-2.5">
                                <Check className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>

                          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                data-sound="success"
                                onClick={() => {
                                  setHelpfulVotes((prev) => ({ ...prev, [item.id]: true }));
                                  toast.success('Thanks for confirming this guide was helpful');
                                }}
                                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                                  voted
                                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                              >
                                <ThumbsUp className="h-3 w-3" />
                                {voted ? 'Marked Helpful' : 'Was this helpful?'}
                              </button>
                            </div>

                            {item.actionLabel && item.actionTo && (
                              <Link
                                to={item.actionTo}
                                data-sound="route"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                              >
                                {item.actionLabel} <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            )}
                            {item.actionLabel && item.scrollTarget && (
                              <button
                                type="button"
                                data-sound="button"
                                onClick={() => scrollToSection(item.scrollTarget!)}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                              >
                                {item.actionLabel} <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Interactive Refund & Cancellation Tier Simulator */}
      <section
        id="refund-calculator"
        className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Automated Cancellation &amp; Refund Tier Calculator
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Preview exact refund eligibility using AeroNexa’s server-side 72-hour and 24-hour settlement policy windows.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Inputs */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="refund-paid-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Original Ticket Total (USD)
                  </label>
                  <input
                    id="refund-paid-input"
                    type="number"
                    min={50}
                    step={25}
                    value={ticketPaidUsd}
                    onChange={(e) => setTicketPaidUsd(Math.max(0, Number(e.target.value || 0)))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Quick Policy Window Preset
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { label: '72h+', hrs: 84 },
                      { label: '24–72h', hrs: 48 },
                      { label: '< 24h', hrs: 12 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        data-sound="toggle"
                        onClick={() => setHoursBeforeDep(preset.hrs)}
                        className={`rounded-lg border py-2.5 text-xs font-semibold transition-colors ${
                          (preset.hrs === 84 && hoursBeforeDep >= 72) ||
                          (preset.hrs === 48 && hoursBeforeDep >= 24 && hoursBeforeDep < 72) ||
                          (preset.hrs === 12 && hoursBeforeDep > 0 && hoursBeforeDep < 24)
                            ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Hours Remaining Until Departure
                  </span>
                  <span className="font-mono font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                    {hoursBeforeDep} Hours ({(hoursBeforeDep / 24).toFixed(1)} Days)
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={168}
                  step={1}
                  value={hoursBeforeDep}
                  onChange={(e) => setHoursBeforeDep(Number(e.target.value))}
                  className="w-full accent-sky-600 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                  <span>0h (Gate)</span>
                  <span>24h (50% → 80%)</span>
                  <span>72h (80% → 100%)</span>
                  <span>168h (7 Days)</span>
                </div>
              </div>
            </div>

            {/* Calculated Output */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                    {refundEstimate.tierLabel}
                  </span>
                  <span className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                    {refundEstimate.ratePct}% Eligible
                  </span>
                </div>
                <div className="font-mono text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatMoney(refundEstimate.refundUsd, currency)}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {refundEstimate.tierNote}
                </p>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-500">Original Settlement</span>
                  <span className="font-mono font-semibold">
                    {formatMoney(ticketPaidUsd, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Retained Window Fee</span>
                  <span className="font-mono text-slate-600 dark:text-slate-300">
                    {formatMoney(refundEstimate.retainedUsd, currency)}
                  </span>
                </div>
              </div>

              <Link
                to={user ? roleDashboardPath : '/login'}
                data-sound="route"
                className="w-full text-center rounded-lg bg-slate-900 dark:bg-sky-500 py-2.5 text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors"
              >
                {user ? 'Manage Bookings in Dashboard' : 'Sign In to Cancel or Modify Booking'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Cabin Baggage & Check-In Standards Matrix */}
      <section id="baggage-matrix" className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-5">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Cabin Baggage, Check-In &amp; Seat Lock Matrix
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Uniform operational policies enforced across AeroNexa Airways and interline partners.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Cabin Class</th>
                <th className="px-4 py-3 font-semibold">Checked Baggage</th>
                <th className="px-4 py-3 font-semibold">Cabin Carry-On</th>
                <th className="px-4 py-3 font-semibold">Checkout Seat Lock</th>
                <th className="px-4 py-3 font-semibold">Bag Drop Cutoff</th>
                <th className="px-4 py-3 font-semibold">Lounge &amp; Ground</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {CABIN_POLICY_ROWS.map((row) => (
                <tr
                  key={row.cabin}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="px-4 py-3.5 font-display font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    {row.cabin}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap tabular-nums">
                    {row.checked}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                    {row.carryOn}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-sky-600 dark:text-sky-400 whitespace-nowrap">
                    {row.seatLock}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                    {row.bagCutoff}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {row.lounge}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. Tracked Support Ticket Desk */}
      <section
        id="support-desk"
        className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-medium text-sky-600 dark:text-sky-400">
                Direct Resolution Queue
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                Log a Tracked Support Ticket
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Need manual fare verification, special assistance, or itinerary modification? Tickets submitted here route directly to our Support Specialists in PostgreSQL.
              </p>

              <div className="space-y-3 pt-2 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-sky-500 shrink-0" />
                  <span>Urgent departure inquiries prioritized within 15 minutes</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-sky-500 shrink-0" />
                  <span>Linked directly to your PNR and electronic ticket manifest</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-sky-500 shrink-0" />
                  <span>
                    Prefer general corporate partnership queries?{' '}
                    <Link to="/contact" className="font-semibold text-sky-600 dark:text-sky-400 hover:underline">
                      Open Operations Contact →
                    </Link>
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              {!token || !user ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-4">
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Sign In for Authenticated Ticket Tracking
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Sign in to link your PNR reservations automatically and receive live specialist replies inside your dashboard.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    <Link
                      to="/login"
                      data-sound="route"
                      className="rounded-lg bg-slate-900 dark:bg-sky-500 px-5 py-2.5 text-xs font-semibold text-white dark:text-slate-950"
                    >
                      Sign In to Submit Ticket
                    </Link>
                    <Link
                      to="/contact"
                      data-sound="route"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Public Operations Form
                    </Link>
                  </div>
                </div>
              ) : submittedTicketId ? (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-8 space-y-4">
                  <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-5 w-5" />
                    <h3 className="font-display text-lg font-bold">
                      Support Ticket #{submittedTicketId} Logged
                    </h3>
                  </div>
                  <p className="text-sm text-emerald-800 dark:text-emerald-200">
                    Your inquiry is active in the resolution queue under {user.email}. Follow responses inside your workspace dashboard.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <Link
                      to={roleDashboardPath}
                      data-sound="route"
                      className="rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950"
                    >
                      View in Dashboard
                    </Link>
                    <button
                      type="button"
                      data-sound="button"
                      onClick={() => setSubmittedTicketId(null)}
                      className="rounded-lg border border-emerald-300 dark:border-emerald-700 px-4 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200"
                    >
                      Submit Another Ticket
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmitTicket}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="ticket-category"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Category
                      </label>
                      <select
                        id="ticket-category"
                        value={ticketCategory}
                        onChange={(e) => setTicketCategory(e.target.value as typeof ticketCategory)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                      >
                        <option value="BOOKING">Booking &amp; Seat Lock</option>
                        <option value="REFUND">Refund &amp; Cancellation</option>
                        <option value="BAGGAGE">Baggage Allowance</option>
                        <option value="FLIGHT_CHANGE">Flight Change / Schedule</option>
                        <option value="COMPLAINT">Service Feedback</option>
                        <option value="OTHER">Other Inquiry</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="ticket-priority"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Priority
                      </label>
                      <select
                        id="ticket-priority"
                        value={ticketPriority}
                        onChange={(e) => setTicketPriority(e.target.value as typeof ticketPriority)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                      >
                        <option value="LOW">Low — General Question</option>
                        <option value="MEDIUM">Medium — Standard Support</option>
                        <option value="HIGH">High — Travel Within 72h</option>
                        <option value="URGENT">Urgent — Same-Day Departure</option>
                      </select>
                    </div>
                  </div>

                  {myBookings.length > 0 && (
                    <div>
                      <label
                        htmlFor="ticket-booking"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Related Reservation (Optional)
                      </label>
                      <select
                        id="ticket-booking"
                        value={selectedBookingId}
                        onChange={(e) => setSelectedBookingId(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs"
                      >
                        <option value="">No specific PNR selected</option>
                        {myBookings.map((b) => (
                          <option key={b.id} value={b.id}>
                            PNR {b.pnr} · {b.status} · {b.cabinClass}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="ticket-subject"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Subject
                    </label>
                    <input
                      id="ticket-subject"
                      type="text"
                      required
                      minLength={4}
                      value={ticketSubject}
                      onChange={(e) => setTicketSubject(e.target.value)}
                      placeholder="Brief summary of your request..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ticket-message"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Message
                    </label>
                    <textarea
                      id="ticket-message"
                      rows={4}
                      required
                      minLength={5}
                      value={ticketMessage}
                      onChange={(e) => setTicketMessage(e.target.value)}
                      placeholder="Provide flight numbers, dates, or assistance details..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    data-sound="button"
                    disabled={submittingTicket}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-sky-500 px-5 py-2.5 text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submittingTicket ? 'Submitting Ticket...' : 'Submit Support Ticket'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
