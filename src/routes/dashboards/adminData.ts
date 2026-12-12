export type AdminTimeframe = '7D' | '30D' | '90D' | '12M';
export type AdminRegion = 'GLOBAL' | 'APAC' | 'EMEA' | 'AMER';
export type PlatformRole = 'PASSENGER' | 'AGENT' | 'OPERATOR' | 'SUPPORT' | 'ADMIN';

export interface RevenuePoint {
  period: string;
  grossRevenue: number;
  netSettlement: number;
  ancillaryRevenue: number;
  refundOutflow: number;
  bookingsCount: number;
  avgTicketUsd: number;
}

export interface CorridorYieldPoint {
  corridor: string;
  region: Exclude<AdminRegion, 'GLOBAL'>;
  loadFactor: number;
  yieldUsd: number;
  seatsSold: number;
  onTimePct: number;
  flightsPerWeek: number;
}

export interface RoleThroughputPoint {
  slot: string;
  passengerBookings: number;
  agentTicketing: number;
  operatorDispatches: number;
  supportResolved: number;
}

export interface CabinMixPoint {
  name: string;
  share: number;
  revenueUsd: number;
  avgFareUsd: number;
  seatsSold: number;
  yoyGrowth: string;
  color: string;
}

export interface HubRadarPoint {
  metric: string;
  SIN: number;
  LHR: number;
  JFK: number;
  DXB: number;
}

export interface FunnelStagePoint {
  stage: string;
  sessions: number;
  conversionPct: number;
}

export interface KpiSeriesBundle {
  projectedRevenueUsd: number;
  revenueDelta: string;
  revenueSpark: number[];
  bookingsVolume: number;
  bookingsDelta: string;
  bookingsSpark: number[];
  avgLoadFactor: string;
  loadDelta: string;
  loadSpark: number[];
  netYieldMargin: string;
  yieldDelta: string;
  yieldSpark: number[];
  refundRatioPct: string;
  refundDelta: string;
  refundSpark: number[];
  slaResolutionRate: string;
  slaResponseTime: string;
  slaSpark: number[];
}

export const REGION_SCALE: Record<AdminRegion, { label: string; factor: number; loadOffset: number }> = {
  GLOBAL: { label: 'All Global Gateways', factor: 1, loadOffset: 0 },
  APAC: { label: 'Asia-Pacific (SIN · HND · SYD)', factor: 0.42, loadOffset: 1.8 },
  EMEA: { label: 'Europe & Middle East (LHR · CDG · DXB · FRA)', factor: 0.34, loadOffset: -0.6 },
  AMER: { label: 'Americas (JFK · SFO · LAX)', factor: 0.24, loadOffset: -1.1 },
};

export const OVERVIEW_TIMEFRAME_SERIES: Record<
  AdminTimeframe,
  {
    kpis: KpiSeriesBundle;
    revenueSeries: RevenuePoint[];
    throughputSeries: RoleThroughputPoint[];
  }
