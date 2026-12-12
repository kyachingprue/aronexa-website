import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "aeronexa-project",
  description: "Aeronexa airline booking platform",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
