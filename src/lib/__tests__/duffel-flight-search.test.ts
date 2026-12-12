import { describe, expect, it } from 'vitest';
import {
  createDuffelOfferRequestBody,
  normalizeDuffelOffers,
  type DuffelSearchInput,
} from '../duffel-flight-search.ts';

describe('Duffel flight search mapping', () => {
  it('builds one Duffel request with all passenger and itinerary slices', () => {
    const input: DuffelSearchInput = {
      slices: [
        { origin: 'SIN', destination: 'HND', departureDate: '2027-04-10' },
        { origin: 'HND', destination: 'SIN', departureDate: '2027-04-17' },
      ],
      passengers: ['adult', 'child', 'infant_without_seat'],
      cabinClass: 'premium_economy',
    };

    expect(createDuffelOfferRequestBody(input)).toEqual({
      data: {
        slices: [
          { origin: 'SIN', destination: 'HND', departure_date: '2027-04-10' },
          { origin: 'HND', destination: 'SIN', departure_date: '2027-04-17' },
        ],
        passengers: [{ type: 'adult' }, { type: 'child' }, { type: 'infant_without_seat' }],
        cabin_class: 'premium_economy',
      },
    });
  });

  it('maps live offer totals and first-slice details without treating them as local inventory', () => {
    const flights = normalizeDuffelOffers(
      {
        data: {
          offers: [
            {
              id: 'off_test123',
              total_amount: '540.00',
              total_currency: 'GBP',
              expires_at: '2027-03-01T10:00:00Z',
              slices: [
                {
                  duration: 'PT13H25M',
                  origin: {
                    iata_code: 'SIN',
                    name: 'Changi Airport',
                    city_name: 'Singapore',
                    iata_country_code: 'SG',
                    time_zone: 'Asia/Singapore',
                  },
                  destination: {
                    iata_code: 'HND',
                    name: 'Haneda Airport',
                    city_name: 'Tokyo',
                    iata_country_code: 'JP',
                    time_zone: 'Asia/Tokyo',
                  },
                  segments: [
                    {
                      departing_at: '2027-04-10T09:00:00',
                      arriving_at: '2027-04-10T15:00:00',
                      marketing_carrier_flight_number: '123',
                      marketing_carrier: { iata_code: 'NH', name: 'All Nippon Airways' },
                      aircraft: { name: 'Boeing 787-9' },
                      destination: { iata_code: 'HND' },
                      duration: 'PT6H',
                    },
                    {
                      departing_at: '2027-04-10T16:00:00',
                      arriving_at: '2027-04-10T22:25:00',
                      duration: 'PT6H25M',
                    },
                  ],
                },
                {
                  segments: [
                    {
                      departing_at: '2027-04-17T09:00:00',
                      arriving_at: '2027-04-17T16:00:00',
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
      2
    );

    expect(flights).toHaveLength(1);
    expect(flights[0]).toMatchObject({
      id: -1,
      flightNumber: 'NH123',
      providerSource: 'DUFFEL_LIVE',
      basePriceEconomy: 270,
      durationMinutes: 805,
      stops: 1,
      origin: { code: 'SIN', timezone: 'Asia/Singapore' },
      destination: { code: 'HND', timezone: 'Asia/Tokyo' },
      duffelOffer: {
        offerId: 'off_test123',
        totalAmount: 540,
        currency: 'GBP',
        passengerCount: 2,
        sliceCount: 2,
      },
    });
  });
});
