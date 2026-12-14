import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Bell,
  CalendarDays,
  Camera,
  Compass,
  Download,
  Globe2,
  Heart,
  History,
  ImagePlus,
  LayoutDashboard,
  MapPin,
  Pencil,
  Phone,
  MessageSquare,
  PlaneTakeoff,
  Save,
  Ticket,
  User,
  UserRound,
  X,
} from 'lucide-react';
import Image from 'next/image';
import { QRCodeSVG } from 'qrcode.react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { LoadingIndicator } from '../../components/shared/LoadingIndicator.tsx';
import { DashboardShell, useDashboardRoute, type NavItem } from '../../components/dashboard/DashboardShell.tsx';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { updateUserProfile, type ClientUser } from '../../store/slices/authSlice.ts';
import {
  useCancelBookingMutation,
  useCreateSupportTicketMutation,
  useGetBookingsQuery,
  useGetLoyaltyQuery,
  useGetNotificationsQuery,
  useGetRefundsQuery,
  useGetSupportTicketsQuery,
  useMarkNotificationReadMutation,
} from '../../store/services/api.ts';
import { formatMoney } from '../../lib/business-logic.ts';
import { downloadTicketPdf } from '../../lib/pdf-ticket.ts';

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'bookings', label: 'My Bookings & Tickets', icon: Ticket },
  { id: 'history', label: 'Travel History', icon: History },
  { id: 'loyalty', label: 'Loyalty & Rewards', icon: Award },
  { id: 'favorites', label: 'Saved Routes', icon: Heart },
  { id: 'support', label: 'Support & Refunds', icon: MessageSquare },
  { id: 'notifications', label: 'Notification Center', icon: Bell },
  { id: 'profile', label: 'Profile Settings', icon: User },
];

type PassengerProfileDraft = {
  name: string;
  avatarUrl: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  nationality: string;
  address: string;
  city: string;
  country: string;
  preferredCurrency: string;
  preferredLanguage: string;
};

type DashboardBookingPassenger = {
  id: number;
  firstName: string;
  lastName: string;
};

type DashboardBookingTicket = {
  id: number;
  passengerId: number;
  ticketNumber: string;
  seatNumber: string;
  gate: string;
  boardingGroup: string;
  cabinClass: string;
  qrPayload: string;
};

const PROFILE_INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20';
const UPLOADABLE_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function createProfileDraft(user: ClientUser | null): PassengerProfileDraft {
  return {
    name: user?.name ?? '',
    avatarUrl: user?.avatarUrl ?? '',
    phone: user?.phone ?? '',
    dateOfBirth: user?.dateOfBirth ?? '',
    gender: user?.gender ?? '',
    nationality: user?.nationality ?? '',
    address: user?.address ?? '',
    city: user?.city ?? '',
    country: user?.country ?? '',
    preferredCurrency: user?.preferredCurrency ?? 'USD',
    preferredLanguage: user?.preferredLanguage ?? 'en',
  };
}

