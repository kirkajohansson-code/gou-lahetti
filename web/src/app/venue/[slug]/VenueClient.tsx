"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, ExternalLink, MapPin, Plus, Search, Star, Truck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { VenueLogo } from "@/components/VenueLogo";
import { ItemModal } from "@/components/ItemModal";
import { loadMerchantCategories } from "@/components/MerchantMenuBuilder";
import { formatEur, getVenueBySlug } from "@/lib/venues";
import type { MenuCategory, MenuItem } from "@/types/schema";

export function VenueClient({ slug }: { slug: string }) {
  const baseVenue = getVenueBySlug(slug);
  const [customCategories, setCustomCategories] = useState<MenuCategory[] | null>(null);
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [menuSearch, setMenuSearch] = useState("");

  useEffect(() => {
    if (!baseVenue) return;
    const saved = loadMerchantCategories(baseVenue.id);
    if (saved && saved.length > 0) {
      setCustomCategories(saved);
    }
  }, [baseVenue]);

  const venue = baseVenue
    ? { ...baseVenue, categories: customCategories ?? baseVenue.categories }
    : undefined;

  if (!venue) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <main className="mx-auto max-w-3xl px-4 py-20 text-center">
          <h1 className="text-2xl font-bold text-gray-900">
            Toimipaikkaa ei löytynyt
          </h1>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#003da5] px-5 py-2.5 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Takaisin etusivulle
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pb-16">
      <Navbar />

      {/* Venue Hero */}
      <div className="relative h-60 w-full bg-gray-900 sm:h-72">
        {venue.coverImageUrl && (
          <img
            src={venue.coverImageUrl}
            alt={venue.name}
            className="h-full w-full object-cover opacity-80"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-4 pb-6 text-white sm:px-6">
          <Link
            href="/"
            className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur hover:bg-white/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kaikki toimipaikat
          </Link>
          <div className="flex items-center gap-4">
            <VenueLogo
              src={venue.logoUrl}
              alt={`${venue.name} logo`}
              className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/40 bg-white p-2 shadow-lg"
            />
            <div className="min-w-0">
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                {venue.name}
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-white/90">
                {venue.descriptionFi}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-medium text-white/90">
            <span className="flex items-center gap-1">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {venue.rating.toFixed(1)} ({venue.reviewCount})
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {venue.estimatedDeliveryMin}–{venue.estimatedDeliveryMax} min
            </span>
            <span className="flex items-center gap-1">
              <Truck className="h-4 w-4" />
              Kuljetus{" "}
              {venue.deliveryFeeCents === 0
                ? "0,00 €"
                : formatEur(venue.deliveryFeeCents)}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {venue.address}, {venue.city}
            </span>
            {venue.website && (
              <a
                href={venue.website}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 underline hover:text-white"
              >
                Verkkosivu <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Sticky category tabs + in-store search */}
      <div className="sticky top-16 z-30 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {venue.categories.map((cat) => (
              <a
                key={cat.id}
                href={`#cat-${cat.id}`}
                onClick={() => setActiveCategory(cat.id)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  activeCategory === cat.id
                    ? "bg-[#e8f0fe] text-[#002b75]"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                {cat.nameFi}
              </a>
            ))}
          </div>
          <div className="relative hidden w-64 shrink-0 sm:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
              placeholder={`Etsi myymälästä ${venue.name}...`}
              className="w-full rounded-full border border-gray-200 bg-gray-100/80 py-1.5 pl-9 pr-3 text-xs text-gray-900 placeholder:text-gray-500 focus:border-[#003da5] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Menu categories & items (Wolt 3-column grid) */}
      <main className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
        {venue.categories.map((cat) => {
          const q = menuSearch.trim().toLowerCase();
          const visibleItems = q
            ? cat.items.filter(
                (i) =>
                  i.nameFi.toLowerCase().includes(q) ||
                  i.descriptionFi.toLowerCase().includes(q)
              )
            : cat.items;
          if (visibleItems.length === 0) return null;
          return (
            <section key={cat.id} id={`cat-${cat.id}`} className="scroll-mt-32">
              <h2 className="mb-4 text-2xl font-extrabold text-gray-900">
                {cat.nameFi}
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {visibleItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveItem(item)}
                    className="group relative flex items-stretch justify-between gap-3 rounded-2xl border border-gray-200/70 bg-white p-4 text-left shadow-xs transition hover:border-[#003da5]/40 hover:shadow-md"
                  >
                    <div className="flex min-w-0 flex-1 flex-col justify-between pr-1">
                      <div>
                        <h3 className="line-clamp-1 text-sm font-bold text-gray-900 group-hover:text-[#003da5]">
                          {item.nameFi}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-500">
                          {item.descriptionFi}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#003da5]">
                          {formatEur(item.priceCents)}
                        </span>
                        {item.dietaryTags.slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-gray-50">
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.nameFi}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      )}
                      <span className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-lg bg-[#e8f0fe] text-[#003da5] shadow-xs transition group-hover:bg-[#003da5] group-hover:text-white">
                        <Plus className="h-4 w-4" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </main>

      <ItemModal
        venue={venue}
        item={activeItem}
        onClose={() => setActiveItem(null)}
      />
    </div>
  );
}
