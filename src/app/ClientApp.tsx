"use client";

import dynamic from "next/dynamic";

const App = dynamic(() => import("../App.tsx"), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
      <div className="animate-pulse text-sky-500 font-semibold">Loading AeroNexa...</div>
    </div>
  ),
});

export default function ClientApp() {
  return <App />;
}
