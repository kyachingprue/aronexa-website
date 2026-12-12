import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CabinClass } from '../../lib/business-logic.ts';
import type { FlightSearchResult } from '../../lib/provider-gateway.ts';

export interface PassengerDraft {
  firstName: string;
  lastName: string;
  passengerType: 'ADULT' | 'CHILD' | 'INFANT';
  dateOfBirth: string;
  passportNumber: string;
  nationality: string;
  outboundSeat: string;
  returnSeat: string | null;
  extraBaggageKg: number;
  mealPreference: string;
}

interface BookingState {
  step: number;
  outboundFlight: FlightSearchResult | null;
  returnFlight: FlightSearchResult | null;
  cabinClass: CabinClass;
  tripType: 'ONE_WAY' | 'ROUND_TRIP' | 'MULTI_CITY';
  passengers: PassengerDraft[];
  travelInsurance: boolean;
  preferredPromoCode: string;
  promoCode: string;
  appliedCoupon: {
    code: string;
    description: string;
    discountType: 'PERCENTAGE' | 'FIXED';
    discountValue: number;
    minSpend: number;
  } | null;
  contactEmail: string;
  contactPhone: string;
  seatSessionId: string;
  confirmedBookingPnr: string | null;
}

const makeSessionId = () => `sess_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;

const initialState: BookingState = {
  step: 1,
  outboundFlight: null,
  returnFlight: null,
  cabinClass: 'ECONOMY',
  tripType: 'ONE_WAY',
  passengers: [
    {
      firstName: '',
      lastName: '',
      passengerType: 'ADULT',
      dateOfBirth: '1992-05-15',
      passportNumber: '',
      nationality: 'US',
      outboundSeat: '',
      returnSeat: null,
      extraBaggageKg: 0,
      mealPreference: 'Standard',
    },
  ],
  travelInsurance: false,
  preferredPromoCode: '',
  promoCode: '',
  appliedCoupon: null,
  contactEmail: '',
  contactPhone: '',
  seatSessionId: makeSessionId(),
  confirmedBookingPnr: null,
};

const bookingSlice = createSlice({
  name: 'booking',
  initialState,
  reducers: {
    setPreferredPromoCode(state, action: PayloadAction<string>) {
      state.preferredPromoCode = action.payload.trim().toUpperCase();
    },
    startBookingFlow(
      state,
      action: PayloadAction<{
        outboundFlight: FlightSearchResult;
        returnFlight?: FlightSearchResult | null;
        cabinClass: CabinClass;
        tripType: 'ONE_WAY' | 'ROUND_TRIP' | 'MULTI_CITY';
        adults: number;
        children: number;
        infants: number;
        contactEmail?: string;
      }>
    ) {
      const { outboundFlight, returnFlight = null, cabinClass, tripType, adults, children, infants, contactEmail } =
        action.payload;
      const drafts: PassengerDraft[] = [];
      for (let i = 0; i < adults; i++) {
        drafts.push({
          firstName: '',
          lastName: '',
          passengerType: 'ADULT',
          dateOfBirth: '1992-05-15',
          passportNumber: '',
          nationality: 'US',
          outboundSeat: '',
          returnSeat: null,
          extraBaggageKg: 0,
          mealPreference: 'Standard',
        });
      }
      for (let i = 0; i < children; i++) {
        drafts.push({
          firstName: '',
          lastName: '',
          passengerType: 'CHILD',
          dateOfBirth: '2016-04-10',
          passportNumber: '',
          nationality: 'US',
          outboundSeat: '',
          returnSeat: null,
          extraBaggageKg: 0,
          mealPreference: 'Child Meal',
        });
      }
      for (let i = 0; i < infants; i++) {
        drafts.push({
          firstName: '',
          lastName: '',
          passengerType: 'INFANT',
          dateOfBirth: '2025-02-01',
          passportNumber: '',
          nationality: 'US',
          outboundSeat: '',
          returnSeat: null,
          extraBaggageKg: 0,
          mealPreference: 'Infant Meal',
        });
      }
      state.step = 1;
      state.outboundFlight = outboundFlight;
      state.returnFlight = returnFlight;
      state.cabinClass = cabinClass;
      state.tripType = tripType;
      state.passengers = drafts;
      state.travelInsurance = false;
      state.promoCode = state.preferredPromoCode || '';
      state.appliedCoupon = null;
      state.contactEmail = contactEmail || '';
      state.seatSessionId = makeSessionId();
      state.confirmedBookingPnr = null;
    },
    setBookingStep(state, action: PayloadAction<number>) {
      state.step = action.payload;
    },
    updatePassenger(state, action: PayloadAction<{ index: number; patch: Partial<PassengerDraft> }>) {
      const { index, patch } = action.payload;
      if (state.passengers[index]) {
        state.passengers[index] = { ...state.passengers[index], ...patch };
      }
    },
    assignOutboundSeat(state, action: PayloadAction<{ passengerIndex: number; seatNumber: string }>) {
      const { passengerIndex, seatNumber } = action.payload;
      if (state.passengers[passengerIndex]) {
        state.passengers[passengerIndex].outboundSeat = seatNumber;
      }
    },
    setBookingExtras(
      state,
      action: PayloadAction<{
        travelInsurance?: boolean;
        promoCode?: string;
        appliedCoupon?: BookingState['appliedCoupon'];
        contactEmail?: string;
        contactPhone?: string;
      }>
    ) {
      Object.assign(state, action.payload);
    },
    setConfirmedPnr(state, action: PayloadAction<string>) {
      state.confirmedBookingPnr = action.payload;
    },
    resetBookingFlow() {
      return { ...initialState, seatSessionId: makeSessionId() };
    },
  },
});

export const {
  setPreferredPromoCode,
  startBookingFlow,
  setBookingStep,
  updatePassenger,
  assignOutboundSeat,
  setBookingExtras,
  setConfirmedPnr,
  resetBookingFlow,
} = bookingSlice.actions;
export default bookingSlice.reducer;