> = {
  '7D': {
    kpis: {
      projectedRevenueUsd: 342800,
      revenueDelta: '+12.4% vs prev 7d',
      revenueSpark: [38, 44, 41, 51, 62, 54, 59],
      bookingsVolume: 486,
      bookingsDelta: '+9.8% vs prev 7d',
      bookingsSpark: [54, 61, 58, 72, 86, 74, 81],
      avgLoadFactor: '88.6%',
      loadDelta: '+2.1 pts',
      loadSpark: [85, 86, 87, 88, 91, 89, 89],
      netYieldMargin: '91.4%',
      yieldDelta: '+0.8 pts',
      yieldSpark: [89, 90, 90, 91, 92, 91, 92],
      refundRatioPct: '2.4%',
      refundDelta: '-0.3 pts improved',
      refundSpark: [3.1, 2.9, 2.8, 2.7, 2.5, 2.4, 2.4],
      slaResolutionRate: '98.7%',
      slaResponseTime: '14m median reply',
      slaSpark: [97, 98, 98, 99, 99, 98, 99],
    },
    revenueSeries: [
      { period: 'Mon', grossRevenue: 41200, netSettlement: 37600, ancillaryRevenue: 4800, refundOutflow: 1400, bookingsCount: 58, avgTicketUsd: 710 },
      { period: 'Tue', grossRevenue: 46900, netSettlement: 43100, ancillaryRevenue: 5400, refundOutflow: 950, bookingsCount: 66, avgTicketUsd: 711 },
      { period: 'Wed', grossRevenue: 44100, netSettlement: 40200, ancillaryRevenue: 5150, refundOutflow: 1650, bookingsCount: 62, avgTicketUsd: 711 },
      { period: 'Thu', grossRevenue: 51800, netSettlement: 47400, ancillaryRevenue: 6200, refundOutflow: 1200, bookingsCount: 73, avgTicketUsd: 710 },
      { period: 'Fri', grossRevenue: 61400, netSettlement: 56500, ancillaryRevenue: 7400, refundOutflow: 1550, bookingsCount: 87, avgTicketUsd: 706 },
      { period: 'Sat', grossRevenue: 50200, netSettlement: 46100, ancillaryRevenue: 6100, refundOutflow: 1100, bookingsCount: 71, avgTicketUsd: 707 },
      { period: 'Sun', grossRevenue: 47200, netSettlement: 43400, ancillaryRevenue: 5750, refundOutflow: 980, bookingsCount: 69, avgTicketUsd: 684 },
    ],
    throughputSeries: [
      { slot: '00:00', passengerBookings: 22, agentTicketing: 11, operatorDispatches: 5, supportResolved: 8 },
      { slot: '04:00', passengerBookings: 29, agentTicketing: 16, operatorDispatches: 7, supportResolved: 11 },
      { slot: '08:00', passengerBookings: 54, agentTicketing: 38, operatorDispatches: 14, supportResolved: 23 },
      { slot: '12:00', passengerBookings: 71, agentTicketing: 47, operatorDispatches: 17, supportResolved: 28 },
      { slot: '16:00', passengerBookings: 66, agentTicketing: 42, operatorDispatches: 15, supportResolved: 25 },
      { slot: '20:00', passengerBookings: 52, agentTicketing: 26, operatorDispatches: 10, supportResolved: 17 },
    ],
  },
  '30D': {
    kpis: {
      projectedRevenueUsd: 1486400,
      revenueDelta: '+16.4% vs prev 30d',
      revenueSpark: [112, 124, 131, 146, 139, 158, 174],
      bookingsVolume: 2140,
      bookingsDelta: '+14.1% vs prev 30d',
      bookingsSpark: [164, 182, 195, 212, 206, 232, 248],
      avgLoadFactor: '90.4%',
      loadDelta: '+3.4 pts',
      loadSpark: [86, 87, 89, 90, 90, 91, 92],
      netYieldMargin: '92.1%',
      yieldDelta: '+1.2 pts',
      yieldSpark: [90, 90, 91, 91, 92, 92, 93],
      refundRatioPct: '2.6%',
      refundDelta: '-0.5 pts improved',
      refundSpark: [3.4, 3.2, 3.0, 2.9, 2.7, 2.6, 2.6],
      slaResolutionRate: '99.1%',
      slaResponseTime: '12m median reply',
      slaSpark: [98, 98, 99, 99, 99, 99, 99],
    },
    revenueSeries: [
      { period: 'Day 03', grossRevenue: 118400, netSettlement: 109100, ancillaryRevenue: 14200, refundOutflow: 3100, bookingsCount: 171, avgTicketUsd: 692 },
      { period: 'Day 06', grossRevenue: 129600, netSettlement: 119400, ancillaryRevenue: 15800, refundOutflow: 3400, bookingsCount: 186, avgTicketUsd: 697 },
      { period: 'Day 09', grossRevenue: 135200, netSettlement: 124800, ancillaryRevenue: 16400, refundOutflow: 3200, bookingsCount: 194, avgTicketUsd: 697 },
      { period: 'Day 12', grossRevenue: 148900, netSettlement: 137200, ancillaryRevenue: 18100, refundOutflow: 3900, bookingsCount: 215, avgTicketUsd: 693 },
      { period: 'Day 15', grossRevenue: 141500, netSettlement: 130400, ancillaryRevenue: 17300, refundOutflow: 3500, bookingsCount: 204, avgTicketUsd: 694 },
      { period: 'Day 18', grossRevenue: 159200, netSettlement: 146800, ancillaryRevenue: 19400, refundOutflow: 4100, bookingsCount: 229, avgTicketUsd: 695 },
      { period: 'Day 21', grossRevenue: 164800, netSettlement: 152100, ancillaryRevenue: 20200, refundOutflow: 4300, bookingsCount: 237, avgTicketUsd: 695 },
      { period: 'Day 24', grossRevenue: 172300, netSettlement: 159000, ancillaryRevenue: 21400, refundOutflow: 3800, bookingsCount: 248, avgTicketUsd: 695 },
      { period: 'Day 27', grossRevenue: 154100, netSettlement: 142200, ancillaryRevenue: 18900, refundOutflow: 3600, bookingsCount: 221, avgTicketUsd: 697 },
      { period: 'Day 30', grossRevenue: 162400, netSettlement: 149800, ancillaryRevenue: 19900, refundOutflow: 3700, bookingsCount: 235, avgTicketUsd: 691 },
    ],
    throughputSeries: [
      { slot: 'Wk 1', passengerBookings: 284, agentTicketing: 142, operatorDispatches: 48, supportResolved: 76 },
      { slot: 'Wk 2', passengerBookings: 312, agentTicketing: 158, operatorDispatches: 52, supportResolved: 84 },
      { slot: 'Wk 3', passengerBookings: 348, agentTicketing: 179, operatorDispatches: 56, supportResolved: 92 },
      { slot: 'Wk 4', passengerBookings: 376, agentTicketing: 196, operatorDispatches: 61, supportResolved: 98 },
    ],
  },
  '90D': {
    kpis: {
      projectedRevenueUsd: 4392800,
      revenueDelta: '+21.8% QoQ',
      revenueSpark: [312, 334, 348, 369, 381, 396, 428],
      bookingsVolume: 6340,
      bookingsDelta: '+18.5% QoQ',
      bookingsSpark: [460, 495, 512, 540, 562, 588, 619],
      avgLoadFactor: '90.8%',
      loadDelta: '+4.0 pts',
      loadSpark: [87, 88, 89, 90, 91, 91, 92],
      netYieldMargin: '92.5%',
      yieldDelta: '+1.6 pts',
      yieldSpark: [90, 91, 91, 92, 92, 93, 93],
      refundRatioPct: '2.3%',
      refundDelta: '-0.6 pts improved',
      refundSpark: [3.1, 2.9, 2.7, 2.6, 2.5, 2.4, 2.3],
      slaResolutionRate: '99.2%',
      slaResponseTime: '11m median reply',
      slaSpark: [98, 99, 99, 99, 99, 99, 99],
    },
    revenueSeries: [
      { period: 'Wk 01', grossRevenue: 312000, netSettlement: 288000, ancillaryRevenue: 37200, refundOutflow: 7400, bookingsCount: 452, avgTicketUsd: 690 },
      { period: 'Wk 02', grossRevenue: 329000, netSettlement: 304200, ancillaryRevenue: 39400, refundOutflow: 7900, bookingsCount: 478, avgTicketUsd: 688 },
      { period: 'Wk 03', grossRevenue: 344000, netSettlement: 318000, ancillaryRevenue: 41200, refundOutflow: 8100, bookingsCount: 496, avgTicketUsd: 694 },
      { period: 'Wk 04', grossRevenue: 356000, netSettlement: 329400, ancillaryRevenue: 43000, refundOutflow: 8400, bookingsCount: 514, avgTicketUsd: 693 },
      { period: 'Wk 05', grossRevenue: 372000, netSettlement: 344100, ancillaryRevenue: 45200, refundOutflow: 8700, bookingsCount: 538, avgTicketUsd: 691 },
      { period: 'Wk 06', grossRevenue: 368000, netSettlement: 340500, ancillaryRevenue: 44800, refundOutflow: 8200, bookingsCount: 532, avgTicketUsd: 692 },
      { period: 'Wk 07', grossRevenue: 389000, netSettlement: 360200, ancillaryRevenue: 47600, refundOutflow: 8900, bookingsCount: 562, avgTicketUsd: 692 },
      { period: 'Wk 08', grossRevenue: 408000, netSettlement: 378100, ancillaryRevenue: 50100, refundOutflow: 9100, bookingsCount: 589, avgTicketUsd: 693 },
      { period: 'Wk 09', grossRevenue: 421000, netSettlement: 390400, ancillaryRevenue: 51900, refundOutflow: 9300, bookingsCount: 608, avgTicketUsd: 692 },
      { period: 'Wk 10', grossRevenue: 438800, netSettlement: 407000, ancillaryRevenue: 54200, refundOutflow: 9600, bookingsCount: 633, avgTicketUsd: 693 },
      { period: 'Wk 11', grossRevenue: 324000, netSettlement: 300100, ancillaryRevenue: 39800, refundOutflow: 7400, bookingsCount: 468, avgTicketUsd: 692 },
      { period: 'Wk 12', grossRevenue: 331000, netSettlement: 306900, ancillaryRevenue: 40600, refundOutflow: 7600, bookingsCount: 470, avgTicketUsd: 704 },
    ],
    throughputSeries: [
      { slot: 'Month 1', passengerBookings: 1120, agentTicketing: 590, operatorDispatches: 164, supportResolved: 256 },
      { slot: 'Month 2', passengerBookings: 1265, agentTicketing: 672, operatorDispatches: 179, supportResolved: 292 },
      { slot: 'Month 3', passengerBookings: 1390, agentTicketing: 744, operatorDispatches: 196, supportResolved: 328 },
    ],
  },
  '12M': {
    kpis: {
      projectedRevenueUsd: 16840000,
      revenueDelta: '+28.4% YoY',
      revenueSpark: [1080, 1180, 1290, 1480, 1390, 1560, 1740],
      bookingsVolume: 24280,
      bookingsDelta: '+24.1% YoY',
      bookingsSpark: [1540, 1690, 1840, 2140, 1990, 2260, 2490],
      avgLoadFactor: '91.3%',
      loadDelta: '+5.2 pts',
      loadSpark: [87, 88, 90, 93, 91, 92, 94],
      netYieldMargin: '92.9%',
      yieldDelta: '+2.1 pts',
      yieldSpark: [90, 91, 92, 93, 92, 93, 94],
      refundRatioPct: '2.1%',
      refundDelta: '-0.8 pts improved',
      refundSpark: [2.9, 2.7, 2.5, 2.4, 2.3, 2.2, 2.1],
      slaResolutionRate: '99.4%',
      slaResponseTime: '10m median reply',
      slaSpark: [98, 99, 99, 99, 99, 99, 99],
    },
    revenueSeries: [
      { period: 'Jan', grossRevenue: 1080000, netSettlement: 1002000, ancillaryRevenue: 128000, refundOutflow: 24000, bookingsCount: 1540, avgTicketUsd: 701 },
      { period: 'Feb', grossRevenue: 1140000, netSettlement: 1058000, ancillaryRevenue: 136000, refundOutflow: 25200, bookingsCount: 1625, avgTicketUsd: 702 },
      { period: 'Mar', grossRevenue: 1245000, netSettlement: 1156000, ancillaryRevenue: 149000, refundOutflow: 27400, bookingsCount: 1780, avgTicketUsd: 699 },
      { period: 'Apr', grossRevenue: 1310000, netSettlement: 1218000, ancillaryRevenue: 157000, refundOutflow: 28100, bookingsCount: 1870, avgTicketUsd: 701 },
      { period: 'May', grossRevenue: 1385000, netSettlement: 1289000, ancillaryRevenue: 167000, refundOutflow: 29400, bookingsCount: 1985, avgTicketUsd: 698 },
      { period: 'Jun', grossRevenue: 1490000, netSettlement: 1386000, ancillaryRevenue: 182000, refundOutflow: 31200, bookingsCount: 2140, avgTicketUsd: 696 },
      { period: 'Jul', grossRevenue: 1580000, netSettlement: 1471000, ancillaryRevenue: 194000, refundOutflow: 33400, bookingsCount: 2275, avgTicketUsd: 695 },
      { period: 'Aug', grossRevenue: 1540000, netSettlement: 1435000, ancillaryRevenue: 189000, refundOutflow: 31900, bookingsCount: 2215, avgTicketUsd: 695 },
      { period: 'Sep', grossRevenue: 1410000, netSettlement: 1312000, ancillaryRevenue: 172000, refundOutflow: 29800, bookingsCount: 2025, avgTicketUsd: 696 },
      { period: 'Oct', grossRevenue: 1475000, netSettlement: 1374000, ancillaryRevenue: 181000, refundOutflow: 30600, bookingsCount: 2120, avgTicketUsd: 696 },
      { period: 'Nov', grossRevenue: 1545000, netSettlement: 1440000, ancillaryRevenue: 190000, refundOutflow: 31500, bookingsCount: 2225, avgTicketUsd: 694 },
      { period: 'Dec', grossRevenue: 1640000, netSettlement: 1529000, ancillaryRevenue: 204000, refundOutflow: 33100, bookingsCount: 2480, avgTicketUsd: 661 },
    ],
    throughputSeries: [
      { slot: 'Q1', passengerBookings: 3420, agentTicketing: 1840, operatorDispatches: 490, supportResolved: 740 },
      { slot: 'Q2', passengerBookings: 3890, agentTicketing: 2120, operatorDispatches: 545, supportResolved: 825 },
      { slot: 'Q3', passengerBookings: 4210, agentTicketing: 2290, operatorDispatches: 580, supportResolved: 890 },
      { slot: 'Q4', passengerBookings: 4680, agentTicketing: 2540, operatorDispatches: 635, supportResolved: 960 },
    ],
  },
};

