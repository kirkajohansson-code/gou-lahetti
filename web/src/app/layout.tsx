import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/context/CartContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { LiveOrdersProvider } from "@/context/LiveOrdersContext";
import { CartDrawer } from "@/components/CartDrawer";
import { Footer } from "@/components/Footer";
import { GuestWelcomeBar } from "@/components/GuestWelcomeBar";

export const metadata: Metadata = {
  title: "Ovikko Helsinki — Ruokaa ja tuotteita kotiovellesi",
  description:
    "Helsingin ravintolat, kahvilat, kaupat ja apteekit nopeasti kotiovellesi.",
  icons: {
    icon: "/images/ovikko-logo.jpg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fi">
      <body className="min-h-screen bg-white text-[#202125]">
        <LanguageProvider>
          <LiveOrdersProvider>
            <CartProvider>
              {children}
              <Footer />
              <CartDrawer />
              <GuestWelcomeBar />
            </CartProvider>
          </LiveOrdersProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
