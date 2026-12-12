CREATE TABLE IF NOT EXISTS "airlines" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "alliance" TEXT NOT NULL DEFAULT 'AeroNexa Alliance',
    "logo_color" TEXT NOT NULL DEFAULT '#0284C7',
    "rating" DECIMAL(3,2) NOT NULL DEFAULT 4.75,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "airlines_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "airlines_code_key" ON "airlines"("code");

CREATE TABLE IF NOT EXISTS "airports" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "timezone" TEXT NOT NULL,
    "terminals" TEXT NOT NULL DEFAULT 'T1, T2',
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "airports_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "airports_code_key" ON "airports"("code");

CREATE TABLE IF NOT EXISTS "aircraft" (
    "id" SERIAL NOT NULL,
    "registration" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "airline_id" INTEGER NOT NULL,
    "total_seats" INTEGER NOT NULL,
    "first_class_seats" INTEGER NOT NULL DEFAULT 8,
    "business_seats" INTEGER NOT NULL DEFAULT 24,
    "premium_economy_seats" INTEGER NOT NULL DEFAULT 24,
    "economy_seats" INTEGER NOT NULL DEFAULT 120,
    "seat_map_config" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "aircraft_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "aircraft_airline_id_fkey" FOREIGN KEY ("airline_id")
        REFERENCES "airlines"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "aircraft_registration_key" ON "aircraft"("registration");

CREATE TABLE IF NOT EXISTS "flights" (
    "id" SERIAL NOT NULL,
    "flight_number" TEXT NOT NULL,
    "airline_id" INTEGER NOT NULL,
    "aircraft_id" INTEGER NOT NULL,
    "origin_airport_id" INTEGER NOT NULL,
    "destination_airport_id" INTEGER NOT NULL,
    "departure_time" TIMESTAMP NOT NULL,
    "arrival_time" TIMESTAMP NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "stops" INTEGER NOT NULL DEFAULT 0,
    "stopover_airport_code" TEXT,
    "terminal" TEXT NOT NULL DEFAULT 'T1',
    "gate" TEXT NOT NULL DEFAULT 'A12',
    "crew_lead" TEXT NOT NULL DEFAULT 'Capt. Elena Vance',
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "base_price_economy" DECIMAL(10,2) NOT NULL,
    "base_price_premium" DECIMAL(10,2) NOT NULL,
    "base_price_business" DECIMAL(10,2) NOT NULL,
    "base_price_first" DECIMAL(10,2) NOT NULL,
    "available_seats" INTEGER NOT NULL DEFAULT 176,
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "flights_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "flights_airline_id_fkey" FOREIGN KEY ("airline_id")
        REFERENCES "airlines"("id") ON DELETE CASCADE,
    CONSTRAINT "flights_aircraft_id_fkey" FOREIGN KEY ("aircraft_id")
        REFERENCES "aircraft"("id") ON DELETE CASCADE,
    CONSTRAINT "flights_origin_airport_id_fkey" FOREIGN KEY ("origin_airport_id")
        REFERENCES "airports"("id"),
    CONSTRAINT "flights_destination_airport_id_fkey" FOREIGN KEY ("destination_airport_id")
        REFERENCES "airports"("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "flights_flight_number_key" ON "flights"("flight_number");
CREATE INDEX IF NOT EXISTS "flights_route_idx"
    ON "flights"("origin_airport_id", "destination_airport_id", "departure_time");

CREATE TABLE IF NOT EXISTS "seat_locks" (
    "id" SERIAL NOT NULL,
    "flight_id" INTEGER NOT NULL,
    "seat_number" TEXT NOT NULL,
    "cabin_class" TEXT NOT NULL,
    "user_id" INTEGER,
    "session_id" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "status" TEXT NOT NULL DEFAULT 'LOCKED',
    "expires_at" TIMESTAMP NOT NULL,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "seat_locks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "seat_locks_flight_id_fkey" FOREIGN KEY ("flight_id")
        REFERENCES "flights"("id") ON DELETE CASCADE,
    CONSTRAINT "seat_locks_user_id_fkey" FOREIGN KEY ("user_id")
        REFERENCES "users"("id") ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "seat_locks_flight_seat_idx"
    ON "seat_locks"("flight_id", "seat_number");
CREATE INDEX IF NOT EXISTS "seat_locks_expires_idx" ON "seat_locks"("expires_at");

CREATE TABLE IF NOT EXISTS "bookings" (
    "id" SERIAL NOT NULL,
    "pnr" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "agent_id" INTEGER,
    "outbound_flight_id" INTEGER NOT NULL,
    "return_flight_id" INTEGER,
    "cabin_class" TEXT NOT NULL DEFAULT 'ECONOMY',
    "trip_type" TEXT NOT NULL DEFAULT 'ONE_WAY',
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "payment_status" TEXT NOT NULL DEFAULT 'PAID',
    "subtotal" DECIMAL(10,2) NOT NULL,
    "taxes" DECIMAL(10,2) NOT NULL,
    "baggage_fee" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "seat_fee" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "insurance_fee" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "discount_amount" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "total_amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "promo_code" TEXT,
    "travel_insurance" BOOLEAN NOT NULL DEFAULT false,
    "loyalty_points_earned" INTEGER NOT NULL DEFAULT 0,
    "contact_email" TEXT NOT NULL,
    "contact_phone" TEXT,
    "expires_at" TIMESTAMP,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "bookings_user_id_fkey" FOREIGN KEY ("user_id")
        REFERENCES "users"("id") ON DELETE CASCADE,
    CONSTRAINT "bookings_agent_id_fkey" FOREIGN KEY ("agent_id")
        REFERENCES "users"("id") ON DELETE SET NULL,
    CONSTRAINT "bookings_outbound_flight_id_fkey" FOREIGN KEY ("outbound_flight_id")
        REFERENCES "flights"("id"),
    CONSTRAINT "bookings_return_flight_id_fkey" FOREIGN KEY ("return_flight_id")
        REFERENCES "flights"("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "bookings_pnr_key" ON "bookings"("pnr");
CREATE INDEX IF NOT EXISTS "bookings_user_idx" ON "bookings"("user_id");
CREATE INDEX IF NOT EXISTS "bookings_agent_idx" ON "bookings"("agent_id");

CREATE TABLE IF NOT EXISTS "booking_passengers" (
    "id" SERIAL NOT NULL,
    "booking_id" INTEGER NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "passenger_type" TEXT NOT NULL DEFAULT 'ADULT',
    "date_of_birth" TEXT NOT NULL,
    "passport_number" TEXT NOT NULL,
    "nationality" TEXT NOT NULL DEFAULT 'US',
    "outbound_seat" TEXT,
    "return_seat" TEXT,
    "baggage_allowance_kg" INTEGER NOT NULL DEFAULT 23,
    "extra_baggage_kg" INTEGER NOT NULL DEFAULT 0,
    "meal_preference" TEXT NOT NULL DEFAULT 'Standard',
    "special_assistance" TEXT,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "booking_passengers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "booking_passengers_booking_id_fkey" FOREIGN KEY ("booking_id")
        REFERENCES "bookings"("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "tickets" (
    "id" SERIAL NOT NULL,
    "ticket_number" TEXT NOT NULL,
    "booking_id" INTEGER NOT NULL,
    "passenger_id" INTEGER NOT NULL,
    "flight_id" INTEGER NOT NULL,
    "seat_number" TEXT NOT NULL,
    "cabin_class" TEXT NOT NULL,
    "boarding_group" TEXT NOT NULL DEFAULT 'Group 2',
    "gate" TEXT NOT NULL DEFAULT 'A12',
    "qr_payload" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ISSUED',
    "issued_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tickets_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "tickets_booking_id_fkey" FOREIGN KEY ("booking_id")
        REFERENCES "bookings"("id") ON DELETE CASCADE,
    CONSTRAINT "tickets_passenger_id_fkey" FOREIGN KEY ("passenger_id")
        REFERENCES "booking_passengers"("id") ON DELETE CASCADE,
    CONSTRAINT "tickets_flight_id_fkey" FOREIGN KEY ("flight_id")
        REFERENCES "flights"("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "tickets_ticket_number_key" ON "tickets"("ticket_number");

CREATE TABLE IF NOT EXISTS "payments" (
    "id" SERIAL NOT NULL,
    "booking_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'STRIPE',
    "provider_intent_id" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" TEXT NOT NULL DEFAULT 'SUCCEEDED',
    "idempotency_key" TEXT NOT NULL,
    "metadata_json" TEXT,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "payments_booking_id_fkey" FOREIGN KEY ("booking_id")
        REFERENCES "bookings"("id") ON DELETE CASCADE,
    CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("user_id")
        REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "payments_provider_intent_id_key" ON "payments"("provider_intent_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payments_idempotency_key_key" ON "payments"("idempotency_key");

CREATE TABLE IF NOT EXISTS "refunds" (
    "id" SERIAL NOT NULL,
    "booking_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "payment_id" INTEGER,
    "amount" DECIMAL(10,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" INTEGER,
    "review_notes" TEXT,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "refunds_booking_id_fkey" FOREIGN KEY ("booking_id")
        REFERENCES "bookings"("id") ON DELETE CASCADE,
    CONSTRAINT "refunds_user_id_fkey" FOREIGN KEY ("user_id")
        REFERENCES "users"("id") ON DELETE CASCADE,
    CONSTRAINT "refunds_payment_id_fkey" FOREIGN KEY ("payment_id")
        REFERENCES "payments"("id") ON DELETE SET NULL,
    CONSTRAINT "refunds_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id")
        REFERENCES "users"("id") ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS "agent_commissions" (
    "id" SERIAL NOT NULL,
    "agent_id" INTEGER NOT NULL,
    "booking_id" INTEGER NOT NULL,
    "booking_total" DECIMAL(10,2) NOT NULL,
    "commission_rate" DECIMAL(5,2) NOT NULL,
    "commission_amount" DECIMAL(10,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'EARNED',
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "agent_commissions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "agent_commissions_agent_id_fkey" FOREIGN KEY ("agent_id")
        REFERENCES "users"("id") ON DELETE CASCADE,
    CONSTRAINT "agent_commissions_booking_id_fkey" FOREIGN KEY ("booking_id")
        REFERENCES "bookings"("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "coupons" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "discount_type" TEXT NOT NULL DEFAULT 'PERCENTAGE',
    "discount_value" DECIMAL(10,2) NOT NULL,
    "min_spend" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "max_uses" INTEGER NOT NULL DEFAULT 500,
    "used_count" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMP NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "coupons_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "coupons_code_key" ON "coupons"("code");

CREATE TABLE IF NOT EXISTS "loyalty_transactions" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "booking_id" INTEGER,
    "points" INTEGER NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'EARNED',
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "loyalty_transactions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "loyalty_transactions_user_id_fkey" FOREIGN KEY ("user_id")
        REFERENCES "users"("id") ON DELETE CASCADE,
    CONSTRAINT "loyalty_transactions_booking_id_fkey" FOREIGN KEY ("booking_id")
        REFERENCES "bookings"("id") ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS "support_tickets" (
    "id" SERIAL NOT NULL,
    "ticket_code" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "assigned_to_id" INTEGER,
    "booking_id" INTEGER,
    "subject" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'BOOKING',
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "messages_json" TEXT NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "support_tickets_user_id_fkey" FOREIGN KEY ("user_id")
        REFERENCES "users"("id") ON DELETE CASCADE,
    CONSTRAINT "support_tickets_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id")
        REFERENCES "users"("id") ON DELETE SET NULL,
    CONSTRAINT "support_tickets_booking_id_fkey" FOREIGN KEY ("booking_id")
        REFERENCES "bookings"("id") ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "support_tickets_ticket_code_key" ON "support_tickets"("ticket_code");

CREATE TABLE IF NOT EXISTS "notifications" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'SYSTEM',
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "link" TEXT,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id")
        REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "notifications_user_idx" ON "notifications"("user_id");

CREATE TABLE IF NOT EXISTS "reviews" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "airline_id" INTEGER NOT NULL,
    "flight_number" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "comment" TEXT NOT NULL,
    "verified_booking" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "reviews_user_id_fkey" FOREIGN KEY ("user_id")
        REFERENCES "users"("id") ON DELETE CASCADE,
    CONSTRAINT "reviews_airline_id_fkey" FOREIGN KEY ("airline_id")
        REFERENCES "airlines"("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "audit_logs" (
    "id" SERIAL NOT NULL,
    "actor_id" INTEGER,
    "actor_email" TEXT NOT NULL,
    "actor_role" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "resource_type" TEXT NOT NULL,
    "resource_id" TEXT,
    "details" TEXT NOT NULL,
    "ip_address" TEXT,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id")
        REFERENCES "users"("id") ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS "waitlist_entries" (
    "id" SERIAL NOT NULL,
    "flight_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "cabin_class" TEXT NOT NULL DEFAULT 'ECONOMY',
    "passenger_count" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'WAITING',
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "waitlist_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "waitlist_entries_flight_id_fkey" FOREIGN KEY ("flight_id")
        REFERENCES "flights"("id") ON DELETE CASCADE,
    CONSTRAINT "waitlist_entries_user_id_fkey" FOREIGN KEY ("user_id")
        REFERENCES "users"("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "platform_settings" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "platform_settings_key_key" ON "platform_settings"("key");
