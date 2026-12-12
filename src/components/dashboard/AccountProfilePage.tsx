import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
  BadgeCheck,
  BriefcaseBusiness,
  CalendarDays,
  Camera,
  Globe2,
  Heart,
  MapPin,
  Pencil,
  Phone,
  Save,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { updateUserProfile, type ClientUser } from '../../store/slices/authSlice.ts';

type ProfileDraft = {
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

const PROFILE_INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function createProfileDraft(user: ClientUser | null): ProfileDraft {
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

function getInitials(name: string | undefined): string {
  return (name ?? '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'AN';
}

function displayValue(value: string | null | undefined): string {
  return value?.trim() || 'Not added yet';
}

function roleTitle(role: ClientUser['role'] | undefined): string {
  switch (role) {
    case 'ADMIN':
      return 'Platform administrator';
    case 'AGENT':
      return 'Travel agency partner';
    case 'OPERATOR':
      return 'Airline operations';
    case 'SUPPORT':
      return 'Customer support specialist';
    case 'PASSENGER':
      return 'Traveler account';
    default:
      return 'AeroNexa account';
  }
}

function responseErrorMessage(value: unknown, fallback: string): string {
  if (typeof value !== 'object' || value === null || !('error' in value)) return fallback;
  return typeof value.error === 'string' ? value.error : fallback;
}

export function AccountProfilePage() {
  const dispatch = useAppDispatch();
  const { user, token } = useAppSelector((state) => state.auth);
  const [draft, setDraft] = useState(() => createProfileDraft(user));
  const [editorOpen, setEditorOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editorOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving && !uploading) setEditorOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editorOpen, saving, uploading]);

  const openEditor = () => {
    setDraft(createProfileDraft(user));
    setEditorOpen(true);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) {
      toast.error('Please sign in again to update your profile');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(draft),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(responseErrorMessage(result, 'Failed to save profile'));
      dispatch(updateUserProfile(draft));
      setEditorOpen(false);
      toast.success('Your profile has been updated');
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const image = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!image) return;
    if (!IMAGE_TYPES.has(image.type) || image.size === 0 || image.size > 5 * 1024 * 1024) {
      toast.error('Choose a JPG, PNG, or WebP image smaller than 5 MB');
      return;
    }
    if (!token) {
      toast.error('Please sign in again to upload a profile photo');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.set('image', image);
      const response = await fetch('/api/profile/image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(responseErrorMessage(result, 'Image upload failed'));
      if (
        typeof result !== 'object' ||
        result === null ||
        !('imageUrl' in result) ||
        typeof result.imageUrl !== 'string'
      ) {
        throw new Error('The image service returned an invalid response');
      }
      const imageUrl = result.imageUrl;
      setDraft((current) => ({ ...current, avatarUrl: imageUrl }));
      toast.success('Photo uploaded. Save your profile to keep it.');
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const profileDetails = [
    { label: 'Full name', value: user?.name, icon: UserRound },
    { label: 'Email address', value: user?.email, icon: BadgeCheck },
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
  ];
  const languageNames: Record<string, string> = {
    en: 'English',
    fr: 'French',
    de: 'German',
    ja: 'Japanese',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-600 dark:text-sky-400">
            Account
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            Profile settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage your account details and AeroNexa preferences.
          </p>
        </div>
        <button
          type="button"
          onClick={openEditor}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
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
              getInitials(user?.name)
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-100">
              {roleTitle(user?.role)}
            </p>
            <h2 className="mt-1 truncate font-display text-2xl font-bold">{user?.name || 'AeroNexa member'}</h2>
            <p className="mt-1 truncate text-sm text-sky-100">{user?.email}</p>
          </div>
          <div className="flex items-center gap-2 self-start rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-sm font-medium sm:self-center">
            <ShieldCheck className="h-4 w-4 text-emerald-200" />
            {user?.role ?? 'ACCOUNT'}
          </div>
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-3 border-t border-white/20 pt-5 sm:max-w-md">
          <div>
            <p className="text-xs text-sky-100">Account status</p>
            <p className="mt-1 text-lg font-semibold">Active</p>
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
              Your contact and identity details.
            </p>
          </div>
          <div className="grid gap-x-6 sm:grid-cols-2">
            {profileDetails.map(({ label, value, icon: Icon }) => (
              <div key={label} className="flex min-w-0 gap-3 border-b border-slate-100 py-4 dark:border-slate-800">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
                  <p className={`mt-1 break-words text-sm font-medium ${value ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'}`}>
                    {displayValue(value)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-5 xl:col-span-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="mb-5">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Preferences
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Personalize your AeroNexa experience.
              </p>
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                  <Globe2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Language</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {languageNames[user?.preferredLanguage ?? 'en'] ?? user?.preferredLanguage ?? 'English'}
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
                onClick={openEditor}
                className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-sky-400 hover:text-sky-700 dark:border-slate-700 dark:text-slate-200 dark:hover:text-sky-300"
              >
                <Pencil className="h-4 w-4" />
                Update preferences
              </button>
            </div>
          </div>

          {user?.role === 'AGENT' && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <BriefcaseBusiness className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Agency profile</h2>
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {displayValue(user.agentAgencyName)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Commission rate: {user.commissionRate ? `${user.commissionRate}%` : 'Not set'}
              </p>
            </div>
          )}
        </section>
      </div>

      {editorOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving && !uploading) setEditorOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-profile-editor-title"
            className="my-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-7">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-600 dark:text-sky-400">
                  Profile settings
                </p>
                <h2 id="account-profile-editor-title" className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                  Edit account information
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Update the personal details saved to your account.
                </p>
              </div>
              <button
                type="button"
                disabled={saving || uploading}
                onClick={() => setEditorOpen(false)}
                aria-label="Close profile editor"
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="max-h-[calc(100vh-12rem)] space-y-6 overflow-y-auto px-5 py-6 sm:px-7">
                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-950/40">
                  <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sky-100 text-lg font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                    {draft.avatarUrl ? (
                      <Image src={draft.avatarUrl} alt="Profile photo preview" width={64} height={64} unoptimized className="h-full w-full object-cover" />
                    ) : (
                      getInitials(draft.name)
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">Profile photo</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">JPG, PNG, or WebP. Maximum 5 MB.</p>
                  </div>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                  <div className="flex items-center gap-2">
                    {draft.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setDraft((current) => ({ ...current, avatarUrl: '' }))}
                        className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Remove
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => imageInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-sky-400 disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <Camera className={`h-4 w-4 ${uploading ? 'animate-pulse' : ''}`} />
                      {uploading ? 'Uploading...' : 'Upload photo'}
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Personal details</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                      Full name <span className="text-rose-500">*</span>
                      <input
                        required
                        minLength={2}
                        maxLength={100}
                        value={draft.name}
                        onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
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
                        value={draft.phone}
                        onChange={(event) => setDraft((current) => ({ ...current, phone: event.target.value }))}
                        className={PROFILE_INPUT_CLASS}
                        placeholder="+1 555 0100"
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                      Date of birth
                      <input
                        type="date"
                        value={draft.dateOfBirth}
                        onChange={(event) => setDraft((current) => ({ ...current, dateOfBirth: event.target.value }))}
                        className={PROFILE_INPUT_CLASS}
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                      Gender
                      <select
                        value={draft.gender}
                        onChange={(event) => setDraft((current) => ({ ...current, gender: event.target.value }))}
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
                        value={draft.nationality}
                        onChange={(event) => setDraft((current) => ({ ...current, nationality: event.target.value }))}
                        className={PROFILE_INPUT_CLASS}
                        placeholder="Your nationality"
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 sm:col-span-2">
                      Street address
                      <input
                        maxLength={200}
                        value={draft.address}
                        onChange={(event) => setDraft((current) => ({ ...current, address: event.target.value }))}
                        className={PROFILE_INPUT_CLASS}
                        placeholder="Street address (optional)"
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                      City
                      <input
                        maxLength={100}
                        value={draft.city}
                        onChange={(event) => setDraft((current) => ({ ...current, city: event.target.value }))}
                        className={PROFILE_INPUT_CLASS}
                        placeholder="City"
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                      Country
                      <input
                        maxLength={100}
                        value={draft.country}
                        onChange={(event) => setDraft((current) => ({ ...current, country: event.target.value }))}
                        className={PROFILE_INPUT_CLASS}
                        placeholder="Country"
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Preferences</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                      Preferred currency
                      <select
                        value={draft.preferredCurrency}
                        onChange={(event) => setDraft((current) => ({ ...current, preferredCurrency: event.target.value }))}
                        className={PROFILE_INPUT_CLASS}
                      >
                        {['USD', 'EUR', 'GBP', 'SGD', 'JPY', 'CHF'].map((currency) => (
                          <option key={currency} value={currency}>{currency}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                      Preferred language
                      <select
                        value={draft.preferredLanguage}
                        onChange={(event) => setDraft((current) => ({ ...current, preferredLanguage: event.target.value }))}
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
                  disabled={saving || uploading}
                  onClick={() => setEditorOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-white disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:cursor-wait disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
