import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CreditCard,
  DollarSign,
  LayoutDashboard,
  MessageSquare,
  PlaneTakeoff,
  Ticket,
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
  { id: 'overview', label: 'Agent Overview', icon: LayoutDashboard },
  { id: 'customers', label: 'Customer Directory', icon: Users },
  { id: 'bookings', label: 'Customer Bookings', icon: Ticket },
  { id: 'commissions', label: 'Commission Ledger', icon: DollarSign },
  { id: 'payments', label: 'Payment History', icon: CreditCard },
  { id: 'support', label: 'Support Desk', icon: MessageSquare },
  { id: 'profile', label: 'Profile Settings', icon: UserRound },
];

export function AgentDashboard() {
  const { user } = useAppSelector((s) => s.auth);
  const currency = useAppSelector((s) => s.ui.currency);
  const [activeTab, setActiveTab] = useDashboardRoute('/dashboard/agent', NAV_ITEMS);
  const [searchQuery, setSearchQuery] = useState('');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketBody, setTicketBody] = useState('');

  const { data: overview, isLoading: loadingOverview } = useGetAgentOverviewQuery();
  const { data: bookingsData, isLoading: loadingBookings } = useGetBookingsQuery();
  const { data: supportData, isLoading: loadingSupport } = useGetSupportTicketsQuery();
  const [createTicket] = useCreateSupportTicketMutation();

  const commissions = overview?.commissions ?? [];
  const customers = (overview?.customers ?? []).filter(
    (c: any) => !searchQuery || c.name.toLowerCase().includes(searchQuery.toLowerCase()) || c.email.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const bookings = (bookingsData?.bookings ?? []).filter(
    (b) => !searchQuery || b.pnr.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const payments = overview?.payments ?? [];

  const totalSales = commissions.reduce((s: number, c: any) => s + Number(c.bookingTotal), 0);
  const totalCommission = commissions.reduce((s: number, c: any) => s + Number(c.commissionAmount), 0);

  const chartData = commissions.map((c: any, idx: number) => ({
    name: `Ref #${idx + 1}`,
    sales: Number(c.bookingTotal),
    commission: Number(c.commissionAmount),
  }));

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
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold">
                {user?.agentAgencyName || 'Horizon Corporate Travel'}
              </h1>
              <p className="text-sm text-slate-500">
                Agent: {user?.name} · Commission Tier: {user?.commissionRate || '6.50'}%
              </p>
            </div>
            <Link
              to="/flights"
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white"
            >
              <PlaneTakeoff className="h-4 w-4" /> Book Flight for Customer
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('payments')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-sky-500/60 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Gross Agency Sales</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{formatMoney(totalSales, currency)}</div>
            </button>
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('commissions')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-sky-500/60 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Earned Commission</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-600 tabular-nums">
                {formatMoney(totalCommission, currency)}
              </div>
            </button>
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('bookings')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-sky-500/60 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Managed Bookings</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{bookings.length}</div>
            </button>
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('customers')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-sky-500/60 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Client Accounts</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{customers.length}</div>
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h2 className="font-display text-base font-semibold mb-4">Booking Volume & Commission Performance</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData.length ? chartData : [{ name: 'No Data', sales: 0, commission: 0 }]}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="sales" fill="#0284C7" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="commission" fill="#10B981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
              <h2 className="font-display text-base font-semibold">Workspace Routes</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
                {NAV_ITEMS.filter((item) => item.id !== 'overview').map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-sound="dashboardRoute"
                      onClick={() => setActiveTab(item.id)}
                      className="group flex items-center justify-between rounded-lg border border-slate-200/80 dark:border-slate-800 px-3 py-2.5 text-left hover:border-sky-500/60 hover:bg-sky-50/50 dark:hover:bg-sky-950/30 transition-all"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <Icon className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'customers' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {customers.map((c: any) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="px-4 py-3 text-slate-500">{c.email}</td>
                  <td className="px-4 py-3">{c.loyaltyTier}</td>
                  <td className="px-4 py-3 text-right">
                    <Link to="/flights" className="text-xs font-semibold text-sky-600 hover:underline">
                      Book Flight
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'bookings' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3">PNR</th>
                <th className="px-4 py-3">Flight</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 font-mono font-bold text-sky-600">{b.pnr}</td>
                  <td className="px-4 py-3">{b.outboundFlight?.flightNumber}</td>
                  <td className="px-4 py-3 text-slate-500">{b.contactEmail}</td>
                  <td className="px-4 py-3">{b.status}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatMoney(Number(b.totalAmount), currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'commissions' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3">Commission ID</th>
                <th className="px-4 py-3">Rate</th>
                <th className="px-4 py-3">Booking Value</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Earned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {commissions.map((c: any) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-mono">COM-{c.id}</td>
                  <td className="px-4 py-3 font-mono tabular-nums">{c.commissionRate}%</td>
                  <td className="px-4 py-3 font-mono tabular-nums">{formatMoney(Number(c.bookingTotal), currency)}</td>
                  <td className="px-4 py-3">{c.status}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-600 tabular-nums">
                    {formatMoney(Number(c.commissionAmount), currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3">Intent ID</th>
                <th className="px-4 py-3">Provider</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.map((p: any) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono text-xs">{p.providerIntentId}</td>
                  <td className="px-4 py-3">{p.provider}</td>
                  <td className="px-4 py-3">{p.status}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatMoney(Number(p.amount), currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await createTicket({ subject: ticketSubject, category: 'BOOKING', priority: 'HIGH', message: ticketBody }).unwrap();
              setTicketSubject('');
              setTicketBody('');
              toast.success('Agency priority ticket submitted');
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold">Contact Trade Desk Support</h2>
            <input
              required
              placeholder="PNR or Subject"
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={4}
              placeholder="Request details..."
              value={ticketBody}
              onChange={(e) => setTicketBody(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white">
              Submit Priority Request
            </button>
          </form>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
            <h2 className="font-display text-lg font-bold">Agency Tickets</h2>
            {(supportData?.supportTickets ?? []).map((st: any) => (
              <div key={st.id} className="border-b border-slate-100 dark:border-slate-800 pb-2 text-sm flex justify-between">
                <span>{st.ticketCode} · {st.subject}</span>
                <span className="text-xs text-sky-600">{st.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'profile' && <AccountProfilePage />}
    </DashboardShell>
  );
}
