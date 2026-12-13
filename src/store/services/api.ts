import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { RootState } from '../index.ts';
import type { FlightSearchResult } from '../../lib/provider-gateway.ts';
import type { FlightTicketRecord } from '../../lib/flight-ticket-types.ts';
import type { SeatLayoutItem } from '../../lib/business-logic.ts';

type NotificationItem = {
  id: number;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  link: string | null;
  createdAt: string;
};

export interface AirportRecord {
  id: number;
  code: string;
  name: string;
  city: string;
  country: string;
  timezone: string;
  terminals: string;
  latitude: string;
  longitude: string;
  createdAt: string;
}

export interface AirlineRecord {
  id: number;
  code: string;
  name: string;
  country: string;
  alliance: string;
  logoColor: string;
  rating: string;
  isActive: boolean;
  createdAt: string;
}

export interface AircraftRecord {
  id: number;
  registration: string;
  model: string;
  airlineId: number;
  totalSeats: number;
  firstClassSeats: number;
  businessSeats: number;
  premiumEconomySeats: number;
  economySeats: number;
  seatMapConfig: string;
  status: string;
  createdAt: string;
  airlineName?: string | null;
}

export interface OperatorManifestRecord {
  ticketNumber: string;
  seatNumber: string;
  passengerName: string;
  pnr: string;
  mealPreference: string;
  status: string;
}

export interface AgentCommissionRecord {
  id: number;
  bookingId: number;
  bookingTotal: string;
  commissionRate: string;
  commissionAmount: string;
  status: string;
  createdAt: string;
}

export interface AgentCustomerRecord {
  id: number;
  name: string;
  email: string;
  loyaltyTier: string;
}

export interface AgentPaymentRecord {
  id: number;
  providerIntentId: string;
  provider: string;
  status: string;
  amount: string;
  currency: string;
  createdAt: string;
}

export interface AgentOverviewData {
  commissions: AgentCommissionRecord[];
  customers: AgentCustomerRecord[];
  payments: AgentPaymentRecord[];
}

export interface BookingRecord {
  id: number;
  pnr: string;
  contactName?: string | null;
  contactEmail?: string | null;
  cabinClass?: string | null;
  status: string;
  totalAmount?: string | number | null;
  tripType?: string | null;
  route?: string | null;
  outboundFlight?: {
    flightNumber?: string | null;
    departureTime?: string | null;
    arrivalTime?: string | null;
    terminal?: string | null;
    airline?: { name?: string | null } | null;
    origin?: { code: string; city?: string | null } | null;
    destination?: { code: string; city?: string | null } | null;
  } | null;
  paymentStatus?: string | null;
  tickets?: Array<{
    id: number;
    passengerId: number;
    ticketNumber: string;
    seatNumber: string;
    gate: string;
    boardingGroup: string;
    cabinClass: string;
    qrPayload: string;
  }>;
  passengers?: Array<{
    id: number;
    firstName: string;
    lastName: string;
  }>;
  [key: string]: unknown;
}

export interface RefundRecord {
  id: number;
  bookingId: number;
  pnr?: string | null;
  passengerEmail?: string | null;
  reason?: string | null;
  tierRule?: string | null;
  amount?: string | number | null;
  status: string;
  [key: string]: unknown;
}

export interface SupportTicketRecord {
  id: number;
  ticketCode?: string | null;
  subject: string;
  category: string;
  priority: string;
  status: string;
  message?: string | null;
  messagesJson?: string | null;
  passengerName?: string | null;
  passengerEmail?: string | null;
  pnr?: string | null;
  resolutionNotes?: string | null;
  ticket?: { id: number };
  [key: string]: unknown;
}

export interface LoyaltyTransactionRecord {
  id: number;
  description: string;
  type: string;
  points: number;
}

export interface CouponRecord {
  id: number;
  code: string;
  description: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minSpend: number | string;
  maxUses: number;
  usedCount: number;
  expiresAt: string;
}

export interface ReviewRecord {
  id: number;
  airlineCode: string;
  flightNumber: string;
  rating: number;
  title: string;
  comment: string;
  reviewerName: string;
  isVerified: boolean;
  createdAt: string;
  airlineName?: string;
  verifiedBooking?: boolean;
}

export interface AdminOverviewData {
  metrics: {
    totalRevenue: number;
    totalBookings: number;
    totalUsers: number;
    totalAirlines: number;
    totalAirports: number;
    pendingRefunds: number;
  };
  users: Array<{
    id: number;
    name: string;
    email: string;
    role: string;
    isActive: boolean;
    loyaltyTier?: string | null;
    loyaltyPoints?: number | null;
  }>;
  bookings: BookingRecord[];
  refunds: RefundRecord[];
  supportTickets: SupportTicketRecord[];
  auditLogs: Array<{
    id: number;
    action: string;
    actorEmail: string;
    details: string;
    actorRole?: string | null;
    resourceType?: string | null;
    resourceId?: number | null;
  }>;
  settings: Array<{
    id: number;
    key: string;
    value: string;
  }>;
}

