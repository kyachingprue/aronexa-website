export type SupportTimeframe = '24H' | '7D' | '30D';
export type SupportShiftFilter = 'ALL' | 'MY_QUEUE' | 'ESCALATED';

export interface SupportVolumePoint {
  slot: string;
  urgentInbound: number;
  standardInbound: number;
  resolvedCases: number;
  slaTargetPct: number;
}

export interface SupportCategoryMixPoint {
  name: string;
  count: number;
  sharePct: number;
  avgHandleMins: number;
  color: string;
}

export interface SupportSlaTrendPoint {
  period: string;
  slaCompliance: number;
  csatScore: number;
  firstContactPct: number;
}

export interface SupportChannelPoint {
  channel: string;
  inbound: number;
  resolved: number;
  medianWaitMins: number;
}

export interface DemoSupportTicket {
  id: number;
  ticketCode: string;
  subject: string;
  category: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  passengerName: string;
  passengerEmail: string;
  pnr: string;
  slaRemaining: string;
  assignedTo: 'ME' | 'TEAM';
  messages: Array<{
    senderName: string;
    senderRole: string;
    timestamp: string;
    text: string;
    isInternal?: boolean;
  }>;
}

export interface DemoSupportBooking {
  id: number;
  pnr: string;
  passengerName: string;
  contactEmail: string;
  route: string;
  flightNumber: string;
  departureLabel: string;
  cabinClass: 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS' | 'FIRST';
  status: 'CONFIRMED' | 'CHECKED_IN' | 'CANCELLED';
  fareUsd: number;
  baggageAllowance: string;
  specialServices: string;
}

export interface DemoSupportRefund {
  id: number;
  pnr: string;
  passengerEmail: string;
  reason: string;
  tierRule: string;
  amount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedAt: string;
}

export interface DisruptionCase {
  id: string;
  flightNumber: string;
  corridor: string;
  airline: string;
  status: 'DELAYED' | 'GATE_CHANGE' | 'WEATHER_HOLD';
  delayMinutes: number;
  affectedPnrs: number;
  connectingAtRisk: number;
  cause: string;
  alternateOption: string;
}

export interface SupportMacro {
  id: string;
  title: string;
  category: string;
  shortcut: string;
  body: string;
}

export interface SpecialistLeaderboardRow {
  name: string;
  desk: string;
  casesClosed: number;
  firstContactPct: number;
  avgHandleMins: string;
  csat: number;
}

export const SUPPORT_VOLUME_BY_TIMEFRAME: Record<
  SupportTimeframe,
  {
    kpis: {
      medianReply: string;
      replyDelta: string;
      replySpark: number[];
      fcrRate: string;
      fcrDelta: string;
      fcrSpark: number[];
      csatScore: string;
      csatDelta: string;
      csatSpark: number[];
      openSpark: number[];
      refundSpark: number[];
      disruptionSpark: number[];
    };
    volumeSeries: SupportVolumePoint[];
    slaTrend: SupportSlaTrendPoint[];
  }
