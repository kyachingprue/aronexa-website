import type { LanguageCode } from '../store/slices/uiSlice.ts';

const TRANSLATIONS: Record<LanguageCode, Record<string, string>> = {
  en: {
    heroHeadline: 'Precision Aviation Booking & Global Flight Operations.',
    heroSub: 'Reserve confirmed seats, manage multi-leg itineraries, and orchestrate airline fleets from one unified platform.',
    searchFlights: 'Search Flights',
    homeNav: 'Home',
    flightsNav: 'Flights',
    destinationsNav: 'Destinations',
    airlinesNav: 'Airlines',
    offersNav: 'Offers',
    helpNav: 'Help',
    signIn: 'Sign In',
    openDashboard: 'Open Workspace',
  },
  fr: {
    heroHeadline: 'Réservation Aérienne de Précision & Opérations Mondiales.',
    heroSub: 'Réservez vos sièges confirmés, gérez vos itinéraires et pilotez les flottes aériennes depuis une seule plateforme.',
    searchFlights: 'Rechercher des vols',
    homeNav: 'Accueil',
    flightsNav: 'Vols',
    destinationsNav: 'Destinations',
    airlinesNav: 'Compagnies',
    offersNav: 'Offres',
    helpNav: 'Aide',
    signIn: 'Connexion',
    openDashboard: 'Espace de travail',
  },
  de: {
    heroHeadline: 'Präzise Flugbuchung & Globale Luftfahrt-Operationen.',
    heroSub: 'Reservieren Sie bestätigte Sitzplätze, verwalten Sie Reiserouten und steuern Sie Flotten zentral.',
    searchFlights: 'Flüge suchen',
    homeNav: 'Startseite',
    flightsNav: 'Flüge',
    destinationsNav: 'Reiseziele',
    airlinesNav: 'Airlines',
    offersNav: 'Angebote',
    helpNav: 'Hilfe',
    signIn: 'Anmelden',
    openDashboard: 'Arbeitsbereich',
  },
  ja: {
    heroHeadline: '高精度航空券予約 & グローバル運航管理プラットフォーム',
    heroSub: 'リアルタイム座席指定、複数区間予約、航空会社フリート運航を単一のプラットフォームで統合管理。',
    searchFlights: 'フライトを検索',
    homeNav: 'ホーム',
    flightsNav: 'フライト',
    destinationsNav: '就航都市',
    airlinesNav: '航空会社',
    offersNav: '特典・割引',
    helpNav: 'ヘルプ',
    signIn: 'ログイン',
    openDashboard: 'ワークスペース',
  },
};

export function t(lang: LanguageCode, key: string): string {
  return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? key;
}