export const api = createApi({
  reducerPath: 'aeronexaApi',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api',
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.token;
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      return headers;
    },
  }),
  tagTypes: [
    'Flights',
    'Seats',
    'Bookings',
    'Notifications',
    'Loyalty',
    'SupportTickets',
    'Refunds',
    'AgentOverview',
    'AdminOverview',
    'Manifest',
    'Airlines',
    'Airports',
  ],
  endpoints: (builder) => ({
    getFlightTickets: builder.query<{ tickets: FlightTicketRecord[] }, void>({
      query: () => '/tickets',
    }),
    getAirports: builder.query<{ airports: AirportRecord[] }, void>({
      query: () => '/airports',
      providesTags: ['Airports'],
    }),
    getAirlines: builder.query<{ airlines: AirlineRecord[] }, void>({
      query: () => '/airlines',
      providesTags: ['Airlines'],
    }),
    getAircraft: builder.query<{ aircraft: AircraftRecord[] }, void>({
      query: () => '/aircraft',
    }),
    getCoupons: builder.query<{ coupons: CouponRecord[] }, void>({
      query: () => '/coupons',
    }),
    getReviews: builder.query<{ reviews: ReviewRecord[] }, void>({
      query: () => '/reviews',
    }),
    searchFlights: builder.query<
      { flights: FlightSearchResult[]; total: number },
      {
        origin?: string;
        destination?: string;
        date?: string;
        returnDate?: string;
        cabin?: string;
        stops?: string;
        airline?: string;
        maxPrice?: number;
        sortBy?: string;
        source?: 'local';
        tripType?: string;
        adults?: number;
        children?: number;
        infants?: number;
        legs?: Array<{ origin: string; destination: string; date: string }>;
      }
    >({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params.origin) qs.set('origin', params.origin);
        if (params.destination) qs.set('destination', params.destination);
        if (params.date) qs.set('date', params.date);
        if (params.returnDate) qs.set('returnDate', params.returnDate);
        if (params.cabin) qs.set('cabin', params.cabin);
        if (params.stops) qs.set('stops', params.stops);
        if (params.airline) qs.set('airline', params.airline);
        if (params.maxPrice) qs.set('maxPrice', String(params.maxPrice));
        if (params.sortBy) qs.set('sortBy', params.sortBy);
        if (params.source) qs.set('source', params.source);
        if (params.tripType) qs.set('tripType', params.tripType);
        if (params.adults !== undefined) qs.set('adults', String(params.adults));
        if (params.children !== undefined) qs.set('children', String(params.children));
        if (params.infants !== undefined) qs.set('infants', String(params.infants));
        if (params.legs) qs.set('legs', JSON.stringify(params.legs));
        return `/flights/search?${qs.toString()}`;
      },
      providesTags: ['Flights'],
    }),
    getAllFlights: builder.query<{ flights: FlightSearchResult[] }, void>({
      query: () => '/flights',
      providesTags: ['Flights'],
    }),
    getFlightSeats: builder.query<{ flightId: number; seats: SeatLayoutItem[] }, number>({
      query: (flightId) => `/flights/${flightId}/seats`,
      providesTags: ['Seats'],
    }),
    lockSeats: builder.mutation<
      { flightId: number; expiresAt: string; seats: SeatLayoutItem[] },
      { flightId: number; seatNumbers: string[]; sessionId: string }
    >({
      query: ({ flightId, seatNumbers, sessionId }) => ({
        url: `/flights/${flightId}/seats/lock`,
        method: 'POST',
        body: { seatNumbers, sessionId },
      }),
      invalidatesTags: ['Seats'],
    }),
    getBookings: builder.query<{ bookings: BookingRecord[] }, void>({
      query: () => '/bookings',
      providesTags: ['Bookings'],
    }),
    createBooking: builder.mutation<BookingRecord & { id: number }, Record<string, unknown>>({
      query: (body) => ({
        url: '/bookings',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Bookings', 'Seats', 'Flights', 'Notifications', 'Loyalty', 'AgentOverview', 'AdminOverview'],
    }),
    cancelBooking: builder.mutation<RefundRecord & { refundEstimate: { refundAmount: number } }, { bookingId: number; reason?: string }>({
      query: ({ bookingId, reason }) => ({
        url: `/bookings/${bookingId}/cancel`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['Bookings', 'Seats', 'Refunds', 'Notifications', 'AdminOverview'],
    }),
    getNotifications: builder.query<{ notifications: NotificationItem[] }, void>({
      query: () => ({ url: '/notifications', cache: 'no-store' }),
      providesTags: ['Notifications'],
    }),
    markNotificationRead: builder.mutation<{ ok: boolean }, number>({
      query: (id) => ({ url: `/notifications/${id}/read`, method: 'PATCH' }),
      invalidatesTags: ['Notifications'],
      async onQueryStarted(id, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          api.util.updateQueryData('getNotifications', undefined, (draft) => {
            const notification = draft.notifications.find((item) => item.id === id);
            if (notification) notification.isRead = true;
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
    }),
    markAllNotificationsRead: builder.mutation<{ ok: boolean; updatedCount: number }, void>({
      query: () => ({ url: '/notifications/read-all', method: 'PATCH' }),
      invalidatesTags: ['Notifications'],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          api.util.updateQueryData('getNotifications', undefined, (draft) => {
            draft.notifications.forEach((notification) => {
              notification.isRead = true;
            });
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
    }),
    getLoyalty: builder.query<{ points: number; tier: string; transactions: LoyaltyTransactionRecord[] }, void>({
      query: () => '/loyalty',
      providesTags: ['Loyalty'],
    }),
    getSupportTickets: builder.query<{ supportTickets: SupportTicketRecord[] }, void>({
      query: () => '/support-tickets',
      providesTags: ['SupportTickets'],
    }),
    createSupportTicket: builder.mutation<
      SupportTicketRecord,
      { subject: string; category: string; priority: string; message: string; bookingId?: number }
    >({
      query: (body) => ({ url: '/support-tickets', method: 'POST', body }),
      invalidatesTags: ['SupportTickets'],
    }),
    replySupportTicket: builder.mutation<
      Record<string, unknown>,
      { id: number; message: string; status?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/support-tickets/${id}/reply`, method: 'POST', body }),
      invalidatesTags: ['SupportTickets', 'Notifications'],
    }),
    getRefunds: builder.query<{ refunds: RefundRecord[] }, void>({
      query: () => '/refunds',
      providesTags: ['Refunds'],
    }),
    decideRefund: builder.mutation<
      Record<string, unknown>,
      { id: number; decision: 'APPROVED' | 'REJECTED'; reviewNotes?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/refunds/${id}/decision`, method: 'POST', body }),
      invalidatesTags: ['Refunds', 'Bookings', 'AdminOverview', 'Notifications'],
    }),
    getAgentOverview: builder.query<AgentOverviewData, void>({
      query: () => '/agent/overview',
      providesTags: ['AgentOverview'],
    }),
    createFlight: builder.mutation<Record<string, unknown>, Record<string, unknown>>({
      query: (body) => ({ url: '/operator/flights', method: 'POST', body }),
      invalidatesTags: ['Flights'],
    }),
    updateFlight: builder.mutation<Record<string, unknown>, { id: number; patch: Record<string, unknown> }>({
      query: ({ id, patch }) => ({ url: `/operator/flights/${id}`, method: 'PATCH', body: patch }),
      invalidatesTags: ['Flights', 'Notifications'],
    }),
    getManifest: builder.query<{ manifest: OperatorManifestRecord[] }, number>({
      query: (flightId) => `/operator/manifest/${flightId}`,
      providesTags: ['Manifest'],
    }),
    getAdminOverview: builder.query<AdminOverviewData, void>({
      query: () => '/admin/overview',
      providesTags: ['AdminOverview'],
    }),
    updateUserRole: builder.mutation<
      Record<string, unknown>,
      { id: number; role?: string; isActive?: boolean }
    >({
      query: ({ id, ...body }) => ({ url: `/admin/users/${id}/role`, method: 'PATCH', body }),
      invalidatesTags: ['AdminOverview'],
    }),
    updatePlatformSetting: builder.mutation<Record<string, unknown>, { key: string; value: string }>({
      query: (body) => ({ url: '/admin/settings', method: 'POST', body }),
      invalidatesTags: ['AdminOverview'],
    }),
    createAirline: builder.mutation<
      Record<string, unknown>,
      { code: string; name: string; country: string; alliance: string; logoColor: string }
    >({
      query: (body) => ({ url: '/admin/airlines', method: 'POST', body }),
      invalidatesTags: ['Airlines', 'AdminOverview'],
    }),
    createAirport: builder.mutation<
      Record<string, unknown>,
      {
        code: string;
        name: string;
        city: string;
        country: string;
        timezone: string;
        terminals: string;
        latitude: number;
        longitude: number;
      }
    >({
      query: (body) => ({ url: '/admin/airports', method: 'POST', body }),
      invalidatesTags: ['Airports', 'AdminOverview'],
    }),
  }),
});

export const {
  useGetFlightTicketsQuery,
  useGetAirportsQuery,
  useGetAirlinesQuery,
  useGetAircraftQuery,
  useGetCouponsQuery,
  useGetReviewsQuery,
  useSearchFlightsQuery,
  useGetAllFlightsQuery,
  useGetFlightSeatsQuery,
  useLockSeatsMutation,
  useGetBookingsQuery,
  useCreateBookingMutation,
  useCancelBookingMutation,
  useGetNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useGetLoyaltyQuery,
  useGetSupportTicketsQuery,
  useCreateSupportTicketMutation,
  useReplySupportTicketMutation,
  useGetRefundsQuery,
  useDecideRefundMutation,
  useGetAgentOverviewQuery,
  useCreateFlightMutation,
  useUpdateFlightMutation,
  useGetManifestQuery,
  useGetAdminOverviewQuery,
  useUpdateUserRoleMutation,
  useUpdatePlatformSettingMutation,
  useCreateAirlineMutation,
  useCreateAirportMutation,
} = api;
