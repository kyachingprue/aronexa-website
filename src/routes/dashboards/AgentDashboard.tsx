import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  CreditCard,
  DollarSign,
  Headphones,
  LayoutDashboard,
  MessageSquare,
  PlaneTakeoff,
  RefreshCw,
  Search,
  Ticket,
  TrendingUp,
  UserRound,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { DashboardShell, useDashboardRoute, type NavItem } from '../../components/dashboard/DashboardShell.tsx';
import { AccountProfilePage } from '../../components/dashboard/AccountProfilePage.tsx';
import { useAppSelector } from '../../store/hooks.ts';
import {
  useCreateSupportTicketMutation,
  useGetAgentOverviewQuery,
  useGetBookingsQuery,
  useGetSupportTicketsQuery,
} from '../../store/services/api.ts';
import { formatMoney } from '../../lib/business-logic.ts';

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, description: 'Agency performance and recent activity' },
  { id: 'customers', label: 'Customers', icon: Users, description: 'Your client directory' },
  { id: 'bookings', label: 'Bookings', icon: Ticket, description: 'Reservations managed by your agency' },
  { id: 'commissions', label: 'Commissions', icon: DollarSign, description: 'Earnings and commission status' },
  { id: 'payments', label: 'Payments', icon: CreditCard, description: 'Payment transactions' },
  { id: 'support', label: 'Trade desk support', icon: MessageSquare, description: 'Contact support and track requests' },
  { id: 'profile', label: 'Profile settings', icon: UserRound, description: 'Manage your account and agency details' },
];

