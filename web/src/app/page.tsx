"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Clock, Star, Truck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import {
  fetchVenues,
  formatEur,
  getHelsinkiDistrict,
  getLocalVenues,
  HELSINKI_DISTRICTS,
} from "@/lib/venues";
import type { Venue, VenueType } from "@/types/schema";

const VENUE_TYPE_TABS: {
  id: "all" | VenueType;
  label: string;
  emoji: string;
  bg: string;
}[] = [
  { id: "all", label: "Kaikki", emoji: "✨", bg: "bg-sky-50" },
  { id: "restaurant", label: "Ravintolat", emoji: "🍝", bg: "bg-amber-50" },
  { id: "fast_food", label: "Pikaruoka", emoji: "🍔", bg: "bg-orange-50" },
  { id: "grocery", label: "Kaupat", emoji: "🥑", bg: "bg-lime-50" },
  { id: "pharmacy", label: "Apteekit", emoji: "💊", bg: "bg-rose-50" },
  { id: "cafe", label: "Kahvilat", emoji: "☕", bg: "bg-stone-100" },
  { id: "bakery", label: "Leipomot", emoji: "🥐", bg: "bg-yellow-50" },
  { id: "beauty", label: "Kauneus", emoji: "🧴", bg: "bg-purple-50" },
  { id: "pets", label: "Lemmikit", emoji: "🐾", bg: "bg-orange-50" },
  { id: "electronics", label: "Elektroniikka", emoji: "🎧", bg: "bg-indigo-50" },
  { id: "toys", label: "Lelut", emoji: "🧸", bg: "bg-pink-50" },
  { id: "home", label: "Koti & DIY", emoji: "🪴", bg: "bg-emerald-50" },
  { id: "flowers", label: "Kukat", emoji: "💐", bg: "bg-green-50" },
  { id: "fashion", label: "Vaatteet", emoji: "👕", bg: "bg-cyan-50" },
];

const CITIES = ["Kaikki", "Helsinki", "Espoo", "Vantaa", "Turku", "Tampere"] as const;

interface BrandLogoStyle {
  match: string;
  bg: string;
  text: string;
  shortLabel: string;
  domain?: string;
}

const BRAND_LOGOS: BrandLogoStyle[] = [
  { match: "mcdonald", bg: "bg-[#1b4d2e]", text: "text-[#ffbc0d]", shortLabel: "M", domain: "mcdonalds.com" },
  { match: "burger king", bg: "bg-[#f5ebdc]", text: "text-[#d62300]", shortLabel: "BK", domain: "burgerking.fi" },
  { match: "hesburger", bg: "bg-[#e31837]", text: "text-white", shortLabel: "★ H ★", domain: "hesburger.fi" },
  { match: "bastard burgers", bg: "bg-[#111111]", text: "text-[#facc15]", shortLabel: "BB", domain: "bastardburgers.com" },
  { match: "naughty brgr", bg: "bg-[#1f2937]", text: "text-[#fb7185]", shortLabel: "NB", domain: "naughtybrgr.com" },
  { match: "robert's coffee", bg: "bg-[#3b2314]", text: "text-[#f3e5d8]", shortLabel: "RC", domain: "robertscoffee.com" },
  { match: "k-market", bg: "bg-[#ff6600]", text: "text-white", shortLabel: "K", domain: "k-ruoka.fi" },
  { match: "alepa", bg: "bg-[#facc15]", text: "text-[#111827]", shortLabel: "Alepa", domain: "s-kaupat.fi" },
  { match: "siipiweikot", bg: "bg-[#b91c1c]", text: "text-white", shortLabel: "SW", domain: "siipiweikot.fi" },
  { match: "cafe ekberg", bg: "bg-[#1e3a5f]", text: "text-[#fde68a]", shortLabel: "1852", domain: "ekberg.fi" },
];

function getBrandStyle(venue: Venue): BrandLogoStyle {
  const n = venue.name.toLowerCase();
  const found = BRAND_LOGOS.find((b) => n.includes(b.match));
  if (found) return found;
  const initials = venue.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  return { match: "", bg: "bg-[#003da5]", text: "text-white", shortLabel: initials || "G" };
}

type SortOption = "popular" | "fastest" | "cheapest" | "rating";

