import { configureStore } from '@reduxjs/toolkit';
import { api } from './services/api.ts';
import authReducer from './slices/authSlice.ts';
import searchReducer from './slices/searchSlice.ts';
import bookingReducer from './slices/bookingSlice.ts';
import uiReducer from './slices/uiSlice.ts';

export const store = configureStore({
  reducer: {
    [api.reducerPath]: api.reducer,
    auth: authReducer,
    search: searchReducer,
    booking: bookingReducer,
    ui: uiReducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
