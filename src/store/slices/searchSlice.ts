import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CabinClass } from '../../lib/business-logic.ts';

export type TripType = 'ONE_WAY' | 'ROUND_TRIP' | 'MULTI_CITY';
export type DepartureTimeWindow = 'early' | 'morning' | 'afternoon' | 'evening';
export type FlightSortBy = 'recommended' | 'cheapest' | 'fastest' | 'earliest';

export interface MultiCityLeg {
  origin: string;
  destination: string;
  date: string;
}

interface SearchState {
  tripType: TripType;
  origin: string;
  destination: string;
  departureDate: string;
  returnDate: string;
  multiCityLegs: MultiCityLeg[];
  adults: number;
  children: number;
  infants: number;
  cabinClass: CabinClass;
  stops: 'all' | 'direct' | 'connecting';
  airline: string;
  airlines: string[];
  alliances: string[];
  departureWindows: DepartureTimeWindow[];
  maxDurationMinutes: number;
  flightQuery: string;
  maxPrice: number;
  sortBy: FlightSortBy;
}

const twoDaysAhead = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const sevenDaysAhead = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const initialState: SearchState = {
  tripType: 'ONE_WAY',
  origin: '',
  destination: '',
  departureDate: '',
  returnDate: sevenDaysAhead,
  multiCityLegs: [
    { origin: 'SIN', destination: 'HND', date: twoDaysAhead },
    { origin: 'HND', destination: 'ZRH', date: sevenDaysAhead },
  ],
  adults: 1,
  children: 0,
  infants: 0,
  cabinClass: 'ECONOMY',
  stops: 'all',
  airline: '',
  airlines: [],
  alliances: [],
  departureWindows: [],
  maxDurationMinutes: 1440,
  flightQuery: '',
  maxPrice: 8000,
  sortBy: 'recommended',
};

const searchSlice = createSlice({
  name: 'search',
  initialState,
  reducers: {
    setSearchParams(state, action: PayloadAction<Partial<SearchState>>) {
      const next = { ...state, ...action.payload };
      if (action.payload.airline !== undefined && action.payload.airlines === undefined) {
        next.airlines = action.payload.airline ? [action.payload.airline] : [];
      }
      if (action.payload.airlines !== undefined && action.payload.airline === undefined) {
        next.airline = action.payload.airlines.length === 1 ? action.payload.airlines[0] : '';
      }
      return next;
    },
    swapAirports(state) {
      const prevOrigin = state.origin;
      state.origin = state.destination;
      state.destination = prevOrigin;
    },
    resetAllFilters(state) {
      state.origin = '';
      state.destination = '';
      state.departureDate = '';
      state.stops = 'all';
      state.airline = '';
      state.airlines = [];
      state.alliances = [];
      state.departureWindows = [];
      state.maxDurationMinutes = 1440;
      state.flightQuery = '';
      state.maxPrice = 8000;
      state.sortBy = 'recommended';
    },
  },
});

export const { setSearchParams, swapAirports, resetAllFilters } = searchSlice.actions;
export default searchSlice.reducer;
