import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  Filter,
  Globe2,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  Plane,
  Plus,
  Radar as RadarIcon,
  RefreshCcw,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Ticket,
  TrendingUp,
  UserRound,
  Users,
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
  useCreateAirlineMutation,
  useCreateAirportMutation,
  useDecideRefundMutation,
  useGetAdminOverviewQuery,
  useGetAircraftQuery,
  useGetAirlinesQuery,
  useGetAirportsQuery,
  useGetCouponsQuery,
  useGetSupportTicketsQuery,
  useReplySupportTicketMutation,
  useSearchFlightsQuery,
  useUpdateFlightMutation,
  useUpdatePlatformSettingMutation,
  useUpdateUserRoleMutation,
} from '../../store/services/api.ts';
import { formatMoney } from '../../lib/business-logic.ts';
import { useAppSelector } from '../../store/hooks.ts';
import { soundSystem } from '../../lib/sound-system.ts';
import {
  BOOKING_FUNNEL_STAGES,
  CABIN_REVENUE_MIX,
  CORRIDOR_YIELD_DATA,
  DEFAULT_ROLE_PERMISSIONS,
  DEMO_AUDIT_LOGS,
  DEMO_BOOKINGS,
  DEMO_REFUNDS,
  DEMO_TICKETS,
  DEMO_USERS,
  HUB_PERFORMANCE_RADAR,
  OVERVIEW_TIMEFRAME_SERIES,
  PERMISSION_CATALOG,
  REGION_SCALE,
  ROLE_DESCRIPTIONS,
  type AdminRegion,
  type AdminTimeframe,
  type PlatformRole,
} from './adminData.ts';

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Global Overview', icon: LayoutDashboard, description: 'Executive KPIs & Recharts analytics' },
  { id: 'rbac', label: 'Roles & Permissions', icon: KeyRound, description: '5-role RBAC & capability matrix' },
  { id: 'users', label: 'Users & Accounts', icon: Users, description: 'Account roles & suspension control' },
  { id: 'bookings', label: 'Bookings & Payments', icon: CreditCard, description: 'Global PNR & settlement ledger' },
  { id: 'fleet', label: 'Flights & Fleet Ops', icon: Plane, description: 'Live flight status & gate overrides' },
  { id: 'support', label: 'Support Escalations', icon: LifeBuoy, description: 'Cross-platform customer tickets' },
  { id: 'refunds', label: 'Refund Approvals', icon: RefreshCcw, description: 'Financial refund authorization' },
  { id: 'network', label: 'Airlines & Hubs', icon: Globe2, description: 'Carriers, airports & promo pools' },
  { id: 'audit', label: 'Security Audit Logs', icon: ShieldCheck, description: 'Immutable governance trail' },
  { id: 'settings', label: 'Platform Settings', icon: Settings, description: 'Global config & system rules' },
  { id: 'profile', label: 'Profile Settings', icon: UserRound, description: 'Your personal account details' },
];

function parseRolePermissions(value: unknown): {
  permissions: Record<PlatformRole, string[]>;
  error: string | null;
} {
  if (typeof value !== 'string') {
    return { permissions: DEFAULT_ROLE_PERMISSIONS, error: null };
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new Error('Stored role permissions are invalid.');
    }
    const roles: PlatformRole[] = ['PASSENGER', 'AGENT', 'OPERATOR', 'SUPPORT', 'ADMIN'];
    const next = {} as Record<PlatformRole, string[]>;
    for (const role of roles) {
      const permissions = (parsed as Record<string, unknown>)[role];
      if (!Array.isArray(permissions) || !permissions.every((permission) => typeof permission === 'string')) {
        throw new Error(`Stored permissions for ${role} are invalid.`);
      }
      next[role] = permissions;
    }
    return { permissions: next, error: null };
  } catch {
    return {
      permissions: DEFAULT_ROLE_PERMISSIONS,
      error: 'Saved role permissions are invalid; default permissions are shown.',
    };
  }
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number | string;
    color?: string;
    dataKey?: string;
  }>;
  label?: string;
  currency?: string;
  currencyKeys?: string[];
  allCurrency?: boolean;
  suffix?: string;
}

