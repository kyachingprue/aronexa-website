import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash'),
    name: text('name').notNull(),
    avatarUrl: text('avatar_url'),
    role: text('role').notNull().default('PASSENGER'), // PASSENGER | AGENT | OPERATOR | SUPPORT | ADMIN
    phone: text('phone'),
    dateOfBirth: text('date_of_birth'),
    gender: text('gender'),
    nationality: text('nationality'),
    address: text('address'),
    city: text('city'),
    country: text('country'),
    loyaltyPoints: integer('loyalty_points').notNull().default(0),
    loyaltyTier: text('loyalty_tier').notNull().default('Silver'),
    preferredCurrency: text('preferred_currency').notNull().default('USD'),
    preferredLanguage: text('preferred_language').notNull().default('en'),
    airlineCode: text('airline_code'),
    agentAgencyName: text('agent_agency_name'),
    commissionRate: numeric('commission_rate', { precision: 5, scale: 2 }).default('5.00'),
    favoriteDestinations: text('favorite_destinations').default('[]'),
    isActive: boolean('is_active').notNull().default(true),
    emailVerified: boolean('email_verified').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('users_role_idx').on(table.role)]
);

export const airlines = pgTable('airlines', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  country: text('country').notNull(),
  alliance: text('alliance').notNull().default('AeroNexa Alliance'),
  logoColor: text('logo_color').notNull().default('#0284C7'),
  rating: numeric('rating', { precision: 3, scale: 2 }).notNull().default('4.75'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const flightTickets = pgTable(
  'flight_tickets',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull(),
    data: jsonb('data').notNull(),
  },
  (table) => [uniqueIndex('flight_tickets_code_key').on(table.code)]
);

export const airports = pgTable('airports', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  city: text('city').notNull(),
  country: text('country').notNull(),
  timezone: text('timezone').notNull(),
  terminals: text('terminals').notNull().default('T1, T2'),
  latitude: numeric('latitude', { precision: 9, scale: 6 }).notNull(),
  longitude: numeric('longitude', { precision: 9, scale: 6 }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aircraft = pgTable('aircraft', {
  id: serial('id').primaryKey(),
  registration: text('registration').notNull().unique(),
  model: text('model').notNull(),
  airlineId: integer('airline_id')
    .references(() => airlines.id, { onDelete: 'cascade' })
    .notNull(),
  totalSeats: integer('total_seats').notNull(),
  firstClassSeats: integer('first_class_seats').notNull().default(8),
  businessSeats: integer('business_seats').notNull().default(24),
  premiumEconomySeats: integer('premium_economy_seats').notNull().default(24),
  economySeats: integer('economy_seats').notNull().default(120),
  seatMapConfig: text('seat_map_config').notNull(),
  status: text('status').notNull().default('ACTIVE'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const flights = pgTable(
  'flights',
  {
    id: serial('id').primaryKey(),
    flightNumber: text('flight_number').notNull().unique(),
    airlineId: integer('airline_id')
      .references(() => airlines.id, { onDelete: 'cascade' })
      .notNull(),
    aircraftId: integer('aircraft_id')
      .references(() => aircraft.id, { onDelete: 'cascade' })
      .notNull(),
    originAirportId: integer('origin_airport_id')
      .references(() => airports.id)
      .notNull(),
    destinationAirportId: integer('destination_airport_id')
      .references(() => airports.id)
      .notNull(),
    departureTime: timestamp('departure_time').notNull(),
    arrivalTime: timestamp('arrival_time').notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    stops: integer('stops').notNull().default(0),
    stopoverAirportCode: text('stopover_airport_code'),
    terminal: text('terminal').notNull().default('T1'),
    gate: text('gate').notNull().default('A12'),
    crewLead: text('crew_lead').notNull().default('Capt. Elena Vance'),
    status: text('status').notNull().default('SCHEDULED'),
    basePriceEconomy: numeric('base_price_economy', { precision: 10, scale: 2 }).notNull(),
    basePricePremium: numeric('base_price_premium', { precision: 10, scale: 2 }).notNull(),
    basePriceBusiness: numeric('base_price_business', { precision: 10, scale: 2 }).notNull(),
    basePriceFirst: numeric('base_price_first', { precision: 10, scale: 2 }).notNull(),
    availableSeats: integer('available_seats').notNull().default(176),
    isFeatured: boolean('is_featured').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('flights_route_idx').on(table.originAirportId, table.destinationAirportId, table.departureTime),
  ]
);

export const seatLocks = pgTable(
  'seat_locks',
  {
    id: serial('id').primaryKey(),
    flightId: integer('flight_id')
      .references(() => flights.id, { onDelete: 'cascade' })
      .notNull(),
    seatNumber: text('seat_number').notNull(),
    cabinClass: text('cabin_class').notNull(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    sessionId: text('session_id').notNull(),
    price: numeric('price', { precision: 10, scale: 2 }).notNull().default('0.00'),
    status: text('status').notNull().default('LOCKED'), // LOCKED | RESERVED | RELEASED
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('seat_locks_flight_seat_idx').on(table.flightId, table.seatNumber),
    index('seat_locks_expires_idx').on(table.expiresAt),
  ]
);

export const bookings = pgTable(
  'bookings',
  {
    id: serial('id').primaryKey(),
    pnr: text('pnr').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    agentId: integer('agent_id').references(() => users.id, { onDelete: 'set null' }),
    outboundFlightId: integer('outbound_flight_id')
      .references(() => flights.id)
      .notNull(),
    returnFlightId: integer('return_flight_id').references(() => flights.id),
    cabinClass: text('cabin_class').notNull().default('ECONOMY'),
    tripType: text('trip_type').notNull().default('ONE_WAY'),
    status: text('status').notNull().default('CONFIRMED'), // PENDING | CONFIRMED | CANCELLED | REFUNDED | WAITLISTED
    paymentStatus: text('payment_status').notNull().default('PAID'), // PENDING | PAID | REFUNDED | FAILED
    subtotal: numeric('subtotal', { precision: 10, scale: 2 }).notNull(),
    taxes: numeric('taxes', { precision: 10, scale: 2 }).notNull(),
    baggageFee: numeric('baggage_fee', { precision: 10, scale: 2 }).notNull().default('0.00'),
    seatFee: numeric('seat_fee', { precision: 10, scale: 2 }).notNull().default('0.00'),
    insuranceFee: numeric('insurance_fee', { precision: 10, scale: 2 }).notNull().default('0.00'),
    discountAmount: numeric('discount_amount', { precision: 10, scale: 2 }).notNull().default('0.00'),
    totalAmount: numeric('total_amount', { precision: 10, scale: 2 }).notNull(),
    currency: text('currency').notNull().default('USD'),
    promoCode: text('promo_code'),
    travelInsurance: boolean('travel_insurance').notNull().default(false),
    loyaltyPointsEarned: integer('loyalty_points_earned').notNull().default(0),
    contactEmail: text('contact_email').notNull(),
    contactPhone: text('contact_phone'),
    expiresAt: timestamp('expires_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('bookings_user_idx').on(table.userId), index('bookings_agent_idx').on(table.agentId)]
);

export const bookingPassengers = pgTable('booking_passengers', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .references(() => bookings.id, { onDelete: 'cascade' })
    .notNull(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  passengerType: text('passenger_type').notNull().default('ADULT'),
  dateOfBirth: text('date_of_birth').notNull(),
  passportNumber: text('passport_number').notNull(),
  nationality: text('nationality').notNull().default('US'),
  outboundSeat: text('outbound_seat'),
  returnSeat: text('return_seat'),
  baggageAllowanceKg: integer('baggage_allowance_kg').notNull().default(23),
  extraBaggageKg: integer('extra_baggage_kg').notNull().default(0),
  mealPreference: text('meal_preference').notNull().default('Standard'),
  specialAssistance: text('special_assistance'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const tickets = pgTable('tickets', {
  id: serial('id').primaryKey(),
  ticketNumber: text('ticket_number').notNull().unique(),
  bookingId: integer('booking_id')
    .references(() => bookings.id, { onDelete: 'cascade' })
    .notNull(),
  passengerId: integer('passenger_id')
    .references(() => bookingPassengers.id, { onDelete: 'cascade' })
    .notNull(),
  flightId: integer('flight_id')
    .references(() => flights.id)
    .notNull(),
  seatNumber: text('seat_number').notNull(),
  cabinClass: text('cabin_class').notNull(),
  boardingGroup: text('boarding_group').notNull().default('Group 2'),
  gate: text('gate').notNull().default('A12'),
  qrPayload: text('qr_payload').notNull(),
  status: text('status').notNull().default('ISSUED'), // ISSUED | CHECKED_IN | BOARDED | CANCELLED
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .references(() => bookings.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  provider: text('provider').notNull().default('STRIPE'),
  providerIntentId: text('provider_intent_id').notNull().unique(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  currency: text('currency').notNull().default('USD'),
  status: text('status').notNull().default('SUCCEEDED'),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  metadataJson: text('metadata_json'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const refunds = pgTable('refunds', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .references(() => bookings.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  paymentId: integer('payment_id').references(() => payments.id, { onDelete: 'set null' }),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('PENDING'), // PENDING | APPROVED | REJECTED | PROCESSED
  reviewedById: integer('reviewed_by_id').references(() => users.id, { onDelete: 'set null' }),
  reviewNotes: text('review_notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const agentCommissions = pgTable('agent_commissions', {
  id: serial('id').primaryKey(),
  agentId: integer('agent_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  bookingId: integer('booking_id')
    .references(() => bookings.id, { onDelete: 'cascade' })
    .notNull(),
  bookingTotal: numeric('booking_total', { precision: 10, scale: 2 }).notNull(),
  commissionRate: numeric('commission_rate', { precision: 5, scale: 2 }).notNull(),
  commissionAmount: numeric('commission_amount', { precision: 10, scale: 2 }).notNull(),
  status: text('status').notNull().default('EARNED'), // EARNED | PAID | CANCELLED
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description').notNull(),
  discountType: text('discount_type').notNull().default('PERCENTAGE'), // PERCENTAGE | FIXED
  discountValue: numeric('discount_value', { precision: 10, scale: 2 }).notNull(),
  minSpend: numeric('min_spend', { precision: 10, scale: 2 }).notNull().default('0.00'),
  maxUses: integer('max_uses').notNull().default(500),
  usedCount: integer('used_count').notNull().default(0),
  expiresAt: timestamp('expires_at').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const loyaltyTransactions = pgTable('loyalty_transactions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  bookingId: integer('booking_id').references(() => bookings.id, { onDelete: 'set null' }),
  points: integer('points').notNull(),
  type: text('type').notNull().default('EARNED'),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const supportTickets = pgTable('support_tickets', {
  id: serial('id').primaryKey(),
  ticketCode: text('ticket_code').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  assignedToId: integer('assigned_to_id').references(() => users.id, { onDelete: 'set null' }),
  bookingId: integer('booking_id').references(() => bookings.id, { onDelete: 'set null' }),
  subject: text('subject').notNull(),
  category: text('category').notNull().default('BOOKING'),
  priority: text('priority').notNull().default('MEDIUM'),
  status: text('status').notNull().default('OPEN'),
  messagesJson: text('messages_json').notNull().default('[]'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    type: text('type').notNull().default('SYSTEM'),
    isRead: boolean('is_read').notNull().default(false),
    link: text('link'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('notifications_user_idx').on(table.userId)]
);

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  airlineId: integer('airline_id')
    .references(() => airlines.id, { onDelete: 'cascade' })
    .notNull(),
  flightNumber: text('flight_number').notNull(),
  rating: integer('rating').notNull(),
  title: text('title').notNull(),
  comment: text('comment').notNull(),
  verifiedBooking: boolean('verified_booking').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorId: integer('actor_id').references(() => users.id, { onDelete: 'set null' }),
  actorEmail: text('actor_email').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id'),
  details: text('details').notNull(),
  ipAddress: text('ip_address'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const waitlistEntries = pgTable('waitlist_entries', {
  id: serial('id').primaryKey(),
  flightId: integer('flight_id')
    .references(() => flights.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  cabinClass: text('cabin_class').notNull().default('ECONOMY'),
  passengerCount: integer('passenger_count').notNull().default(1),
  status: text('status').notNull().default('WAITING'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const platformSettings = pgTable('platform_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const newsletterSubscriptions = pgTable(
  'newsletter_subscriptions',
  {
    id: serial('id').primaryKey(),
    email: text('email').notNull().unique(),
    status: text('status').notNull().default('ACTIVE'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('newsletter_subscriptions_status_idx').on(table.status)]
);

export const contactInquiries = pgTable(
  'contact_inquiries',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    message: text('message').notNull(),
    status: text('status').notNull().default('OPEN'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('contact_inquiries_status_created_idx').on(table.status, table.createdAt)]
);

export const usersRelations = relations(users, ({ many }) => ({
  bookings: many(bookings),
  notifications: many(notifications),
  supportTickets: many(supportTickets),
  loyaltyTransactions: many(loyaltyTransactions),
}));

export const flightsRelations = relations(flights, ({ one }) => ({
  airline: one(airlines, { fields: [flights.airlineId], references: [airlines.id] }),
  aircraft: one(aircraft, { fields: [flights.aircraftId], references: [aircraft.id] }),
  originAirport: one(airports, { fields: [flights.originAirportId], references: [airports.id] }),
  destinationAirport: one(airports, {
    fields: [flights.destinationAirportId],
    references: [airports.id],
  }),
}));

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  user: one(users, { fields: [bookings.userId], references: [users.id] }),
  outboundFlight: one(flights, { fields: [bookings.outboundFlightId], references: [flights.id] }),
  returnFlight: one(flights, { fields: [bookings.returnFlightId], references: [flights.id] }),
  passengers: many(bookingPassengers),
  tickets: many(tickets),
  payments: many(payments),
}));
