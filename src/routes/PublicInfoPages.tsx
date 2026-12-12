import { useState } from 'react';
import { toast } from 'sonner';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 space-y-6 sm:px-6 sm:py-16">
      <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
        About AeroNexa Aviation Platform
      </h1>
      <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
        AeroNexa unifies consumer flight reservations, corporate agency ticketing, airline fleet scheduling, customer resolution, and platform governance into one real-time PostgreSQL-backed SaaS architecture.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white">5 Roles</div>
          <div className="text-xs text-slate-500 mt-1">Strict RBAC Isolation</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white">10 Min</div>
          <div className="text-xs text-slate-500 mt-1">Atomic Seat Lock TTL</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white">6 Currencies</div>
          <div className="text-xs text-slate-500 mt-1">USD · EUR · GBP · SGD · JPY · CHF</div>
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 space-y-6 sm:px-6 sm:py-16">
      <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
        Contact AeroNexa Operations
      </h1>
      {submitted ? (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 p-6 text-sm text-emerald-700 dark:text-emerald-300">
          Inquiry logged. Our aviation partnership team will respond within one business day.
        </div>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fields = new FormData(form);
            setSubmitting(true);
            try {
              const response = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  name: fields.get('name'),
                  email: fields.get('email'),
                  message: fields.get('message'),
                }),
              });
              const result: unknown = await response.json();
              const errorMessage =
                typeof result === 'object' &&
                result !== null &&
                'error' in result &&
                typeof result.error === 'string'
                  ? result.error
                  : 'Inquiry could not be saved.';
              if (!response.ok) throw new Error(errorMessage);
              setSubmitted(true);
              toast.success('Message received');
            } catch (error) {
              toast.error(error instanceof Error ? error.message : 'Inquiry could not be saved.');
            } finally {
              setSubmitting(false);
            }
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
        >
          <input
            type="text"
            required
            name="name"
            placeholder="Full Name"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
          <input
            type="email"
            required
            name="email"
            placeholder="Work Email"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
          <textarea
            rows={4}
            required
            name="message"
            placeholder="How can our aviation team assist you?"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-slate-900 dark:bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-950"
          >
            {submitting ? 'Sending...' : 'Send Inquiry'}
          </button>
        </form>
      )}
    </div>
  );
}

export function LegalPage({ type }: { type: 'privacy' | 'terms' }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 space-y-5 sm:px-6 sm:py-16">
      <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
        {type === 'privacy' ? 'Privacy Policy' : 'Conditions of Carriage & Platform Terms'}
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
        {type === 'privacy'
          ? 'AeroNexa processes passenger manifest details, passport identifiers, and payment records strictly for electronic ticket issuance, airport security compliance, and customer support resolution. Authentication tokens are never persisted in insecure browser storage.'
          : 'All reservations issued through AeroNexa are subject to airline fare rules, automated refund tier windows (72h / 24h), and IATA electronic ticketing standards.'}
      </p>
    </div>
  );
}
