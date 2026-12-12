"use client";

import dynamic from "next/dynamic";
import { LoadingIndicator } from "../components/shared/LoadingIndicator";

const App = dynamic(() => import("../App.tsx"), {
  ssr: false,
  loading: () => (
    <LoadingIndicator className="min-h-screen bg-slate-50 dark:bg-slate-950" size="large" />
  ),
});

export default function ClientApp() {
  return <App />;
}
