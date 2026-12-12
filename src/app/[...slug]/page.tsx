import { Suspense } from "react";
import { notFound } from "next/navigation";
import ClientApp from "../ClientApp";

const APP_PATHS = [
  "flights",
  "booking",
  "destinations",
  "airlines",
  "offers",
  "about",
  "contact",
  "help",
  "privacy",
  "terms",
  "login",
  "register",
  "forgot-password",
  "dashboard/passenger",
  "dashboard/passenger/profile",
  "dashboard/agent",
  "dashboard/agent/profile",
  "dashboard/operator",
  "dashboard/operator/schedule",
  "dashboard/operator/create",
  "dashboard/operator/manifest",
  "dashboard/operator/fleet",
  "dashboard/operator/routes",
  "dashboard/operator/analytics",
  "dashboard/operator/profile",
  "dashboard/support",
  "dashboard/support/profile",
  "dashboard/admin",
  "dashboard/admin/profile",
];

export function generateStaticParams() {
  return APP_PATHS.map((path) => ({ slug: path.split("/") }));
}

export default function AppRoutePage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
          <div className="animate-pulse text-sky-500 font-semibold">Loading AeroNexa...</div>
        </div>
      }
    >
      <RouteApp params={params} />
    </Suspense>
  );
}

async function RouteApp({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  if (slug[0]?.toLowerCase() === "api") notFound();

  return <ClientApp />;
}
