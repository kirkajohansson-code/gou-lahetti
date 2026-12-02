"use client";

import React from "react";
import Link from "next/link";
import { MapPin, Search, ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatEur } from "@/lib/venues";

interface NavbarProps {
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onLogoClick?: () => void;
}

export function Navbar({
  searchQuery = "",
  onSearchChange,
  onLogoClick,
}: NavbarProps) {
  const { totalCount, totalCents, setIsCartOpen } = useCart();

  return (
    <div className="sticky top-0 z-40">
      {/* Foodora-style top banner in vibrant Chiquita Banana Yellow (#ffd100) */}
      <div className="bg-[#ffd100] px-4 py-2 text-[#002b75]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-3 text-xs font-extrabold">
          <Link
            href="/couriers"
            className="rounded-lg border border-[#002b75]/40 px-3.5 py-1 uppercase tracking-wide transition hover:bg-[#002b75] hover:text-[#ffd100]"
          >
            Ryhdy lähetiksi
          </Link>
          <Link
            href="/merchant"
            className="rounded-lg border border-[#002b75]/40 px-3.5 py-1 uppercase tracking-wide transition hover:bg-[#002b75] hover:text-[#ffd100]"
          >
            Ravintolakumppaniksi
          </Link>
          <Link
            href="/courier-app"
            className="hidden rounded-lg border border-[#002b75]/30 px-3 py-1 uppercase tracking-wide transition hover:bg-[#002b75] hover:text-[#ffd100] sm:inline-block"
          >
            Lähettisovellus
          </Link>
          <Link
            href="/admin"
            className="hidden rounded-lg border border-[#002b75]/30 px-3 py-1 uppercase tracking-wide transition hover:bg-[#002b75] hover:text-[#ffd100] md:inline-block"
          >
            Admin
          </Link>
        </div>
      </div>

      {/* Crisp white main header */}
      <header className="border-b border-gray-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            onClick={() => {
              onLogoClick?.();
              if (typeof window !== "undefined") {
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            className="flex items-center gap-2 text-2xl font-black tracking-tight text-[#003da5]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ffd100] text-lg text-[#002b75] shadow-xs">
              G
            </span>
            <span>Gou</span>
          </Link>

          <div className="hidden items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-3.5 py-1.5 text-sm font-semibold text-gray-800 md:flex">
            <MapPin className="h-4 w-4 text-[#003da5]" />
            <span>Helsinki • Espoo • Vantaa • Turku • Tampere</span>
          </div>

          {onSearchChange && (
            <div className="relative hidden max-w-sm flex-1 lg:block">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Hae ravintoloita ja annoksia..."
                className="w-full rounded-full border border-gray-200 bg-gray-50 py-2 pl-10 pr-4 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#003da5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#003da5]/15"
              />
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("gou:open-auth"))}
              className="hidden rounded-full border border-gray-300 bg-white px-3.5 py-2 text-xs font-bold text-gray-800 transition hover:bg-gray-50 md:inline-flex"
            >
              Kirjaudu
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("gou:open-auth"))}
              className="hidden rounded-full bg-[#ffd100] px-3.5 py-2 text-xs font-extrabold text-[#002b75] shadow-xs transition hover:bg-[#ffdb33] lg:inline-flex"
            >
              Rekisteröidy
            </button>
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="flex items-center gap-2 rounded-full bg-[#003da5] px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#002b75]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Ostoskori</span>
              {totalCount > 0 && (
                <span className="flex items-center gap-1.5 rounded-full bg-[#ffd100] px-2 py-0.5 text-xs font-black text-[#002b75]">
                  <span>{totalCount}</span>
                  <span>•</span>
                  <span>{formatEur(totalCents)}</span>
                </span>
              )}
            </button>
          </div>
        </div>
      </header>
    </div>
  );
}
