"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Clock, LayoutGrid, List, SlidersHorizontal, Star, Truck } from "lucide-react";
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
    { id: "grocery", label: "Päivittäistavarat", emoji: "🥑", bg: "bg-lime-50" },
    { id: "pharmacy", label: "Apteekit & terveys", emoji: "💊", bg: "bg-rose-50" },
    { id: "cafe", label: "Kahvilat", emoji: "☕", bg: "bg-stone-100" },
    { id: "bakery", label: "Leipomot", emoji: "🥐", bg: "bg-yellow-50" },
    { id: "beauty", label: "Kauneus", emoji: "🧴", bg: "bg-purple-50" },
    { id: "pets", label: "Lemmikit", emoji: "🐾", bg: "bg-orange-50" },
    { id: "electronics", label: "Elektroniikka", emoji: "🎧", bg: "bg-indigo-50" },
    { id: "toys", label: "Lelut & lapset", emoji: "🧸", bg: "bg-pink-50" },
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
  return {
    match: "",
    bg: "bg-[#003da5]",
    text: "text-white",
    shortLabel: initials || "G",
  };
}

type SortOption = "popular" | "fastest" | "cheapest" | "rating";

export default function HomePage() {
  const [venues, setVenues] = useState<Venue[]>(() => getLocalVenues());
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState<string>("Kaikki");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("Kaikki");
  const [selectedType, setSelectedType] = useState<"all" | VenueType>("all");
  const [selectedCuisine, setSelectedCuisine] = useState<string | null>(null);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [onlyFreeDelivery, setOnlyFreeDelivery] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState<"delivery" | "pickup">("delivery");
  const [viewMode, setViewMode] = useState<"grid" | "carousel">("grid");
  const [sortBy, setSortBy] = useState<SortOption>("popular");

  useEffect(() => {
    fetchVenues().then((data) => {
      if (data.length > 0) setVenues(data);
    });
  }, []);

  const allCuisines = useMemo(() => {
    const set = new Set<string>();
    venues.forEach((v) => v.cuisines.forEach((c) => set.add(c)));
    return Array.from(set).sort();
  }, [venues]);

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
        if (selectedCuisine && !v.cuisines.includes(selectedCuisine))
          return false;
        if (onlyOpen && !v.isOpen) return false;
        if (onlyFreeDelivery && v.deliveryFeeCents !== 0) return false;
        if (!q) return true;
        const inVenue =
          v.name.toLowerCase().includes(q) ||
          v.descriptionFi.toLowerCase().includes(q) ||
          v.address.toLowerCase().includes(q) ||
          v.cuisines.some((c) => c.toLowerCase().includes(q));
        const inMenu = v.categories.some((cat) =>
          cat.items.some(
            (i) =>
              i.nameFi.toLowerCase().includes(q) ||
              i.nameEn.toLowerCase().includes(q)
          )
        );
        return inVenue || inMenu;
      })
      .sort((a, b) => {
        if (sortBy === "fastest")
          return a.estimatedDeliveryMin - b.estimatedDeliveryMin;
        if (sortBy === "cheapest")
          return a.deliveryFeeCents - b.deliveryFeeCents;
        if (sortBy === "rating") return b.rating - a.rating;
        return b.reviewCount - a.reviewCount;
      });
  }, [venues, searchQuery, selectedCity, selectedDistrict, selectedType, selectedCuisine, onlyOpen, onlyFreeDelivery, sortBy]);

  return (
    <div className="min-h-screen bg-white">
      <Navbar searchQuery={searchQuery} onSearchChange={setSearchQuery} />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Foodora-style clean sub-nav bar: Kotiinkuljetus | Nouto | Gou Market + City pills */}
        <div className="mb-6 border-b border-gray-200 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => {
                  setDeliveryMode("delivery");
                  setSelectedType("all");
                }}
                className={`border-b-2 pb-2.5 text-sm font-extrabold transition ${
                  deliveryMode === "delivery" && selectedType !== "grocery"
                    ? "border-[#003da5] text-[#003da5]"
                    : "border-transparent text-gray-600 hover:text-gray-900"
                }`}
              >
                🚲 Kotiinkuljetus
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeliveryMode("pickup");
                  setSelectedType("all");
                }}
                className={`border-b-2 pb-2.5 text-sm font-extrabold transition ${
                  deliveryMode === "pickup" && selectedType !== "grocery"
                    ? "border-[#003da5] text-[#003da5]"
                    : "border-transparent text-gray-600 hover:text-gray-900"
                }`}
              >
                🛍️ Nouto
              </button>
              <button
                type="button"
                onClick={() => setSelectedType("grocery")}
                className={`border-b-2 pb-2.5 text-sm font-extrabold transition ${
                  selectedType === "grocery"
                    ? "border-[#003da5] text-[#003da5]"
                    : "border-transparent text-gray-600 hover:text-gray-900"
                }`}
              >
                🛒 Gou Market
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CITIES.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => {
                    setSelectedCity(city);
                    setSelectedDistrict("Kaikki");
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-extrabold transition ${
                    selectedCity === city
                      ? "bg-[#ffd100] text-[#002b75] shadow-xs"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
          </div>

          {selectedCity === "Helsinki" && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedDistrict("Kaikki")}
                className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                  selectedDistrict === "Kaikki"
                    ? "border-[#003da5] bg-[#e8f0fe] text-[#003da5]"
                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                Kaikki kaupunginosat
              </button>
              {HELSINKI_DISTRICTS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDistrict(d)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                    selectedDistrict === d
                      ? "border-[#003da5] bg-[#e8f0fe] text-[#003da5]"
                      : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Foodora-style Banana Yellow Promo Banner */}
        <section className="mb-8 flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-3xl border-2 border-[#ffd100] bg-gradient-to-r from-[#fff9db] via-[#fff3b0] to-[#ffd100] p-6 shadow-xs sm:p-7">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-[#002b75] sm:text-3xl">
              Ilmainen kuljetus ensimmäiseen tilaukseen — kokeile Gou!
            </h1>
            <p className="mt-1 text-sm font-semibold text-[#002b75]/80">
              {venues.length} toimipaikkaa Helsingissä, Espoossa, Vantaalla, Turussa ja Tampereella.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOnlyFreeDelivery((v) => !v)}
            className="rounded-xl bg-[#003da5] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#002b75]"
          >
            {onlyFreeDelivery ? "Näytä kaikki" : "Katso 0 € kuljetukset"}
          </button>
        </section>

        {/* Suositut ravintolat - Wolt-style brand logo strip */}
        {(() => {
          const featuredBrands = venues
            .filter((v) =>
              BRAND_LOGOS.some((b) => v.name.toLowerCase().includes(b.match))
            )
            .filter(
              (v, idx, arr) =>
                arr.findIndex(
                  (x) => x.name.toLowerCase().split(" ")[0] === v.name.toLowerCase().split(" ")[0]
                ) === idx
            )
            .slice(0, 8);
          if (featuredBrands.length === 0) return null;
          return (
            <section className="mb-8">
              <h2 className="mb-3 text-xl font-extrabold text-gray-900">
                Suositut ravintolat
              </h2>
              <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
                {featuredBrands.map((venue) => {
                  const brand = getBrandStyle(venue);
                  return (
                    <Link
                      key={venue.id}
                      href={`/venue/${venue.slug}`}
                      className="group flex w-44 shrink-0 flex-col overflow-hidden rounded-2xl border border-gray-200/70 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div
                        className={`flex h-40 w-full items-center justify-center p-5 ${brand.bg} ${brand.text}`}
                      >
                        {brand.domain ? (
                          <img
                            src={`https://www.google.com/s2/favicons?domain=${brand.domain}&sz=128`}
                            alt={venue.name}
                            className="h-24 w-24 rounded-2xl object-contain transition duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <span className="text-4xl font-black tracking-tight transition group-hover:scale-105">
                            {brand.shortLabel}
                          </span>
                        )}
                      </div>
                      <div className="truncate bg-white px-3.5 py-3 text-left text-sm font-semibold text-gray-900">
                        {venue.name}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })()}

        {/* Vertical category icon tiles — all 14 visible without clipping */}
        <div className="mb-6 grid grid-cols-4 gap-2.5 pt-2 sm:grid-cols-7 lg:grid-cols-14">
          {VENUE_TYPE_TABS.map((tab) => {
            const active = selectedType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSelectedType(tab.id);
                  setSelectedCuisine(null);
                }}
                className="group flex flex-col items-center gap-1.5 text-center"
              >
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl text-2xl transition ${tab.bg} ${active
                    ? "ring-2 ring-[#003da5] ring-offset-2"
                    : "group-hover:scale-105"
                    }`}
                >
                  {tab.emoji}
                </div>
                <span
                  className={`text-[11px] leading-tight ${active
                    ? "font-bold text-[#002b75]"
                    : "font-medium text-gray-700"
                    }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Foodora-style two-column discovery layout */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr]">
          {/* Sticky Left Filter Sidebar */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-6 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-gray-900">
                  Suodattimet
                </h3>
                {(selectedType !== "all" ||
                  selectedCity !== "Kaikki" ||
                  selectedCuisine ||
                  onlyOpen ||
                  onlyFreeDelivery ||
                  searchQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedType("all");
                        setSelectedCity("Kaikki");
                        setSelectedCuisine(null);
                        setOnlyOpen(false);
                        setOnlyFreeDelivery(false);
                        setSearchQuery("");
                      }}
                      className="text-xs font-bold text-[#003da5] hover:underline"
                    >
                      Tyhjennä
                    </button>
                  )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Lajittele
                </p>
                {(
                  [
                    { id: "popular", label: "Suosituimmat" },
                    { id: "fastest", label: "Nopein toimitus" },
                    { id: "cheapest", label: "Edullisin kuljetus" },
                    { id: "rating", label: "Paras arvosana" },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.id}
                    className="flex cursor-pointer items-center gap-2 text-sm text-gray-700"
                  >
                    <input
                      type="radio"
                      name="sidebar-sort"
                      checked={sortBy === opt.id}
                      onChange={() => setSortBy(opt.id)}
                      className="accent-[#003da5]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              <div className="space-y-2 border-t border-gray-100 pt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Pikavalinnat
                </p>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={onlyOpen}
                    onChange={(e) => setOnlyOpen(e.target.checked)}
                    className="accent-[#003da5]"
                  />
                  <span>Avoinna nyt</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={onlyFreeDelivery}
                    onChange={(e) => setOnlyFreeDelivery(e.target.checked)}
                    className="accent-[#003da5]"
                  />
                  <span>0 € kuljetus</span>
                </label>
              </div>

              <div className="space-y-1.5 border-t border-gray-100 pt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Keittiöt
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {allCuisines.slice(0, 14).map((cuisine) => (
                    <button
                      key={cuisine}
                      type="button"
                      onClick={() =>
                        setSelectedCuisine((prev) =>
                          prev === cuisine ? null : cuisine
                        )
                      }
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${selectedCuisine === cuisine
                        ? "border-[#003da5] bg-[#e8f0fe] text-[#002b75]"
                        : "border-gray-200 text-gray-600 hover:bg-gray-50"
                        }`}
                    >
                      {cuisine}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>

          {/* Right Main Feed */}
          <div className="min-w-0">
            {/* Wolt-style quick filter bar & view toggle */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyOpen((v) => !v)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${onlyOpen
                    ? "border-[#003da5] bg-[#e8f0fe] text-[#002b75]"
                    : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                >
                  Avoinna nyt
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyFreeDelivery((v) => !v)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${onlyFreeDelivery
                    ? "border-[#003da5] bg-[#e8f0fe] text-[#002b75]"
                    : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                >
                  0 € kuljetus
                </button>

                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-gray-400" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 focus:border-[#003da5] focus:outline-none"
                  >
                    <option value="popular">Lajittele: Suosituimmat</option>
                    <option value="fastest">Nopein toimitus</option>
                    <option value="cheapest">Edullisin kuljetus</option>
                    <option value="rating">Paras arvosana</option>
                  </select>
                </div>

                {(selectedType !== "all" ||
                  selectedCity !== "Kaikki" ||
                  selectedCuisine ||
                  onlyOpen ||
                  onlyFreeDelivery ||
                  searchQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedType("all");
                        setSelectedCity("Kaikki");
                        setSelectedCuisine(null);
                        setOnlyOpen(false);
                        setOnlyFreeDelivery(false);
                        setSearchQuery("");
                      }}
                      className="px-2 py-1 text-xs font-semibold text-[#003da5] hover:underline"
                    >
                      Tyhjennä kaikki
                    </button>
                  )}
              </div>

              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-gray-800">
                  {filtered.length} toimipaikkaa
                </span>
                <div className="flex rounded-lg border border-gray-200 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode("carousel")}
                    className={`rounded-md p-1.5 transition ${viewMode === "carousel"
                      ? "bg-[#e8f0fe] text-[#002b75]"
                      : "text-gray-400 hover:text-gray-700"
                      }`}
                    title="Annoskaruselli"
                  >
                    <List className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    className={`rounded-md p-1.5 transition ${viewMode === "grid"
                      ? "bg-[#e8f0fe] text-[#002b75]"
                      : "text-gray-400 hover:text-gray-700"
                      }`}
                    title="Korttinäkymä"
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Cuisine chips */}
            <div className="no-scrollbar mb-6 flex flex-wrap gap-1.5">
              {allCuisines.slice(0, 12).map((cuisine) => (
                <button
                  key={cuisine}
                  type="button"
                  onClick={() =>
                    setSelectedCuisine((prev) =>
                      prev === cuisine ? null : cuisine
                    )
                  }
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${selectedCuisine === cuisine
                    ? "border-[#003da5] bg-[#e8f0fe] text-[#002b75]"
                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                    }`}
                >
                  {cuisine}
                </button>
              ))}
            </div>

            {/* Venue list: Wolt-style dish carousel OR grid */}
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-300 py-16 text-center text-gray-500">
                <p className="text-lg font-semibold text-gray-700">
                  Ei hakutuloksia
                </p>
                <p className="mt-1 text-sm">
                  Kokeile eri hakusanaa tai tyhjennä suodattimet.
                </p>
              </div>
            ) : viewMode === "carousel" ? (
              <div className="space-y-8">
                {filtered.map((venue) => {
                  const brand = getBrandStyle(venue);
                  const allItems = venue.categories.flatMap((c) => c.items).slice(0, 8);
                  return (
                    <section key={venue.id} className="space-y-3">
                      <Link
                        href={`/venue/${venue.slug}`}
                        className="group flex items-center gap-3"
                      >
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl shadow-xs ${brand.bg} ${brand.text}`}
                        >
                          {brand.domain ? (
                            <img
                              src={`https://www.google.com/s2/favicons?domain=${brand.domain}&sz=128`}
                              alt={venue.name}
                              className="h-8 w-8 object-contain"
                            />
                          ) : (
                            <span className="text-sm font-black">
                              {brand.shortLabel}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <h2 className="truncate text-base font-bold text-gray-900 group-hover:text-[#003da5]">
                              {venue.name}
                            </h2>
                            <ChevronRight className="h-4 w-4 text-gray-400 transition group-hover:translate-x-0.5 group-hover:text-[#003da5]" />
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                            <span>
                              {venue.deliveryFeeCents === 0
                                ? "0,00 €"
                                : formatEur(venue.deliveryFeeCents)}
                            </span>
                            <span>•</span>
                            <span>
                              {venue.estimatedDeliveryMin}–{venue.estimatedDeliveryMax} min
                            </span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5 font-semibold text-gray-700">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              {venue.rating.toFixed(1)}
                            </span>
                            <span>•</span>
                            <span>{venue.city}</span>
                          </div>
                        </div>
                      </Link>

                      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
                        {allItems.map((item) => (
                          <Link
                            key={item.id}
                            href={`/venue/${venue.slug}`}
                            className="group flex w-56 shrink-0 flex-col overflow-hidden rounded-2xl border border-gray-200/70 bg-white shadow-xs transition hover:border-[#003da5]/40 hover:shadow-md"
                          >
                            <div className="px-3 pt-2.5 text-xs font-semibold text-gray-900">
                              <span className="line-clamp-1">
                                {item.nameFi} ·{" "}
                                <span className="text-[#003da5]">
                                  {formatEur(item.priceCents)}
                                </span>
                              </span>
                            </div>
                            <div className="mt-2 h-32 w-full overflow-hidden bg-gray-50">
                              {item.imageUrl && (
                                <img
                                  src={item.imageUrl}
                                  alt={item.nameFi}
                                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                />
                              )}
                            </div>
                          </Link>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((venue) => (
                  <Link
                    key={venue.id}
                    href={`/venue/${venue.slug}`}
                    className="group overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-gray-100">
                      {venue.coverImageUrl && (
                        <img
                          src={venue.coverImageUrl}
                          alt={venue.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      )}
                      <div className="absolute right-3 top-3 rounded-lg bg-white/95 px-2.5 py-1 text-xs font-bold text-gray-900 shadow-xs">
                        {venue.estimatedDeliveryMin}–{venue.estimatedDeliveryMax} min
                      </div>
                    </div>

                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="truncate text-base font-bold text-gray-900 group-hover:text-[#003da5]">
                            {venue.name}
                          </h2>
                          <p className="mt-0.5 truncate text-xs text-gray-500">
                            {venue.cuisines.join(" • ")} • {venue.address}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-800">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          <span>{venue.rating.toFixed(1)}</span>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5 text-xs text-gray-500">
                        <span className="flex items-center gap-1 font-medium text-gray-700">
                          <Truck className="h-3.5 w-3.5 text-[#003da5]" />
                          {venue.deliveryFeeCents === 0
                            ? "Ilmainen kuljetus"
                            : formatEur(venue.deliveryFeeCents)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {"€".repeat(venue.priceRange)}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
