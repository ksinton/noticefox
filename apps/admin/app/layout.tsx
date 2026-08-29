import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "NoticeFox Admin",
  robots: { index: false, follow: false },   // unadvertised, noindex (§14)
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-fox-dark text-white antialiased">{children}</body>
    </html>
  );
}
