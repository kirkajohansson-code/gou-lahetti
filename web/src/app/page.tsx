"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, Star, Tag, Truck, X } from "lucide-react";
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

function DiscoveryCard({ venue }: { venue: Venue }) {
  const primaryCuisine = venue.cuisines[0] || "Ravintola";
  const isFree = venue.deliveryFeeCents === 0;

  return (
    <Link
      href={`/venue/${venue.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-white transition"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-gray-200/70 bg-gray-100 shadow-xs">
        {venue.coverImageUrl && (
          <img
            src={venue.coverImageUrl}
            alt={venue.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        )}
        {!venue.isOpen && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 p-3 text-center">
            <span className="text-xs font-bold text-white/95">
              Aukeaa klo 10:30
            </span>
            <span className="mt-2 rounded-full bg-white px-4 py-1.5 text-xs font-extrabold text-[#003da5] shadow-sm transition group-hover:bg-[#ffd100] group-hover:text-[#002b75]">
              Tee ennakkotilaus
            </span>
          </div>
        )}
        {venue.isOpen && (
          <span className="absolute bottom-2.5 right-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-extrabold text-gray-900 shadow-xs backdrop-blur-xs">
            {venue.estimatedDeliveryMin}–{venue.estimatedDeliveryMax} min
          </span>
        )}
      </div>

      <div className="px-0.5 pt-2.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate text-[15px] font-extrabold text-gray-900 group-hover:text-[#003da5]">
            {venue.name}
          </h3>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-gray-900">
            <Star className="h-3.5 w-3.5 fill-[#003da5] text-[#003da5]" />
            {venue.rating.toFixed(1)}
            <span className="font-normal text-gray-400">
              ({venue.reviewCount > 100 ? "100+" : venue.reviewCount})
            </span>
          </span>
        </div>

        <p className="mt-0.5 truncate text-xs text-gray-500">
          {"€".repeat(venue.priceRange)} · {primaryCuisine}
        </p>

        <div className="mt-1.5 flex items-center gap-1.5 text-xs">
          <Truck className="h-3.5 w-3.5 text-gray-400" />
          {isFree ? (
            <>
              <span className="text-gray-400 line-through">2,90 €</span>
              <span className="font-bold text-[#003da5]">
                Ilmainen 1. tilaus
              </span>
            </>
          ) : (
            <span className="font-semibold text-gray-700">
              {formatEur(venue.deliveryFeeCents)}
            </span>
          )}
        </div>

        {isFree && (
          <div className="mt-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#fff3b0] px-2.5 py-0.5 text-[11px] font-extrabold text-[#002b75]">
              <Tag className="h-3 w-3 text-[#003da5]" />
              0 € kuljetusmaksu
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}

function SectionRow({
  title,
  venues,
  onSeeAll,
}: {
  title: string;
  venues: Venue[];
  onSeeAll: () => void;
}) {
  if (venues.length === 0) return null;
  return (
    <section className="mb-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-extrabold text-gray-900">{title}</h2>
        <button
          type="button"
          onClick={onSeeAll}
          className="text-xs font-extrabold text-[#003da5] hover:underline"
        >
          Kaikki →
        </button>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {venues.slice(0, 4).map((v) => (
          <DiscoveryCard key={v.id} venue={v} />
        ))}
      </div>
    </section>
  );
}

export default function HomePage() {
  const [venues, setVenues] = useState<Venue[]>(() => getLocalVenues());
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState<string>("Kaikki");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("Kaikki");
  const [selectedType, setSelectedType] = useState<"all" | VenueType>("all");
  const [onlyFreeDelivery, setOnlyFreeDelivery] = useState(false);
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>([]);
  const [cuisineSearch, setCuisineSearch] = useState("");
  const [showAllCuisines, setShowAllCuisines] = useState(false);
  const [selectedPrice, setSelectedPrice] = useState<number | null>(null);
  const [showPromoBar, setShowPromoBar] = useState(true);
  const [showAllMode, setShowAllMode] = useState(false);
  const [visibleCount, setVisibleCount] = useState(24);

  useEffect(() => {
    fetchVenues().then((data) => {
      if (data.length > 0) setVenues(data);
    });
  }, []);

  const cityVenues = useMemo(() => {
    return venues.filter((v) => {
      if (selectedCity !== "Kaikki" && v.city !== selectedCity) return false;
      if (
        selectedCity === "Helsinki" &&
        selectedDistrict !== "Kaikki" &&
        getHelsinkiDistrict(v) !== selectedDistrict
      ) {
        return false;
      }
      return true;
    });
  }, [venues, selectedCity, selectedDistrict]);

  const allCuisines = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of cityVenues) {
      for (const c of v.cuisines) {
        counts.set(c, (counts.get(c) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [cityVenues]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cityVenues.filter((v) => {
      if (selectedType !== "all" && v.venueType !== selectedType) return false;
      if (onlyFreeDelivery && v.deliveryFeeCents !== 0) return false;
      if (selectedPrice !== null && v.priceRange !== selectedPrice) return false;
      if (
        selectedCuisines.length > 0 &&
        !selectedCuisines.some((c) => v.cuisines.includes(c))
      ) {
        return false;
      }
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.address.toLowerCase().includes(q) ||
        v.cuisines.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [
    cityVenues,
    searchQuery,
    selectedType,
    onlyFreeDelivery,
    selectedPrice,
    selectedCuisines,
  ]);

  const featuredBrands = useMemo(
    () =>
      cityVenues
        .filter((v) => BRAND_LOGOS.some((b) => v.name.toLowerCase().includes(b.match)))
        .filter(
          (v, idx, arr) =>
            arr.findIndex(
              (x) => x.name.toLowerCase().split(" ")[0] === v.name.toLowerCase().split(" ")[0]
            ) === idx
        )
        .slice(0, 8),
    [cityVenues]
  );

  const freeDeliveryRow = useMemo(
    () => cityVenues.filter((v) => v.deliveryFeeCents === 0).slice(0, 4),
    [cityVenues]
  );

  const fastestRow = useMemo(
    () =>
      [...cityVenues]
        .sort((a, b) => a.estimatedDeliveryMin - b.estimatedDeliveryMin)
        .slice(0, 4),
    [cityVenues]
  );

  const burgerRow = useMemo(
    () =>
      cityVenues
        .filter(
          (v) =>
            v.venueType === "fast_food" ||
            v.name.toLowerCase().includes("burger") ||
            v.cuisines.some((c) => c.toLowerCase().includes("burger"))
        )
        .slice(0, 4),
    [cityVenues]
  );

  const topRatedRow = useMemo(
    () => [...cityVenues].sort((a, b) => b.rating - a.rating).slice(0, 4),
    [cityVenues]
  );

  const groceryRow = useMemo(
    () => cityVenues.filter((v) => v.venueType === "grocery").slice(0, 4),
    [cityVenues]
  );

  const isFilteredView = Boolean(
    showAllMode || searchQuery || selectedType !== "all" || onlyFreeDelivery
  );

  return (
    <div className="min-h-screen bg-white">
      <Navbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onLogoClick={() => {
          setSearchQuery("");
          setSelectedCity("Kaikki");
          setSelectedDistrict("Kaikki");
          setSelectedType("all");
          setOnlyFreeDelivery(false);
          setSelectedCuisines([]);
          setCuisineSearch("");
          setSelectedPrice(null);
          setShowAllMode(false);
          setVisibleCount(24);
        }}
      />

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {/* Compact City + District bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {CITIES.map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => {
                  setSelectedCity(city);
                  setSelectedDistrict("Kaikki");
                }}
                className={`rounded-full px-3.5 py-1 text-xs font-extrabold transition ${
                  selectedCity === city
                    ? "bg-[#ffd100] text-[#002b75] shadow-xs"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {city}
              </button>
            ))}
          </div>
          {isFilteredView && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedType("all");
                setOnlyFreeDelivery(false);
                setShowAllMode(false);
              }}
              className="text-xs font-extrabold text-[#003da5] hover:underline"
            >
              ← Takaisin etusivulle
            </button>
          )}
        </div>

        {selectedCity === "Helsinki" && (
          <div className="mb-5 flex flex-wrap gap-1.5">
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

        {/* 14 Vertical Category Icon Tiles */}
        <section className="mb-8 grid grid-cols-4 gap-2.5 pt-1 sm:grid-cols-7 lg:grid-cols-14">
          {VENUE_TYPE_TABS.map((tab) => {
            const active = selectedType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSelectedType(tab.id);
                  setShowAllMode(tab.id !== "all");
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

        {!isFilteredView ? (
          <>
            {/* 2 Big Visual Hero Cards */}
            <section className="mb-10 grid grid-cols-1 gap-5 md:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setOnlyFreeDelivery(true);
                  setShowAllMode(true);
                }}
                className="group relative flex h-64 flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-br from-[#003da5] via-[#002b75] to-[#0a1931] p-7 text-left text-white shadow-sm transition hover:shadow-lg"
              >
                <span className="mb-2 inline-block w-fit rounded-full bg-[#ffd100] px-3 py-1 text-xs font-black text-[#002b75]">
                  0 € KULJETUS
                </span>
                <h1 className="text-3xl font-black tracking-tight">
                  Kaupungin parhaat annokset
                </h1>
                <p className="mt-1 text-sm text-white/85">
                  Reilu 5 % komissio ravintoloille — samat hinnat kuin paikan päältä.
                </p>
              </button>

              {topRatedRow[0] && (
                <Link
                  href={`/venue/${topRatedRow[0].slug}`}
                  className="group relative flex h-64 flex-col justify-end overflow-hidden rounded-3xl bg-gray-900 p-7 text-white shadow-sm transition hover:shadow-lg"
                >
                  {topRatedRow[0].coverImageUrl && (
                    <img
                      src={topRatedRow[0].coverImageUrl}
                      alt={topRatedRow[0].name}
                      className="absolute inset-0 h-full w-full object-cover opacity-75 transition duration-500 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <div className="relative">
                    <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#ffd100]">
                      SUOSITTELEMME
                    </span>
                    <h2 className="mt-1 text-3xl font-black tracking-tight">
                      {topRatedRow[0].name}
                    </h2>
                    <p className="mt-1 line-clamp-1 text-sm text-white/90">
                      {topRatedRow[0].descriptionFi}
                    </p>
                  </div>
                </Link>
              )}
            </section>

            <SectionRow
              title="Tarjouksia lähelläsi"
              venues={freeDeliveryRow}
              onSeeAll={() => {
                setOnlyFreeDelivery(true);
                setShowAllMode(true);
              }}
            />

            <SectionRow
              title="Nopein kuljetus"
              venues={fastestRow}
              onSeeAll={() => setShowAllMode(true)}
            />

            {/* Suositut ravintolat - Brand Logo Strip */}
            {featuredBrands.length > 0 && (
              <section className="mb-10">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-xl font-extrabold text-gray-900">
                    Suositut ravintolat
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowAllMode(true)}
                    className="text-xs font-extrabold text-[#003da5] hover:underline"
                  >
                    Katso kaikki →
                  </button>
                </div>
                <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
                  {featuredBrands.map((venue) => {
                    const brand = getBrandStyle(venue);
                    return (
                      <Link
                        key={venue.id}
                        href={`/venue/${venue.slug}`}
                        className="group flex w-44 shrink-0 flex-col overflow-hidden rounded-2xl border border-gray-200/70 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div
                          className={`flex h-36 w-full items-center justify-center p-4 ${brand.bg} ${brand.text}`}
                        >
                          {brand.domain ? (
                            <div className="flex h-22 w-22 items-center justify-center rounded-2xl bg-white p-3 shadow-sm transition duration-300 group-hover:scale-105">
                              <img
                                src={`https://www.google.com/s2/favicons?domain=${brand.domain}&sz=128`}
                                alt={venue.name}
                                className="h-full w-full object-contain"
                              />
                            </div>
                          ) : (
                            <span className="text-3xl font-black">{brand.shortLabel}</span>
                          )}
                        </div>
                        <div className="truncate bg-white px-3.5 py-2.5 text-xs font-bold text-gray-900">
                          {venue.name}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Soft Banana Yellow Highlight Strip: Esittelyssä Goussa */}
            <section className="mb-10 rounded-3xl bg-[#fff9db] p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-extrabold text-[#002b75]">
                    Esittelyssä Goussa
                  </h2>
                  <p className="text-xs font-semibold text-[#002b75]/70">
                    Paikallisia suosikkeja suoraan lähelläsi
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllMode(true)}
                  className="text-xs font-extrabold text-[#003da5] hover:underline"
                >
                  Kaikki →
                </button>
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {topRatedRow.map((v) => (
                  <DiscoveryCard key={v.id} venue={v} />
                ))}
              </div>
            </section>

            <SectionRow
              title="Burgerifaneille"
              venues={burgerRow}
              onSeeAll={() => {
                setSelectedType("fast_food");
                setShowAllMode(true);
              }}
            />

            <SectionRow
              title="Parhaat ruokakaupat"
              venues={groceryRow}
              onSeeAll={() => {
                setSelectedType("grocery");
                setShowAllMode(true);
              }}
            />

            {/* Gou pähkinänkuoressa - 3 Editorial Cards */}
            <section className="mb-6">
              <h2 className="mb-4 text-xl font-extrabold text-gray-900">
                Gou pähkinänkuoressa
              </h2>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {[
                  {
                    tag: "REILU MALLI",
                    title: "Vain 5 % komissio ravintoloille",
                    desc: "Tuemme paikallisia yrittäjiä ja pidämme hinnat reiluina.",
                    href: "/info/reilu-malli",
                    bg: "from-[#003da5] to-[#002b75]",
                  },
                  {
                    tag: "LÄHETEILLE",
                    title: "Vapaus ajaa omassa tahdissa",
                    desc: "Näet palkkion ja osoitteen aina ennen keikan hyväksyntää.",
                    href: "/couriers",
                    bg: "from-[#0a1931] to-[#1e3a5f]",
                  },
                  {
                    tag: "YRITYKSILLE",
                    title: "Gou Yrityksille & lounasedut",
                    desc: "Tilaa kokoustarjoilut ja lounaat yhdelle kuukausilaskulle.",
                    href: "/info/gou-yrityksille",
                    bg: "from-[#0052cc] to-[#003da5]",
                  },
                ].map((card) => (
                  <Link
                    key={card.title}
                    href={card.href}
                    className={`flex h-44 flex-col justify-end rounded-3xl bg-gradient-to-br ${card.bg} p-6 text-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#ffd100]">
                      {card.tag}
                    </span>
                    <h3 className="mt-1 text-xl font-extrabold">{card.title}</h3>
                    <p className="mt-1 text-xs text-white/85">{card.desc}</p>
                  </Link>
                ))}
              </div>
            </section>
          </>
        ) : (
          /* Filtered Grid View with fresh left sidebar + 3-column grid */
          <section className="flex flex-col gap-8 lg:flex-row">
            {/* Clean Left Filter Sidebar */}
            <aside className="w-full shrink-0 lg:w-60">
              <div className="sticky top-28 space-y-6 rounded-2xl border border-gray-100 bg-white p-4">
                <div>
                  <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400">
                    Tarjoukset
                  </h3>
                  <label className="mt-2.5 flex cursor-pointer items-center gap-2.5 text-sm font-medium text-gray-800">
                    <input
                      type="checkbox"
                      checked={onlyFreeDelivery}
                      onChange={(e) => setOnlyFreeDelivery(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300 accent-[#003da5]"
                    />
                    <span>0 € kuljetusmaksu</span>
                  </label>
                </div>

                <div className="border-t border-gray-100 pt-5">
                  <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400">
                    Keittiö
                  </h3>
                  <div className="relative mt-2.5">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={cuisineSearch}
                      onChange={(e) => setCuisineSearch(e.target.value)}
                      placeholder="Hae keittiötyyppiä..."
                      className="w-full rounded-full bg-gray-100 py-1.5 pl-8 pr-3 text-xs font-medium text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#003da5]/30"
                    />
                  </div>
                  <div className="mt-3 space-y-2">
                    {allCuisines
                      .filter((c) =>
                        c.toLowerCase().includes(cuisineSearch.trim().toLowerCase())
                      )
                      .slice(0, showAllCuisines ? 30 : 8)
                      .map((cuisine) => {
                        const checked = selectedCuisines.includes(cuisine);
                        return (
                          <label
                            key={cuisine}
                            className="flex cursor-pointer items-center gap-2.5 text-sm text-gray-700 hover:text-gray-950"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedCuisines((prev) =>
                                  checked
                                    ? prev.filter((x) => x !== cuisine)
                                    : [...prev, cuisine]
                                )
                              }
                              className="h-4 w-4 rounded border-gray-300 accent-[#003da5]"
                            />
                            <span className="truncate">{cuisine}</span>
                          </label>
                        );
                      })}
                  </div>
                  {allCuisines.length > 8 && (
                    <button
                      type="button"
                      onClick={() => setShowAllCuisines((v) => !v)}
                      className="mt-2.5 text-xs font-bold text-[#003da5] hover:underline"
                    >
                      {showAllCuisines ? "Näytä vähemmän" : "Näytä lisää"}
                    </button>
                  )}
                </div>

                <div className="border-t border-gray-100 pt-5">
                  <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400">
                    Hintataso
                  </h3>
                  <div className="mt-2.5 flex gap-2">
                    {[1, 2, 3].map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() =>
                          setSelectedPrice((p) => (p === tier ? null : tier))
                        }
                        className={`flex-1 rounded-full border py-1.5 text-xs font-extrabold transition ${
                          selectedPrice === tier
                            ? "border-[#003da5] bg-[#ffd100] text-[#002b75]"
                            : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {"€".repeat(tier)}
                      </button>
                    ))}
                  </div>
                </div>

                {(onlyFreeDelivery ||
                  selectedCuisines.length > 0 ||
                  selectedPrice !== null) && (
                  <button
                    type="button"
                    onClick={() => {
                      setOnlyFreeDelivery(false);
                      setSelectedCuisines([]);
                      setSelectedPrice(null);
                    }}
                    className="w-full rounded-full border border-gray-200 py-1.5 text-xs font-bold text-gray-600 hover:bg-gray-50"
                  >
                    Tyhjennä suodattimet
                  </button>
                )}
              </div>
            </aside>

            {/* 3-column crisp venue grid */}
            <div className="min-w-0 flex-1">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl font-extrabold text-gray-900">
                  {filtered.length} toimipaikkaa
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {filtered.slice(0, visibleCount).map((venue) => (
                  <DiscoveryCard key={venue.id} venue={venue} />
                ))}
              </div>

              {visibleCount < filtered.length && (
                <div className="mt-8 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + 24)}
                    className="rounded-full border-2 border-[#003da5] bg-white px-6 py-2.5 text-sm font-extrabold text-[#003da5] transition hover:bg-[#003da5] hover:text-white"
                  >
                    Näytä lisää ({filtered.length - visibleCount} jäljellä)
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Sleek floating bottom welcome bar in Gou brand colors */}
      {showPromoBar && (
        <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-4xl -translate-x-1/2">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-full bg-[#0a1931] px-5 py-3 text-white shadow-2xl ring-1 ring-white/10">
            <div className="flex items-center gap-3 text-xs sm:text-sm">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ffd100] text-sm font-black text-[#002b75]">
                G
              </span>
              <p className="font-medium">
                Tervetuloa Gouhun! Nauti{" "}
                <span className="font-extrabold text-[#ffd100]">
                  ilmaisesta kuljetuksesta
                </span>{" "}
                ensimmäisessä tilauksessasi.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setOnlyFreeDelivery(true);
                  setShowAllMode(true);
                  setShowPromoBar(false);
                }}
                className="rounded-full bg-[#ffd100] px-4 py-1.5 text-xs font-extrabold text-[#002b75] transition hover:bg-[#ffdb33]"
              >
                Katso 0 € paikat
              </button>
              <button
                type="button"
                aria-label="Sulje"
                onClick={() => setShowPromoBar(false)}
                className="rounded-full p-1 text-white/70 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