export const CORRIDOR_YIELD_DATA: CorridorYieldPoint[] = [
  { corridor: 'SIN → HND', region: 'APAC', loadFactor: 94, yieldUsd: 428000, seatsSold: 117, onTimePct: 96, flightsPerWeek: 21 },
  { corridor: 'SIN → CDG', region: 'APAC', loadFactor: 91, yieldUsd: 492000, seatsSold: 113, onTimePct: 94, flightsPerWeek: 14 },
  { corridor: 'JFK → LHR', region: 'AMER', loadFactor: 90, yieldUsd: 464000, seatsSold: 112, onTimePct: 92, flightsPerWeek: 28 },
  { corridor: 'DXB → LHR', region: 'EMEA', loadFactor: 88, yieldUsd: 389000, seatsSold: 109, onTimePct: 95, flightsPerWeek: 24 },
  { corridor: 'ZRH → JFK', region: 'EMEA', loadFactor: 92, yieldUsd: 374000, seatsSold: 114, onTimePct: 93, flightsPerWeek: 14 },
  { corridor: 'SFO → NRT', region: 'AMER', loadFactor: 89, yieldUsd: 412000, seatsSold: 110, onTimePct: 94, flightsPerWeek: 14 },
  { corridor: 'FRA → SIN', region: 'EMEA', loadFactor: 87, yieldUsd: 356000, seatsSold: 108, onTimePct: 91, flightsPerWeek: 14 },
  { corridor: 'SYD → LAX', region: 'APAC', loadFactor: 86, yieldUsd: 341000, seatsSold: 107, onTimePct: 90, flightsPerWeek: 10 },
];