> = {
  '24H': {
    kpis: {
      medianReply: '11m 40s',
      replyDelta: '-2m 15s vs 15m target',
      replySpark: [16, 15, 14, 13, 12, 12, 11.6],
      fcrRate: '84.8%',
      fcrDelta: '+3.1 pts today',
      fcrSpark: [80, 81, 82, 83, 84, 84, 85],
      csatScore: '4.91 / 5',
      csatDelta: '98.4% positive',
      csatSpark: [4.78, 4.82, 4.85, 4.88, 4.89, 4.9, 4.91],
      openSpark: [19, 24, 28, 22, 18, 15, 14],
      refundSpark: [8, 9, 7, 6, 7, 5, 4],
      disruptionSpark: [4, 5, 5, 3, 3, 2, 2],
    },
    volumeSeries: [
      { slot: '00:00', urgentInbound: 4, standardInbound: 14, resolvedCases: 17, slaTargetPct: 97 },
      { slot: '04:00', urgentInbound: 6, standardInbound: 19, resolvedCases: 23, slaTargetPct: 98 },
      { slot: '08:00', urgentInbound: 12, standardInbound: 34, resolvedCases: 42, slaTargetPct: 96 },
      { slot: '12:00', urgentInbound: 15, standardInbound: 41, resolvedCases: 53, slaTargetPct: 98 },
      { slot: '16:00', urgentInbound: 11, standardInbound: 37, resolvedCases: 46, slaTargetPct: 99 },
      { slot: '20:00', urgentInbound: 7, standardInbound: 24, resolvedCases: 30, slaTargetPct: 99 },
    ],
    slaTrend: [
      { period: '04:00', slaCompliance: 97.2, csatScore: 96.4, firstContactPct: 82 },
      { period: '08:00', slaCompliance: 96.8, csatScore: 97.1, firstContactPct: 83 },
      { period: '12:00', slaCompliance: 98.1, csatScore: 97.8, firstContactPct: 84 },
      { period: '16:00', slaCompliance: 98.9, csatScore: 98.2, firstContactPct: 85 },
      { period: '20:00', slaCompliance: 99.1, csatScore: 98.4, firstContactPct: 86 },
    ],
  },
  '7D': {
    kpis: {
      medianReply: '12m 10s',
      replyDelta: '-1m 50s vs 15m target',
      replySpark: [15, 14.5, 13.8, 13.1, 12.6, 12.3, 12.1],
      fcrRate: '85.4%',
      fcrDelta: '+2.4 pts vs prev 7d',
      fcrSpark: [82, 83, 83, 84, 85, 85, 85.4],
      csatScore: '4.89 / 5',
      csatDelta: '97.9% positive',
      csatSpark: [4.81, 4.83, 4.85, 4.87, 4.88, 4.89, 4.89],
      openSpark: [110, 124, 118, 132, 121, 98, 94],
      refundSpark: [24, 21, 19, 22, 18, 16, 14],
      disruptionSpark: [6, 8, 5, 7, 4, 3, 2],
    },
    volumeSeries: [
      { slot: 'Mon', urgentInbound: 22, standardInbound: 84, resolvedCases: 102, slaTargetPct: 97 },
      { slot: 'Tue', urgentInbound: 26, standardInbound: 92, resolvedCases: 115, slaTargetPct: 98 },
      { slot: 'Wed', urgentInbound: 19, standardInbound: 88, resolvedCases: 105, slaTargetPct: 98 },
      { slot: 'Thu', urgentInbound: 29, standardInbound: 96, resolvedCases: 121, slaTargetPct: 97 },
      { slot: 'Fri', urgentInbound: 34, standardInbound: 108, resolvedCases: 136, slaTargetPct: 96 },
      { slot: 'Sat', urgentInbound: 18, standardInbound: 72, resolvedCases: 89, slaTargetPct: 99 },
      { slot: 'Sun', urgentInbound: 16, standardInbound: 68, resolvedCases: 83, slaTargetPct: 99 },
    ],
    slaTrend: [
      { period: 'Mon', slaCompliance: 97.4, csatScore: 97.0, firstContactPct: 83 },
      { period: 'Tue', slaCompliance: 98.0, csatScore: 97.5, firstContactPct: 84 },
      { period: 'Wed', slaCompliance: 98.2, csatScore: 97.8, firstContactPct: 85 },
      { period: 'Thu', slaCompliance: 97.6, csatScore: 97.4, firstContactPct: 84 },
      { period: 'Fri', slaCompliance: 97.1, csatScore: 97.6, firstContactPct: 85 },
      { period: 'Sat', slaCompliance: 99.0, csatScore: 98.3, firstContactPct: 87 },
      { period: 'Sun', slaCompliance: 99.2, csatScore: 98.5, firstContactPct: 87 },
    ],
  },
  '30D': {
    kpis: {
      medianReply: '13m 05s',
      replyDelta: '-1m 55s vs 15m target',
      replySpark: [16.2, 15.4, 14.8, 14.1, 13.7, 13.3, 13.1],
      fcrRate: '86.1%',
      fcrDelta: '+4.2 pts vs prev 30d',
      fcrSpark: [81, 82, 83, 84, 85, 85.5, 86.1],
      csatScore: '4.92 / 5',
      csatDelta: '98.6% positive',
      csatSpark: [4.8, 4.83, 4.85, 4.88, 4.9, 4.91, 4.92],
      openSpark: [420, 448, 430, 462, 415, 390, 368],
      refundSpark: [86, 82, 74, 79, 68, 61, 54],
      disruptionSpark: [18, 22, 16, 19, 14, 11, 9],
    },
    volumeSeries: [
      { slot: 'Wk 1', urgentInbound: 142, standardInbound: 540, resolvedCases: 668, slaTargetPct: 97 },
      { slot: 'Wk 2', urgentInbound: 158, standardInbound: 582, resolvedCases: 726, slaTargetPct: 98 },
      { slot: 'Wk 3', urgentInbound: 134, standardInbound: 564, resolvedCases: 691, slaTargetPct: 99 },
      { slot: 'Wk 4', urgentInbound: 149, standardInbound: 612, resolvedCases: 752, slaTargetPct: 99 },
    ],
    slaTrend: [
      { period: 'Wk 1', slaCompliance: 97.6, csatScore: 97.2, firstContactPct: 84 },
      { period: 'Wk 2', slaCompliance: 98.1, csatScore: 97.8, firstContactPct: 85 },
      { period: 'Wk 3', slaCompliance: 98.7, csatScore: 98.2, firstContactPct: 86 },
      { period: 'Wk 4', slaCompliance: 99.1, csatScore: 98.6, firstContactPct: 87 },
    ],
  },
};

