import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  agentCommissions,
  aircraft,
  airlines,
  airports,
  auditLogs,
  bookingPassengers,
  bookings,
  coupons,
  flights,
  loyaltyTransactions,
  notifications,
  payments,
  platformSettings,
  refunds,
  reviews,
  seatLocks,
  supportTickets,
  tickets,
  users,
} from './schema.ts';
let seedPromise: Promise<void> | null = null;
let isSeeded = false;

export async function ensureSeeded(): Promise<void> {
  if (isSeeded) return;
  if (seedPromise) return seedPromise;

  seedPromise = runSeed().catch((err: unknown) => {
    seedPromise = null;
    console.error('Seed failed:', err);
    throw err;
  });
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existingAirports = await db.select({ value: count() }).from(airports);
  if ((existingAirports[0]?.value ?? 0) > 0) {
    isSeeded = true;
    return;
  }

  // 1. Seed 5 Role Demo Users
  const insertedUsers = await db
    .insert(users)
    .values([
      {
        uid: 'demo-passenger-001',
        email: 'passenger@aeronexa.io',
        passwordHash: null,
        name: 'Sarah Chen',
        role: 'PASSENGER',
        phone: '+65 9123 4820',
        loyaltyPoints: 18450,
        loyaltyTier: 'Gold',
        preferredCurrency: 'USD',
        preferredLanguage: 'en',
        favoriteDestinations: JSON.stringify(['HND', 'CDG', 'ZRH']),
      },
      {
        uid: 'demo-agent-001',
        email: 'agent@aeronexa.io',
        passwordHash: null,
        name: 'Marcus Vance',
        role: 'AGENT',
        phone: '+1 415 890 2210',
        loyaltyPoints: 4200,
        loyaltyTier: 'Silver',
        agentAgencyName: 'Horizon Corporate Travel',
        commissionRate: '6.50',
      },
      {
        uid: 'demo-operator-001',
        email: 'operator@aeronexa.io',
        passwordHash: null,
        name: 'Capt. Elena Rostova',
        role: 'OPERATOR',
        phone: '+41 44 580 1900',
        airlineCode: 'AN',
      },
      {
        uid: 'demo-support-001',
        email: 'support@aeronexa.io',
        passwordHash: null,
        name: 'Priya Nair',
        role: 'SUPPORT',
        phone: '+44 20 7946 0812',
      },
      {
        uid: 'demo-admin-001',
        email: 'admin@aeronexa.io',
        passwordHash: null,
        name: 'David Mercer',
        role: 'ADMIN',
        phone: '+1 212 555 0194',
      },
    ])
    .onConflictDoNothing()
    .returning();

  const passengerUser = insertedUsers.find((u) => u.role === 'PASSENGER') ?? (await db.select().from(users).limit(1))[0];
  const agentUser = insertedUsers.find((u) => u.role === 'AGENT') ?? passengerUser;
  const adminUser = insertedUsers.find((u) => u.role === 'ADMIN') ?? passengerUser;
  const supportUser = insertedUsers.find((u) => u.role === 'SUPPORT') ?? passengerUser;

  // 2. Seed Airlines
  const insertedAirlines = await db
    .insert(airlines)
    .values([
      { code: 'AN', name: 'AeroNexa Airways', country: 'Singapore', alliance: 'AeroNexa Alliance', logoColor: '#0284C7', rating: '4.90' },
      { code: 'SQ', name: 'Singapore Airlines', country: 'Singapore', alliance: 'Star Alliance', logoColor: '#1E3A8A', rating: '4.92' },
      { code: 'NH', name: 'ANA All Nippon', country: 'Japan', alliance: 'Star Alliance', logoColor: '#0369A1', rating: '4.85' },
      { code: 'LX', name: 'Swiss International', country: 'Switzerland', alliance: 'Star Alliance', logoColor: '#B91C1C', rating: '4.78' },
      { code: 'AF', name: 'Air France', country: 'France', alliance: 'SkyTeam', logoColor: '#1D4ED8', rating: '4.70' },
      { code: 'BA', name: 'British Airways', country: 'United Kingdom', alliance: 'oneworld', logoColor: '#0F172A', rating: '4.68' },
    ])
    .onConflictDoNothing()
    .returning();

  // 3. Seed Airports
  const insertedAirports = await db
    .insert(airports)
    .values([
      { code: 'SIN', name: 'Singapore Changi Airport', city: 'Singapore', country: 'Singapore', timezone: 'Asia/Singapore', terminals: 'T1, T2, T3, T4', latitude: '1.364420', longitude: '103.991531' },
      { code: 'HND', name: 'Tokyo Haneda Airport', city: 'Tokyo', country: 'Japan', timezone: 'Asia/Tokyo', terminals: 'T1, T2, T3', latitude: '35.549393', longitude: '139.779839' },
      { code: 'CDG', name: 'Paris Charles de Gaulle', city: 'Paris', country: 'France', timezone: 'Europe/Paris', terminals: 'T1, T2A-2G, T3', latitude: '49.009691', longitude: '2.547925' },
      { code: 'ZRH', name: 'Zurich Airport', city: 'Zurich', country: 'Switzerland', timezone: 'Europe/Zurich', terminals: 'T1, T2', latitude: '47.458219', longitude: '8.555476' },
      { code: 'LHR', name: 'London Heathrow Airport', city: 'London', country: 'United Kingdom', timezone: 'Europe/London', terminals: 'T2, T3, T4, T5', latitude: '51.470022', longitude: '-0.454295' },
      { code: 'JFK', name: 'John F. Kennedy International', city: 'New York', country: 'United States', timezone: 'America/New_York', terminals: 'T1, T4, T5, T7, T8', latitude: '40.641311', longitude: '-73.778139' },
      { code: 'DXB', name: 'Dubai International Airport', city: 'Dubai', country: 'UAE', timezone: 'Asia/Dubai', terminals: 'T1, T2, T3', latitude: '25.253175', longitude: '55.365673' },
      { code: 'SYD', name: 'Sydney Kingsford Smith', city: 'Sydney', country: 'Australia', timezone: 'Australia/Sydney', terminals: 'T1, T2, T3', latitude: '-33.939923', longitude: '151.175276' },
      { code: 'SFO', name: 'San Francisco International', city: 'San Francisco', country: 'United States', timezone: 'America/Los_Angeles', terminals: 'T1, T2, T3, Intl', latitude: '37.621313', longitude: '-122.378955' },
      { code: 'FRA', name: 'Frankfurt am Main Airport', city: 'Frankfurt', country: 'Germany', timezone: 'Europe/Berlin', terminals: 'T1, T2', latitude: '50.037933', longitude: '8.562152' },
    ])
    .onConflictDoNothing()
    .returning();

  const airlineByCode = new Map(insertedAirlines.map((a) => [a.code, a]));
  const airportByCode = new Map(insertedAirports.map((a) => [a.code, a]));

  const seatMapTemplate = JSON.stringify({
    firstRows: [1, 2],
    businessRows: [3, 4, 5, 6],
    premiumRows: [7, 8, 9, 10],
    economyRows: [11, 22],
  });

  // 4. Seed Aircraft
  const insertedAircraft = await db
    .insert(aircraft)
    .values([
      { registration: '9V-ANA', model: 'Airbus A350-900', airlineId: airlineByCode.get('AN')!.id, totalSeats: 124, firstClassSeats: 8, businessSeats: 16, premiumEconomySeats: 28, economySeats: 72, seatMapConfig: seatMapTemplate, status: 'ACTIVE' },
      { registration: '9V-ANB', model: 'Boeing 787-9 Dreamliner', airlineId: airlineByCode.get('AN')!.id, totalSeats: 124, firstClassSeats: 8, businessSeats: 16, premiumEconomySeats: 28, economySeats: 72, seatMapConfig: seatMapTemplate, status: 'ACTIVE' },
      { registration: '9V-SQA', model: 'Airbus A380-800', airlineId: airlineByCode.get('SQ')!.id, totalSeats: 124, firstClassSeats: 8, businessSeats: 16, premiumEconomySeats: 28, economySeats: 72, seatMapConfig: seatMapTemplate, status: 'ACTIVE' },
      { registration: 'JA-890A', model: 'Boeing 777-300ER', airlineId: airlineByCode.get('NH')!.id, totalSeats: 124, firstClassSeats: 8, businessSeats: 16, premiumEconomySeats: 28, economySeats: 72, seatMapConfig: seatMapTemplate, status: 'ACTIVE' },
      { registration: 'HB-JNA', model: 'Boeing 777-300ER', airlineId: airlineByCode.get('LX')!.id, totalSeats: 124, firstClassSeats: 8, businessSeats: 16, premiumEconomySeats: 28, economySeats: 72, seatMapConfig: seatMapTemplate, status: 'ACTIVE' },
      { registration: 'F-HTYA', model: 'Airbus A350-900', airlineId: airlineByCode.get('AF')!.id, totalSeats: 124, firstClassSeats: 8, businessSeats: 16, premiumEconomySeats: 28, economySeats: 72, seatMapConfig: seatMapTemplate, status: 'ACTIVE' },
    ])
    .onConflictDoNothing()
    .returning();

  // 5. Seed Flights across upcoming days
  const now = new Date();
  const makeDate = (daysAhead: number, hour: number, minute = 0) => {
    const d = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
    d.setUTCHours(hour, minute, 0, 0);
    return d;
  };

  const flightDefinitions = [
    { num: 'AN 801', airline: 'AN', planeIdx: 0, from: 'SIN', to: 'HND', days: 2, depH: 8, dur: 410, stops: 0, stopCode: null, term: 'T3', gate: 'A14', crew: 'Capt. Elena Rostova', status: 'SCHEDULED', eco: '480.00', prem: '890.00', bus: '2150.00', first: '4200.00', featured: true },
    { num: 'SQ 634', airline: 'SQ', planeIdx: 2, from: 'SIN', to: 'HND', days: 2, depH: 14, dur: 415, stops: 0, stopCode: null, term: 'T3', gate: 'B08', crew: 'Capt. Kenneth Tan', status: 'SCHEDULED', eco: '540.00', prem: '960.00', bus: '2450.00', first: '4600.00', featured: true },
    { num: 'NH 842', airline: 'NH', planeIdx: 3, from: 'SIN', to: 'HND', days: 3, depH: 11, dur: 425, stops: 0, stopCode: null, term: 'T2', gate: 'E05', crew: 'Capt. Kenji Sato', status: 'SCHEDULED', eco: '515.00', prem: '920.00', bus: '2290.00', first: '4350.00', featured: false },
    { num: 'AN 802', airline: 'AN', planeIdx: 0, from: 'HND', to: 'SIN', days: 7, depH: 10, dur: 430, stops: 0, stopCode: null, term: 'T3', gate: '112', crew: 'Capt. Elena Rostova', status: 'SCHEDULED', eco: '495.00', prem: '905.00', bus: '2190.00', first: '4250.00', featured: false },
    { num: 'AN 305', airline: 'AN', planeIdx: 1, from: 'SIN', to: 'CDG', days: 3, depH: 23, dur: 790, stops: 0, stopCode: null, term: 'T3', gate: 'A19', crew: 'Capt. Lucas Moreau', status: 'SCHEDULED', eco: '780.00', prem: '1390.00', bus: '3450.00', first: '6200.00', featured: true },
    { num: 'AF 257', airline: 'AF', planeIdx: 5, from: 'SIN', to: 'CDG', days: 3, depH: 22, dur: 810, stops: 0, stopCode: null, term: 'T1', gate: 'C22', crew: 'Capt. Claire Laurent', status: 'SCHEDULED', eco: '820.00', prem: '1450.00', bus: '3620.00', first: '6450.00', featured: false },
    { num: 'AN 306', airline: 'AN', planeIdx: 1, from: 'CDG', to: 'SIN', days: 10, depH: 11, dur: 765, stops: 0, stopCode: null, term: 'T2E', gate: 'K41', crew: 'Capt. Lucas Moreau', status: 'SCHEDULED', eco: '795.00', prem: '1410.00', bus: '3490.00', first: '6250.00', featured: false },
    { num: 'LX 177', airline: 'LX', planeIdx: 4, from: 'SIN', to: 'ZRH', days: 4, depH: 23, dur: 775, stops: 0, stopCode: null, term: 'T2', gate: 'F34', crew: 'Capt. Lukas Weber', status: 'SCHEDULED', eco: '760.00', prem: '1320.00', bus: '3380.00', first: '5980.00', featured: true },
    { num: 'AN 412', airline: 'AN', planeIdx: 0, from: 'ZRH', to: 'JFK', days: 5, depH: 9, dur: 530, stops: 0, stopCode: null, term: 'T1', gate: 'E18', crew: 'Capt. Daniel Hoffman', status: 'BOARDING', eco: '620.00', prem: '1140.00', bus: '2890.00', first: '5400.00', featured: true },
    { num: 'BA 117', airline: 'BA', planeIdx: 4, from: 'LHR', to: 'JFK', days: 2, depH: 8, dur: 465, stops: 0, stopCode: null, term: 'T5', gate: 'B36', crew: 'Capt. Arthur Pendelton', status: 'SCHEDULED', eco: '590.00', prem: '1080.00', bus: '2750.00', first: '5100.00', featured: true },
    { num: 'AN 101', airline: 'AN', planeIdx: 1, from: 'JFK', to: 'LHR', days: 4, depH: 19, dur: 425, stops: 0, stopCode: null, term: 'T4', gate: 'B24', crew: 'Capt. Marcus Reid', status: 'SCHEDULED', eco: '575.00', prem: '1050.00', bus: '2690.00', first: '4950.00', featured: false },
    { num: 'AN 518', airline: 'AN', planeIdx: 0, from: 'SIN', to: 'SYD', days: 2, depH: 9, dur: 465, stops: 0, stopCode: null, term: 'T3', gate: 'A04', crew: 'Capt. Olivia Hayes', status: 'SCHEDULED', eco: '440.00', prem: '810.00', bus: '1980.00', first: '3850.00', featured: true },
    { num: 'SQ 221', airline: 'SQ', planeIdx: 2, from: 'SIN', to: 'SYD', days: 3, depH: 20, dur: 460, stops: 0, stopCode: null, term: 'T3', gate: 'B12', crew: 'Capt. Wei Ming', status: 'DELAYED', eco: '475.00', prem: '860.00', bus: '2150.00', first: '4100.00', featured: false },
    { num: 'AN 704', airline: 'AN', planeIdx: 1, from: 'SFO', to: 'HND', days: 5, depH: 12, dur: 660, stops: 0, stopCode: null, term: 'Intl', gate: 'G94', crew: 'Capt. Hannah Park', status: 'SCHEDULED', eco: '690.00', prem: '1260.00', bus: '3150.00', first: '5800.00', featured: true },
    { num: 'AN 909', airline: 'AN', planeIdx: 0, from: 'DXB', to: 'LHR', days: 1, depH: 7, dur: 455, stops: 0, stopCode: null, term: 'T3', gate: 'C11', crew: 'Capt. Tariq Al-Mansoor', status: 'IN_AIR', eco: '520.00', prem: '960.00', bus: '2390.00', first: '4450.00', featured: false },
    { num: 'AN 615', airline: 'AN', planeIdx: 1, from: 'SIN', to: 'JFK', days: 4, depH: 15, dur: 1120, stops: 1, stopoverCode: 'FRA', term: 'T3', gate: 'A22', crew: 'Capt. Elena Rostova', status: 'SCHEDULED', eco: '890.00', prem: '1580.00', bus: '3980.00', first: '7200.00', featured: false },
    { num: 'LX 161', airline: 'LX', planeIdx: 4, from: 'HND', to: 'ZRH', days: 6, depH: 10, dur: 825, stops: 0, stopCode: null, term: 'T3', gate: '108', crew: 'Capt. Lukas Weber', status: 'SCHEDULED', eco: '840.00', prem: '1490.00', bus: '3650.00', first: '6600.00', featured: false },
    { num: 'AF 168', airline: 'AF', planeIdx: 5, from: 'CDG', to: 'JFK', days: 3, depH: 13, dur: 495, stops: 0, stopCode: null, term: 'T2E', gate: 'M29', crew: 'Capt. Claire Laurent', status: 'SCHEDULED', eco: '560.00', prem: '1020.00', bus: '2590.00', first: '4850.00', featured: false },
  ];

  const insertedFlights = await db
    .insert(flights)
    .values(
      flightDefinitions.map((f) => {
        const dep = makeDate(f.days, f.depH);
        const arr = new Date(dep.getTime() + f.dur * 60 * 1000);
        return {
          flightNumber: f.num,
          airlineId: airlineByCode.get(f.airline)!.id,
          aircraftId: insertedAircraft[f.planeIdx].id,
          originAirportId: airportByCode.get(f.from)!.id,
          destinationAirportId: airportByCode.get(f.to)!.id,
          departureTime: dep,
          arrivalTime: arr,
          durationMinutes: f.dur,
          stops: f.stops,
          stopoverAirportCode: f.stopoverCode ?? f.stopCode ?? null,
          terminal: f.term,
          gate: f.gate,
          crewLead: f.crew,
          status: f.status,
          basePriceEconomy: f.eco,
          basePricePremium: f.prem,
          basePriceBusiness: f.bus,
          basePriceFirst: f.first,
          availableSeats: 118,
          isFeatured: f.featured,
        };
      })
    )
    .onConflictDoNothing()
    .returning();

  // 6. Seed Promo Coupons
  await db
    .insert(coupons)
    .values([
      {
        code: 'AERO15',
        description: '15% off base airfare on AeroNexa international routes',
        discountType: 'PERCENTAGE',
        discountValue: '15.00',
        minSpend: '250.00',
        maxUses: 1000,
        usedCount: 42,
        expiresAt: makeDate(180, 23),
        isActive: true,
      },
      {
        code: 'SKYLOUNGE',
        description: '$75 instant credit on bookings over $400',
        discountType: 'FIXED',
        discountValue: '75.00',
        minSpend: '400.00',
        maxUses: 500,
        usedCount: 19,
        expiresAt: makeDate(120, 23),
        isActive: true,
      },
      {
        code: 'FIRSTCLASS10',
        description: '10% off Business & First Class suites',
        discountType: 'PERCENTAGE',
        discountValue: '10.00',
        minSpend: '1500.00',
        maxUses: 250,
        usedCount: 8,
        expiresAt: makeDate(90, 23),
        isActive: true,
      },
    ])
    .onConflictDoNothing();

  // 7. Seed Realistic Bookings, Passengers, Tickets, Seat Locks, Payments, Refunds, Commissions
  const f1 = insertedFlights[0];
  const f2 = insertedFlights[4];
  const f3 = insertedFlights[8];

  if (f1 && f2 && f3 && passengerUser) {
    const [b1] = await db
      .insert(bookings)
      .values({
        pnr: 'AX8K4M',
        userId: passengerUser.id,
        outboundFlightId: f1.id,
        cabinClass: 'BUSINESS',
        tripType: 'ONE_WAY',
        status: 'CONFIRMED',
        paymentStatus: 'PAID',
        subtotal: '2150.00',
        taxes: '286.00',
        baggageFee: '0.00',
        seatFee: '75.00',
        insuranceFee: '29.00',
        discountAmount: '0.00',
        totalAmount: '2540.00',
        currency: 'USD',
        travelInsurance: true,
        loyaltyPointsEarned: 3810,
        contactEmail: passengerUser.email,
        contactPhone: '+65 9123 4820',
      })
      .returning();

    const [p1] = await db
      .insert(bookingPassengers)
      .values({
        bookingId: b1.id,
        firstName: 'Sarah',
        lastName: 'Chen',
        passengerType: 'ADULT',
        dateOfBirth: '1991-06-14',
        passportNumber: 'K8492014S',
        nationality: 'SG',
        outboundSeat: '4A',
        baggageAllowanceKg: 40,
        extraBaggageKg: 0,
        mealPreference: 'Asian Vegetarian',
      })
      .returning();

    await db.insert(tickets).values({
      ticketNumber: '176-8492019482',
      bookingId: b1.id,
      passengerId: p1.id,
      flightId: f1.id,
      seatNumber: '4A',
      cabinClass: 'BUSINESS',
      boardingGroup: 'Priority Group 1',
      gate: f1.gate,
      qrPayload: JSON.stringify({ pnr: 'AX8K4M', ticket: '176-8492019482', flight: f1.flightNumber, seat: '4A' }),
      status: 'ISSUED',
    });

    await db.insert(seatLocks).values([
      {
        flightId: f1.id,
        seatNumber: '4A',
        cabinClass: 'BUSINESS',
        userId: passengerUser.id,
        sessionId: 'seed-ax8k4m',
        price: '75.00',
        status: 'RESERVED',
        expiresAt: makeDate(30, 0),
      },
      {
        flightId: f1.id,
        seatNumber: '12A',
        cabinClass: 'ECONOMY',
        userId: passengerUser.id,
        sessionId: 'seed-occupied-1',
        price: '18.00',
        status: 'RESERVED',
        expiresAt: makeDate(30, 0),
      },
      {
        flightId: f1.id,
        seatNumber: '12B',
        cabinClass: 'ECONOMY',
        userId: passengerUser.id,
        sessionId: 'seed-occupied-2',
        price: '0.00',
        status: 'RESERVED',
        expiresAt: makeDate(30, 0),
      },
    ]).onConflictDoNothing();

    const [pay1] = await db
      .insert(payments)
      .values({
        bookingId: b1.id,
        userId: passengerUser.id,
        provider: 'STRIPE',
        providerIntentId: 'pi_seed_ax8k4m_001',
        amount: '2540.00',
        currency: 'USD',
        status: 'SUCCEEDED',
        idempotencyKey: 'idem_seed_ax8k4m_001',
      })
      .returning();

    // Second booking (via Travel Agent)
    const [b2] = await db
      .insert(bookings)
      .values({
        pnr: 'NX3P9R',
        userId: passengerUser.id,
        agentId: agentUser.id,
        outboundFlightId: f2.id,
        cabinClass: 'PREMIUM_ECONOMY',
        tripType: 'ONE_WAY',
        status: 'CONFIRMED',
        paymentStatus: 'PAID',
        subtotal: '1390.00',
        taxes: '194.80',
        baggageFee: '35.00',
        seatFee: '40.00',
        insuranceFee: '0.00',
        discountAmount: '0.00',
        totalAmount: '1659.80',
        currency: 'USD',
        travelInsurance: false,
        loyaltyPointsEarned: 2490,
        contactEmail: 'claire.dupont@horizoncorp.com',
        contactPhone: '+1 415 555 0144',
      })
      .returning();

    const [p2] = await db
      .insert(bookingPassengers)
      .values({
        bookingId: b2.id,
        firstName: 'Claire',
        lastName: 'Dupont',
        passengerType: 'ADULT',
        dateOfBirth: '1988-03-22',
        passportNumber: 'FR9930184',
        nationality: 'FR',
        outboundSeat: '8A',
        baggageAllowanceKg: 30,
        extraBaggageKg: 10,
        mealPreference: 'Standard',
      })
      .returning();

    await db.insert(tickets).values({
      ticketNumber: '176-5501928374',
      bookingId: b2.id,
      passengerId: p2.id,
      flightId: f2.id,
      seatNumber: '8A',
      cabinClass: 'PREMIUM_ECONOMY',
      boardingGroup: 'Group 2',
      gate: f2.gate,
      qrPayload: JSON.stringify({ pnr: 'NX3P9R', ticket: '176-5501928374', flight: f2.flightNumber, seat: '8A' }),
      status: 'CHECKED_IN',
    });

    await db.insert(seatLocks).values({
      flightId: f2.id,
      seatNumber: '8A',
      cabinClass: 'PREMIUM_ECONOMY',
      userId: agentUser.id,
      sessionId: 'seed-nx3p9r',
      price: '40.00',
      status: 'RESERVED',
      expiresAt: makeDate(30, 0),
    }).onConflictDoNothing();

    const [pay2] = await db
      .insert(payments)
      .values({
        bookingId: b2.id,
        userId: agentUser.id,
        provider: 'STRIPE',
        providerIntentId: 'pi_seed_nx3p9r_002',
        amount: '1659.80',
        currency: 'USD',
        status: 'SUCCEEDED',
        idempotencyKey: 'idem_seed_nx3p9r_002',
      })
      .returning();

    await db.insert(agentCommissions).values({
      agentId: agentUser.id,
      bookingId: b2.id,
      bookingTotal: '1659.80',
      commissionRate: '6.50',
      commissionAmount: '107.89',
      status: 'EARNED',
    });

    // Third booking with pending refund request
    const [b3] = await db
      .insert(bookings)
      .values({
        pnr: 'ZR7T2W',
        userId: passengerUser.id,
        outboundFlightId: f3.id,
        cabinClass: 'ECONOMY',
        tripType: 'ONE_WAY',
        status: 'CANCELLED',
        paymentStatus: 'PAID',
        subtotal: '620.00',
        taxes: '102.40',
        baggageFee: '0.00',
        seatFee: '18.00',
        insuranceFee: '0.00',
        discountAmount: '0.00',
        totalAmount: '740.40',
        currency: 'USD',
        travelInsurance: false,
        loyaltyPointsEarned: 0,
        contactEmail: passengerUser.email,
      })
      .returning();

    const [pay3] = await db
      .insert(payments)
      .values({
        bookingId: b3.id,
        userId: passengerUser.id,
        provider: 'STRIPE',
        providerIntentId: 'pi_seed_zr7t2w_003',
        amount: '740.40',
        currency: 'USD',
        status: 'SUCCEEDED',
        idempotencyKey: 'idem_seed_zr7t2w_003',
      })
      .returning();

    await db.insert(refunds).values({
      bookingId: b3.id,
      userId: passengerUser.id,
      paymentId: pay3.id,
      amount: '740.40',
      reason: 'Schedule conflict — cancelled 96 hours prior to departure',
      status: 'PENDING',
    });

    await db.insert(loyaltyTransactions).values([
      {
        userId: passengerUser.id,
        bookingId: b1.id,
        points: 3810,
        type: 'EARNED',
        description: `Flight AN 801 SIN → HND (PNR AX8K4M)`,
      },
      {
        userId: passengerUser.id,
        points: 14640,
        type: 'BONUS',
        description: 'AeroNexa Gold Member Annual Tier Carryover',
      },
    ]);

    await db.insert(supportTickets).values([
      {
        ticketCode: 'SUP-1042',
        userId: passengerUser.id,
        assignedToId: supportUser.id,
        bookingId: b3.id,
        subject: 'Refund status inquiry for PNR ZR7T2W',
        category: 'REFUND',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        messagesJson: JSON.stringify([
          {
            senderName: 'Sarah Chen',
            senderRole: 'PASSENGER',
            text: 'I cancelled my Zurich to New York booking 4 days ahead of departure. Could you confirm when the refund will settle?',
            timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
          },
          {
            senderName: 'Priya Nair',
            senderRole: 'SUPPORT',
            text: 'Your cancellation qualifies for a 100% policy refund of $740.40 and is queued for final finance sign-off.',
            timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
          },
        ]),
      },
      {
        ticketCode: 'SUP-1043',
        userId: passengerUser.id,
        bookingId: b1.id,
        subject: 'Request special dietary meal confirmation on AN 801',
        category: 'BOOKING',
        priority: 'LOW',
        status: 'OPEN',
        messagesJson: JSON.stringify([
          {
            senderName: 'Sarah Chen',
            senderRole: 'PASSENGER',
            text: 'Checking that Asian Vegetarian meal is confirmed for seat 4A.',
            timestamp: new Date(Date.now() - 3600000 * 1).toISOString(),
          },
        ]),
      },
    ]);

    await db.insert(notifications).values([
      {
        userId: passengerUser.id,
        title: 'Gate Assigned for AN 801',
        message: 'Your flight SIN → HND is scheduled to depart from Terminal 3, Gate A14.',
        type: 'FLIGHT_ALERT',
        isRead: false,
        link: '/dashboard/passenger',
      },
      {
        userId: passengerUser.id,
        title: 'Booking Confirmed · AX8K4M',
        message: 'Business Class e-ticket 176-8492019482 has been issued for Sarah Chen.',
        type: 'BOOKING',
        isRead: true,
        link: '/dashboard/passenger',
      },
    ]);

    await db.insert(reviews).values([
      {
        userId: passengerUser.id,
        airlineId: airlineByCode.get('AN')!.id,
        flightNumber: 'AN 801',
        rating: 5,
        title: 'Seamless lie-flat Business suite to Tokyo',
        comment: 'Biometric check-in at Changi T3 took two minutes and the A350 cabin remained whisper-quiet through the night.',
        verifiedBooking: true,
      },
      {
        userId: passengerUser.id,
        airlineId: airlineByCode.get('SQ')!.id,
        flightNumber: 'SQ 634',
        rating: 5,
        title: 'Punctual departure and attentive cabin service',
        comment: 'Consistent crew hospitality and crisp onboard dining service across the 7-hour sector.',
        verifiedBooking: true,
      },
    ]);

    await db.insert(auditLogs).values([
      {
        actorId: adminUser.id,
        actorEmail: adminUser.email,
        actorRole: 'ADMIN',
        action: 'PLATFORM_INITIALIZED',
        resourceType: 'SYSTEM',
        resourceId: 'seed-v1',
        details: 'Initialized AeroNexa PostgreSQL flight inventory, airlines, airports, and RBAC roles.',
      },
      {
        actorId: agentUser.id,
        actorEmail: agentUser.email,
        actorRole: 'AGENT',
        action: 'BOOKING_CREATED',
        resourceType: 'BOOKING',
        resourceId: 'NX3P9R',
        details: 'Corporate agency booking created for Claire Dupont on AN 305 (SIN → CDG).',
      },
    ]);

    await db.insert(platformSettings).values([
      { key: 'defaultCurrency', value: 'USD' },
      { key: 'seatLockTtlMinutes', value: '10' },
      { key: 'defaultAgentCommissionPercent', value: '6.5' },
      { key: 'taxRatePercent', value: '12' },
      { key: 'maintenanceMode', value: 'false' },
    ]).onConflictDoNothing();
  }

  isSeeded = true;
}