export const CABIN_REVENUE_MIX: CabinMixPoint[] = [
  { name: 'Business Class', share: 42, revenueUsd: 624280, avgFareUsd: 3480, seatsSold: 179, yoyGrowth: '+18.2%', color: '#0284C7' },
  { name: 'Economy', share: 31, revenueUsd: 460780, avgFareUsd: 685, seatsSold: 672, yoyGrowth: '+9.4%', color: '#334155' },
  { name: 'First Suites', share: 16, revenueUsd: 237820, avgFareUsd: 7920, seatsSold: 30, yoyGrowth: '+22.7%', color: '#D97706' },
  { name: 'Premium Eco', share: 11, revenueUsd: 163520, avgFareUsd: 1420, seatsSold: 115, yoyGrowth: '+15.1%', color: '#059669' },
];

export const HUB_PERFORMANCE_RADAR: HubRadarPoint[] = [
  { metric: 'Load Factor', SIN: 94, LHR: 90, JFK: 89, DXB: 91 },
  { metric: 'On-Time Dispatch', SIN: 96, LHR: 91, JFK: 88, DXB: 95 },
  { metric: 'Turnaround Speed', SIN: 93, LHR: 87, JFK: 85, DXB: 94 },
  { metric: 'Ancillary Attach', SIN: 88, LHR: 92, JFK: 90, DXB: 86 },
  { metric: 'Baggage Accuracy', SIN: 98, LHR: 94, JFK: 93, DXB: 97 },
];

