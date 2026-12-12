CREATE TABLE IF NOT EXISTS "users" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'PASSENGER',
    "phone" TEXT,
    "loyalty_points" INTEGER NOT NULL DEFAULT 0,
    "loyalty_tier" TEXT NOT NULL DEFAULT 'Silver',
    "preferred_currency" TEXT NOT NULL DEFAULT 'USD',
    "preferred_language" TEXT NOT NULL DEFAULT 'en',
    "airline_code" TEXT,
    "agent_agency_name" TEXT,
    "commission_rate" DECIMAL(5,2) DEFAULT 5.00,
    "favorite_destinations" TEXT DEFAULT '[]',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "email_verified" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "users_uid_key" ON "users"("uid");
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users"("email");
CREATE INDEX IF NOT EXISTS "users_role_idx" ON "users"("role");

UPDATE "users"
SET "password_hash" = NULL
WHERE "email" IN (
    'passenger@aeronexa.io',
    'agent@aeronexa.io',
    'operator@aeronexa.io',
    'support@aeronexa.io',
    'admin@aeronexa.io'
);