export const SUPPORT_CATEGORY_MIX: SupportCategoryMixPoint[] = [
  { name: 'Refunds & Billing', count: 312, sharePct: 32, avgHandleMins: 9, color: '#0284C7' },
  { name: 'Schedule & Disruption', count: 244, sharePct: 25, avgHandleMins: 14, color: '#D97706' },
  { name: 'Baggage & Claims', count: 185, sharePct: 19, avgHandleMins: 16, color: '#6366F1' },
  { name: 'Cabin & Seat Changes', count: 136, sharePct: 14, avgHandleMins: 7, color: '#10B981' },
  { name: 'Special Assistance', count: 98, sharePct: 10, avgHandleMins: 12, color: '#334155' },
];

export const SUPPORT_CHANNEL_METRICS: SupportChannelPoint[] = [
  { channel: 'Live Web Chat', inbound: 420, resolved: 408, medianWaitMins: 2 },
  { channel: 'Email & Portal', inbound: 310, resolved: 298, medianWaitMins: 14 },
  { channel: 'VIP Priority Phone', inbound: 165, resolved: 163, medianWaitMins: 1 },
  { channel: 'Agency Escalation', inbound: 80, resolved: 77, medianWaitMins: 8 },
];

export const DEMO_SUPPORT_TICKETS: DemoSupportTicket[] = [
  {
    id: 9101,
    ticketCode: 'SUP-9101',
    subject: 'Misconnection protection needed on SIN → HND → SFO itinerary',
    category: 'SCHEDULE_CHANGE',
    priority: 'HIGH',
    status: 'OPEN',
    passengerName: 'Elena Vance',
    passengerEmail: 'elena.vance@horizoncorp.io',
    pnr: 'NX94K2',
    slaRemaining: '14m remaining',
    assignedTo: 'ME',
    messages: [
      {
        senderName: 'Elena Vance',
        senderRole: 'PASSENGER',
        timestamp: '10:14 UTC',
        text: 'My inbound sector from Singapore was delayed 55 minutes and I am worried about my Haneda connection in Terminal 3.',
      },
      {
        senderName: 'Nadia Al-Mansoor',
        senderRole: 'SUPPORT_LEAD',
        timestamp: '10:19 UTC',
        text: 'Confirmed tight-connection ground escort on arrival at HND Gate 114; checking alternate backup seat on NX-808.',
        isInternal: true,
      },
    ],
  },
  {
    id: 9102,
    ticketCode: 'SUP-9102',
    subject: 'Wheelchair mobility escort + diabetic meal confirmation at LHR T5',
    category: 'SPECIAL_ASSISTANCE',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    passengerName: 'Marcus Chen',
    passengerEmail: 'marcus.chen@pacificventures.sg',
    pnr: 'NX71M8',
    slaRemaining: '26m remaining',
    assignedTo: 'ME',
    messages: [
      {
        senderName: 'Marcus Chen',
        senderRole: 'AGENT',
        timestamp: '09:42 UTC',
        text: 'Booking on behalf of senior executive on JFK → LHR Business Class. Please verify WCHR escort and DBML meal code.',
      },
      {
        senderName: 'Support Desk',
        senderRole: 'SUPPORT',
        timestamp: '09:50 UTC',
        text: 'DBML special meal is confirmed in catering manifest. Confirming LHR Terminal 5 assistance desk dispatch now.',
      },
    ],
  },
  {
    id: 9103,
    ticketCode: 'SUP-9103',
    subject: 'Baggage priority tag missing on Business Class sector DXB → LHR',
    category: 'BAGGAGE_CLAIM',
    priority: 'MEDIUM',
    status: 'OPEN',
    passengerName: 'Arjun Mehta',
    passengerEmail: 'arjun.mehta@cloudscale.in',
    pnr: 'NX38R9',
    slaRemaining: '48m remaining',
    assignedTo: 'TEAM',
    messages: [
      {
        senderName: 'Arjun Mehta',
        senderRole: 'PASSENGER',
        timestamp: '08:55 UTC',
        text: 'Bag tag EK-992841 arrived 90 minutes late at Heathrow carousel 6. Requesting Horizon Miles courtesy credit.',
      },
    ],
  },
  {
    id: 9104,
    ticketCode: 'SUP-9104',
    subject: 'Corporate VAT tax receipt re-issue with updated company address',
    category: 'BILLING_INVOICE',
    priority: 'LOW',
    status: 'RESOLVED',
    passengerName: 'Sophie Laurent',
    passengerEmail: 'sophie.laurent@atelierparis.fr',
    pnr: 'NX52P4',
    slaRemaining: 'Met SLA',
    assignedTo: 'TEAM',
    messages: [
      {
        senderName: 'Sophie Laurent',
        senderRole: 'PASSENGER',
        timestamp: 'Yesterday',
        text: 'Could you regenerate my Paris invoice with our updated VAT number FR884210921?',
      },
      {
        senderName: 'AeroNexa Billing Support',
        senderRole: 'SUPPORT',
        timestamp: 'Yesterday',
        text: 'Updated tax receipt PDF issued and emailed to sophie.laurent@atelierparis.fr.',
      },
    ],
  },
];