export const BOOKING_FUNNEL_STAGES: FunnelStagePoint[] = [
  { stage: 'Flight Searches', sessions: 48200, conversionPct: 100 },
  { stage: 'Fare Quote Views', sessions: 30850, conversionPct: 64 },
  { stage: '10m Seat Locks', sessions: 14940, conversionPct: 31 },
  { stage: 'Payment Auth', sessions: 11570, conversionPct: 24 },
  { stage: 'PNR Ticketed', sessions: 10990, conversionPct: 22.8 },
];

export interface DemoBookingRow {
  id: number;
  pnr: string;
  contactEmail: string;
  route: string;
  carrier: string;
  cabinClass: 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS' | 'FIRST';
  tripType: 'ONE_WAY' | 'ROUND_TRIP';
  status: 'CONFIRMED' | 'CHECKED_IN' | 'CANCELLED' | 'PENDING_PAYMENT';
  paymentStatus: 'SETTLED' | 'REFUNDED' | 'PENDING';
  totalAmount: number;
  issuedAt: string;
}

export const DEMO_BOOKINGS: DemoBookingRow[] = [
  { id: 9001, pnr: 'NX94K2', contactEmail: 'elena.vance@horizoncorp.io', route: 'SIN → HND', carrier: 'AeroNexa (NX)', cabinClass: 'FIRST', tripType: 'ROUND_TRIP', status: 'CONFIRMED', paymentStatus: 'SETTLED', totalAmount: 8420, issuedAt: '12m ago' },
  { id: 9002, pnr: 'NX71M8', contactEmail: 'marcus.chen@pacificventures.sg', route: 'JFK → LHR', carrier: 'British Skyways (BS)', cabinClass: 'BUSINESS', tripType: 'ROUND_TRIP', status: 'CHECKED_IN', paymentStatus: 'SETTLED', totalAmount: 4190, issuedAt: '28m ago' },
  { id: 9003, pnr: 'NX52P4', contactEmail: 'sophie.laurent@atelierparis.fr', route: 'SIN → CDG', carrier: 'AeroNexa (NX)', cabinClass: 'BUSINESS', tripType: 'ONE_WAY', status: 'CONFIRMED', paymentStatus: 'SETTLED', totalAmount: 3640, issuedAt: '45m ago' },
  { id: 9004, pnr: 'NX38R9', contactEmail: 'arjun.mehta@cloudscale.in', route: 'DXB → LHR', carrier: 'Emirates Horizon (EH)', cabinClass: 'PREMIUM_ECONOMY', tripType: 'ROUND_TRIP', status: 'CONFIRMED', paymentStatus: 'SETTLED', totalAmount: 1890, issuedAt: '1h ago' },
  { id: 9005, pnr: 'NX19W5', contactEmail: 'claire.becker@zurichbank.ch', route: 'ZRH → JFK', carrier: 'Alpine Jet (AJ)', cabinClass: 'FIRST', tripType: 'ONE_WAY', status: 'CHECKED_IN', paymentStatus: 'SETTLED', totalAmount: 7650, issuedAt: '2h ago' },
  { id: 9006, pnr: 'NX84T1', contactEmail: 'kenji.sato@tokyotech.jp', route: 'SFO → NRT', carrier: 'Pacific Wings (PW)', cabinClass: 'ECONOMY', tripType: 'ROUND_TRIP', status: 'CONFIRMED', paymentStatus: 'SETTLED', totalAmount: 1180, issuedAt: '3h ago' },
  { id: 9007, pnr: 'NX63L7', contactEmail: 'amara.osei@londonfund.uk', route: 'FRA → SIN', carrier: 'Lufthansa Meridian (LM)', cabinClass: 'BUSINESS', tripType: 'ROUND_TRIP', status: 'CANCELLED', paymentStatus: 'REFUNDED', totalAmount: 3920, issuedAt: '4h ago' },
  { id: 9008, pnr: 'NX47D3', contactEmail: 'daniel.ross@sydneymedia.au', route: 'SYD → LAX', carrier: 'Southern Cross (SC)', cabinClass: 'PREMIUM_ECONOMY', tripType: 'ONE_WAY', status: 'CONFIRMED', paymentStatus: 'SETTLED', totalAmount: 1640, issuedAt: '5h ago' },
];