function profileInitials(name: string | undefined): string {
  return (name ?? '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'AN';
}

function displayedValue(value: string | null | undefined): string {
  return value?.trim() || 'Not added yet';
}

async function prepareProfileImage(image: File): Promise<File> {
  const alreadySupported = UPLOADABLE_IMAGE_TYPES.has(image.type.toLowerCase());
  if (alreadySupported && image.size <= 1024 * 1024) return image;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(image);
  } catch {
    throw new Error('This image format is not supported by your browser. Try a JPG, PNG, WebP, GIF, or AVIF image.');
  }
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Your browser could not prepare this image.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.82)
    );
    if (!blob) throw new Error('Your browser could not prepare this image.');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(blob.type)) {
      throw new Error('Your browser could not convert this image to a supported format.');
    }
    if (alreadySupported && blob.size >= image.size) return image;

    const extension =
      blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
    const baseName = image.name.replace(/\.[^.]+$/, '');
    return new File([blob], `${baseName}.${extension}`, {
      type: blob.type,
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}

export function PassengerDashboard() {
  const dispatch = useAppDispatch();
  const { user, token } = useAppSelector((s) => s.auth);
  const currency = useAppSelector((s) => s.ui.currency);
  const [activeTab, setActiveTab] = useDashboardRoute('/dashboard/passenger', NAV_ITEMS);
  const [searchQuery, setSearchQuery] = useState('');
  const [favInput, setFavInput] = useState('HND');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMsg, setSupportMsg] = useState('');
  const [profileDraft, setProfileDraft] = useState(() => createProfileDraft(user));
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const needsBookings = ['overview', 'bookings', 'history'].includes(activeTab);
  const needsLoyalty = activeTab === 'overview' || activeTab === 'loyalty';
  const needsSupport = activeTab === 'overview' || activeTab === 'support';
  const needsRefunds = activeTab === 'support';
  const {
    data: bookingsData,
    isLoading,
    isError: bookingsFailed,
    refetch: refetchBookings,
  } = useGetBookingsQuery(undefined, { skip: !needsBookings });
  const { data: loyaltyData } = useGetLoyaltyQuery(undefined, { skip: !needsLoyalty });
  const { data: refundsData } = useGetRefundsQuery(undefined, { skip: !needsRefunds });
  const { data: supportData } = useGetSupportTicketsQuery(undefined, { skip: !needsSupport });
  const {
    data: notifData,
    isLoading: notificationsLoading,
    isError: notificationsFailed,
    refetch: refetchNotifications,
  } = useGetNotificationsQuery();
  const [cancelBooking] = useCancelBookingMutation();
  const [createSupportTicket] = useCreateSupportTicketMutation();
  const [markRead] = useMarkNotificationReadMutation();

  const bookings = (bookingsData?.bookings ?? []).filter(
    (b) =>
      !searchQuery ||
      b.pnr.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.outboundFlight?.flightNumber?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeBookings = bookings.filter((b) => b.status === 'CONFIRMED');
  const totalSpent = bookings
    .filter((b) => b.status !== 'REFUNDED')
    .reduce((acc, b) => acc + Number(b.totalAmount), 0);

  const spendingSeries = bookings.slice(0, 6).reverse().map((b, i) => ({
    label: b.pnr || `Trip ${i + 1}`,
    amount: Number(b.totalAmount),
  }));

  const handleCancel = async (bookingId: number, pnr: string) => {
    try {
      const res = await cancelBooking({ bookingId, reason: 'Passenger cancelled via dashboard' }).unwrap();
      toast.success(`PNR ${pnr} cancelled. Refund estimate: ${formatMoney(res.refundEstimate.refundAmount, currency)}`);
    } catch (err: unknown) {
      const apiError = err as { data?: { error?: string } };
      toast.error(apiError.data?.error || 'Could not cancel booking');
    }
  };

  const handleNotificationRead = async (id: number) => {
    try {
      await markRead(id).unwrap();
    } catch {
      toast.error('Could not update notification');
    }
  };

  useEffect(() => {
    if (!profileEditorOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !savingProfile && !uploadingImage) {
        setProfileEditorOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [profileEditorOpen, savingProfile, uploadingImage]);

  const openProfileEditor = () => {
    setProfileDraft(createProfileDraft(user));
    setProfileEditorOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast.error('Please sign in again to update your profile');
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(profileDraft),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save profile');
      dispatch(updateUserProfile(json.user));
      setProfileEditorOpen(false);
      toast.success('Your traveler profile has been updated');
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Failed to save profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const image = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!image) return;
    if (
      image.size === 0 ||
      image.size > 5 * 1024 * 1024 ||
      (image.type !== '' && !image.type.toLowerCase().startsWith('image/'))
    ) {
      toast.error('Choose an image file smaller than 5 MB');
      return;
    }
    if (!token) {
      toast.error('Please sign in again to upload a profile photo');
      return;
    }

    setUploadingImage(true);
    try {
      const preparedImage = await prepareProfileImage(image);
      const formData = new FormData();
      formData.set('image', preparedImage);
      const response = await fetch('/api/profile/image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Image upload failed');
      setProfileDraft((current) => ({ ...current, avatarUrl: result.imageUrl }));
      toast.success('Photo uploaded. Save your profile to keep it.');
    } catch (error: unknown) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Image upload failed. Try a smaller image or retry shortly.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAddFavorite = async () => {
    const current = user?.favoriteDestinations ?? ['HND', 'CDG', 'ZRH'];
    const code = favInput.toUpperCase();
    if (current.includes(code)) return;
    const next = [...current, code];
    try {
      const response = await fetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ favoriteDestinations: next }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to save destination');
      dispatch(updateUserProfile({ favoriteDestinations: next }));
      toast.success(`Saved ${code} to favorite destinations`);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Unable to save destination');
    }
  };

  const handleSubmitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createSupportTicket({
        subject: supportSubject,
        category: 'BOOKING',
        priority: 'MEDIUM',
        message: supportMsg,
      }).unwrap();
      setSupportSubject('');
      setSupportMsg('');
      toast.success('Support request submitted');
    } catch {
      toast.error('Failed to submit ticket');
    }
  };

  return (
    <DashboardShell
      roleLabel="Passenger Portal"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Welcome back, {user?.name}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {user?.loyaltyTier} Status · {loyaltyData?.points?.toLocaleString() ?? user?.loyaltyPoints} Loyalty Points
              </p>
            </div>
            <Link
              to="/flights"
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-semibold text-white"
            >
              <PlaneTakeoff className="h-4 w-4" /> Book New Flight
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('bookings')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-sky-500/60 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Confirmed Trips</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{activeBookings.length}</div>
            </button>
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('history')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-sky-500/60 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Total Travel Spend</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{formatMoney(totalSpent, currency)}</div>
            </button>
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('loyalty')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-sky-500/60 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Loyalty Balance</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {(loyaltyData?.points ?? user?.loyaltyPoints ?? 0).toLocaleString()} pts
              </div>
            </button>
            <button
              type="button"
              data-sound="dashboardRoute"
              onClick={() => setActiveTab('support')}
              className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-sky-500/60 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Open Support Cases</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {(supportData?.supportTickets ?? []).filter((t) => t.status !== 'CLOSED').length}
              </div>
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h2 className="font-display text-base font-semibold mb-4">Travel Spend by Booking PNR</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={spendingSeries.length > 0 ? spendingSeries : [{ label: 'None', amount: 0 }]}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="amount" stroke="#0284C7" fill="#0284C7" fillOpacity={0.18} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
              <h2 className="font-display text-base font-semibold">Workspace Routes</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
                {NAV_ITEMS.filter((item) => item.id !== 'overview').map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-sound="dashboardRoute"
                      onClick={() => setActiveTab(item.id)}
                      className="group flex items-center justify-between rounded-lg border border-slate-200/80 dark:border-slate-800 px-3 py-2.5 text-left hover:border-sky-500/60 hover:bg-sky-50/50 dark:hover:bg-sky-950/30 transition-all"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <Icon className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {(activeTab === 'bookings' || activeTab === 'history') && (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold">
            {activeTab === 'bookings' ? 'My Bookings & Digital Boarding Passes' : 'Complete Travel History'}
          </h2>

          {isLoading ? (
            <LoadingIndicator
              className="min-h-32 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ) : bookingsFailed ? (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <p>Booking history could not be loaded.</p>
              <button
                type="button"
                onClick={() => void refetchBookings()}
                className="mt-3 rounded-lg border border-current px-3 py-1.5 text-xs font-semibold"
              >
                Try again
              </button>
            </div>
          ) : bookings.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
              <p className="text-sm text-slate-500">No bookings match your filter.</p>
              <Link to="/flights" className="inline-block rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white">
                Search Flights
              </Link>
            </div>
          ) : (
            bookings.map((b) => (
              <div
                key={b.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-sky-600 dark:text-sky-400">PNR {b.pnr}</span>
                      <span>·</span>
                      <span>{b.status}</span>
                      <span>·</span>
                      <span>{b.cabinClass}</span>
                    </div>
                    <div className="font-display text-lg font-bold">
                      {b.outboundFlight?.origin?.code} → {b.outboundFlight?.destination?.code} ({b.outboundFlight?.flightNumber})
                    </div>
                    <div className="text-xs text-slate-500">
                      Departure: {b.outboundFlight?.departureTime ? new Date(b.outboundFlight.departureTime).toUTCString().slice(0, 22) : ''}
                    </div>
                  </div>
                  <div className="text-right space-y-2">
                    <div className="font-mono text-xl font-bold tabular-nums">
                      {formatMoney(Number(b.totalAmount), currency)}
                    </div>
                    {b.status === 'CONFIRMED' && (
                      <button
                        type="button"
                        onClick={() => handleCancel(b.id, b.pnr)}
                        className="rounded-lg border border-rose-300 dark:border-rose-800 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        Cancel & Request Refund
                      </button>
                    )}
                  </div>
                </div>

                {/* Boarding Passes & PDF Tickets */}
                {(b.tickets ?? []).map((tkt: DashboardBookingTicket) => {
                  const pax = (b.passengers ?? []).find(
                    (p: DashboardBookingPassenger) => p.id === tkt.passengerId
                  );
                  return (
                    <div
                      key={tkt.id}
                      className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-lg bg-slate-50 dark:bg-slate-950 p-4"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-semibold">
                          {pax?.firstName} {pax?.lastName} · Seat <span className="font-mono">{tkt.seatNumber}</span>
                        </div>
                        <div className="text-xs text-slate-500 font-mono">
                          Ticket {tkt.ticketNumber} · Gate {tkt.gate} · {tkt.boardingGroup}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            downloadTicketPdf({
                              pnr: b.pnr,
                              ticketNumber: tkt.ticketNumber,
                              passengerName: `${pax?.firstName || ''} ${pax?.lastName || ''}`,
                              flightNumber: b.outboundFlight?.flightNumber || '',
                              airlineName: b.outboundFlight?.airline?.name || 'AeroNexa',
                              originCode: b.outboundFlight?.origin?.code || '',
                              originCity: b.outboundFlight?.origin?.city || '',
                              destinationCode: b.outboundFlight?.destination?.code || '',
                              destinationCity: b.outboundFlight?.destination?.city || '',
                              departureTime: b.outboundFlight?.departureTime || new Date().toISOString(),
                              arrivalTime: b.outboundFlight?.arrivalTime || new Date().toISOString(),
                              seatNumber: tkt.seatNumber,
                              cabinClass: tkt.cabinClass,
                              gate: tkt.gate,
                              terminal: b.outboundFlight?.terminal || 'T1',
                              boardingGroup: tkt.boardingGroup,
                              totalPaid: formatMoney(Number(b.totalAmount), currency),
                            })
                          }
                          className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-slate-900 dark:bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950"
                        >
                          <Download className="h-3.5 w-3.5" /> Download PDF Ticket
                        </button>
                      </div>
                      <div className="bg-white p-2 rounded border border-slate-200">
                        <QRCodeSVG value={tkt.qrPayload} size={76} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'loyalty' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500">Current Tier: {loyaltyData?.tier || user?.loyaltyTier}</div>
              <div className="font-mono text-3xl font-bold mt-1 tabular-nums">
                {(loyaltyData?.points ?? user?.loyaltyPoints ?? 0).toLocaleString()} pts
              </div>
            </div>
            <Award className="h-10 w-10 text-sky-600" />
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3">Activity</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(loyaltyData?.transactions ?? []).map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-4 py-3">{tx.description}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{tx.type}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-600 tabular-nums">
                      +{tx.points.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'favorites' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="font-display text-lg font-bold">Saved Favorite Destinations</h2>
          <div className="flex gap-2 max-w-sm">
            <select
              value={favInput}
              onChange={(e) => setFavInput(e.target.value)}
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            >
              {['HND', 'CDG', 'ZRH', 'LHR', 'JFK', 'SIN', 'SYD', 'SFO', 'DXB'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddFavorite}
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Add Airport
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(user?.favoriteDestinations ?? ['HND', 'CDG', 'ZRH']).map((code) => (
              <Link
                key={code}
                to="/flights"
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between hover:border-sky-500"
              >
                <span className="font-mono text-lg font-bold">{code}</span>
                <Compass className="h-4 w-4 text-sky-600" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmitSupport}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold">Open Support Case</h2>
            <input
              type="text"
              required
              placeholder="Subject"
              value={supportSubject}
              onChange={(e) => setSupportSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <textarea
              rows={4}
              required
              placeholder="Describe your booking or refund inquiry..."
              value={supportMsg}
              onChange={(e) => setSupportMsg(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white">
              Submit Support Ticket
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
              <h3 className="font-display text-base font-bold">Refund Requests</h3>
              {(refundsData?.refunds ?? []).map((r) => (
                <div key={r.id} className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2 text-sm">
                  <div>
                    <div className="font-medium">{r.reason}</div>
                    <div className="text-xs text-slate-500">Status: {r.status}</div>
                  </div>
                  <div className="font-mono font-bold tabular-nums">{formatMoney(Number(r.amount), currency)}</div>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
              <h3 className="font-display text-base font-bold">My Support Tickets</h3>
              {(supportData?.supportTickets ?? []).map((st) => (
                <div key={st.id} className="border-b border-slate-100 dark:border-slate-800 pb-2 text-sm">
                  <div className="flex justify-between">
                    <span className="font-semibold">{st.ticketCode} · {st.subject}</span>
                    <span className="text-xs text-sky-600">{st.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="font-display text-lg font-bold">Notification Center</h2>
          {notificationsLoading ? (
            <LoadingIndicator className="min-h-20 rounded-lg bg-slate-100 dark:bg-slate-800" size="small" />
          ) : notificationsFailed ? (
            <div role="alert" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <p>Notifications could not be loaded.</p>
              <button
                type="button"
                onClick={() => void refetchNotifications()}
                className="mt-2 text-xs font-semibold underline"
              >
                Try again
              </button>
            </div>
          ) : (notifData?.notifications ?? []).length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-500 dark:bg-slate-950">
              No notifications yet.
            </p>
          ) : (notifData?.notifications ?? []).map((n) => (
            <div
              key={n.id}
              className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3 text-sm"
            >
              <div>
                <div className="font-semibold">{n.title}</div>
                <div className="text-xs text-slate-500">{n.message}</div>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => void handleNotificationRead(n.id)}
                  className="text-xs font-semibold text-sky-600 hover:underline shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-600 dark:text-sky-400">
                Account
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
                Traveler Profile
              </h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Keep your personal details and travel preferences up to date.
              </p>
            </div>
            <button
              type="button"
              onClick={openProfileEditor}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
            >
              <Pencil className="h-4 w-4" />
              Edit profile
            </button>
          </div>

          <section className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-sky-700 via-sky-600 to-indigo-700 p-6 text-white shadow-lg shadow-sky-950/10 sm:p-8">
            <div aria-hidden="true" className="absolute -right-12 -top-20 h-64 w-64 rounded-full border-[32px] border-white/10" />
            <div aria-hidden="true" className="absolute bottom-0 right-1/4 h-32 w-32 rounded-full bg-cyan-300/10 blur-2xl" />
            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-white/25 bg-white/15 text-2xl font-bold shadow-md">
                {user?.avatarUrl ? (
                  <Image
                    src={user.avatarUrl}
                    alt={`${user.name}'s profile`}
                    width={96}
                    height={96}
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                ) : (
                  profileInitials(user?.name)
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-100">
                  Passenger account
                </p>
                <h2 className="mt-1 truncate font-display text-2xl font-bold">
                  {user?.name || 'Traveler'}
                </h2>
                <p className="mt-1 truncate text-sm text-sky-100">{user?.email}</p>
              </div>
              <div className="flex items-center gap-2 self-start rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-sm font-medium sm:self-center">
                <Award className="h-4 w-4 text-amber-200" />
                {displayedValue(user?.loyaltyTier)}
              </div>
            </div>
            <div className="relative mt-6 grid grid-cols-2 gap-3 border-t border-white/20 pt-5 sm:max-w-md">
              <div>
                <p className="text-xs text-sky-100">Loyalty points</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  {(user?.loyaltyPoints ?? 0).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-sky-100">Preferred currency</p>
                <p className="mt-1 text-lg font-semibold">{user?.preferredCurrency || 'USD'}</p>
              </div>
            </div>
          </section>

          <div className="grid gap-5 xl:grid-cols-5">
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6 xl:col-span-3">
              <div className="mb-5">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Personal information
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Your account details for a smoother journey.
                </p>
              </div>
              <div className="grid gap-x-6 sm:grid-cols-2">
                {[
                  { label: 'Full name', value: user?.name, icon: User },
                  { label: 'Email address', value: user?.email, icon: User },
                  { label: 'Phone number', value: user?.phone, icon: Phone },
                  {
                    label: 'Date of birth',
                    value: user?.dateOfBirth
                      ? new Date(`${user.dateOfBirth}T00:00:00`).toLocaleDateString()
                      : null,
                    icon: CalendarDays,
                  },
                  { label: 'Gender', value: user?.gender, icon: UserRound },
                  { label: 'Nationality', value: user?.nationality, icon: Globe2 },
                  {
                    label: 'Address',
                    value: [user?.address, user?.city, user?.country].filter(Boolean).join(', '),
                    icon: MapPin,
                  },
                ].map(({ label, value, icon: Icon }) => (
                  <div key={label} className="flex min-w-0 gap-3 border-b border-slate-100 py-4 dark:border-slate-800">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
                      <p className={`mt-1 break-words text-sm font-medium ${value ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'}`}>
                        {displayedValue(value)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6 xl:col-span-2">
              <div className="mb-5">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Travel preferences
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Personalize your AeroNexa experience.
                </p>
              </div>
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                    <Globe2 className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Language</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {{ en: 'English', fr: 'French', de: 'German', ja: 'Japanese' }[user?.preferredLanguage ?? 'en'] ?? user?.preferredLanguage ?? 'English'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                    <Heart className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Saved destinations</p>
                    <p className="mt-0.5 break-words text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {user?.favoriteDestinations?.length
                        ? user.favoriteDestinations.join(', ')
                        : 'No destinations saved'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openProfileEditor}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-sky-400 hover:text-sky-700 dark:border-slate-700 dark:text-slate-200 dark:hover:text-sky-300"
                >
                  <Pencil className="h-4 w-4" />
                  Update preferences
                </button>
              </div>
            </section>
          </div>

          {profileEditorOpen && (
            <div
              className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !savingProfile && !uploadingImage) {
                  setProfileEditorOpen(false);
                }
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="profile-editor-title"
                className="my-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-7">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-600 dark:text-sky-400">
                      Profile settings
                    </p>
                    <h2 id="profile-editor-title" className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                      Edit traveler information
                    </h2>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Add or update the details you want saved to your account.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingProfile || uploadingImage}
                    onClick={() => setProfileEditorOpen(false)}
                    aria-label="Close profile editor"
                    className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveProfile}>
                  <div className="max-h-[calc(100vh-12rem)] space-y-6 overflow-y-auto px-5 py-6 sm:px-7">
                    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-950/40">
                      <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sky-100 text-lg font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                        {profileDraft.avatarUrl ? (
                          <Image
                            src={profileDraft.avatarUrl}
                            alt="Profile photo preview"
                            width={64}
                            height={64}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          profileInitials(profileDraft.name)
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">Profile photo</p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          JPG, PNG, WebP, GIF, AVIF, and other browser-readable images. Maximum 5 MB.
                        </p>
                      </div>
                      <input
                        ref={imageInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageUpload}
                      />
                      <div className="flex items-center gap-2">
                        {profileDraft.avatarUrl && (
                          <button
                            type="button"
                            onClick={() => setProfileDraft((current) => ({ ...current, avatarUrl: '' }))}
                            className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            Remove
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={uploadingImage}
                          onClick={() => imageInputRef.current?.click()}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-sky-400 disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          {uploadingImage ? <Camera className="h-4 w-4 animate-pulse" /> : <ImagePlus className="h-4 w-4" />}
                          {uploadingImage ? 'Uploading...' : 'Upload photo'}
                        </button>
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
                        Personal details
                      </h3>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Full name <span className="text-rose-500">*</span>
                          <input
                            required
                            minLength={2}
                            maxLength={100}
                            value={profileDraft.name}
                            onChange={(event) => setProfileDraft((current) => ({ ...current, name: event.target.value }))}
                            className={PROFILE_INPUT_CLASS}
                            placeholder="Your full name"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Email address
                          <input
                            disabled
                            value={user?.email ?? ''}
                            className={`${PROFILE_INPUT_CLASS} cursor-not-allowed bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400`}
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Phone number
                          <input
                            type="tel"
                            maxLength={40}
                            value={profileDraft.phone}
                            onChange={(event) => setProfileDraft((current) => ({ ...current, phone: event.target.value }))}
                            className={PROFILE_INPUT_CLASS}
                            placeholder="+1 555 0100"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Date of birth
                          <input
                            type="date"
                            value={profileDraft.dateOfBirth}
                            onChange={(event) => setProfileDraft((current) => ({ ...current, dateOfBirth: event.target.value }))}
                            className={PROFILE_INPUT_CLASS}
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Gender
                          <select
                            value={profileDraft.gender}
                            onChange={(event) => setProfileDraft((current) => ({ ...current, gender: event.target.value }))}
                            className={PROFILE_INPUT_CLASS}
                          >
                            <option value="">Prefer not to say</option>
                            <option value="Female">Female</option>
                            <option value="Male">Male</option>
                            <option value="Non-binary">Non-binary</option>
                            <option value="Prefer not to say">Prefer not to say</option>
                          </select>
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Nationality
                          <input
                            maxLength={100}
                            value={profileDraft.nationality}
                            onChange={(event) => setProfileDraft((current) => ({ ...current, nationality: event.target.value }))}
                            className={PROFILE_INPUT_CLASS}
                            placeholder="Your nationality"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 sm:col-span-2">
                          Street address
                          <input
                            maxLength={200}
                            value={profileDraft.address}
                            onChange={(event) => setProfileDraft((current) => ({ ...current, address: event.target.value }))}
                            className={PROFILE_INPUT_CLASS}
                            placeholder="Street address (optional)"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          City
                          <input
                            maxLength={100}
                            value={profileDraft.city}
                            onChange={(event) => setProfileDraft((current) => ({ ...current, city: event.target.value }))}
                            className={PROFILE_INPUT_CLASS}
                            placeholder="City"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Country
                          <input
                            maxLength={100}
                            value={profileDraft.country}
                            onChange={(event) => setProfileDraft((current) => ({ ...current, country: event.target.value }))}
                            className={PROFILE_INPUT_CLASS}
                            placeholder="Country"
                          />
                        </label>
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
                        Travel preferences
                      </h3>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Preferred currency
                          <select
                            value={profileDraft.preferredCurrency}
                            onChange={(event) => setProfileDraft((current) => ({ ...current, preferredCurrency: event.target.value }))}
                            className={PROFILE_INPUT_CLASS}
                          >
                            {['USD', 'EUR', 'GBP', 'SGD', 'JPY', 'CHF'].map((option) => (
                              <option key={option} value={option}>{option}</option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                          Preferred language
                          <select
                            value={profileDraft.preferredLanguage}
                            onChange={(event) => setProfileDraft((current) => ({ ...current, preferredLanguage: event.target.value }))}
                            className={PROFILE_INPUT_CLASS}
                          >
                            <option value="en">English</option>
                            <option value="fr">French</option>
                            <option value="de">German</option>
                            <option value="ja">Japanese</option>
                          </select>
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col-reverse justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/50 sm:flex-row sm:px-7">
                    <button
                      type="button"
                      disabled={savingProfile || uploadingImage}
                      onClick={() => setProfileEditorOpen(false)}
                      className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-white disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile || uploadingImage}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:cursor-wait disabled:opacity-60"
                    >
                      <Save className="h-4 w-4" />
                      {savingProfile ? 'Saving...' : 'Save changes'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
