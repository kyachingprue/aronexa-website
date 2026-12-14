import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle,
  Clock,
  Copy,
  Download,
  FileCheck2,
  LayoutDashboard,
  Mail,
  MessageSquare,
  Plane,
  Plus,
  RefreshCcw,
  SearchCheck,
  Send,
  ShieldAlert,
  Sparkles,
  Ticket,
  UserCheck,
  UserRound,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  DashboardShell,
  useDashboardRoute,
  type NavItem,
} from '../../components/dashboard/DashboardShell.tsx';
import { AccountProfilePage } from '../../components/dashboard/AccountProfilePage.tsx';
import { AutoHideScroll } from '../../components/shared/AutoHideScroll.tsx';
import {
  useCancelBookingMutation,
  useCreateSupportTicketMutation,
  useDecideRefundMutation,
  useGetBookingsQuery,
  useGetRefundsQuery,
  useGetSupportTicketsQuery,
  useReplySupportTicketMutation,
  useSearchFlightsQuery,
} from '../../store/services/api.ts';
import { formatMoney } from '../../lib/business-logic.ts';
import { useAppSelector } from '../../store/hooks.ts';
import { soundSystem } from '../../lib/sound-system.ts';
import {
  DEMO_SUPPORT_BOOKINGS,
  DEMO_SUPPORT_REFUNDS,
  DEMO_SUPPORT_TICKETS,
  DISRUPTION_WATCHLIST,
  PASSENGER_VERBATIMS,
  SPECIALIST_LEADERBOARD,
  SUPPORT_CATEGORY_MIX,
  SUPPORT_CHANNEL_METRICS,
  SUPPORT_MACROS,
  SUPPORT_VOLUME_BY_TIMEFRAME,
  type DemoSupportTicket,
  type SupportShiftFilter,
  type SupportTimeframe,
} from './supportData.ts';

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Support Overview', icon: LayoutDashboard, description: 'SLA telemetry & case load' },
  { id: 'tickets', label: 'Support Inbox', icon: MessageSquare, description: 'Omnichannel ticket queue' },
  { id: 'disruptions', label: 'Disruption Desk', icon: AlertTriangle, description: 'Delay protection & vouchers' },
  { id: 'verify', label: 'PNR Verification', icon: SearchCheck, description: 'Booking care & assistance' },
  { id: 'refunds', label: 'Refunds & Waivers', icon: RefreshCcw, description: 'Settlements & tier calculator' },
  { id: 'macros', label: 'Macros & Playbooks', icon: BookOpen, description: 'Response templates & SOPs' },
  { id: 'analytics', label: 'Team QA & CSAT', icon: Award, description: 'Channel & specialist metrics' },
  { id: 'profile', label: 'Profile Settings', icon: UserRound, description: 'Your personal account details' },
];

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
}