export interface DemoUserRow {
  id: number;
  name: string;
  email: string;
  role: PlatformRole;
  loyaltyTier: string;
  loyaltyPoints: number;
  isActive: boolean;
}

export const DEMO_USERS: DemoUserRow[] = [
  { id: 8101, name: 'Elena Vance', email: 'elena.vance@horizoncorp.io', role: 'PASSENGER', loyaltyTier: 'Horizon Platinum', loyaltyPoints: 148200, isActive: true },
  { id: 8102, name: 'Marcus Chen', email: 'marcus.chen@pacificventures.sg', role: 'AGENT', loyaltyTier: 'Corporate Partner', loyaltyPoints: 94500, isActive: true },
  { id: 8103, name: 'Capt. Henrik Lindqvist', email: 'h.lindqvist@aeronexa.ops', role: 'OPERATOR', loyaltyTier: 'Flight Ops Lead', loyaltyPoints: 41200, isActive: true },
  { id: 8104, name: 'Nadia Al-Mansoor', email: 'nadia.support@aeronexa.io', role: 'SUPPORT', loyaltyTier: 'Priority Desk', loyaltyPoints: 26800, isActive: true },
  { id: 8105, name: 'Sophie Laurent', email: 'sophie.laurent@atelierparis.fr', role: 'PASSENGER', loyaltyTier: 'Horizon Gold', loyaltyPoints: 72400, isActive: true },
  { id: 8106, name: 'Liam OConnor', email: 'liam.oconnor@atlantictravel.ie', role: 'AGENT', loyaltyTier: 'Agency Tier 1', loyaltyPoints: 112600, isActive: true },
  { id: 8107, name: 'Kenji Takahashi', email: 'k.takahashi@hanedaground.jp', role: 'OPERATOR', loyaltyTier: 'Gate Dispatch', loyaltyPoints: 19400, isActive: false },
];