function statusStyle(status: string) {
  const normalized = status.toUpperCase();
  if (['PAID', 'SUCCEEDED', 'CONFIRMED', 'RESOLVED', 'CLOSED'].includes(normalized)) {
    return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300';
  }
  if (['CANCELLED', 'FAILED', 'REJECTED', 'REFUNDED'].includes(normalized)) {
    return 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-300';
  }
  return 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300';
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${statusStyle(status)}`}>
      {status.replaceAll('_', ' ')}
    </span>
  );
}

export function AgentDashboard() {
  const { user } = useAppSelector((s) => s.auth);
  const currency = useAppSelector((s) => s.ui.currency);
  const [activeTab, setActiveTab] = useDashboardRoute('/dashboard/agent', NAV_ITEMS);
  const [searchQuery, setSearchQuery] = useState('');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketBody, setTicketBody] = useState('');
  const [ticketCategory, setTicketCategory] = useState('BOOKING');
  const [ticketPriority, setTicketPriority] = useState('HIGH');

  const needsAgentOverview = ['overview', 'customers', 'commissions', 'payments'].includes(activeTab);
  const needsBookings = activeTab === 'overview' || activeTab === 'bookings';
  const needsSupport = activeTab === 'support';
  const {
    data: overview,
    isLoading: loadingOverview,
    isError: overviewFailed,
    refetch: refetchOverview,
  } = useGetAgentOverviewQuery(undefined, { skip: !needsAgentOverview });
  const {
    data: bookingsData,
    isLoading: loadingBookings,
    isError: bookingsFailed,
    refetch: refetchBookings,
  } = useGetBookingsQuery(undefined, { skip: !needsBookings });
  const {
    data: supportData,
    isLoading: loadingSupport,
    isError: supportFailed,
    refetch: refetchSupport,
  } = useGetSupportTicketsQuery(undefined, { skip: !needsSupport });
  const [createTicket, { isLoading: submittingTicket }] = useCreateSupportTicketMutation();

  const query = searchQuery.trim().toLowerCase();
  const allCommissions = overview?.commissions ?? [];
  const allCustomers = overview?.customers ?? [];
  const allPayments = overview?.payments ?? [];
  const allBookings = bookingsData?.bookings ?? [];
  const allSupportTickets = supportData?.supportTickets ?? [];
  const matches = (...values: Array<string | number | null | undefined>) =>
    !query || values.some((value) => String(value ?? '').toLowerCase().includes(query));
  const commissions = allCommissions.filter((commission) =>
    matches(commission.id, commission.bookingId, commission.status)
  );
  const customers = allCustomers.filter((customer) =>
    matches(customer.name, customer.email, customer.loyaltyTier)
  );
  const bookings = allBookings.filter((booking) =>
    matches(booking.pnr, booking.contactEmail, booking.status, booking.outboundFlight?.flightNumber)
  );
  const payments = allPayments.filter((payment) =>
    matches(payment.providerIntentId, payment.provider, payment.status)
  );
  const supportTickets = allSupportTickets.filter((ticket) =>
    matches(ticket.ticketCode, ticket.subject, ticket.status)
  );

  const totalSales = allCommissions.reduce((sum, commission) => sum + Number(commission.bookingTotal), 0);
  const totalCommission = allCommissions.reduce((sum, commission) => sum + Number(commission.commissionAmount), 0);
  const confirmedBookings = allBookings.filter((booking) => booking.status === 'CONFIRMED').length;
  const pendingCommission = allCommissions
    .filter((commission) => !['PAID', 'SETTLED'].includes(commission.status.toUpperCase()))
    .reduce((sum, commission) => sum + Number(commission.commissionAmount), 0);

  const chartData = allCommissions
    .slice(0, 8)
    .reverse()
    .map((commission) => ({
      name: new Date(commission.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      sales: Number(commission.bookingTotal),
      commission: Number(commission.commissionAmount),
    }));
  const dataLoadFailed = overviewFailed || bookingsFailed || supportFailed;

  return (
    <DashboardShell
      roleLabel="Travel Agent Desk"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      isLoadingData={loadingOverview || loadingBookings || loadingSupport}
    >
      {dataLoadFailed && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
          <span>Some dashboard data could not be loaded. Refresh to try again.</span>
          <button
            type="button"
            onClick={() => {
              void refetchOverview();
              void refetchBookings();
              void refetchSupport();
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold hover:bg-rose-100 dark:border-rose-800 dark:hover:bg-rose-900/40"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-sky-950 to-blue-900 p-5 text-white shadow-lg shadow-sky-950/10 sm:p-8">
            <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border-[36px] border-white/5" />
            <div className="pointer-events-none absolute -bottom-28 right-40 h-64 w-64 rounded-full border-[36px] border-sky-300/10" />
            <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-sky-100">
                  <BriefcaseBusiness className="h-3.5 w-3.5" />
                  {user?.agentAgencyName || 'Travel agency workspace'}
                </div>
                <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
                </h1>
                <p className="mt-2 max-w-xl text-sm leading-6 text-sky-100/80">
                  Manage client journeys, reservations, and agency earnings from one workspace.
                </p>
                <div className="mt-5 flex flex-wrap gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-sky-50">
                    <BadgeCheck className="h-4 w-4 text-emerald-300" />
                    Commission tier {user?.commissionRate || '6.50'}%
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-sky-50">
                    <Users className="h-4 w-4 text-sky-200" />
                    {allCustomers.length} client accounts
                  </span>
                </div>
              </div>
              <Link
                to="/flights"
                className="relative inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-sky-900 shadow-sm transition hover:bg-sky-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <PlaneTakeoff className="h-4 w-4" /> Create a booking
              </Link>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Tracked sales', value: formatMoney(totalSales, currency), detail: 'From commission records', icon: TrendingUp, color: 'text-sky-600 bg-sky-50 dark:bg-sky-500/10 dark:text-sky-300', tab: 'payments' },
              { label: 'Commission earned', value: formatMoney(totalCommission, currency), detail: `${formatMoney(pendingCommission, currency)} awaiting settlement`, icon: CircleDollarSign, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-300', tab: 'commissions' },
              { label: 'Confirmed bookings', value: String(confirmedBookings), detail: `${allBookings.length} managed reservations`, icon: Ticket, color: 'text-violet-600 bg-violet-50 dark:bg-violet-500/10 dark:text-violet-300', tab: 'bookings' },
              { label: 'Client accounts', value: String(allCustomers.length), detail: 'Clients on your agency records', icon: Users, color: 'text-amber-600 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-300', tab: 'customers' },
            ].map((metric) => {
              const Icon = metric.icon;
              return (
                <button
                  key={metric.label}
                  type="button"
                  data-sound="dashboardRoute"
                  onClick={() => setActiveTab(metric.tab)}
                  className="group rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 sm:p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className={`grid h-10 w-10 place-items-center rounded-xl ${metric.color}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <ArrowRight className="mt-1 h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-sky-600" />
                  </div>
                  <p className="mt-4 text-sm font-medium text-slate-500 dark:text-slate-400">{metric.label}</p>
                  <p className="mt-1 break-words font-mono text-2xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white">{metric.value}</p>
                  <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{metric.detail}</p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6 xl:col-span-8">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold">Sales & commission performance</h2>
                  <p className="mt-1 text-xs text-slate-500">Latest commission records from your agency account</p>
                </div>
                <button type="button" onClick={() => setActiveTab('commissions')} className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900 dark:text-sky-300">
                  View ledger <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              {chartData.length ? (
                <div className="h-64 min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Bar name="Sales" dataKey="sales" fill="#0284C7" radius={[5, 5, 0, 0]} />
                      <Bar name="Commission" dataKey="commission" fill="#10B981" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="grid h-52 place-items-center rounded-xl border border-dashed border-slate-200 text-center dark:border-slate-700">
                  <div>
                    <TrendingUp className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
                    <p className="mt-2 text-sm font-semibold">No commission activity yet</p>
                    <p className="mt-1 text-xs text-slate-500">Your sales performance will appear here.</p>
                  </div>
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-sky-600" /> Sales</span>
                <span className="inline-flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-emerald-500" /> Commission</span>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6 xl:col-span-4">
              <div className="mb-4">
                <h2 className="font-display text-base font-bold">Workspace shortcuts</h2>
                <p className="mt-1 text-xs text-slate-500">Jump to your everyday tools</p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1">
                {NAV_ITEMS.filter((item) => item.id !== 'overview').map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-sound="dashboardRoute"
                      onClick={() => setActiveTab(item.id)}
                      className="group flex min-w-0 items-center gap-3 rounded-xl border border-slate-100 px-3 py-3 text-left transition hover:border-sky-200 hover:bg-sky-50/70 dark:border-slate-800 dark:hover:border-sky-900 dark:hover:bg-sky-950/30"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"><Icon className="h-4 w-4" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold">{item.label}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-slate-500">{item.description}</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-sky-600" />
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">Recent bookings</h2>
                <p className="mt-1 text-xs text-slate-500">Latest reservations managed by your agency</p>
              </div>
              <button type="button" onClick={() => setActiveTab('bookings')} className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-300">View all bookings</button>
            </div>
            {allBookings.length ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {allBookings.slice(0, 4).map((booking) => (
                  <article key={booking.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><PlaneTakeoff className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{booking.pnr} <span className="font-normal text-slate-500">· {booking.outboundFlight?.flightNumber || 'Flight details unavailable'}</span></p>
                      <p className="mt-1 truncate text-xs text-slate-500">{booking.contactEmail}</p>
                    </div>
                    <StatusBadge status={booking.status} />
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700">Your agency bookings will appear here.</p>
            )}
          </section>
        </div>
      )}

      {activeTab === 'customers' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-700 dark:text-sky-300">Client management</p>
              <h1 className="mt-1 font-display text-2xl font-bold">Customer directory</h1>
              <p className="mt-1 text-sm text-slate-500">Keep your agency clients and loyalty details close at hand.</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {customers.length}{query ? ` of ${allCustomers.length}` : ''} clients
            </span>
          </div>
          {customers.length ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {customers.map((customer) => (
                <article key={customer.id} className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-sky-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-50 text-sm font-bold text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">
                      {customer.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-semibold">{customer.name}</h2>
                      <p className="mt-1 break-all text-xs text-slate-500">{customer.email}</p>
                    </div>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                      <BadgeCheck className="h-3.5 w-3.5" /> {customer.loyaltyTier || 'Standard'} tier
                    </span>
                    <Link to="/flights" className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 hover:underline dark:text-sky-300">
                      Book a flight <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
              <Search className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-3 font-semibold">{query ? 'No matching customers' : 'No clients to show yet'}</p>
              <p className="mt-1 text-sm text-slate-500">{query ? 'Try another name, email, or loyalty tier.' : 'Clients with bookings managed by your agency will appear here.'}</p>
            </div>
          )}
        </section>
      )}

      {activeTab === 'bookings' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-700 dark:text-sky-300">Reservation management</p>
              <h1 className="mt-1 font-display text-2xl font-bold">Customer bookings</h1>
              <p className="mt-1 text-sm text-slate-500">Review itineraries, booking status, and payment totals.</p>
            </div>
            <Link to="/flights" className="inline-flex items-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-sky-800">
              <PlaneTakeoff className="h-4 w-4" /> New booking
            </Link>
          </div>
          {bookings.length ? (
            <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2">
              {bookings.map((booking) => (
                <article key={booking.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"><Ticket className="h-4 w-4" /></span>
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-bold text-sky-700 dark:text-sky-300">{booking.pnr}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{booking.outboundFlight?.flightNumber || 'Flight details unavailable'}</p>
                      </div>
                    </div>
                    <StatusBadge status={booking.status} />
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:grid-cols-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Customer contact</p>
                      <p className="mt-1 break-all text-xs font-medium">{booking.contactEmail}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Payment</p>
                      <p className="mt-1 text-xs font-medium">{booking.paymentStatus || 'See booking'}</p>
                    </div>
                    <div className="sm:text-right">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Booking total</p>
                      <p className="mt-1 font-mono text-sm font-bold tabular-nums">{formatMoney(Number(booking.totalAmount), currency)}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
              <Ticket className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-3 font-semibold">{query ? 'No matching bookings' : 'No bookings yet'}</p>
              <p className="mt-1 text-sm text-slate-500">{query ? 'Try another PNR, flight number, email, or status.' : 'Create a reservation for a client to see it in this workspace.'}</p>
            </div>
          )}
        </section>
      )}

      {activeTab === 'commissions' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-300">Agency earnings</p>
              <h1 className="mt-1 font-display text-2xl font-bold">Commission ledger</h1>
              <p className="mt-1 text-sm text-slate-500">Track earned commission and settlement status for every recorded booking.</p>
            </div>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Total commission</p>
              <p className="mt-0.5 font-mono text-lg font-bold text-emerald-800 dark:text-emerald-200">{formatMoney(totalCommission, currency)}</p>
            </div>
          </div>
          {commissions.length ? (
            <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
              {commissions.map((commission) => (
                <article key={commission.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-sm font-bold">COM-{commission.id}</p>
                      <p className="mt-1 text-xs text-slate-500">Booking #{commission.bookingId} · {commission.commissionRate}% rate</p>
                    </div>
                    <StatusBadge status={commission.status} />
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Booking value</p>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums">{formatMoney(Number(commission.bookingTotal), currency)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Commission</p>
                      <p className="mt-1 font-mono text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-300">{formatMoney(Number(commission.commissionAmount), currency)}</p>
                    </div>
                  </div>
                  <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {new Date(commission.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
              <CircleDollarSign className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-3 font-semibold">{query ? 'No matching commission records' : 'No commission records yet'}</p>
              <p className="mt-1 text-sm text-slate-500">New agency commissions will be listed here as bookings are recorded.</p>
            </div>
          )}
        </section>
      )}

      {activeTab === 'payments' && (
        <section className="space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-700 dark:text-violet-300">Transactions</p>
            <h1 className="mt-1 font-display text-2xl font-bold">Payment history</h1>
            <p className="mt-1 text-sm text-slate-500">Review payment provider, transaction status, and amount.</p>
          </div>
          {payments.length ? (
            <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
              {payments.map((payment) => (
                <article key={payment.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300"><CreditCard className="h-4 w-4" /></span>
                      <div className="min-w-0">
                        <p className="truncate font-mono text-xs font-semibold">{payment.providerIntentId}</p>
                        <p className="mt-1 text-xs text-slate-500">{payment.provider}</p>
                      </div>
                    </div>
                    <StatusBadge status={payment.status} />
                  </div>
                  <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {new Date(payment.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                    </p>
                    <p className="font-mono text-lg font-bold tabular-nums">{formatMoney(Number(payment.amount), currency)}</p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
              <CreditCard className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-3 font-semibold">{query ? 'No matching payments' : 'No payments to show yet'}</p>
              <p className="mt-1 text-sm text-slate-500">Payments attached to your agency bookings will appear here.</p>
            </div>
          )}
        </section>
      )}

      {activeTab === 'support' && (
        <section className="space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-700 dark:text-sky-300">Agency assistance</p>
            <h1 className="mt-1 font-display text-2xl font-bold">Trade desk support</h1>
            <p className="mt-1 text-sm text-slate-500">Send a request to the support team and follow its status here.</p>
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await createTicket({
                  subject: ticketSubject,
                  category: ticketCategory,
                  priority: ticketPriority,
                  message: ticketBody,
                }).unwrap();
                setTicketSubject('');
                setTicketBody('');
                toast.success('Support request submitted');
              } catch {
                toast.error('Your support request could not be submitted. Please try again.');
              }
            }}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6 xl:col-span-2"
          >
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"><Headphones className="h-5 w-5" /></span>
              <div>
                <h2 className="font-display text-lg font-bold">Create a request</h2>
                <p className="mt-1 text-xs text-slate-500">Include a PNR or booking reference in the subject when relevant.</p>
              </div>
            </div>
            <input
              required
              maxLength={200}
              placeholder="Subject or booking reference"
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Category
                <select
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="BOOKING">Booking</option>
                  <option value="PAYMENT">Payment</option>
                  <option value="FLIGHT">Flight</option>
                  <option value="OTHER">Other</option>
                </select>
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Priority
                <select
                  value={ticketPriority}
                  onChange={(e) => setTicketPriority(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </label>
            </div>
            <textarea
              required
              maxLength={5000}
              rows={4}
              placeholder="Describe the issue and any steps already taken..."
              value={ticketBody}
              onChange={(e) => setTicketBody(e.target.value)}
              className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-slate-400">{ticketBody.length}/5000 characters</span>
              <button
                type="submit"
                disabled={submittingTicket}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submittingTicket ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <MessageSquare className="h-3.5 w-3.5" />}
                {submittingTicket ? 'Submitting…' : 'Submit request'}
            </button>
            </div>
          </form>
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6 xl:col-span-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">Your support requests</h2>
                <p className="mt-1 text-xs text-slate-500">Status of requests opened from your account</p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{supportTickets.length}</span>
            </div>
            {supportTickets.length ? (
              <div className="space-y-2">
                {supportTickets.map((ticket) => (
                  <article key={ticket.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800 sm:p-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{ticket.subject}</p>
                      <p className="mt-1 text-xs text-slate-500">{ticket.ticketCode} · {String(ticket.category).replaceAll('_', ' ')}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {['RESOLVED', 'CLOSED'].includes(String(ticket.status).toUpperCase()) && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                      <StatusBadge status={ticket.status} />
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="grid min-h-40 place-items-center rounded-xl border border-dashed border-slate-200 px-4 text-center dark:border-slate-700">
                <p className="text-sm text-slate-500">{query ? 'No matching support requests.' : 'You have not submitted any support requests yet.'}</p>
              </div>
            )}
          </div>
          </div>
        </section>
      )}

      {activeTab === 'profile' && <AccountProfilePage />}
    </DashboardShell>
  );
}
