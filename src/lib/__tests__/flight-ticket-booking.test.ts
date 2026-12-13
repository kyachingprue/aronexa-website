import { describe, expect, it } from 'vitest';
import { findBookableInventoryFlight } from '../flight-ticket-booking.ts';

describe('bookable ticket inventory matching', () => {
  const inventory = [
    { id: 12, flightNumber: 'SQ 618' },
    { id: 18, flightNumber: 'AN 801' },
  ];

  it('resolves ticket flight numbers to the matching inventory flight', () => {
    expect(findBookableInventoryFlight('sq618', inventory)).toEqual(inventory[0]);
  });

  it('does not make catalog-only tickets bookable', () => {
    expect(findBookableInventoryFlight('SQ 999', inventory)).toBeUndefined();
  });
});