export interface DemoRefundRow {
  id: number;
  reason: string;
  pnr: string;
  amount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export const DEMO_REFUNDS: DemoRefundRow[] = [
  { id: 7001, pnr: 'NX63L7', reason: 'Schedule change >4h on FRA → SIN sector (Full 100% fare protection)', amount: 3920, status: 'PENDING' },
  { id: 7002, pnr: 'NX22B6', reason: 'Passenger voluntary cancellation >72h prior to departure (90% tier)', amount: 1420, status: 'PENDING' },
  { id: 7003, pnr: 'NX41H9', reason: 'Duplicate lounge upgrade charge on JFK → LHR', amount: 185, status: 'APPROVED' },
  { id: 7004, pnr: 'NX08C2', reason: 'No-show economy basic fare request beyond 24h cutoff', amount: 640, status: 'REJECTED' },
];

export interface DemoTicketRow {
  id: number;
  subject: string;
  category: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  message: string;
  resolutionNotes?: string;
}

export const DEMO_TICKETS: DemoTicketRow[] = [
  {
    id: 6001,
    subject: 'Corporate group seating split on NX-802 SIN → HND',
    category: 'CABIN_SEATING',
    priority: 'HIGH',
    status: 'OPEN',
    message: 'Travel agent requested adjacent Business Class Suites (12A, 12D, 14A, 14D) for four executives traveling Friday morning.',
  },
  {
    id: 6002,
    subject: 'Medical dietary meal & wheelchair assistance confirmation',
    category: 'SPECIAL_ASSISTANCE',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    message: 'Passenger on JFK → LHR PNR NX71M8 needs confirmed gate-to-gate mobility escort at Heathrow Terminal 5.',
    resolutionNotes: 'Coordinating with LHR T5 ground handling dispatch.',
  },
  {
    id: 6003,
    subject: 'Invoice VAT breakdown for corporate tax filing',
    category: 'BILLING_INVOICE',
    priority: 'LOW',
    status: 'RESOLVED',
    message: 'Requested itemized EUR/USD VAT statement for Q4 corporate bookings.',
    resolutionNotes: 'Generated and delivered automated settlement PDF to agency billing contact.',
  },
];

export interface DemoAuditRow {
  id: number;
  action: string;
  actorEmail: string;
  actorRole: string;
  resourceType: string;
  resourceId: string;
  details: string;
}

export const DEMO_AUDIT_LOGS: DemoAuditRow[] = [
  { id: 5001, action: 'RBAC_POLICY_UPDATED', actorEmail: 'admin@aeronexa.io', actorRole: 'ADMIN', resourceType: 'role', resourceId: 'AGENT', details: 'Enabled PROMO_CODE_OVERRIDE capability for corporate agency tier' },
  { id: 5002, action: 'FLIGHT_GATE_DISPATCH', actorEmail: 'ops@aeronexa.io', actorRole: 'OPERATOR', resourceType: 'flight', resourceId: 'NX-802', details: 'Assigned Terminal T3 Gate A12 and transitioned status to BOARDING' },
  { id: 5003, action: 'REFUND_SETTLEMENT_APPROVED', actorEmail: 'support@aeronexa.io', actorRole: 'SUPPORT', resourceType: 'refund', resourceId: 'REF-7003', details: 'Authorized $185 ancillary lounge refund back to Visa ending 4242' },
  { id: 5004, action: 'PLATFORM_SETTING_SYNC', actorEmail: 'admin@aeronexa.io', actorRole: 'ADMIN', resourceType: 'setting', resourceId: 'seat_lock_ttl_minutes', details: 'Verified 10-minute atomic Redis/PostgreSQL seat hold TTL' },
];

export interface PermissionDefinition {
  key: string;
  domain: 'Bookings & Inventory' | 'Agency & Revenue' | 'Fleet & Dispatch' | 'Support & Refunds' | 'Platform Governance';
  label: string;
  description: string;
}

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  {
    key: 'FLIGHTS_SEARCH_BOOK',
    domain: 'Bookings & Inventory',
    label: 'Search Flights & Reserve Seats',
    description: 'Search global corridors, acquire 10-minute atomic seat locks, and settle tickets.',
  },
  {
    key: 'PNR_SELF_CANCEL',
    domain: 'Bookings & Inventory',
    label: 'Cancel Own Reservations',
    description: 'Trigger automated 72h/24h tier refund calculations on owned bookings.',
  },
  {
    key: 'BOARDING_PASS_EXPORT',
    domain: 'Bookings & Inventory',
    label: 'Issue QR & PDF Boarding Passes',
    description: 'Generate verified 176-electronic tickets and PDF travel documents.',
  },
  {
    key: 'AGENT_CLIENT_TICKETING',
    domain: 'Agency & Revenue',
    label: 'Corporate Multi-Client Ticketing',
    description: 'Issue reservations on behalf of external corporate client emails.',
  },
  {
    key: 'COMMISSION_LEDGER_READ',
    domain: 'Agency & Revenue',
    label: 'Commission Ledger Access',
    description: 'View earned agency percentage settlements and payout status.',
  },
  {
    key: 'PROMO_CODE_OVERRIDE',
    domain: 'Agency & Revenue',
    label: 'Manage & Audit Promo Codes',
    description: 'Inspect coupon quota pools and stage promotional discounts.',
  },
  {
    key: 'FLIGHT_SCHEDULE_CREATE',
    domain: 'Fleet & Dispatch',
    label: 'Publish Flight Schedules',
    description: 'Create new commercial departures across partner aircraft and hubs.',
  },
  {
    key: 'GATE_STATUS_DISPATCH',
    domain: 'Fleet & Dispatch',
    label: 'Terminal, Gate & Status Dispatch',
    description: 'Transition flights across SCHEDULED, BOARDING, IN_AIR, DELAYED, and CANCELLED.',
  },
  {
    key: 'PASSENGER_MANIFEST_READ',
    domain: 'Fleet & Dispatch',
    label: 'Aircraft Passenger Manifest',
    description: 'Inspect seated passenger rosters, meal requests, and passport check flags.',
  },
  {
    key: 'SUPPORT_QUEUE_REPLY',
    domain: 'Support & Refunds',
    label: 'Reply & Resolve Support Tickets',
    description: 'Respond to all user escalation tickets and update ticket SLA states.',
  },
  {
    key: 'REFUND_DECISION_SETTLE',
    domain: 'Support & Refunds',
    label: 'Approve or Reject Refunds',
    description: 'Authorize financial refund settlement back to payment records.',
  },
  {
    key: 'NETWORK_AIRLINE_HUB_ADMIN',
    domain: 'Platform Governance',
    label: 'Register Airlines & Airport Hubs',
    description: 'Provision new carriers, alliances, and international airport nodes.',
  },
  {
    key: 'USER_RBAC_ASSIGN',
    domain: 'Platform Governance',
    label: 'Modify User Roles & Account Status',
    description: 'Promote/demote user roles and suspend/reactivate compromised accounts.',
  },
  {
    key: 'AUDIT_LOG_FULL_READ',
    domain: 'Platform Governance',
    label: 'Full Security Audit Trail',
    description: 'Inspect immutable admin, refund, role, and configuration change logs.',
  },
  {
    key: 'PLATFORM_GOVERNANCE_WRITE',
    domain: 'Platform Governance',
    label: 'System Settings & Rate Rules',
    description: 'Edit seat-lock TTL, tax rate, commission defaults, and refund thresholds.',
  },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<PlatformRole, string[]> = {
  PASSENGER: ['FLIGHTS_SEARCH_BOOK', 'PNR_SELF_CANCEL', 'BOARDING_PASS_EXPORT'],
  AGENT: [
    'FLIGHTS_SEARCH_BOOK',
    'PNR_SELF_CANCEL',
    'BOARDING_PASS_EXPORT',
    'AGENT_CLIENT_TICKETING',
    'COMMISSION_LEDGER_READ',
    'PROMO_CODE_OVERRIDE',
  ],
  OPERATOR: [
    'FLIGHTS_SEARCH_BOOK',
    'FLIGHT_SCHEDULE_CREATE',
    'GATE_STATUS_DISPATCH',
    'PASSENGER_MANIFEST_READ',
  ],
  SUPPORT: [
    'FLIGHTS_SEARCH_BOOK',
    'SUPPORT_QUEUE_REPLY',
    'REFUND_DECISION_SETTLE',
    'BOARDING_PASS_EXPORT',
  ],
  ADMIN: PERMISSION_CATALOG.map((p) => p.key),
};

export const ROLE_DESCRIPTIONS: Record<
  PlatformRole,
  { title: string; route: string; scope: string; colorClass: string }
> = {
  PASSENGER: {
    title: 'Passenger Self-Service',
    route: '/dashboard/passenger',
    scope: 'Personal itineraries, seat selection, digital boarding passes & Horizon loyalty.',
    colorClass: 'text-sky-600 dark:text-sky-400',
  },
  AGENT: {
    title: 'Corporate Travel Agent',
    route: '/dashboard/agent',
    scope: 'Client PNR booking desk, 6.5% commission ledger & multi-traveler ticketing.',
    colorClass: 'text-indigo-600 dark:text-indigo-400',
  },
  OPERATOR: {
    title: 'Airline Fleet Operator',
    route: '/dashboard/operator',
    scope: 'Flight scheduling, gate assignments, widebody load monitoring & manifests.',
    colorClass: 'text-emerald-600 dark:text-emerald-400',
  },
  SUPPORT: {
    title: 'Support & Refund Specialist',
    route: '/dashboard/support',
    scope: 'Customer escalation inbox, disruption resolution & refund queue triage.',
    colorClass: 'text-amber-600 dark:text-amber-400',
  },
  ADMIN: {
    title: 'Super Admin Console (Unrestricted)',
    route: '/dashboard/admin',
    scope: 'Full cross-role command, RBAC permission governance, financial audits & network registry.',
    colorClass: 'text-rose-600 dark:text-rose-400',
  },
};
