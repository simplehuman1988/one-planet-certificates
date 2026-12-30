import type { Metadata } from "next";
import "./globals.css";
import { OneAppProvider } from "@/components/OneAppContext";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: "ONE — Earn 1 AED/Day, Gift 5 Free Eco-Certificates & Verified Vendors",
  description:
    "Complete 1 eco-action, watch 7 verified planet & brand videos daily to earn 1.00 AED, gift 5 free eco-certificates, and shop Trade-License Verified sustainable vendors."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <OneAppProvider>
          <AppShell>{children}</AppShell>
        </OneAppProvider>
      </body>
    </html>
  );
}