export const DEMO_SUPPORT_BOOKINGS: DemoSupportBooking[] = [
  {
    id: 8801,
    pnr: 'NX94K2',
    passengerName: 'Elena Vance',
    contactEmail: 'elena.vance@horizoncorp.io',
    route: 'SIN → HND',
    flightNumber: 'NX-802',
    departureLabel: 'Today · 14:25 SGT',
    cabinClass: 'FIRST',
    status: 'CONFIRMED',
    fareUsd: 8420,
    baggageAllowance: '2x 32kg + Priority Cabin',
    specialServices: 'VIP Lounge · Chauffeur Request',
  },
  {
    id: 8802,
    pnr: 'NX71M8',
    passengerName: 'Marcus Chen',
    contactEmail: 'marcus.chen@pacificventures.sg',
    route: 'JFK → LHR',
    flightNumber: 'BS-114',
    departureLabel: 'Today · 19:40 EST',
    cabinClass: 'BUSINESS',
    status: 'CHECKED_IN',
    fareUsd: 4190,
    baggageAllowance: '2x 32kg',
    specialServices: 'WCHR Escort · DBML Meal',
  },
  {
    id: 8803,
    pnr: 'NX38R9',
    passengerName: 'Arjun Mehta',
    contactEmail: 'arjun.mehta@cloudscale.in',
    route: 'DXB → LHR',
    flightNumber: 'EH-019',
    departureLabel: 'Tomorrow · 02:15 GST',
    cabinClass: 'PREMIUM_ECONOMY',
    status: 'CONFIRMED',
    fareUsd: 1890,
    baggageAllowance: '2x 23kg',
    specialServices: 'Extra Legroom 18A',
  },
  {
    id: 8804,
    pnr: 'NX63L7',
    passengerName: 'Amara Osei',
    contactEmail: 'amara.osei@londonfund.uk',
    route: 'FRA → SIN',
    flightNumber: 'LM-710',
    departureLabel: 'Cancelled Sector',
    cabinClass: 'BUSINESS',
    status: 'CANCELLED',
    fareUsd: 3920,
    baggageAllowance: '2x 32kg',
    specialServices: 'Schedule Waiver Eligible',
  },
];

export const DEMO_SUPPORT_REFUNDS: DemoSupportRefund[] = [
  {
    id: 7201,
    pnr: 'NX63L7',
    passengerEmail: 'amara.osei@londonfund.uk',
    reason: 'Carrier schedule shift >4 hours on FRA → SIN (100% involuntary waiver)',
    tierRule: '100% Carrier Waiver',
    amount: 3920,
    status: 'PENDING',
    requestedAt: '22m ago',
  },
  {
    id: 7202,
    pnr: 'NX29Q4',
    passengerEmail: 'lucas.weber@munichauto.de',
    reason: 'Voluntary cancellation 96h prior to departure (>72h policy)',
    tierRule: '90% Tier (>72h)',
    amount: 1640,
    status: 'PENDING',
    requestedAt: '1h ago',
  },
  {
    id: 7203,
    pnr: 'NX41H9',
    passengerEmail: 'claire.becker@zurichbank.ch',
    reason: 'Duplicate paid seat upgrade fee on ZRH → JFK',
    tierRule: '100% Billing Correction',
    amount: 210,
    status: 'APPROVED',
    requestedAt: '3h ago',
  },
];

