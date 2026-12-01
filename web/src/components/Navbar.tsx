"use client";

import React from "react";
import Link from "next/link";
import { MapPin, Search, ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatEur } from "@/lib/venues";

interface NavbarProps {
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

export function Navbar({ searchQuery = "", onSearchChange }: NavbarProps) {
  const { totalCount, totalCents, setIsCartOpen } = useCart();

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="flex items-center gap-1.5 text-2xl font-extrabold tracking-tight text-[#003da5]"
          >
            <span>Gou</span>
            <span className="rounded-md bg-[#ffd100] px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#002b75]">
              Helsinki
            </span>
          </Link>

          <div className="hidden items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 md:flex">
            <MapPin className="h-4 w-4 text-[#003da5]" />
            <span>Helsinki, Keskusta</span>
          </div>
        </div>

        {onSearchChange && (
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Hae ravintoloita, annoksia tai kauppoja..."
              className="w-full rounded-full border border-gray-200 bg-gray-50 py-2 pl-10 pr-4 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#003da5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#003da5]/20"
            />
          </div>
        )}

        <div className="flex items-center gap-3">
          <Link
            href="/couriers"
            className="hidden rounded-full px-3 py-1.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-100 hover:text-[#003da5] sm:inline-block"
          >
            Ryhdy lähetiksi
          </Link>

          <Link
            href="/courier-app"
            className="hidden rounded-full px-3 py-1.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-100 hover:text-[#003da5] xl:inline-block"
          >
            Lähettisovellus
          </Link>

          <Link
            href="/merchant"
            className="hidden rounded-full px-3 py-1.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-100 hover:text-[#003da5] lg:inline-block"
          >
            Kauppiaalle
          </Link>

          <Link
            href="/admin"
            className="hidden rounded-full px-3 py-1.5 text-sm font-semibold text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 md:inline-block"
          >
            Admin
          </Link>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="flex items-center gap-2 rounded-full bg-[#003da5] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#002b75]"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Ostoskori</span>
            {totalCount > 0 && (
              <span className="flex items-center gap-1.5 rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold">
                <span>{totalCount}</span>
                <span>•</span>
                <span>{formatEur(totalCents)}</span>
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
