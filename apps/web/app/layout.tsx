import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "NoticeFox — Send it certified. Get taken seriously.",
  description:
    "Turn 'they won't pay me' into a court-ready demand letter: generated for your state, sent certified mail, with delivery proof a court will accept.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-surface text-ink antialiased">{children}</body>
    </html>
  );
}