export const DISRUPTION_WATCHLIST: DisruptionCase[] = [
  {
    id: 'DSP-401',
    flightNumber: 'NX-802',
    corridor: 'SIN → HND',
    airline: 'AeroNexa',
    status: 'DELAYED',
    delayMinutes: 55,
    affectedPnrs: 18,
    connectingAtRisk: 4,
    cause: 'Typhoon flow-control slot restriction on Tokyo Bay approach',
    alternateOption: 'Protect connecting travelers on NX-808 (19:10 HND)',
  },
  {
    id: 'DSP-402',
    flightNumber: 'BS-114',
    corridor: 'JFK → LHR',
    airline: 'British Skyways',
    status: 'GATE_CHANGE',
    delayMinutes: 15,
    affectedPnrs: 32,
    connectingAtRisk: 1,
    cause: 'Widebody stand reassignment from Terminal 8 Gate 12 → Gate 24',
    alternateOption: 'Dispatch gate-update push & SMS notification',
  },
  {
    id: 'DSP-403',
    flightNumber: 'LM-710',
    corridor: 'FRA → SIN',
    airline: 'Lufthansa Meridian',
    status: 'WEATHER_HOLD',
    delayMinutes: 110,
    affectedPnrs: 24,
    connectingAtRisk: 7,
    cause: 'De-icing queue delay at Frankfurt Terminal 1',
    alternateOption: 'Issue EUR 25 lounge & dining voucher + automatic rebook option',
  },
];

export const SUPPORT_MACROS: SupportMacro[] = [
  {
    id: 'macro-refund-72h',
    title: '72h+ Voluntary Refund Approval',
    category: 'Refunds & Billing',
    shortcut: '/refund72',
    body: 'Thank you for contacting AeroNexa Support. Your cancellation qualifies under our 72-hour advance flexibility policy (90% refund). Settlement has been initiated back to your original payment method and will appear within 3–5 business days.',
  },
  {
    id: 'macro-delay-lounge',
    title: 'Flight Delay Lounge & Dining Voucher',
    category: 'Schedule & Disruption',
    shortcut: '/delayvoucher',
    body: 'We sincerely apologize for the delay on your upcoming departure. We have issued complimentary Horizon Lounge access and a dining voucher directly to your digital boarding pass, and our ground team is actively protecting any onward connecting flights.',
  },
  {
    id: 'macro-mobility',
    title: 'Special Assistance & Wheelchair Escort Confirmed',
    category: 'Special Assistance',
    shortcut: '/wchr',
    body: 'Your gate-to-gate mobility escort (WCHR) and special dietary meal code are now confirmed in the flight dispatch manifest. Please notify our check-in concierge upon arrival at the terminal for priority boarding.',
  },
  {
    id: 'macro-baggage',
    title: 'Delayed Baggage Priority Trace & Credit',
    category: 'Baggage & Claims',
    shortcut: '/bagtrace',
    body: 'We have logged a priority baggage trace (PIR) with airport ground handling for your tag number and applied courtesy Horizon Loyalty Miles to your account. Courier delivery to your address will be scheduled as soon as the bag clears customs.',
  },
];

export const SPECIALIST_LEADERBOARD: SpecialistLeaderboardRow[] = [
  { name: 'Nadia Al-Mansoor', desk: 'Global Escalations', casesClosed: 148, firstContactPct: 89, avgHandleMins: '9m 20s', csat: 4.96 },
  { name: 'Julian Mercer', desk: 'Refund & Billing', casesClosed: 134, firstContactPct: 87, avgHandleMins: '10m 45s', csat: 4.92 },
  { name: 'Mei-Ling Tan', desk: 'APAC Disruption Desk', casesClosed: 129, firstContactPct: 85, avgHandleMins: '11m 10s', csat: 4.91 },
  { name: 'Devon Brooks', desk: 'Special Assistance', casesClosed: 112, firstContactPct: 84, avgHandleMins: '12m 05s', csat: 4.88 },
];

export const PASSENGER_VERBATIMS = [
  {
    pnr: 'NX94K2',
    corridor: 'SIN → HND',
    rating: '5.0 / 5',
    quote: 'Rebooked onto an earlier Haneda connection within six minutes of messaging support during a gate hold.',
  },
  {
    pnr: 'NX71M8',
    corridor: 'JFK → LHR',
    rating: '5.0 / 5',
    quote: 'Wheelchair assistance at Heathrow Terminal 5 was waiting at the aircraft door exactly as promised.',
  },
  {
    pnr: 'NX41H9',
    corridor: 'ZRH → JFK',
    rating: '4.9 / 5',
    quote: 'Duplicate upgrade fee refunded same day with clear itemized confirmation.',
  },
];
