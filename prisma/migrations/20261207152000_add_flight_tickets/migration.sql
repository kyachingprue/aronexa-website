CREATE TABLE "flight_tickets" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "flight_tickets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "flight_tickets_code_key" ON "flight_tickets"("code");