function VenueCard({ venue }: { venue: Venue }) {
  return (
    <Link
      href={`/venue/${venue.slug}`}
      className="group overflow-hidden rounded-2xl border border-gray-200/70 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-gray-100">
        {venue.coverImageUrl && (
          <img
            src={venue.coverImageUrl}
            alt={venue.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        )}
        <div className="absolute right-2.5 top-2.5 rounded-lg bg-white/95 px-2 py-0.5 text-[11px] font-bold text-gray-900 shadow-xs">
          {venue.estimatedDeliveryMin}–{venue.estimatedDeliveryMax} min
        </div>
      </div>

      <div className="p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-gray-900 group-hover:text-[#003da5]">
              {venue.name}
            </h3>
            <p className="mt-0.5 truncate text-xs text-gray-500">
              {venue.cuisines.slice(0, 2).join(" • ")} • {venue.city}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-gray-100 px-1.5 py-0.5 text-xs font-bold text-gray-800">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            <span>{venue.rating.toFixed(1)}</span>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between border-t border-gray-100 pt-2 text-xs text-gray-500">
          <span className="flex items-center gap-1 font-semibold text-gray-700">
            <Truck className="h-3.5 w-3.5 text-[#003da5]" />
            {venue.deliveryFeeCents === 0 ? "0,00 €" : formatEur(venue.deliveryFeeCents)}
          </span>
          <span className="flex items-center gap-1 text-[11px]">
            <Clock className="h-3 w-3" />
            {"€".repeat(venue.priceRange)}
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function HomePage() {
  const [venues, setVenues] = useState<Venue[]>(() => getLocalVenues());
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState<string>("Kaikki");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("Kaikki");
  const [selectedType, setSelectedType] = useState<"all" | VenueType>("all");
  const [onlyFreeDelivery, setOnlyFreeDelivery] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("popular");
  const [visibleCount, setVisibleCount] = useState(24);

  useEffect(() => {
    fetchVenues().then((data) => {
      if (data.length > 0) setVenues(data);
    });
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return venues
      .filter((v) => {
        if (selectedCity !== "Kaikki" && v.city !== selectedCity) return false;
        if (
          selectedCity === "Helsinki" &&
          selectedDistrict !== "Kaikki" &&
          getHelsinkiDistrict(v) !== selectedDistrict
        ) {
          return false;
        }
        if (selectedType !== "all" && v.venueType !== selectedType) return false;
        if (onlyFreeDelivery && v.deliveryFeeCents !== 0) return false;
        if (!q) return true;
        return (
          v.name.toLowerCase().includes(q) ||
          v.address.toLowerCase().includes(q) ||
          v.cuisines.some((c) => c.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (sortBy === "fastest") return a.estimatedDeliveryMin - b.estimatedDeliveryMin;
        if (sortBy === "cheapest") return a.deliveryFeeCents - b.deliveryFeeCents;
        if (sortBy === "rating") return b.rating - a.rating;
        return b.reviewCount - a.reviewCount;
      });
  }, [venues, searchQuery, selectedCity, selectedDistrict, selectedType, onlyFreeDelivery, sortBy]);

  const featuredBrands = useMemo(
    () =>
      venues
        .filter((v) => BRAND_LOGOS.some((b) => v.name.toLowerCase().includes(b.match)))
        .filter(
          (v, idx, arr) =>
            arr.findIndex(
              (x) => x.name.toLowerCase().split(" ")[0] === v.name.toLowerCase().split(" ")[0]
            ) === idx
        )
        .slice(0, 8),
    [venues]
  );

  const fastestVenues = useMemo(
    () =>
      [...filtered]
        .sort((a, b) => a.estimatedDeliveryMin - b.estimatedDeliveryMin)
        .slice(0, 4),
    [filtered]
  );

  const isFiltering = Boolean(
    searchQuery || selectedType !== "all" || onlyFreeDelivery || selectedCity !== "Kaikki"
  );

  return (
    <div className="min-h-screen bg-white">
      <Navbar searchQuery={searchQuery} onSearchChange={setSearchQuery} />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Clean, airy Banana Yellow Promo Hero */}
        <section className="mb-8 rounded-3xl border-2 border-[#ffd100] bg-gradient-to-r from-[#fff9db] via-[#fff3b0] to-[#ffd100] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-black tracking-tight text-[#002b75] sm:text-4xl">
                Ruokaa ja kauppaostokset kotiovellesi
              </h1>
              <p className="mt-1.5 text-sm font-semibold text-[#002b75]/80">
                Valitse kaupunki ja tilaa suosikeistasi 0 € aloituskuljetuksella.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CITIES.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => {
                    setSelectedCity(city);
                    setSelectedDistrict("Kaikki");
                    setVisibleCount(24);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                    selectedCity === city
                      ? "bg-[#003da5] text-white shadow-xs"
                      : "bg-white/80 text-[#002b75] hover:bg-white"
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
          </div>

          {selectedCity === "Helsinki" && (
            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#002b75]/10 pt-3">
              <button
                type="button"
                onClick={() => setSelectedDistrict("Kaikki")}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  selectedDistrict === "Kaikki"
                    ? "bg-[#003da5] text-white"
                    : "bg-white/75 text-[#002b75] hover:bg-white"
                }`}
              >
                Kaikki kaupunginosat
              </button>
              {HELSINKI_DISTRICTS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDistrict(d)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    selectedDistrict === d
                      ? "bg-[#003da5] text-white"
                      : "bg-white/75 text-[#002b75] hover:bg-white"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Clean 14-icon vertical strip */}
        <section className="mb-10 grid grid-cols-4 gap-2.5 pt-1 sm:grid-cols-7 lg:grid-cols-14">
          {VENUE_TYPE_TABS.map((tab) => {
            const active = selectedType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSelectedType(tab.id);
                  setVisibleCount(24);
                }}
                className="group flex flex-col items-center gap-1.5 text-center"
              >
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl text-2xl transition ${tab.bg} ${
                    active ? "ring-2 ring-[#003da5] ring-offset-2" : "group-hover:scale-105"
                  }`}
                >
                  {tab.emoji}
                </div>
                <span
                  className={`text-[11px] leading-tight ${
                    active ? "font-bold text-[#002b75]" : "font-medium text-gray-700"
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </section>

        {/* Curated rows when not actively searching */}
        {!isFiltering && (
          <>
            {featuredBrands.length > 0 && (
              <section className="mb-10">
                <h2 className="mb-4 text-xl font-extrabold text-gray-900">
                  Suositut ravintolat
                </h2>
                <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
                  {featuredBrands.map((venue) => {
                    const brand = getBrandStyle(venue);
                    return (
                      <Link
                        key={venue.id}
                        href={`/venue/${venue.slug}`}
                        className="group flex w-40 shrink-0 flex-col overflow-hidden rounded-2xl border border-gray-200/70 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div
                          className={`flex h-36 w-full items-center justify-center p-4 ${brand.bg} ${brand.text}`}
                        >
                          {brand.domain ? (
                            <img
                              src={`https://www.google.com/s2/favicons?domain=${brand.domain}&sz=128`}
                              alt={venue.name}
                              className="h-20 w-20 rounded-2xl object-contain transition duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <span className="text-3xl font-black">{brand.shortLabel}</span>
                          )}
                        </div>
                        <div className="truncate bg-white px-3 py-2.5 text-xs font-bold text-gray-900">
                          {venue.name}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {fastestVenues.length > 0 && (
              <section className="mb-10">
                <h2 className="mb-4 text-xl font-extrabold text-gray-900">
                  Nopein toimitus lähelläsi
                </h2>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {fastestVenues.map((v) => (
                    <VenueCard key={v.id} venue={v} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {/* Minimal filter bar + paginated venue grid */}
        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-gray-900">
              {selectedCity === "Kaikki" ? "Kaikki toimipaikat" : selectedCity}{" "}
              <span className="text-sm font-semibold text-gray-400">
                ({filtered.length})
              </span>
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyFreeDelivery((v) => !v)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                  onlyFreeDelivery
                    ? "border-[#003da5] bg-[#e8f0fe] text-[#003da5]"
                    : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                }`}
              >
                0 € kuljetus
              </button>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-full border border-gray-200 bg-white px-3.5 py-1.5 text-xs font-bold text-gray-700 focus:border-[#003da5] focus:outline-none"
              >
                <option value="popular">Suosituimmat</option>
                <option value="fastest">Nopein toimitus</option>
                <option value="cheapest">Edullisin kuljetus</option>
                <option value="rating">Paras arvosana</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 py-14 text-center text-gray-500">
              <p className="font-bold text-gray-700">Ei hakutuloksia</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedType("all");
                  setSelectedCity("Kaikki");
                  setOnlyFreeDelivery(false);
                }}
                className="mt-3 rounded-full bg-[#003da5] px-4 py-1.5 text-xs font-bold text-white"
              >
                Tyhjennä suodattimet
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {filtered.slice(0, visibleCount).map((venue) => (
                  <VenueCard key={venue.id} venue={venue} />
                ))}
              </div>

              {visibleCount < filtered.length && (
                <div className="mt-8 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + 24)}
                    className="rounded-full border-2 border-[#003da5] bg-white px-6 py-2.5 text-sm font-extrabold text-[#003da5] transition hover:bg-[#003da5] hover:text-white"
                  >
                    Näytä lisää toimipaikkoja ({filtered.length - visibleCount} jäljellä)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