function AdminChartTooltip({
  active,
  payload,
  label,
  currency = 'USD',
  currencyKeys,
  allCurrency = false,
  suffix = '',
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-3 py-2.5 shadow-xl text-xs backdrop-blur-sm">
      {label && (
        <div className="font-mono font-bold text-slate-900 dark:text-white mb-1.5 border-b border-slate-100 dark:border-slate-800 pb-1">
          {label}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const isMoneyField =
            allCurrency || (currencyKeys && entry.dataKey ? currencyKeys.includes(entry.dataKey) : false);
          const formatted =
            typeof entry.value === 'number'
              ? isMoneyField
                ? formatMoney(entry.value, currency)
                : `${entry.value.toLocaleString()}${suffix}`
              : entry.value;
          return (
            <div key={idx} className="flex items-center justify-between gap-5 tabular-nums">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span
                  className="h-2 w-2 rounded-xs shrink-0"
                  style={{ backgroundColor: entry.color || '#0284C7' }}
                />
                {entry.name}
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">{formatted}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function KpiSparkline({
  data,
  color,
  id,
}: {
  data: number[];
  color: string;
  id: string;
}) {
  const points = useMemo(() => data.map((v, i) => ({ i, v })), [data]);
  return (
    <div className="h-9 w-full mt-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.28} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={1.75}
            fill={`url(#spark-${id})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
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

export function AdminDashboard() {
  const currency = useAppSelector((s) => s.ui.currency);
  const theme = useAppSelector((s) => s.ui.theme);
  const [activeTab, setActiveTab] = useDashboardRoute('/dashboard/admin', NAV_ITEMS);
  const [searchQuery, setSearchQuery] = useState('');

  // Overview analytics controls
  const [timeframe, setTimeframe] = useState<AdminTimeframe>('30D');
  const [region, setRegion] = useState<AdminRegion>('GLOBAL');
  const [visibleSeries, setVisibleSeries] = useState({
    grossRevenue: true,
    netSettlement: true,
    ancillaryRevenue: true,
    refundOutflow: true,
  });

  // RBAC Permission state
  const [selectedRole, setSelectedRole] = useState<PlatformRole>('AGENT');
  const [rolePermissionsDraft, setRolePermissionsDraft] =
    useState<Record<PlatformRole, string[]> | null>(null);

  // Local interactive demo-record state overrides so sample enterprise records behave cleanly
  const [demoUserOverrides, setDemoUserOverrides] = useState<
    Record<number, { role?: PlatformRole; isActive?: boolean }>
  >({});
  const [demoRefundOverrides, setDemoRefundOverrides] = useState<
    Record<number, 'PENDING' | 'APPROVED' | 'REJECTED'>
  >({});
  const [demoTicketOverrides, setDemoTicketOverrides] = useState<
    Record<number, { status: string; resolutionNotes: string }>
  >({});

  // Sub-route filters
  const [userRoleFilter, setUserRoleFilter] = useState<string>('ALL');
  const [bookingCabinFilter, setBookingCabinFilter] = useState<string>('ALL');
  const [refundFilter, setRefundFilter] = useState<string>('ALL');
  const [supportStatusFilter, setSupportStatusFilter] = useState<string>('ALL');
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  // Network creation forms
  const [newAirline, setNewAirline] = useState({
    code: '',
    name: '',
    country: '',
    alliance: 'AeroNexa Alliance',
    logoColor: '#0284C7',
  });
  const [newAirport, setNewAirport] = useState({
    code: '',
    name: '',
    city: '',
    country: '',
    timezone: 'UTC',
    terminals: 'T1, T2',
    latitude: '',
    longitude: '',
  });

  // Live API queries & mutations
  const needsAdminData = !['fleet', 'support', 'network', 'profile'].includes(activeTab);
  const needsFlights = activeTab === 'overview' || activeTab === 'fleet';
  const needsFleet = activeTab === 'fleet';
  const needsNetwork = activeTab === 'network';
  const needsSupport = activeTab === 'support';
  const { data: adminData, isLoading: loadingAdmin } = useGetAdminOverviewQuery(undefined, {
    skip: !needsAdminData,
  });
  const { data: flightsData, isLoading: loadingFlights } = useSearchFlightsQuery({}, {
    skip: !needsFlights,
  });
  const { data: aircraftData, isLoading: loadingAircraft } = useGetAircraftQuery(undefined, {
    skip: !needsFleet,
  });
  const { data: airlinesData, isLoading: loadingAirlines } = useGetAirlinesQuery(undefined, {
    skip: !needsNetwork,
  });
  const { data: airportsData, isLoading: loadingAirports } = useGetAirportsQuery(undefined, {
    skip: !needsNetwork,
  });
  const { data: couponsData, isLoading: loadingCoupons } = useGetCouponsQuery(undefined, {
    skip: !needsNetwork,
  });
  const { data: supportData, isLoading: loadingSupport } = useGetSupportTicketsQuery(undefined, {
    skip: !needsSupport,
  });

  const [updateUserRole] = useUpdateUserRoleMutation();
  const [decideRefund] = useDecideRefundMutation();
  const [updateSetting] = useUpdatePlatformSettingMutation();
  const [updateFlight] = useUpdateFlightMutation();
  const [replyTicket] = useReplySupportTicketMutation();
  const [createAirline, { isLoading: creatingAirline }] = useCreateAirlineMutation();
  const [createAirport, { isLoading: creatingAirport }] = useCreateAirportMutation();
  const savedRbacPolicy = adminData?.settings?.find(
    (setting) => setting.key === 'rbac_role_permissions'
  )?.value;
  const parsedRolePermissions = useMemo(
    () => parseRolePermissions(savedRbacPolicy),
    [savedRbacPolicy]
  );
  const rolePermissions = rolePermissionsDraft ?? parsedRolePermissions.permissions;

  const metrics = adminData?.metrics ?? {
    totalRevenue: 0,
    totalBookings: 0,
    totalUsers: 0,
    totalAirlines: 0,
    totalAirports: 0,
    pendingRefunds: 0,
  };

  // Merge live PostgreSQL records + realistic enterprise baseline dataset
  const liveUsers = useMemo(() => adminData?.users ?? [], [adminData]);
  const liveBookings = useMemo(() => adminData?.bookings ?? [], [adminData]);
  const liveRefunds = useMemo(() => adminData?.refunds ?? [], [adminData]);
  const liveAuditLogs = useMemo(() => adminData?.auditLogs ?? [], [adminData]);
  const settings = useMemo(() => adminData?.settings ?? [], [adminData]);
  const allFlights = useMemo(() => flightsData?.flights ?? [], [flightsData]);
  const allAircraft = useMemo(() => aircraftData?.aircraft ?? [], [aircraftData]);
  const allAirlines = useMemo(() => airlinesData?.airlines ?? [], [airlinesData]);
  const allAirports = useMemo(() => airportsData?.airports ?? [], [airportsData]);
  const allCoupons = useMemo(() => couponsData?.coupons ?? [], [couponsData]);
  const liveTickets = useMemo(() => supportData?.supportTickets ?? [], [supportData]);

  const allUsers = useMemo(() => {
    const liveEmails = new Set(liveUsers.map((u) => String(u.email).toLowerCase()));
    const demoMapped = DEMO_USERS.filter((d) => !liveEmails.has(d.email.toLowerCase())).map((d) => ({
      ...d,
      isDemo: true,
      role: demoUserOverrides[d.id]?.role ?? d.role,
      isActive: demoUserOverrides[d.id]?.isActive ?? d.isActive,
    }));
    return [...liveUsers.map((u) => ({ ...u, isDemo: false })), ...demoMapped];
  }, [liveUsers, demoUserOverrides]);

  const allBookings = useMemo(() => {
    const livePnrs = new Set(liveBookings.map((b) => String(b.pnr).toUpperCase()));
    const demoFiltered = DEMO_BOOKINGS.filter((d) => !livePnrs.has(d.pnr.toUpperCase())).map((d) => ({
      ...d,
      isDemo: true,
    }));
    return [...liveBookings.map((b) => ({ ...b, isDemo: false })), ...demoFiltered];
  }, [liveBookings]);

  const allRefunds = useMemo(() => {
    const liveIds = new Set(liveRefunds.map((r) => r.id));
    const demoMapped = DEMO_REFUNDS.filter((d) => !liveIds.has(d.id)).map((d) => ({
      ...d,
      isDemo: true,
      status: demoRefundOverrides[d.id] ?? d.status,
    }));
    return [...liveRefunds.map((r) => ({ ...r, isDemo: false })), ...demoMapped];
  }, [liveRefunds, demoRefundOverrides]);

  const allTickets = useMemo(() => {
    const liveIds = new Set(liveTickets.map((t) => t.id));
    const demoMapped = DEMO_TICKETS.filter((d) => !liveIds.has(d.id)).map((d) => ({
      ...d,
      isDemo: true,
      status: demoTicketOverrides[d.id]?.status ?? d.status,
      resolutionNotes: demoTicketOverrides[d.id]?.resolutionNotes ?? d.resolutionNotes,
    }));
    return [...liveTickets.map((t) => ({ ...t, isDemo: false })), ...demoMapped];
  }, [liveTickets, demoTicketOverrides]);

  const auditLogs = useMemo(() => {
    return [...liveAuditLogs, ...DEMO_AUDIT_LOGS];
  }, [liveAuditLogs]);

  const roleCounts = useMemo(() => {
    const counts: Record<PlatformRole, number> = {
      PASSENGER: 0,
      AGENT: 0,
      OPERATOR: 0,
      SUPPORT: 0,
      ADMIN: 0,
    };
    allUsers.forEach((u) => {
      const r = u.role as PlatformRole;
      if (counts[r] !== undefined) counts[r] += 1;
    });
    return counts;
  }, [allUsers]);

  const openSupportCount = useMemo(
    () => allTickets.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length,
    [allTickets]
  );

  const pendingRefundCount = useMemo(
    () => allRefunds.filter((r) => r.status === 'PENDING').length,
    [allRefunds]
  );

  // Filtered datasets
  const usersList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [allUsers, userRoleFilter, searchQuery]);

  const bookingsList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allBookings.filter((b) => {
      if (bookingCabinFilter !== 'ALL' && b.cabinClass !== bookingCabinFilter) return false;
      if (!q) return true;
      return (
        String(b.pnr).toLowerCase().includes(q) ||
        String(b.contactEmail || '').toLowerCase().includes(q) ||
        String(b.route || '').toLowerCase().includes(q)
      );
    });
  }, [allBookings, bookingCabinFilter, searchQuery]);

  const refundsList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRefunds.filter((r) => {
      if (refundFilter !== 'ALL' && r.status !== refundFilter) return false;
      if (!q) return true;
      return (
        `ref-${r.id}`.includes(q) ||
        String(r.reason || '').toLowerCase().includes(q)
      );
    });
  }, [allRefunds, refundFilter, searchQuery]);

  const filteredFlights = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allFlights;
    return allFlights.filter(
      (f) =>
        f.flightNumber.toLowerCase().includes(q) ||
        f.origin.code.toLowerCase().includes(q) ||
        f.destination.code.toLowerCase().includes(q) ||
        f.airline.name.toLowerCase().includes(q)
    );
  }, [allFlights, searchQuery]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTickets.filter((t) => {
      if (supportStatusFilter !== 'ALL' && t.status !== supportStatusFilter) return false;
      if (!q) return true;
      return (
        String(t.subject || '').toLowerCase().includes(q) ||
        String(t.category || '').toLowerCase().includes(q)
      );
    });
  }, [allTickets, supportStatusFilter, searchQuery]);

  const filteredAuditLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (log) =>
        String(log.action).toLowerCase().includes(q) ||
        String(log.actorEmail).toLowerCase().includes(q) ||
        String(log.details).toLowerCase().includes(q)
    );
  }, [auditLogs, searchQuery]);

  // Dynamic Timeframe + Region Analytics Data
  const regionMeta = REGION_SCALE[region];
  const tfData = OVERVIEW_TIMEFRAME_SERIES[timeframe];

  const scaledRevenueSeries = useMemo(
    () =>
      tfData.revenueSeries.map((pt) => ({
        ...pt,
        grossRevenue: Math.round(pt.grossRevenue * regionMeta.factor),
        netSettlement: Math.round(pt.netSettlement * regionMeta.factor),
        ancillaryRevenue: Math.round(pt.ancillaryRevenue * regionMeta.factor),
        refundOutflow: Math.round(pt.refundOutflow * regionMeta.factor),
        bookingsCount: Math.max(1, Math.round(pt.bookingsCount * regionMeta.factor)),
      })),
    [tfData.revenueSeries, regionMeta.factor]
  );

  const scaledThroughputSeries = useMemo(
    () =>
      tfData.throughputSeries.map((pt) => ({
        ...pt,
        passengerBookings: Math.max(1, Math.round(pt.passengerBookings * regionMeta.factor)),
        agentTicketing: Math.max(1, Math.round(pt.agentTicketing * regionMeta.factor)),
        operatorDispatches: Math.max(1, Math.round(pt.operatorDispatches * regionMeta.factor)),
        supportResolved: Math.max(1, Math.round(pt.supportResolved * regionMeta.factor)),
      })),
    [tfData.throughputSeries, regionMeta.factor]
  );

  const filteredCorridors = useMemo(() => {
    if (region === 'GLOBAL') return CORRIDOR_YIELD_DATA;
    return CORRIDOR_YIELD_DATA.filter((c) => c.region === region);
  }, [region]);

  const scaledCabinMix = useMemo(
    () =>
      CABIN_REVENUE_MIX.map((c) => ({
        ...c,
        revenueUsd: Math.round(
          c.revenueUsd *
            (tfData.kpis.projectedRevenueUsd / 1486400) *
            regionMeta.factor
        ),
        seatsSold: Math.max(
          1,
          Math.round(c.seatsSold * (tfData.kpis.bookingsVolume / 2140) * regionMeta.factor)
        ),
      })),
    [tfData.kpis.projectedRevenueUsd, tfData.kpis.bookingsVolume, regionMeta.factor]
  );

  const combinedRevenueUsd = Math.round(
    tfData.kpis.projectedRevenueUsd * regionMeta.factor + metrics.totalRevenue
  );
  const combinedBookingsCount = Math.round(
    tfData.kpis.bookingsVolume * regionMeta.factor + metrics.totalBookings
  );
  const effectiveLoadFactor = (
    parseFloat(tfData.kpis.avgLoadFactor) + regionMeta.loadOffset
  ).toFixed(1);

  const axisStroke = theme === 'dark' ? '#94a3b8' : '#64748b';
  const gridStroke = theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.07)';

  const formatCompactAxis = (v: number) => {
    if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
    if (v >= 1_000) return `$${Math.round(v / 1_000)}k`;
    return `$${v}`;
  };

  // RBAC toggle handlers
  const togglePermissionForRole = (role: PlatformRole, permKey: string) => {
    if (role === 'ADMIN' && (permKey === 'USER_RBAC_ASSIGN' || permKey === 'PLATFORM_GOVERNANCE_WRITE')) {
      toast.info('Core Super Admin governance privileges cannot be revoked');
      return;
    }
    soundSystem.play('toggle');
    setRolePermissionsDraft((prev) => {
      const currentPolicy = prev ?? parsedRolePermissions.permissions;
      const current = currentPolicy[role] ?? [];
      const exists = current.includes(permKey);
      const next = {
        ...currentPolicy,
        [role]: exists ? current.filter((k) => k !== permKey) : [...current, permKey],
      };
      return next;
    });
  };

  const handleSaveRbacPolicy = async () => {
    try {
      await updateSetting({
        key: 'rbac_role_permissions',
        value: JSON.stringify(rolePermissions),
      }).unwrap();
      soundSystem.play('success');
      toast.success(`Saved ${selectedRole} RBAC policy snapshot to platform governance`);
    } catch {
      soundSystem.play('error');
      toast.error('Failed to persist RBAC snapshot');
    }
  };

  const handleResetRbacDefaults = async () => {
    try {
      await updateSetting({
        key: 'rbac_role_permissions',
        value: JSON.stringify(DEFAULT_ROLE_PERMISSIONS),
      }).unwrap();
      setRolePermissionsDraft(DEFAULT_ROLE_PERMISSIONS);
      soundSystem.play('toggle');
      toast.success('Restored default 5-role capability matrix');
    } catch {
      soundSystem.play('error');
      toast.error('Could not restore the default permission policy.');
    }
  };

  const handleCreateAirline = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createAirline(newAirline).unwrap();
      soundSystem.play('success');
      toast.success(`Partner airline ${newAirline.code.toUpperCase()} added`);
      setNewAirline({
        code: '',
        name: '',
        country: '',
        alliance: 'AeroNexa Alliance',
        logoColor: '#0284C7',
      });
    } catch (err: unknown) {
      soundSystem.play('error');
      const apiError = err as { data?: { error?: string } };
      toast.error(apiError.data?.error || 'Failed to add airline');
    }
  };

  const handleCreateAirport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createAirport({
        ...newAirport,
        latitude: Number(newAirport.latitude),
        longitude: Number(newAirport.longitude),
      }).unwrap();
      soundSystem.play('success');
      toast.success(`Airport hub ${newAirport.code.toUpperCase()} added`);
      setNewAirport({
        code: '',
        name: '',
        city: '',
        country: '',
        timezone: 'UTC',
        terminals: 'T1, T2',
        latitude: '',
        longitude: '',
      });
    } catch (err: unknown) {
      soundSystem.play('error');
      const apiError = err as { data?: { error?: string } };
      toast.error(apiError.data?.error || 'Failed to add airport');
    }
  };

  return (
    <DashboardShell
      roleLabel="Super Admin Console"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      isLoadingData={
        loadingAdmin ||
        loadingFlights ||
        loadingAircraft ||
        loadingAirlines ||
        loadingAirports ||
        loadingCoupons ||
        loadingSupport
      }
    >
      {/* ROUTE 1: GLOBAL OVERVIEW WITH PRODUCTION-LEVEL RECHARTS SUITE */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Executive Header + Timeframe + Region + CSV */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Global Aviation Command &amp; Revenue Telemetry
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {regionMeta.label} · Synchronized booking settlements, cabin yield mix, corridor occupancy, and RBAC throughput.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Region Selector */}
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
                <Filter className="h-3.5 w-3.5 text-slate-400 ml-1.5 mr-0.5 hidden sm:block" />
                {(['GLOBAL', 'APAC', 'EMEA', 'AMER'] as AdminRegion[]).map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    data-sound="toggle"
                    onClick={() => setRegion(reg)}
                    className={`rounded-md px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors whitespace-nowrap ${
                      region === reg
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {reg}
                  </button>
                ))}
              </div>

              {/* Timeframe Switcher */}
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
                {(['7D', '30D', '90D', '12M'] as AdminTimeframe[]).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    data-sound="toggle"
                    onClick={() => setTimeframe(tf)}
                    className={`rounded-md px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors whitespace-nowrap ${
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
                  downloadCsv(
                    `aeronexa-executive-${region}-${timeframe}.csv`,
                    ['Period', 'GrossRevenueUSD', 'NetSettlementUSD', 'AncillaryUSD', 'RefundOutflowUSD', 'Bookings'],
                    scaledRevenueSeries.map((r) => [
                      r.period,
                      r.grossRevenue,
                      r.netSettlement,
                      r.ancillaryRevenue,
                      r.refundOutflow,
                      r.bookingsCount,
                    ])
                  );
                  toast.success(`Exported ${region} ${timeframe} executive telemetry CSV`);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {/* 6-Card Interactive Executive KPI Grid with Embedded Sparklines */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('bookings')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-500/60 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Gross Revenue</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:text-sky-500 transition-transform" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {formatMoney(combinedRevenueUsd, currency)}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                {tfData.kpis.revenueDelta}
              </div>
              <KpiSparkline id="rev" color="#0284C7" data={tfData.kpis.revenueSpark} />
            </button>

            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('bookings')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-500/60 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Ticketed PNRs</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:text-sky-500 transition-transform" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {combinedBookingsCount.toLocaleString()}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-sky-600 dark:text-sky-400">
                {tfData.kpis.bookingsDelta}
              </div>
              <KpiSparkline id="pnr" color="#6366F1" data={tfData.kpis.bookingsSpark} />
            </button>

            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('fleet')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-500/60 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Network Load</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:text-sky-500 transition-transform" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {effectiveLoadFactor}%
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                {tfData.kpis.loadDelta} · {allFlights.length} Flights
              </div>
              <KpiSparkline id="load" color="#059669" data={tfData.kpis.loadSpark} />
            </button>

            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('bookings')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-500/60 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Net Yield Margin</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:text-sky-500 transition-transform" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {tfData.kpis.netYieldMargin}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                {tfData.kpis.yieldDelta}
              </div>
              <KpiSparkline id="margin" color="#10B981" data={tfData.kpis.yieldSpark} />
            </button>

            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('refunds')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-amber-500/60 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Refund Queue</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:text-amber-500 transition-transform" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {pendingRefundCount} Pending
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {tfData.kpis.refundRatioPct} ratio · {tfData.kpis.refundDelta}
              </div>
              <KpiSparkline id="refund" color="#D97706" data={tfData.kpis.refundSpark} />
            </button>

            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('support')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-500/60 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Support SLA</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:text-sky-500 transition-transform" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {tfData.kpis.slaResolutionRate}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {openSupportCount} open · {tfData.kpis.slaResponseTime}
              </div>
              <KpiSparkline id="sla" color="#0EA5E9" data={tfData.kpis.slaSpark} />
            </button>
          </div>

          {/* Primary Recharts Row: 4-Series Cashflow Stream + Cabin Revenue Donut */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Chart 1: Interactive Multi-Series Financial Cashflow */}
            <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    Revenue, Net Settlements, Ancillaries &amp; Refund Outflow ({timeframe})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Click any metric filter below to isolate or compare revenue streams across {regionMeta.label}
                  </p>
                </div>

                {/* Interactive Series Toggles */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: 'grossRevenue', label: 'Gross', dot: '#0284C7' },
                      { key: 'netSettlement', label: 'Net', dot: '#10B981' },
                      { key: 'ancillaryRevenue', label: 'Ancillary', dot: '#6366F1' },
                      { key: 'refundOutflow', label: 'Refunds', dot: '#E11D48' },
                    ] as const
                  ).map((item) => {
                    const active = visibleSeries[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        data-sound="toggle"
                        onClick={() =>
                          setVisibleSeries((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                        }
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          active
                            ? 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white'
                            : 'border-slate-200 dark:border-slate-800 bg-transparent text-slate-400 dark:text-slate-600'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-xs shrink-0"
                          style={{ backgroundColor: active ? item.dot : 'currentColor' }}
                        />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="h-76 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={scaledRevenueSeries} margin={{ top: 10, right: 10, left: 4, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gradGross" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0284C7" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#0284C7" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gradNet" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gradAnc" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366F1" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="period" tick={{ fontSize: 11, fill: axisStroke }} axisLine={false} tickLine={false} />
                    <YAxis
                      tickFormatter={formatCompactAxis}
                      tick={{ fontSize: 11, fill: axisStroke }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <Tooltip content={<AdminChartTooltip currency={currency} allCurrency />} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    {visibleSeries.grossRevenue && (
                      <Area
                        type="monotone"
                        dataKey="grossRevenue"
                        name="Gross Revenue"
                        stroke="#0284C7"
                        strokeWidth={2.2}
                        fill="url(#gradGross)"
                      />
                    )}
                    {visibleSeries.netSettlement && (
                      <Area
                        type="monotone"
                        dataKey="netSettlement"
                        name="Net Settlement"
                        stroke="#10B981"
                        strokeWidth={2}
                        fill="url(#gradNet)"
                      />
                    )}
                    {visibleSeries.ancillaryRevenue && (
                      <Area
                        type="monotone"
                        dataKey="ancillaryRevenue"
                        name="Ancillary Upsells"
                        stroke="#6366F1"
                        strokeWidth={1.8}
                        fill="url(#gradAnc)"
                      />
                    )}
                    {visibleSeries.refundOutflow && (
                      <Area
                        type="monotone"
                        dataKey="refundOutflow"
                        name="Refund Outflow"
                        stroke="#E11D48"
                        strokeWidth={1.8}
                        fillOpacity={0}
                      />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Cabin Class Revenue Mix Donut with Center Yield Overlay */}
            <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Cabin Class Yield Distribution
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Settled revenue share &amp; average fare across four cabin classes
                </p>
              </div>

              <div className="relative h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={scaledCabinMix}
                      dataKey="share"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {scaledCabinMix.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="transparent" />
                      ))}
                    </Pie>
                    <Tooltip content={<AdminChartTooltip suffix="%" />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Settled Mix</span>
                  <span className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatMoney(
                      scaledCabinMix.reduce((acc, item) => acc + item.revenueUsd, 0),
                      currency
                    )}
                  </span>
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                {scaledCabinMix.map((c) => (
                  <div key={c.name} className="flex items-center justify-between text-xs tabular-nums">
                    <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <span className="h-2.5 w-2.5 rounded-xs shrink-0" style={{ backgroundColor: c.color }} />
                      <span>{c.name}</span>
                      <span className="text-[11px] text-slate-400">({c.yoyGrowth})</span>
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {c.share}% · {formatMoney(c.avgFareUsd, currency)} avg
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Secondary Recharts Row: Corridor Load Factor + Cross-Role Throughput */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Chart 3: Top International Corridors */}
            <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Corridor Load Factor (%) &amp; On-Time Dispatch
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Aircraft cabin utilization &amp; schedule punctuality ({regionMeta.label})
                  </p>
                </div>
                <button
                  type="button"
                  data-sound="dashboardRoute"
                  onClick={() => setActiveTab('fleet')}
                  className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                >
                  Inspect Fleet →
                </button>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={filteredCorridors} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="corridor" tick={{ fontSize: 11, fill: axisStroke }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: axisStroke }} axisLine={false} tickLine={false} />
                    <Tooltip content={<AdminChartTooltip suffix="%" />} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="loadFactor" name="Load Factor %" fill="#0284C7" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="onTimePct" name="On-Time %" fill="#10B981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 4: Cross-Role Operations Throughput */}
            <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Multi-Role Platform Activity Diagram ({timeframe})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Passenger self-service vs Agent ticketing vs Operator dispatch &amp; Support SLA
                  </p>
                </div>
                <button
                  type="button"
                  data-sound="dashboardRoute"
                  onClick={() => setActiveTab('rbac')}
                  className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                >
                  RBAC Matrix →
                </button>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={scaledThroughputSeries} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="slot" tick={{ fontSize: 11, fill: axisStroke }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: axisStroke }} axisLine={false} tickLine={false} />
                    <Tooltip content={<AdminChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="passengerBookings" name="Passenger Bookings" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="agentTicketing" name="Agent Ticketing" fill="#6366F1" radius={[4, 4, 0, 0]} />
                    <Line
                      type="monotone"
                      dataKey="operatorDispatches"
                      name="Operator Dispatches"
                      stroke="#D97706"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="supportResolved"
                      name="Support Resolved"
                      stroke="#10B981"
                      strokeWidth={2.2}
                      dot={{ r: 3 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Tertiary Recharts Row: Primary Hub Operational Radar + Search-to-PNR Funnel */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Chart 5: Primary Hub Operational Radar */}
            <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <RadarIcon className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    Gateway Hub Quality Benchmark (SIN · LHR · JFK · DXB)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Five-axis station execution across primary international widebody hubs
                  </p>
                </div>
                <button
                  type="button"
                  data-sound="dashboardRoute"
                  onClick={() => setActiveTab('network')}
                  className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                >
                  Network Registry →
                </button>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="72%" data={HUB_PERFORMANCE_RADAR}>
                    <PolarGrid stroke={gridStroke} />
                    <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: axisStroke }} />
                    <PolarRadiusAxis angle={30} domain={[75, 100]} tick={{ fontSize: 10, fill: axisStroke }} />
                    <Radar name="SIN Changi" dataKey="SIN" stroke="#0284C7" fill="#0284C7" fillOpacity={0.22} />
                    <Radar name="DXB Dubai" dataKey="DXB" stroke="#10B981" fill="#10B981" fillOpacity={0.16} />
                    <Radar name="LHR Heathrow" dataKey="LHR" stroke="#6366F1" fill="#6366F1" fillOpacity={0.12} />
                    <Tooltip content={<AdminChartTooltip suffix=" pts" />} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 6: Search-to-PNR Conversion Funnel */}
            <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    Search-to-PNR Conversion Pipeline
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    End-to-end passenger funnel efficiency from fare search to ticket settlement (22.8% net conversion)
                  </p>
                </div>
                <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                  22.8% Funnel Yield
                </span>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    layout="vertical"
                    data={BOOKING_FUNNEL_STAGES}
                    margin={{ top: 6, right: 24, left: 20, bottom: 6 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: axisStroke }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="stage"
                      width={118}
                      tick={{ fontSize: 11, fill: axisStroke }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<AdminChartTooltip />} />
                    <Bar dataKey="sessions" name="Sessions" radius={[0, 4, 4, 0]}>
                      {BOOKING_FUNNEL_STAGES.map((entry, idx) => (
                        <Cell
                          key={entry.stage}
                          fill={['#0284C7', '#0EA5E9', '#6366F1', '#10B981', '#059669'][idx] || '#0284C7'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recent High-Value Settlements Preview Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Recent High-Value Settlements &amp; Live Reservations
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real-time PNR feed merging live bookings and international gateway settlements
                </p>
              </div>
              <button
                type="button"
                data-sound="dashboardRoute"
                onClick={() => setActiveTab('bookings')}
                className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline self-start sm:self-auto whitespace-nowrap"
              >
                View Full Settlement Ledger →
              </button>
            </div>

            <AutoHideScroll className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-4">PNR</th>
                    <th className="py-2.5 px-4">Traveler / Corporate Contact</th>
                    <th className="py-2.5 px-4">Sector</th>
                    <th className="py-2.5 px-4">Cabin</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 pl-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {allBookings.slice(0, 6).map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 pr-4 font-mono font-bold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                        {b.pnr}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {b.contactEmail || 'passenger@aeronexa.io'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {b.route || b.tripType}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {String(b.cabinClass).replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold whitespace-nowrap">
                        <span
                          className={
                            b.status === 'CANCELLED'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                        {formatMoney(Number(b.totalAmount), currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </AutoHideScroll>
          </div>

          {/* Interactive Cross-Role Topology & Direct Workspace Access */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  Super Admin Cross-Role Access &amp; Permission Topology
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Unrestricted oversight across all five RBAC domains — jump into any role workspace or configure its capabilities.
                </p>
              </div>
              <button
                type="button"
                data-sound="dashboardRoute"
                onClick={() => setActiveTab('rbac')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950 whitespace-nowrap self-start sm:self-auto"
              >
                Configure Role Permissions
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
              {(['ADMIN', 'PASSENGER', 'AGENT', 'OPERATOR', 'SUPPORT'] as PlatformRole[]).map((role) => {
                const meta = ROLE_DESCRIPTIONS[role];
                const grantedCount = rolePermissions[role]?.length ?? 0;
                const accountCount = roleCounts[role] ?? 0;
                return (
                  <div
                    key={role}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className={`font-mono font-bold ${meta.colorClass}`}>{role}</span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {accountCount} acct{accountCount === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {meta.title}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {meta.scope}
                      </p>
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                        {grantedCount} / {PERMISSION_CATALOG.length} Capabilities Active
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          data-sound="dashboardRoute"
                          onClick={() => {
                            setSelectedRole(role);
                            setActiveTab('rbac');
                          }}
                          className="flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-500"
                        >
                          Permissions
                        </button>
                        {role !== 'ADMIN' && (
                          <Link
                            to={meta.route}
                            data-sound="route"
                            className="inline-flex items-center gap-1 rounded-md bg-slate-900 dark:bg-sky-500 px-2.5 py-1.5 text-[11px] font-semibold text-white dark:text-slate-950"
                          >
                            Open <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ROUTE 2: ROLES & GRANULAR PERMISSION SYSTEM */}
      {activeTab === 'rbac' && (
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Role-Based Access Control (RBAC) &amp; Permission Matrix
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Inspect and govern granular operational permissions across all five platform roles.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-sound="toggle"
                onClick={handleResetRbacDefaults}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </button>
              <button
                type="button"
                data-sound="success"
                onClick={handleSaveRbacPolicy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950"
              >
                <Save className="h-3.5 w-3.5" />
                Save Policy Snapshot
              </button>
            </div>
          </div>
          {parsedRolePermissions.error && (
            <p role="alert" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              {parsedRolePermissions.error}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {(['PASSENGER', 'AGENT', 'OPERATOR', 'SUPPORT', 'ADMIN'] as PlatformRole[]).map((role) => {
              const active = selectedRole === role;
              const info = ROLE_DESCRIPTIONS[role];
              return (
                <button
                  key={role}
                  type="button"
                  data-sound="toggle"
                  onClick={() => setSelectedRole(role)}
                  className={`text-left rounded-xl border p-4 transition-all ${
                    active
                      ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/30 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-mono font-bold ${info.colorClass}`}>{role}</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {(rolePermissions[role] ?? []).length}/{PERMISSION_CATALOG.length}
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold text-slate-900 dark:text-white mt-1">
                    {info.title}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono font-semibold text-sky-600 dark:text-sky-400">
                Editing Capability Matrix: {selectedRole}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {ROLE_DESCRIPTIONS[selectedRole].scope}
              </p>
            </div>
            {selectedRole !== 'ADMIN' && (
              <Link
                to={ROLE_DESCRIPTIONS[selectedRole].route}
                data-sound="route"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Inspect {selectedRole} Workspace <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PERMISSION_CATALOG.map((perm) => {
              const enabled = (rolePermissions[selectedRole] ?? []).includes(perm.key);
              const lockedCore =
                selectedRole === 'ADMIN' &&
                (perm.key === 'USER_RBAC_ASSIGN' || perm.key === 'PLATFORM_GOVERNANCE_WRITE');
              return (
                <div
                  key={perm.key}
                  className={`rounded-xl border p-4 flex items-start justify-between gap-4 transition-colors ${
                    enabled
                      ? 'border-sky-500/40 bg-white dark:bg-slate-900'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 opacity-85'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {perm.domain} · <span className="font-mono">{perm.key}</span>
                    </div>
                    <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {perm.label}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {perm.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => togglePermissionForRole(selectedRole, perm.key)}
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      lockedCore
                        ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-not-allowed'
                        : enabled
                          ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {lockedCore ? (
                      <>
                        <Lock className="h-3 w-3" /> Core
                      </>
                    ) : enabled ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Allowed
                      </>
                    ) : (
                      'Denied'
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ROUTE 3: USERS & ACCOUNTS */}
      {activeTab === 'users' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold">Users &amp; Role Assignment</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage {allUsers.length} enterprise accounts across Passenger, Agent, Operator, Support, and Super Admin.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'PASSENGER', 'AGENT', 'OPERATOR', 'SUPPORT', 'ADMIN'].map((r) => (
                <button
                  key={r}
                  type="button"
                  data-sound="toggle"
                  onClick={() => setUserRoleFilter(r)}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                    userRoleFilter === r
                      ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <AutoHideScroll className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Loyalty Tier</th>
                  <th className="px-4 py-3">Role Assignment</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {usersList.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {u.name}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {u.email}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap tabular-nums">
                      {u.loyaltyTier || 'Standard'} · {(u.loyaltyPoints ?? 0).toLocaleString()} pts
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        data-sound="toggle"
                        onChange={async (e) => {
                          const nextRole = e.target.value as PlatformRole;
                          if (u.isDemo) {
                            setDemoUserOverrides((prev) => ({
                              ...prev,
                              [u.id]: { ...prev[u.id], role: nextRole },
                            }));
                          } else {
                            await updateUserRole({ id: u.id, role: nextRole }).unwrap();
                          }
                          soundSystem.play('success');
                          toast.success(`Updated role for ${u.email} to ${nextRole}`);
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 font-mono text-xs font-semibold"
                      >
                        {['PASSENGER', 'AGENT', 'OPERATOR', 'SUPPORT', 'ADMIN'].map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        data-sound="toggle"
                        onClick={async () => {
                          const nextActive = !u.isActive;
                          if (u.isDemo) {
                            setDemoUserOverrides((prev) => ({
                              ...prev,
                              [u.id]: { ...prev[u.id], isActive: nextActive },
                            }));
                          } else {
                            await updateUserRole({ id: u.id, isActive: nextActive }).unwrap();
                          }
                          soundSystem.play('toggle');
                          toast.success(`${u.email} marked ${nextActive ? 'Active' : 'Suspended'}`);
                        }}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                          u.isActive
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Suspended'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AutoHideScroll>
        </div>
      )}

      {/* ROUTE 4: ALL BOOKINGS & PAYMENTS */}
      {activeTab === 'bookings' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold">Bookings &amp; Settlement Ledger</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Showing {bookingsList.length} reservation records across all four cabins.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {['ALL', 'ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST'].map((c) => (
                <button
                  key={c}
                  type="button"
                  data-sound="toggle"
                  onClick={() => setBookingCabinFilter(c)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                    bookingCabinFilter === c
                      ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {c === 'ALL' ? 'All Cabins' : c.replace('_', ' ')}
                </button>
              ))}
              <button
                type="button"
                data-sound="button"
                onClick={() => {
                  downloadCsv(
                    'aeronexa-bookings.csv',
                    ['PNR', 'ContactEmail', 'Cabin', 'TripType', 'Status', 'PaymentStatus', 'TotalAmountUSD'],
                    bookingsList.map((b) => [
                      b.pnr,
                      b.contactEmail || '',
                      b.cabinClass ?? '',
                      b.tripType ?? '',
                      b.status,
                      b.paymentStatus ?? '',
                      b.totalAmount ?? 0,
                    ])
                  );
                  toast.success('Exported bookings CSV');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            </div>
          </div>

          <AutoHideScroll className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3">PNR</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Cabin &amp; Trip</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bookingsList.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-bold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                      {b.pnr}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">{b.contactEmail}</td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      {b.cabinClass} · {b.route || b.tripType}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">{b.status}</td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{b.paymentStatus}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                      {formatMoney(Number(b.totalAmount), currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AutoHideScroll>
        </div>
      )}

      {/* ROUTE 5: FLIGHTS & FLEET OPS OVERRIDE */}
      {activeTab === 'fleet' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold">
                Live Flight Dispatch &amp; Widebody Fleet Oversight
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Super Admin override across every carrier flight status, gate assignment, and active airframe.
              </p>
            </div>
            <Link
              to="/dashboard/operator"
              data-sound="route"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950 self-start sm:self-auto"
            >
              Open Full Operator Console <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>

          <AutoHideScroll className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="px-4 py-3">Flight</th>
                  <th className="px-4 py-3">Corridor</th>
                  <th className="px-4 py-3">Aircraft</th>
                  <th className="px-4 py-3">Terminal / Gate</th>
                  <th className="px-4 py-3">Status Override</th>
                  <th className="px-4 py-3 text-right">Available Seats</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredFlights.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {f.flightNumber}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-mono font-semibold">
                        {f.origin.code} → {f.destination.code}
                      </span>{' '}
                      <span className="text-slate-500">({f.airline.name})</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {f.aircraft.model} ({f.aircraft.registration})
                    </td>
                    <td className="px-4 py-3 font-mono whitespace-nowrap">
                      {f.terminal} / {f.gate}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={f.status}
                        data-sound="toggle"
                        onChange={async (e) => {
                          await updateFlight({
                            id: f.id,
                            patch: { status: e.target.value },
                          }).unwrap();
                          soundSystem.play('success');
                          toast.success(`${f.flightNumber} status updated to ${e.target.value}`);
                        }}
                        className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 font-mono text-xs font-semibold"
                      >
                        {['SCHEDULED', 'BOARDING', 'IN_AIR', 'DELAYED', 'CANCELLED'].map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                      {f.availableSeats} / 124
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AutoHideScroll>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display text-base font-bold">Registered Aircraft Inventory ({allAircraft.length})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {allAircraft.map((a) => (
                <div
                  key={a.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-sky-600 dark:text-sky-400">{a.registration}</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">{a.status}</span>
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-white">{a.model}</div>
                  <div className="text-slate-500">
                    {a.airlineName} · {a.totalSeats} Total Seats
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ROUTE 6: SUPPORT ESCALATIONS */}
      {activeTab === 'support' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold">Support &amp; Escalation Queue</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                View and resolve any customer or agency support ticket directly with specialist privileges.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => (
                <button
                  key={s}
                  type="button"
                  data-sound="toggle"
                  onClick={() => setSupportStatusFilter(s)}
                  className={`rounded-md px-2.5 py-1.5 font-mono text-xs font-semibold ${
                    supportStatusFilter === s
                      ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {filteredTickets.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
              No support tickets match the selected status filter.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredTickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="text-xs font-mono text-sky-600 dark:text-sky-400">
                        TKT-{t.id} · {t.category} · Priority: {t.priority}
                      </div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {t.subject}
                      </h2>
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Status: {t.status}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">{t.message}</p>

                  {t.resolutionNotes && (
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold">Latest Response: </span>
                      {t.resolutionNotes}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <input
                      type="text"
                      value={replyDrafts[t.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                      }
                      placeholder="Write admin escalation response..."
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      data-sound="success"
                      onClick={async () => {
                        const msg = (replyDrafts[t.id] || '').trim();
                        if (!msg) {
                          toast.error('Enter a reply message first');
                          return;
                        }
                        if (t.isDemo) {
                          setDemoTicketOverrides((prev) => ({
                            ...prev,
                            [t.id]: { status: 'RESOLVED', resolutionNotes: msg },
                          }));
                        } else {
                          await replyTicket({
                            id: t.id,
                            message: msg,
                            status: 'RESOLVED',
                          }).unwrap();
                        }
                        soundSystem.play('success');
                        setReplyDrafts((prev) => ({ ...prev, [t.id]: '' }));
                        toast.success(`Ticket #${t.id} resolved`);
                      }}
                      className="rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 whitespace-nowrap"
                    >
                      Reply &amp; Resolve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ROUTE 7: REFUND APPROVALS */}
      {activeTab === 'refunds' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold">Refund Settlement Approvals</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Authorize or decline passenger refund requests with full audit logging.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((status) => (
                <button
                  key={status}
                  type="button"
                  data-sound="toggle"
                  onClick={() => setRefundFilter(status)}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold ${
                    refundFilter === status
                      ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <AutoHideScroll className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3">Refund</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {refundsList.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap">REF-{r.id}</td>
                    <td className="px-4 py-3 text-xs">{r.reason}</td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      {formatMoney(Number(r.amount), currency)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">{r.status}</td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      {r.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            data-sound="success"
                            onClick={async () => {
                              if (r.isDemo) {
                                setDemoRefundOverrides((prev) => ({ ...prev, [r.id]: 'APPROVED' }));
                              } else {
                                await decideRefund({ id: r.id, decision: 'APPROVED' }).unwrap();
                              }
                              soundSystem.play('success');
                              toast.success('Refund approved & settled');
                            }}
                            className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            data-sound="error"
                            onClick={async () => {
                              if (r.isDemo) {
                                setDemoRefundOverrides((prev) => ({ ...prev, [r.id]: 'REJECTED' }));
                              } else {
                                await decideRefund({ id: r.id, decision: 'REJECTED' }).unwrap();
                              }
                              soundSystem.play('toggle');
                              toast.info('Refund declined');
                            }}
                            className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white"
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
        </div>
      )}

      {/* ROUTE 8: AIRLINES, AIRPORT HUBS & PROMO POOLS */}
      {activeTab === 'network' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold">
              Master Airlines, Hubs &amp; Promo Governance
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Register new partner carriers, provision global airport hubs, and monitor active promotional codes.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleCreateAirline}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <h2 className="font-display text-base font-bold flex items-center gap-2">
                <Plus className="h-4 w-4 text-sky-600" /> Register Partner Airline
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <input
                  type="text"
                  required
                  maxLength={3}
                  placeholder="IATA Code (e.g. EK)"
                  value={newAirline.code}
                  onChange={(e) => setNewAirline({ ...newAirline, code: e.target.value.toUpperCase() })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder="Carrier Name"
                  value={newAirline.name}
                  onChange={(e) => setNewAirline({ ...newAirline, name: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Country"
                  value={newAirline.country}
                  onChange={(e) => setNewAirline({ ...newAirline, country: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                />
                <select
                  value={newAirline.alliance}
                  onChange={(e) => setNewAirline({ ...newAirline, alliance: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                >
                  <option value="AeroNexa Alliance">AeroNexa Alliance</option>
                  <option value="Star Alliance">Star Alliance</option>
                  <option value="SkyTeam">SkyTeam</option>
                  <option value="oneworld">oneworld</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={creatingAirline}
                className="rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950"
              >
                {creatingAirline ? 'Adding...' : 'Add Carrier'}
              </button>
            </form>

            <form
              onSubmit={handleCreateAirport}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <h2 className="font-display text-base font-bold flex items-center gap-2">
                <Plus className="h-4 w-4 text-sky-600" /> Provision Airport Hub
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={3}
                  placeholder="IATA (e.g. ICN)"
                  value={newAirport.code}
                  onChange={(e) => setNewAirport({ ...newAirport, code: e.target.value.toUpperCase() })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder="Airport Name"
                  value={newAirport.name}
                  onChange={(e) => setNewAirport({ ...newAirport, name: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="City"
                  value={newAirport.city}
                  onChange={(e) => setNewAirport({ ...newAirport, city: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Country"
                  value={newAirport.country}
                  onChange={(e) => setNewAirport({ ...newAirport, country: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="IANA Time Zone (e.g. Asia/Seoul)"
                  value={newAirport.timezone}
                  onChange={(e) => setNewAirport({ ...newAirport, timezone: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Terminals (e.g. T1, T2)"
                  value={newAirport.terminals}
                  onChange={(e) => setNewAirport({ ...newAirport, terminals: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="number"
                  required
                  min={-90}
                  max={90}
                  step="any"
                  placeholder="Latitude"
                  value={newAirport.latitude}
                  onChange={(e) => setNewAirport({ ...newAirport, latitude: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="number"
                  required
                  min={-180}
                  max={180}
                  step="any"
                  placeholder="Longitude"
                  value={newAirport.longitude}
                  onChange={(e) => setNewAirport({ ...newAirport, longitude: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                />
              </div>
              <button
                type="submit"
                disabled={creatingAirport}
                className="rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950"
              >
                {creatingAirport ? 'Adding...' : 'Add Airport Hub'}
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-display text-sm font-bold">Partner Airlines ({allAirlines.length})</h3>
              <AutoHideScroll className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {allAirlines.map((al) => (
                  <div key={al.id} className="flex items-center justify-between text-xs border-b border-slate-100 dark:border-slate-800 pb-2">
                    <div>
                      <span className="font-mono font-bold text-sky-600 mr-2">{al.code}</span>
                      <span className="font-medium">{al.name}</span>
                    </div>
                    <span className="text-slate-500">{al.alliance}</span>
                  </div>
                ))}
              </AutoHideScroll>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-display text-sm font-bold">Airport Hubs ({allAirports.length})</h3>
              <AutoHideScroll className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {allAirports.map((ap) => (
                  <div key={ap.id} className="flex items-center justify-between text-xs border-b border-slate-100 dark:border-slate-800 pb-2">
                    <div>
                      <span className="font-mono font-bold text-sky-600 mr-2">{ap.code}</span>
                      <span className="font-medium">{ap.city}</span>
                    </div>
                    <span className="font-mono text-slate-500">{ap.terminals}</span>
                  </div>
                ))}
              </AutoHideScroll>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-display text-sm font-bold">Active Promo Pools ({allCoupons.length})</h3>
              <AutoHideScroll className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {allCoupons.map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-xs border-b border-slate-100 dark:border-slate-800 pb-2">
                    <div>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 mr-2">
                        {c.code}
                      </span>
                      <span className="text-slate-500">Min ${c.minSpend}</span>
                    </div>
                    <span className="font-mono tabular-nums">
                      {c.usedCount}/{c.maxUses}
                    </span>
                  </div>
                ))}
              </AutoHideScroll>
            </div>
          </div>
        </div>
      )}

      {/* ROUTE 9: SECURITY AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold">Immutable Security &amp; Audit Logs</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chronological trace of RBAC modifications, refund approvals, and governance changes.
              </p>
            </div>
            <button
              type="button"
              data-sound="button"
              onClick={() => {
                downloadCsv(
                  'aeronexa-audit-logs.csv',
                  ['Action', 'ActorEmail', 'ActorRole', 'Resource', 'Details'],
                  filteredAuditLogs.map((l) => [
                    l.action,
                    l.actorEmail,
                    l.actorRole ?? '',
                    `${l.resourceType ?? ''}:${l.resourceId ?? ''}`,
                    l.details,
                  ])
                );
                toast.success('Exported audit logs CSV');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" /> Export Audit CSV
            </button>
          </div>

          <AutoHideScroll className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredAuditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 font-mono font-semibold text-sky-600 whitespace-nowrap">{log.action}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {log.actorEmail} ({log.actorRole})
                    </td>
                    <td className="px-4 py-3 font-mono whitespace-nowrap">
                      {log.resourceType}:{log.resourceId}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AutoHideScroll>
        </div>
      )}

      {/* ROUTE 10: PLATFORM SETTINGS */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h1 className="font-display text-lg font-bold flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-sky-600" />
              Global Platform Configuration
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Edit live runtime keys persisted in PostgreSQL (`platform_settings`). Blur an input to save immediately.
            </p>
            {settings.map((s) => (
              <div
                key={s.key}
                className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3"
              >
                <span className="font-mono text-xs font-semibold">{s.key}</span>
                <input
                  type="text"
                  defaultValue={s.value}
                  onBlur={async (e) => {
                    if (e.target.value !== s.value) {
                      await updateSetting({ key: s.key, value: e.target.value }).unwrap();
                      soundSystem.play('success');
                      toast.success(`Updated ${s.key}`);
                    }
                  }}
                  className="w-40 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 font-mono text-xs text-right"
                />
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Quick Policy Presets
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Apply standard aviation governance presets directly to platform settings.
            </p>
            <div className="space-y-2.5">
              {[
                { label: 'Set Seat Lock TTL = 10 mins', key: 'seat_lock_ttl_minutes', value: '10' },
                { label: 'Set Agency Commission = 6.5%', key: 'default_agent_commission_pct', value: '6.5' },
                { label: 'Set Platform Tax Rate = 12%', key: 'base_tax_rate_pct', value: '12' },
              ].map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  data-sound="toggle"
                  onClick={async () => {
                    await updateSetting({ key: preset.key, value: preset.value }).unwrap();
                    soundSystem.play('success');
                    toast.success(`Applied ${preset.key} = ${preset.value}`);
                  }}
                  className="w-full flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-left text-xs font-semibold hover:border-sky-500 transition-colors"
                >
                  <span>{preset.label}</span>
                  <Ticket className="h-3.5 w-3.5 text-sky-500" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'profile' && <AccountProfilePage />}
    </DashboardShell>
  );
}
