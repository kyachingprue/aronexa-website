import { Link } from 'react-router-dom';
import Image from 'next/image';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import {
  type CurrencyCode,
  type LanguageCode,
  type ThemeMode,
  setCurrency,
  setLanguage,
  setThemeMode,
} from '../../store/slices/uiSlice.ts';

export function PublicFooter() {
  const dispatch = useAppDispatch();
  const { currency, language, theme } = useAppSelector((s) => s.ui);

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
      <div className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white">
              <Image
                src="/airplane-mode.png"
                alt=""
                width={36}
                height={36}
                className="h-8 w-8 rounded-full object-contain"
              />
              <span>AeroNexa</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xs">
              Global airline ticket reservation and multi-role aviation operations platform.
            </p>
            <div className="pt-2 flex flex-wrap gap-2">
              <select
                aria-label="Currency"
                value={currency}
                onChange={(e) => dispatch(setCurrency(e.target.value as CurrencyCode))}
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="SGD">SGD (S$)</option>
                <option value="JPY">JPY (¥)</option>
                <option value="CHF">CHF</option>
              </select>
              <select
                aria-label="Language"
                value={language}
                onChange={(e) => dispatch(setLanguage(e.target.value as LanguageCode))}
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="en">English</option>
                <option value="fr">Français</option>
                <option value="de">Deutsch</option>
                <option value="ja">日本語</option>
              </select>
              <select
                aria-label="Theme"
                value={theme}
                onChange={(e) => dispatch(setThemeMode(e.target.value as ThemeMode))}
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System</option>
              </select>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Platform</h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link to="/flights" className="hover:text-slate-900 dark:hover:text-white">Search Flights</Link></li>
              <li><Link to="/destinations" className="hover:text-slate-900 dark:hover:text-white">Destinations</Link></li>
              <li><Link to="/airlines" className="hover:text-slate-900 dark:hover:text-white">Partner Airlines</Link></li>
              <li><Link to="/offers" className="hover:text-slate-900 dark:hover:text-white">Fare Offers</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Company</h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link to="/about" className="hover:text-slate-900 dark:hover:text-white">About AeroNexa</Link></li>
              <li><Link to="/contact" className="hover:text-slate-900 dark:hover:text-white">Contact</Link></li>
              <li><Link to="/help" className="hover:text-slate-900 dark:hover:text-white">Help Center</Link></li>
              <li><Link to="/login" className="hover:text-slate-900 dark:hover:text-white">Portal Sign In</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Legal</h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link to="/privacy" className="hover:text-slate-900 dark:hover:text-white">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-slate-900 dark:hover:text-white">Terms of Carriage</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-200 dark:border-slate-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p>© {new Date().getFullYear()} AeroNexa Aviation Technologies. All rights reserved.</p>
          <p>IATA NDC Compliant Reservation Architecture</p>
        </div>
      </div>
    </footer>
  );
}