function SupportChartTooltip({
  active,
  payload,
  label,
  suffix = '',
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
  suffix?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-3 py-2.5 shadow-xl text-xs backdrop-blur-sm">
      {label && (
        <div className="font-mono font-bold text-slate-900 dark:text-white mb-1.5 border-b border-slate-100 dark:border-slate-800 pb-1">
          {label}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 tabular-nums">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="h-2 w-2 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color || '#0284C7' }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white">
              {typeof entry.value === 'number' ? `${entry.value}${suffix}` : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SupportSparkline({ data, color, id }: { data: number[]; color: string; id: string }) {
  const pts = useMemo(() => data.map((v, i) => ({ i, v })), [data]);
  return (
    <div className="h-9 w-full mt-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={pts} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`sup-spark-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.28} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={1.75}
            fill={`url(#sup-spark-${id})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function downloadSupportCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SupportDashboard() {
  const currency = useAppSelector((s) => s.ui.currency);
  const theme = useAppSelector((s) => s.ui.theme);
  const user = useAppSelector((s) => s.auth.user);
  const [activeTab, setActiveTab] = useDashboardRoute('/dashboard/support', NAV_ITEMS);
  const [searchQuery, setSearchQuery] = useState('');

  // Overview filters
  const [timeframe, setTimeframe] = useState<SupportTimeframe>('7D');
  const [shiftFilter, setShiftFilter] = useState<SupportShiftFilter>('ALL');

  // Ticket inbox state
  const [ticketStatusFilter, setTicketStatusFilter] = useState<string>('ALL');
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState<string>('ALL');
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [internalNoteMode, setInternalNoteMode] = useState(false);
  const [createCaseOpen, setCreateCaseOpen] = useState(false);
  const [newCaseForm, setNewCaseForm] = useState({
    subject: '',
    category: 'SCHEDULE_CHANGE',
    priority: 'HIGH',
    message: '',
  });

  // Disruption state
  const [dispatchedVouchers, setDispatchedVouchers] = useState<Record<string, boolean>>({});
  const [broadcastSent, setBroadcastSent] = useState<Record<string, boolean>>({});
  const [protectedPnrs, setProtectedPnrs] = useState<Record<string, boolean>>({});

  // PNR verification state
  const [verifyStatusFilter, setVerifyStatusFilter] = useState<string>('ALL');
  const [selectedPnrId, setSelectedPnrId] = useState<number | null>(null);
  const [careNotesByPnr, setCareNotesByPnr] = useState<Record<string, string>>({});
  const [careNoteInput, setCareNoteInput] = useState('');

  // Refund & calculator state
  const [refundFilter, setRefundFilter] = useState<string>('ALL');
  const [refundReviewNotes, setRefundReviewNotes] = useState<Record<number, string>>({});
  const [calcFare, setCalcFare] = useState<number>(1450);
  const [calcHoursBefore, setCalcHoursBefore] = useState<number>(84);
  const [calcDisruptionWaiver, setCalcDisruptionWaiver] = useState<boolean>(false);

  // Macros search
  const [macroQuery, setMacroQuery] = useState('');

  // Demo interactive overrides so sample tickets, bookings, refunds work cleanly without API 404
  const [demoTicketState, setDemoTicketState] = useState<
    Record<
      number,
      {
        status?: string;
        appendedMessages?: Array<{
          senderName: string;
          senderRole: string;
          timestamp: string;
          text: string;
          isInternal?: boolean;
        }>;
      }
    >
  >({});
  const [demoLocalCreatedTickets, setDemoLocalCreatedTickets] = useState<DemoSupportTicket[]>([]);
  const [demoBookingCancelled, setDemoBookingCancelled] = useState<Record<number, boolean>>({});
  const [demoRefundState, setDemoRefundState] = useState<Record<number, 'PENDING' | 'APPROVED' | 'REJECTED'>>({});

  // Live API queries & mutations
  const needsSupport = activeTab === 'overview' || activeTab === 'tickets';
  const needsBookings = activeTab === 'verify';
  const needsRefunds = activeTab === 'overview' || activeTab === 'refunds';
  const needsFlights = activeTab === 'overview' || activeTab === 'disruptions';
  const { data: supportData, isLoading: loadingSupport } = useGetSupportTicketsQuery(undefined, {
    skip: !needsSupport,
  });
  const { data: bookingsData, isLoading: loadingBookings } = useGetBookingsQuery(undefined, {
    skip: !needsBookings,
  });
  const { data: refundsData, isLoading: loadingRefunds } = useGetRefundsQuery(undefined, {
    skip: !needsRefunds,
  });
  const { data: flightsData, isLoading: loadingFlights } = useSearchFlightsQuery({}, {
    skip: !needsFlights,
  });

  const [replyTicket] = useReplySupportTicketMutation();
  const [createTicket, { isLoading: creatingCase }] = useCreateSupportTicketMutation();
  const [cancelBooking] = useCancelBookingMutation();
  const [decideRefund] = useDecideRefundMutation();

  // Merge live DB tickets + rich demo tickets
  const allTickets = useMemo(() => {
    const live = (supportData?.supportTickets ?? []).map((t) => {
      let parsedMessages: Array<{
        senderName: string;
        senderRole: string;
        timestamp: string;
        text: string;
        isInternal?: boolean;
      }> = [];
      try {
        parsedMessages = JSON.parse(t.messagesJson || '[]');
      } catch {
        parsedMessages = t.message
          ? [{ senderName: 'Passenger', senderRole: 'PASSENGER', timestamp: 'Recent', text: t.message }]
          : [];
      }
      return {
        ...t,
        isDemo: false,
        ticketCode: t.ticketCode || `TKT-${t.id}`,
        passengerName: t.passengerName || 'Verified Passenger',
        passengerEmail: t.passengerEmail || 'traveler@aeronexa.io',
        pnr: t.pnr || 'NX-LIVE',
        slaRemaining: t.status === 'RESOLVED' || t.status === 'CLOSED' ? 'Met SLA' : '19m remaining',
        assignedTo: 'ME',
        messages: parsedMessages,
      };
    });

    const liveCodes = new Set(live.map((l) => String(l.ticketCode).toUpperCase()));
    const demo = [...demoLocalCreatedTickets, ...DEMO_SUPPORT_TICKETS]
      .filter((d) => !liveCodes.has(String(d.ticketCode).toUpperCase()))
      .map((d) => {
        const patch = demoTicketState[d.id];
        return {
          ...d,
          isDemo: true,
          status: patch?.status ?? d.status,
          messages: [...d.messages, ...(patch?.appendedMessages ?? [])],
        };
      });

    return [...live, ...demo];
  }, [supportData, demoLocalCreatedTickets, demoTicketState]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTickets.filter((t) => {
      if (ticketStatusFilter !== 'ALL' && t.status !== ticketStatusFilter) return false;
      if (ticketPriorityFilter !== 'ALL' && t.priority !== ticketPriorityFilter) return false;
      if (shiftFilter === 'MY_QUEUE' && t.assignedTo !== 'ME') return false;
      if (shiftFilter === 'ESCALATED' && t.priority !== 'HIGH') return false;
      if (!q) return true;
      return (
        String(t.ticketCode).toLowerCase().includes(q) ||
        String(t.subject).toLowerCase().includes(q) ||
        String(t.passengerEmail).toLowerCase().includes(q) ||
        String(t.pnr).toLowerCase().includes(q)
      );
    });
  }, [allTickets, ticketStatusFilter, ticketPriorityFilter, shiftFilter, searchQuery]);

  const activeTicket =
    filteredTickets.find((t) => t.id === selectedTicketId) ?? filteredTickets[0] ?? null;

  // Merge live bookings + rich demo PNR records
  const allBookings = useMemo(() => {
    const live = (bookingsData?.bookings ?? []).map((b) => ({
      id: b.id,
      pnr: b.pnr,
      passengerName: b.contactName || 'Booked Passenger',
      contactEmail: b.contactEmail || 'passenger@aeronexa.io',
      route:
        b.outboundFlight?.origin && b.outboundFlight?.destination
          ? `${b.outboundFlight.origin.code} → ${b.outboundFlight.destination.code}`
          : b.tripType || 'Global Sector',
      flightNumber: b.outboundFlight?.flightNumber || 'NX-LIVE',
      departureLabel: b.outboundFlight?.departureTime
        ? new Date(b.outboundFlight.departureTime).toLocaleString()
        : 'Confirmed Schedule',
      cabinClass: b.cabinClass || 'ECONOMY',
      status: b.status,
      fareUsd: Number(b.totalAmount || 0),
      baggageAllowance: b.cabinClass === 'BUSINESS' || b.cabinClass === 'FIRST' ? '2x 32kg' : '1x 23kg',
      specialServices: 'Standard Care',
      isDemo: false,
    }));

    const livePnrs = new Set(live.map((b) => String(b.pnr).toUpperCase()));
    const demo = DEMO_SUPPORT_BOOKINGS.filter((d) => !livePnrs.has(d.pnr.toUpperCase())).map((d) => ({
      ...d,
      isDemo: true,
      status: demoBookingCancelled[d.id] ? 'CANCELLED' : d.status,
    }));
    return [...live, ...demo];
  }, [bookingsData, demoBookingCancelled]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allBookings.filter((b) => {
      if (verifyStatusFilter !== 'ALL' && b.status !== verifyStatusFilter) return false;
      if (!q) return true;
      return (
        String(b.pnr).toLowerCase().includes(q) ||
        String(b.contactEmail).toLowerCase().includes(q) ||
        String(b.passengerName).toLowerCase().includes(q) ||
        String(b.flightNumber).toLowerCase().includes(q)
      );
    });
  }, [allBookings, verifyStatusFilter, searchQuery]);

  const activeBooking =
    filteredBookings.find((b) => b.id === selectedPnrId) ?? filteredBookings[0] ?? null;

  // Merge live refunds + demo refunds
  const allRefunds = useMemo(() => {
    const live = (refundsData?.refunds ?? []).map((r) => ({
      id: r.id,
      pnr: r.pnr || `PNR-${r.bookingId || r.id}`,
      passengerEmail: r.passengerEmail || 'traveler@aeronexa.io',
      reason: r.reason || 'Passenger refund request',
      tierRule: r.tierRule || 'Standard Policy',
      amount: Number(r.amount || 0),
      status: r.status,
      requestedAt: 'Live DB',
      isDemo: false,
    }));
    const liveIds = new Set(live.map((r) => r.id));
    const demo = DEMO_SUPPORT_REFUNDS.filter((d) => !liveIds.has(d.id)).map((d) => ({
      ...d,
      isDemo: true,
      status: demoRefundState[d.id] ?? d.status,
    }));
    return [...live, ...demo];
  }, [refundsData, demoRefundState]);

  const filteredRefunds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRefunds.filter((r) => {
      if (refundFilter !== 'ALL' && r.status !== refundFilter) return false;
      if (!q) return true;
      return (
        `ref-${r.id}`.includes(q) ||
        String(r.pnr).toLowerCase().includes(q) ||
        String(r.reason).toLowerCase().includes(q)
      );
    });
  }, [allRefunds, refundFilter, searchQuery]);

  const liveDisruptedFlights = useMemo(() => {
    const liveDelayed = (flightsData?.flights ?? []).filter(
      (f) => f.status === 'DELAYED' || f.status === 'CANCELLED'
    );
    return {
      liveDelayed,
      watchlist: DISRUPTION_WATCHLIST,
    };
  }, [flightsData]);

  // Refund tier calculator
  const refundCalc = useMemo(() => {
    const pct = calcDisruptionWaiver
      ? 100
      : calcHoursBefore >= 72
        ? 90
        : calcHoursBefore >= 24
          ? 65
          : 0;
    const refundAmount = Math.round((calcFare * pct) / 100);
    const retainedFee = Math.max(0, calcFare - refundAmount);
    return { pct, refundAmount, retainedFee };
  }, [calcFare, calcHoursBefore, calcDisruptionWaiver]);

  const tfData = SUPPORT_VOLUME_BY_TIMEFRAME[timeframe];
  const openCasesCount = allTickets.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length;
  const pendingRefundsCount = allRefunds.filter((r) => r.status === 'PENDING').length;
  const pendingRefundTotal = allRefunds
    .filter((r) => r.status === 'PENDING')
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);

  const axisStroke = theme === 'dark' ? '#94a3b8' : '#64748b';
  const gridStroke = theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.07)';

  const handleReply = async (e: React.FormEvent, nextStatus?: string) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    const trimmed = replyText.trim();

    if (activeTicket.isDemo) {
      setDemoTicketState((prev) => {
        const cur = prev[activeTicket.id] ?? {};
        return {
          ...prev,
          [activeTicket.id]: {
            status: nextStatus ?? (cur.status || 'IN_PROGRESS'),
            appendedMessages: [
              ...(cur.appendedMessages ?? []),
              {
                senderName: user?.name || 'Support Specialist',
                senderRole: internalNoteMode ? 'INTERNAL_NOTE' : 'SUPPORT',
                timestamp: 'Just now',
                text: trimmed,
                isInternal: internalNoteMode,
              },
            ],
          },
        };
      });
      soundSystem.play(nextStatus === 'RESOLVED' ? 'success' : 'toggle');
      setReplyText('');
      toast.success(
        internalNoteMode
          ? `Internal note saved to ${activeTicket.ticketCode}`
          : nextStatus === 'RESOLVED'
            ? `${activeTicket.ticketCode} resolved & passenger notified`
            : `Reply sent on ${activeTicket.ticketCode}`
      );
      return;
    }

    try {
      await replyTicket({
        id: activeTicket.id,
        message: internalNoteMode ? `[Internal Note] ${trimmed}` : trimmed,
        status: nextStatus,
      }).unwrap();
      soundSystem.play(nextStatus === 'RESOLVED' ? 'success' : 'toggle');
      setReplyText('');
      toast.success(
        nextStatus === 'RESOLVED' ? 'Case resolved and passenger notified' : 'Response dispatched to passenger'
      );
    } catch {
      soundSystem.play('error');
      toast.error('Failed to send reply');
    }
  };

  const handleCreateInternalCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCaseForm.subject.trim() || !newCaseForm.message.trim()) return;
    try {
      await createTicket(newCaseForm).unwrap();
      soundSystem.play('success');
      toast.success('Support ticket logged to live queue');
    } catch {
      const localId = 9500 + demoLocalCreatedTickets.length;
      setDemoLocalCreatedTickets((prev) => [
        {
          id: localId,
          ticketCode: `SUP-${localId}`,
          subject: newCaseForm.subject.trim(),
          category: newCaseForm.category,
          priority: newCaseForm.priority as 'HIGH' | 'MEDIUM' | 'LOW',
          status: 'OPEN',
          passengerName: user?.name || 'Specialist Logged',
          passengerEmail: user?.email || 'support@aeronexa.io',
          pnr: 'NX-NEW',
          slaRemaining: '30m remaining',
          assignedTo: 'ME',
          messages: [
            {
              senderName: user?.name || 'Support Specialist',
              senderRole: 'SUPPORT',
              timestamp: 'Just now',
              text: newCaseForm.message.trim(),
            },
          ],
        },
        ...prev,
      ]);
      soundSystem.play('success');
      toast.success(`Created local case SUP-${localId}`);
    }
    setNewCaseForm({ subject: '', category: 'SCHEDULE_CHANGE', priority: 'HIGH', message: '' });
    setCreateCaseOpen(false);
  };

  const filteredMacros = useMemo(() => {
    const q = macroQuery.trim().toLowerCase();
    if (!q) return SUPPORT_MACROS;
    return SUPPORT_MACROS.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.body.toLowerCase().includes(q)
    );
  }, [macroQuery]);

  return (
    <DashboardShell
      roleLabel="Customer Support Desk"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      isLoadingData={loadingSupport || loadingBookings || loadingRefunds || loadingFlights}
    >
      {/* ROUTE 1: SUPPORT SLA & EXECUTIVE OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Passenger Care &amp; SLA Resolution Command
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Real-time escalation triage, disruption protection, refund authorization, and passenger CSAT telemetry.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
                {(
                  [
                    { id: 'ALL', label: 'All Desks' },
                    { id: 'MY_QUEUE', label: 'My Queue' },
                    { id: 'ESCALATED', label: 'Escalated' },
                  ] as Array<{ id: SupportShiftFilter; label: string }>
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    data-sound="toggle"
                    onClick={() => setShiftFilter(s.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      shiftFilter === s.id
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
                {(['24H', '7D', '30D'] as SupportTimeframe[]).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    data-sound="toggle"
                    onClick={() => setTimeframe(tf)}
                    className={`rounded-md px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
                      timeframe === tf
                        ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>

              <button
                type="button"
                data-sound="button"
                onClick={() => {
                  downloadSupportCsv(
                    `aeronexa-support-sla-${timeframe}.csv`,
                    ['Slot', 'UrgentInbound', 'StandardInbound', 'ResolvedCases', 'SlaTargetPct'],
                    tfData.volumeSeries.map((v) => [
                      v.slot,
                      v.urgentInbound,
                      v.standardInbound,
                      v.resolvedCases,
                      v.slaTargetPct,
                    ])
                  );
                  toast.success(`Exported ${timeframe} Support SLA report`);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" /> Export SLA
              </button>
            </div>
          </div>

          {/* 6 KPI Sparkline Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('tickets')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-500/60 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Active Cases</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:text-sky-500 transition-transform" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {openCasesCount} Open
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-sky-600 dark:text-sky-400 tabular-nums">
                {allTickets.length} total · {allTickets.filter((t) => t.priority === 'HIGH').length} high priority
              </div>
              <SupportSparkline id="open" color="#0284C7" data={tfData.kpis.openSpark} />
            </button>

            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('tickets')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-500/60 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Median First Reply</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:text-sky-500 transition-transform" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {tfData.kpis.medianReply}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                {tfData.kpis.replyDelta}
              </div>
              <SupportSparkline id="reply" color="#10B981" data={tfData.kpis.replySpark} />
            </button>

            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('analytics')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-500/60 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>First Contact Fix</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:text-sky-500 transition-transform" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {tfData.kpis.fcrRate}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                {tfData.kpis.fcrDelta}
              </div>
              <SupportSparkline id="fcr" color="#6366F1" data={tfData.kpis.fcrSpark} />
            </button>

            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('refunds')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-amber-500/60 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Pending Refunds</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:text-amber-500 transition-transform" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {pendingRefundsCount} Queue
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {formatMoney(pendingRefundTotal, currency)} exposure
              </div>
              <SupportSparkline id="ref" color="#D97706" data={tfData.kpis.refundSpark} />
            </button>

            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('disruptions')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-rose-500/60 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Disruption Watch</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:text-rose-500 transition-transform" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                {liveDisruptedFlights.watchlist.length + liveDisruptedFlights.liveDelayed.length} Sectors
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                74 travelers monitored
              </div>
              <SupportSparkline id="disr" color="#E11D48" data={tfData.kpis.disruptionSpark} />
            </button>

            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('analytics')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-500/60 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Passenger CSAT</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:text-sky-500 transition-transform" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {tfData.kpis.csatScore}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                {tfData.kpis.csatDelta}
              </div>
              <SupportSparkline id="csat" color="#059669" data={tfData.kpis.csatSpark} />
            </button>
          </div>

          {/* Primary Recharts Row: Inbound Volume vs Resolutions + Case Category Donut */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    Inbound Case Load vs Resolved Throughput ({timeframe})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Stacked priority volume against specialist case closure velocity
                  </p>
                </div>
                <button
                  type="button"
                  data-sound="dashboardRoute"
                  onClick={() => setActiveTab('tickets')}
                  className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline self-start sm:self-auto"
                >
                  Open Live Inbox →
                </button>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={tfData.volumeSeries} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="slot" tick={{ fontSize: 11, fill: axisStroke }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: axisStroke }} axisLine={false} tickLine={false} />
                    <Tooltip content={<SupportChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="standardInbound" stackId="in" name="Standard Inbound" fill="#0EA5E9" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="urgentInbound" stackId="in" name="Urgent Inbound" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                    <Line
                      type="monotone"
                      dataKey="resolvedCases"
                      name="Resolved Cases"
                      stroke="#10B981"
                      strokeWidth={2.4}
                      dot={{ r: 3 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Case Category Distribution
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  975 categorized passenger &amp; agency requests
                </p>
              </div>

              <div className="relative h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={SUPPORT_CATEGORY_MIX}
                      dataKey="sharePct"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {SUPPORT_CATEGORY_MIX.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="transparent" />
                      ))}
                    </Pie>
                    <Tooltip content={<SupportChartTooltip suffix="%" />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Categories</span>
                  <span className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                    975 Cases
                  </span>
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                {SUPPORT_CATEGORY_MIX.map((c) => (
                  <div key={c.name} className="flex items-center justify-between text-xs tabular-nums">
                    <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <span className="h-2.5 w-2.5 rounded-xs shrink-0" style={{ backgroundColor: c.color }} />
                      <span>{c.name}</span>
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {c.sharePct}% · {c.avgHandleMins}m avg
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Secondary Row: SLA Compliance AreaChart + Urgent Escalation Queue */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  SLA Adherence &amp; Satisfaction Trajectory ({timeframe})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Response-target adherence vs positive passenger feedback percentage
                </p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={tfData.slaTrend} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="slaFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0284C7" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#0284C7" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="csatFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="period" tick={{ fontSize: 11, fill: axisStroke }} axisLine={false} tickLine={false} />
                    <YAxis domain={[75, 100]} tick={{ fontSize: 11, fill: axisStroke }} axisLine={false} tickLine={false} />
                    <Tooltip content={<SupportChartTooltip suffix="%" />} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Area type="monotone" dataKey="slaCompliance" name="SLA Compliance %" stroke="#0284C7" strokeWidth={2.2} fill="url(#slaFill)" />
                    <Area type="monotone" dataKey="csatScore" name="Positive CSAT %" stroke="#10B981" strokeWidth={2} fill="url(#csatFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Urgent Escalations Card */}
            <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Priority Escalation Watchlist
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Cases requiring immediate specialist verification or flight protection
                  </p>
                </div>
                <button
                  type="button"
                  data-sound="dashboardRoute"
                  onClick={() => setActiveTab('tickets')}
                  className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                >
                  View All Cases →
                </button>
              </div>

              <AutoHideScroll className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {allTickets
                  .filter((t) => t.status !== 'RESOLVED' && t.status !== 'CLOSED')
                  .slice(0, 4)
                  .map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      data-sound="dashboardRoute"
                      onClick={() => {
                        setSelectedTicketId(t.id);
                        setActiveTab('tickets');
                      }}
                      className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3.5 hover:border-sky-500 transition-colors"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
                          {t.ticketCode} · {t.pnr}
                        </span>
                        <span
                          className={`font-mono font-semibold ${
                            t.priority === 'HIGH'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {t.priority} · {t.slaRemaining}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {t.subject}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {t.passengerName} · {t.passengerEmail}
                      </div>
                    </button>
                  ))}
              </AutoHideScroll>
            </div>
          </div>
        </div>
      )}

      {/* ROUTE 2: OMNICHANNEL SUPPORT INBOX */}
      {activeTab === 'tickets' && (
        <div className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold">Omnichannel Support Inbox</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {filteredTickets.length} matching cases · Click a macro below the thread to insert standard resolutions
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  data-sound="toggle"
                  onClick={() => setTicketStatusFilter(st)}
                  className={`rounded-md px-2.5 py-1.5 font-mono text-xs font-semibold ${
                    ticketStatusFilter === st
                      ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st}
                </button>
              ))}

              <select
                aria-label="Priority filter"
                value={ticketPriorityFilter}
                onChange={(e) => setTicketPriorityFilter(e.target.value)}
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-xs font-semibold"
              >
                <option value="ALL">Priority: ALL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>

              <button
                type="button"
                data-sound="toggle"
                onClick={() => setCreateCaseOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-slate-950 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" /> Log New Case
              </button>
            </div>
          </div>

          {createCaseOpen && (
            <form
              onSubmit={handleCreateInternalCase}
              className="rounded-xl border border-sky-500/40 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold">Log New Support Escalation Case</h2>
                <button
                  type="button"
                  onClick={() => setCreateCaseOpen(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Case subject..."
                  value={newCaseForm.subject}
                  onChange={(e) => setNewCaseForm({ ...newCaseForm, subject: e.target.value })}
                  className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newCaseForm.category}
                    onChange={(e) => setNewCaseForm({ ...newCaseForm, category: e.target.value })}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2"
                  >
                    <option value="SCHEDULE_CHANGE">Schedule</option>
                    <option value="REFUND_INQUIRY">Refund</option>
                    <option value="BAGGAGE_CLAIM">Baggage</option>
                    <option value="SPECIAL_ASSISTANCE">Assistance</option>
                  </select>
                  <select
                    value={newCaseForm.priority}
                    onChange={(e) => setNewCaseForm({ ...newCaseForm, priority: e.target.value })}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2"
                  >
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                  </select>
                </div>
              </div>
              <textarea
                rows={2}
                required
                placeholder="Initial passenger request or specialist triage details..."
                value={newCaseForm.message}
                onChange={(e) => setNewCaseForm({ ...newCaseForm, message: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={creatingCase}
                className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white"
              >
                {creatingCase ? 'Logging...' : 'Create Support Case'}
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Case List */}
            <AutoHideScroll className="lg:col-span-5 space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
              {filteredTickets.length === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
                  No support cases match the current filters.
                </div>
              ) : (
                filteredTickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    data-sound="toggle"
                    onClick={() => setSelectedTicketId(t.id)}
                    className={`w-full text-left rounded-xl border p-4 transition-colors ${
                      activeTicket?.id === t.id
                        ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
                        {t.ticketCode} · {t.priority}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">{t.status}</span>
                    </div>
                    <div className="mt-1.5 font-semibold text-sm text-slate-900 dark:text-white line-clamp-2">
                      {t.subject}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="truncate max-w-[190px]">{t.passengerName} · {t.pnr}</span>
                      <span className="font-mono inline-flex items-center gap-1 shrink-0">
                        <Clock className="h-3 w-3" /> {t.slaRemaining}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </AutoHideScroll>

            {/* Case Workspace */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between space-y-4">
              {activeTicket ? (
                <>
                  <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-sky-600 dark:text-sky-400">
                        <span>{activeTicket.ticketCode}</span>
                        <span>·</span>
                        <span>{activeTicket.category}</span>
                        <span>·</span>
                        <span>Priority: {activeTicket.priority}</span>
                      </div>
                      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        {activeTicket.subject}
                      </h2>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {activeTicket.passengerName} ({activeTicket.passengerEmail})
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        data-sound="dashboardRoute"
                        onClick={() => {
                          setSearchQuery(activeTicket.pnr === 'NX-LIVE' ? '' : activeTicket.pnr);
                          setActiveTab('verify');
                        }}
                        className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 font-mono text-xs font-semibold hover:border-sky-500"
                      >
                        Verify PNR {activeTicket.pnr}
                      </button>
                    </div>
                  </div>

                  {/* Conversation Thread */}
                  <AutoHideScroll className="space-y-3 max-h-72 overflow-y-auto pr-1">
                    {activeTicket.messages.map((m, idx: number) => (
                      <div
                        key={idx}
                        className={`rounded-lg p-3.5 text-sm border ${
                          m.isInternal
                            ? 'border-amber-300/60 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/20'
                            : m.senderRole === 'SUPPORT' || m.senderRole === 'SUPPORT_LEAD'
                              ? 'border-sky-200/70 dark:border-sky-900/60 bg-sky-50/60 dark:bg-sky-950/20'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {m.senderName} · {m.isInternal ? 'Internal Note' : m.senderRole}
                          </span>
                          <span className="font-mono">{m.timestamp || 'Logged'}</span>
                        </div>
                        <p className="mt-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {m.text}
                        </p>
                      </div>
                    ))}
                  </AutoHideScroll>

                  {/* Quick Macros Strip */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1 font-medium">
                        <Sparkles className="h-3 w-3 text-sky-500" /> Quick Macros
                      </span>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={internalNoteMode}
                          onChange={(e) => setInternalNoteMode(e.target.checked)}
                          className="rounded border-slate-300"
                        />
                        <span>Internal Staff Note</span>
                      </label>
                    </div>
                    <AutoHideScroll className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {SUPPORT_MACROS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          data-sound="toggle"
                          onClick={() => setReplyText(m.body)}
                          className="shrink-0 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium hover:border-sky-500 whitespace-nowrap"
                        >
                          {m.shortcut} · {m.title}
                        </button>
                      ))}
                    </AutoHideScroll>
                  </div>

                  {/* Reply Form */}
                  <form onSubmit={(e) => handleReply(e)} className="space-y-3">
                    <textarea
                      rows={3}
                      required
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={
                        internalNoteMode
                          ? 'Write private specialist handoff note (not visible to passenger)...'
                          : 'Write clear passenger resolution message...'
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {internalNoteMode ? 'Save Internal Note' : 'Send Reply'}
                      </button>
                      {!internalNoteMode && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => handleReply(e, 'IN_PROGRESS')}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            Mark In Progress
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleReply(e, 'RESOLVED')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            <CheckCircle className="h-3.5 w-3.5" /> Reply &amp; Resolve
                          </button>
                        </>
                      )}
                    </div>
                  </form>
                </>
              ) : (
                <div className="py-16 text-center text-sm text-slate-500">
                  Select a support case from the queue to view messages and respond.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ROUTE 3: FLIGHT DISRUPTION & REBOOKING DESK */}
      {activeTab === 'disruptions' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold">
              Irregular Operations (IROPS) &amp; Passenger Reprotection Desk
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Monitor delayed widebody departures, issue lounge/meal compensation vouchers, and protect connecting travelers.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {liveDisruptedFlights.watchlist.map((d) => {
              const voucherDone = dispatchedVouchers[d.id];
              const broadcastDone = broadcastSent[d.id];
              const protectedDone = protectedPnrs[d.id];
              return (
                <div
                  key={d.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                        {d.flightNumber} · {d.status.replace('_', ' ')}
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">+{d.delayMinutes}m</span>
                    </div>
                    <div className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {d.corridor} ({d.airline})
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{d.cause}</p>

                    <div className="grid grid-cols-2 gap-2 pt-2 text-xs tabular-nums">
                      <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-2.5">
                        <div className="text-[11px] text-slate-500">Affected PNRs</div>
                        <div className="font-mono font-bold text-slate-900 dark:text-white">{d.affectedPnrs}</div>
                      </div>
                      <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-2.5">
                        <div className="text-[11px] text-slate-500">Connections At Risk</div>
                        <div className="font-mono font-bold text-amber-600 dark:text-amber-400">
                          {d.connectingAtRisk}
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-sky-600 dark:text-sky-400 font-medium pt-1">
                      Recommended: {d.alternateOption}
                    </div>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      data-sound="success"
                      disabled={protectedDone}
                      onClick={() => {
                        setProtectedPnrs((p) => ({ ...p, [d.id]: true }));
                        soundSystem.play('success');
                        toast.success(`Protected ${d.connectingAtRisk} connecting PNRs on ${d.flightNumber}`);
                      }}
                      className={`w-full rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                        protectedDone
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                      }`}
                    >
                      {protectedDone ? 'Connections Protected' : 'Auto-Protect Connecting PNRs'}
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-sound="toggle"
                        disabled={voucherDone}
                        onClick={() => {
                          setDispatchedVouchers((p) => ({ ...p, [d.id]: true }));
                          soundSystem.play('success');
                          toast.success(`Issued meal/lounge vouchers to ${d.affectedPnrs} passengers`);
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold hover:border-sky-500 disabled:opacity-60"
                      >
                        {voucherDone ? 'Vouchers Sent' : 'Issue Vouchers'}
                      </button>
                      <button
                        type="button"
                        data-sound="toggle"
                        disabled={broadcastDone}
                        onClick={() => {
                          setBroadcastSent((p) => ({ ...p, [d.id]: true }));
                          soundSystem.play('toggle');
                          toast.success(`Sent gate/SMS alert for ${d.flightNumber}`);
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold hover:border-sky-500 disabled:opacity-60"
                      >
                        {broadcastDone ? 'SMS Sent' : 'Notify Passengers'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Plane className="h-4 w-4 text-sky-600" /> Live Flight Operations Disruption Feed (
              {liveDisruptedFlights.liveDelayed.length})
            </h2>
            {liveDisruptedFlights.liveDelayed.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                All live database flights are currently operating on schedule. Use the watchlist cards above for active station alerts.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {liveDisruptedFlights.liveDelayed.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-mono font-bold text-rose-600">
                        {f.flightNumber} · {f.status}
                      </div>
                      <div className="text-slate-600 dark:text-slate-300">
                        {f.origin.code} → {f.destination.code} ({f.airline.name})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toast.success(`Flagged ${f.flightNumber} for proactive passenger outreach`)}
                      className="rounded-md bg-slate-900 dark:bg-sky-500 px-3 py-1.5 text-[11px] font-semibold text-white dark:text-slate-950"
                    >
                      Proactive Outreach
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ROUTE 4: PNR VERIFICATION & PASSENGER CARE WORKBENCH */}
      {activeTab === 'verify' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold">PNR Verification &amp; Care Dossier</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verify itineraries, resend electronic boarding passes, attach mobility/dietary notes, or trigger assisted refunds.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'CONFIRMED', 'CHECKED_IN', 'CANCELLED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  data-sound="toggle"
                  onClick={() => setVerifyStatusFilter(st)}
                  className={`rounded-md px-2.5 py-1.5 font-mono text-xs font-semibold ${
                    verifyStatusFilter === st
                      ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <AutoHideScroll className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="px-4 py-3">PNR</th>
                    <th className="px-4 py-3">Flight &amp; Route</th>
                    <th className="px-4 py-3">Passenger</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Fare</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredBookings.map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => setSelectedPnrId(b.id)}
                      className={`cursor-pointer transition-colors ${
                        activeBooking?.id === b.id
                          ? 'bg-sky-50/70 dark:bg-sky-950/30'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="px-4 py-3 font-mono font-bold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                        {b.pnr}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-mono font-semibold">{b.flightNumber}</span> · {b.route}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{b.contactEmail}</td>
                      <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap">{b.status}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatMoney(b.fareUsd, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </AutoHideScroll>

            <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              {activeBooking ? (
                <>
                  <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div>
                      <div className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                        PNR {activeBooking.pnr} · {activeBooking.cabinClass.replace('_', ' ')}
                      </div>
                      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                        {activeBooking.passengerName}
                      </h2>
                      <div className="text-xs text-slate-500">{activeBooking.contactEmail}</div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {activeBooking.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-3">
                      <div className="text-[11px] text-slate-500">Flight &amp; Route</div>
                      <div className="font-mono font-semibold mt-0.5">
                        {activeBooking.flightNumber} ({activeBooking.route})
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-3">
                      <div className="text-[11px] text-slate-500">Baggage Allowance</div>
                      <div className="font-semibold mt-0.5">{activeBooking.baggageAllowance}</div>
                    </div>
                    <div className="col-span-2 rounded-lg bg-slate-50 dark:bg-slate-950 p-3">
                      <div className="text-[11px] text-slate-500">Special Care &amp; Remarks</div>
                      <div className="font-medium mt-0.5">
                        {careNotesByPnr[activeBooking.pnr] || activeBooking.specialServices}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={careNoteInput}
                      onChange={(e) => setCareNoteInput(e.target.value)}
                      placeholder="Attach WCHR, meal, or bassinet SSR note..."
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      data-sound="toggle"
                      onClick={() => {
                        if (!careNoteInput.trim()) return;
                        setCareNotesByPnr((p) => ({ ...p, [activeBooking.pnr]: careNoteInput.trim() }));
                        setCareNoteInput('');
                        soundSystem.play('success');
                        toast.success(`SSR care note updated for ${activeBooking.pnr}`);
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:border-sky-500"
                    >
                      Save Note
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      data-sound="success"
                      onClick={() => toast.success(`Resent e-ticket & QR pass to ${activeBooking.contactEmail}`)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950"
                    >
                      <Mail className="h-3.5 w-3.5" /> Resend E-Ticket
                    </button>

                    {activeBooking.status !== 'CANCELLED' && (
                      <button
                        type="button"
                        data-sound="error"
                        onClick={async () => {
                          if (activeBooking.isDemo) {
                            setDemoBookingCancelled((p) => ({ ...p, [activeBooking.id]: true }));
                          } else {
                            await cancelBooking({
                              bookingId: activeBooking.id,
                              reason: 'Support assisted cancellation',
                            }).unwrap();
                          }
                          soundSystem.play('toggle');
                          toast.success(`Assisted cancellation triggered for ${activeBooking.pnr}`);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" /> Assisted Cancel &amp; Refund
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="py-12 text-center text-xs text-slate-500">
                  Select a reservation row to inspect full passenger care details.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ROUTE 5: REFUNDS & TIER WAIVER WORKBENCH */}
      {activeTab === 'refunds' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold">Refund Assistance &amp; Policy Waiver Workbench</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Calculate exact 72h/24h refund eligibility and settle pending customer refund claims.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  data-sound="toggle"
                  onClick={() => setRefundFilter(st)}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold ${
                    refundFilter === st
                      ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Refund Queue Table */}
            <AutoHideScroll className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Refund</th>
                    <th className="px-4 py-3">Reason &amp; Policy</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredRefunds.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-sky-600 dark:text-sky-400">REF-{r.id}</div>
                        <div className="font-mono text-[11px] text-slate-500">{r.pnr}</div>
                      </td>
                      <td className="px-4 py-3 min-w-[220px]">
                        <div className="font-medium text-slate-900 dark:text-white">{r.reason}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{r.tierRule}</div>
                        {r.status === 'PENDING' && (
                          <input
                            type="text"
                            placeholder="Optional settlement note..."
                            value={refundReviewNotes[r.id] || ''}
                            onChange={(e) =>
                              setRefundReviewNotes((p) => ({ ...p, [r.id]: e.target.value }))
                            }
                            className="mt-1.5 w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-[11px]"
                          />
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold tabular-nums whitespace-nowrap">
                        {formatMoney(Number(r.amount), currency)}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap">{r.status}</td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        {r.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              data-sound="success"
                              onClick={async () => {
                                if (r.isDemo) {
                                  setDemoRefundState((p) => ({ ...p, [r.id]: 'APPROVED' }));
                                } else {
                                  await decideRefund({
                                    id: r.id,
                                    decision: 'APPROVED',
                                    reviewNotes: refundReviewNotes[r.id],
                                  }).unwrap();
                                }
                                soundSystem.play('success');
                                toast.success(`Approved refund REF-${r.id}`);
                              }}
                              className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              data-sound="error"
                              onClick={async () => {
                                if (r.isDemo) {
                                  setDemoRefundState((p) => ({ ...p, [r.id]: 'REJECTED' }));
                                } else {
                                  await decideRefund({
                                    id: r.id,
                                    decision: 'REJECTED',
                                    reviewNotes: refundReviewNotes[r.id],
                                  }).unwrap();
                                }
                                soundSystem.play('toggle');
                                toast.info(`Declined refund REF-${r.id}`);
                              }}
                              className="rounded bg-rose-600 px-2.5 py-1 font-semibold text-white"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </AutoHideScroll>

            {/* Interactive Refund Tier Calculator */}
            <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                <h2 className="font-display text-base font-bold">Tiered Refund Calculator</h2>
              </div>

              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="text-slate-500">Original Ticket Fare (USD)</span>
                  <input
                    type="number"
                    min={50}
                    max={25000}
                    value={calcFare}
                    onChange={(e) => setCalcFare(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono font-semibold"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-slate-500">Hours Before Scheduled Departure ({calcHoursBefore}h)</span>
                  <input
                    type="range"
                    min={0}
                    max={168}
                    value={calcHoursBefore}
                    onChange={(e) => setCalcHoursBefore(Number(e.target.value))}
                    className="w-full accent-sky-600"
                  />
                </label>

                <label className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3 cursor-pointer">
                  <span className="font-medium">Involuntary Schedule / Delay Waiver</span>
                  <input
                    type="checkbox"
                    checked={calcDisruptionWaiver}
                    onChange={(e) => setCalcDisruptionWaiver(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                </label>
              </div>

              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-4 space-y-2 text-xs tabular-nums border border-slate-200 dark:border-slate-800">
                <div className="flex justify-between">
                  <span className="text-slate-500">Eligible Refund Percentage</span>
                  <span className="font-mono font-bold text-sky-600 dark:text-sky-400">{refundCalc.pct}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Authorized Payout</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {formatMoney(refundCalc.refundAmount, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Cancellation Fee Retained</span>
                  <span className="font-mono font-semibold">{formatMoney(refundCalc.retainedFee, currency)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ROUTE 6: CANNED MACROS & SOP PLAYBOOKS */}
      {activeTab === 'macros' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold">Response Macros &amp; Aviation Policy Playbooks</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Standardized passenger resolutions and regulatory SOP reference cards.
              </p>
            </div>
            <input
              type="search"
              value={macroQuery}
              onChange={(e) => setMacroQuery(e.target.value)}
              placeholder="Search macros..."
              className="w-full sm:w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredMacros.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-sky-600 dark:text-sky-400">{m.shortcut}</span>
                    <span className="text-slate-500">{m.category}</span>
                  </div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">{m.title}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{m.body}</p>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    data-sound="toggle"
                    onClick={() => {
                      navigator.clipboard?.writeText(m.body);
                      toast.success(`Copied ${m.title} macro`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy Text
                  </button>
                  <button
                    type="button"
                    data-sound="dashboardRoute"
                    onClick={() => {
                      setReplyText(m.body);
                      setActiveTab('tickets');
                      toast.info('Inserted macro into active ticket reply box');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950"
                  >
                    <Ticket className="h-3.5 w-3.5" /> Use in Active Case
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-emerald-600" /> Standard Operating Policy Matrix
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-4 space-y-1.5">
                <div className="font-bold text-slate-900 dark:text-white">EU261 / DOT Delay Protection</div>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  Delays exceeding 3 hours entitle passengers to complimentary lounge/meal vouchers and fee-free alternate sector rebooking.
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-4 space-y-1.5">
                <div className="font-bold text-slate-900 dark:text-white">24-Hour Risk-Free Void</div>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  Any booking cancelled within 24 hours of issuance (when departure is &gt;7 days out) qualifies for an automatic 100% refund.
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-4 space-y-1.5">
                <div className="font-bold text-slate-900 dark:text-white">Special Mobility &amp; Medical (SSR)</div>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  WCHR/WCHS requests must be attached at least 24 hours prior to boarding and verified against terminal ground dispatch.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ROUTE 7: TEAM QA, CHANNELS & PASSENGER CSAT */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold">Support Quality Assurance &amp; Channel Analytics</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Channel wait times, specialist resolution benchmarks, and verified passenger satisfaction quotes.
            </p>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-bold">Omnichannel Volume vs Resolved</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Monthly ticket intake across Chat, Email, VIP Phone, and Agency Escalations
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={SUPPORT_CHANNEL_METRICS} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="channel" tick={{ fontSize: 11, fill: axisStroke }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: axisStroke }} axisLine={false} tickLine={false} />
                    <Tooltip content={<SupportChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="inbound" name="Inbound" fill="#0284C7" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="resolved" name="Resolved" fill="#10B981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-bold flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-sky-600" /> Specialist Resolution Leaderboard
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  30-day rolling performance across handle time, FCR, and passenger CSAT
                </p>
              </div>
              <AutoHideScroll className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-3">Specialist</th>
                      <th className="py-2.5 px-3">Desk</th>
                      <th className="py-2.5 px-3 text-right">Closed</th>
                      <th className="py-2.5 px-3 text-right">FCR</th>
                      <th className="py-2.5 px-3 text-right">AHT</th>
                      <th className="py-2.5 pl-3 text-right">CSAT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {SPECIALIST_LEADERBOARD.map((s) => (
                      <tr key={s.name}>
                        <td className="py-3 pr-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {s.name}
                        </td>
                        <td className="py-3 px-3 text-slate-500 whitespace-nowrap">{s.desk}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">{s.casesClosed}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">{s.firstContactPct}%</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {s.avgHandleMins}
                        </td>
                        <td className="py-3 pl-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {s.csat.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </AutoHideScroll>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PASSENGER_VERBATIMS.map((v) => (
              <div
                key={v.pnr}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-sky-600 dark:text-sky-400 font-bold">
                    {v.pnr} · {v.corridor}
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">{v.rating}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  “{v.quote}”
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'profile' && <AccountProfilePage />}
    </DashboardShell>
  );
}
