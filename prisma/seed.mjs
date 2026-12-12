import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const ticketsPath = fileURLToPath(new URL('./flight-tickets.json', import.meta.url));

try {
  const tickets = JSON.parse(await readFile(ticketsPath, 'utf8'));
  if (!Array.isArray(tickets) || tickets.length !== 50) {
    throw new Error('The flight ticket seed must contain exactly 50 records.');
  }
  const flightNumbers = tickets.map((ticket) => ticket.flightNumber);
  if (new Set(flightNumbers).size !== flightNumbers.length) {
    throw new Error('Flight ticket numbers must be unique.');
  }

  await prisma.$transaction(
    tickets.map((ticket) =>
      prisma.flightTicket.upsert({
        where: { code: ticket.flightNumber },
        update: { data: ticket },
        create: { code: ticket.flightNumber, data: ticket },
      })
    )
  );

  console.log(`Seeded ${tickets.length} demo flight ticket records.`);
} finally {
  await prisma.$disconnect();
}
