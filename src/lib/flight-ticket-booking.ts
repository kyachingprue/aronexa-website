export function findBookableInventoryFlight<T extends { flightNumber: string }>(
  flightNumber: string,
  inventoryFlights: readonly T[]
): T | undefined {
  const normalizedFlightNumber = flightNumber.replace(/\s+/g, '').toUpperCase();
  if (!normalizedFlightNumber) return undefined;

  return inventoryFlights.find(
    (flight) => flight.flightNumber.replace(/\s+/g, '').toUpperCase() === normalizedFlightNumber
  );
}
