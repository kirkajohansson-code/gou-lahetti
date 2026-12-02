"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Heart, Star, Tag, Truck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { BrandArtwork, hasBrandArtwork } from "@/components/BrandArtwork";
import { VenueLogo } from "@/components/VenueLogo";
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

function DiscoveryCard({
  venue,
  isFavorite,
  onToggleFavorite,
}: {
  venue: Venue;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string) => void;
}) {
  const primaryCuisine = venue.cuisines[0] || "Ravintola";
  const isFree = venue.deliveryFeeCents === 0;
  const useBrandBanner =
    (venue.venueType === "grocery" || venue.venueType === "pharmacy") &&
    hasBrandArtwork(venue.name);

  return (
    <Link
      href={`/venue/${venue.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-white transition"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-gray-200/70 bg-gray-100 shadow-xs">
        {useBrandBanner ? (
          <div className="h-full w-full transition duration-300 group-hover:scale-105">
            <BrandArtwork name={venue.name} />
          </div>
        ) : (
          venue.coverImageUrl && (
            <img
              src={venue.coverImageUrl}
              alt={venue.name}
              loading="lazy"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          )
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
        {venue.logoUrl && !useBrandBanner && (
          <VenueLogo
            src={venue.logoUrl}
            alt={`${venue.name} logo`}
            className="absolute bottom-2.5 left-2.5 flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-gray-200/80 bg-white p-1.5 shadow-sm"
          />
        )}
        {onToggleFavorite && (
          <button
            type="button"
            aria-label={isFavorite ? "Poista suosikeista" : "Lisää suosikkeihin"}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleFavorite(venue.id);
            }}
            className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-gray-700 shadow-xs backdrop-blur-xs transition hover:scale-110 hover:bg-white"
          >
            <Heart
              className={`h-4 w-4 ${
                isFavorite ? "fill-rose-500 text-rose-500" : "text-gray-600"
              }`}
            />
          </button>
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
  favorites,
  onToggleFavorite,
}: {
  title: string;
  venues: Venue[];
  onSeeAll: () => void;
  favorites: Set<string>;
  onToggleFavorite: (id: string) => void;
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
          <DiscoveryCard
            key={v.id}
            venue={v}
            isFavorite={favorites.has(v.id)}
            onToggleFavorite={onToggleFavorite}
          />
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
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set());
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>([]);
  const [selectedPrice, setSelectedPrice] = useState<number | null>(null);
  const [showAllMode, setShowAllMode] = useState(false);
  const [visibleCount, setVisibleCount] = useState(24);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("gou_favorites");
      if (raw) setFavorites(new Set(JSON.parse(raw)));
    } catch {
      // ignore
    }
  }, []);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        window.localStorage.setItem("gou_favorites", JSON.stringify([...next]));
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    window.scrollTo(0, 0);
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

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cityVenues.filter((v) => {
      if (selectedType !== "all" && v.venueType !== selectedType) return false;
      if (onlyFreeDelivery && v.deliveryFeeCents !== 0) return false;
      if (onlyFavorites && !favorites.has(v.id)) return false;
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
    onlyFavorites,
    favorites,
    selectedPrice,
    selectedCuisines,
  ]);

  const featuredBrands = useMemo(
    () =>
      cityVenues
        .filter((v) => hasBrandArtwork(v.name))
        .filter(
          (v, idx, arr) =>
            arr.findIndex(
              (x) => x.name.toLowerCase().split(" ")[0] === v.name.toLowerCase().split(" ")[0]
            ) === idx
        )
        .slice(0, 10),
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
          setOnlyFavorites(false);
          setSelectedCuisines([]);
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
            {/* 2 Big Visual Studio Food Hero Cards */}
            <section className="mb-10 grid grid-cols-1 gap-5 md:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setOnlyFreeDelivery(true);
                  setShowAllMode(true);
                }}
                className="group relative flex h-72 flex-col justify-end overflow-hidden rounded-3xl bg-gray-100 p-7 text-left text-white shadow-sm transition hover:shadow-xl sm:h-80"
              >
                <img
                  src="/images/hero-burger.jpg"
                  alt="Kaupungin parhaat burgerit ja annokset"
                  className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="relative">
                  <span className="mb-2 inline-block w-fit rounded-full bg-[#ffd100] px-3 py-1 text-xs font-black text-[#002b75] shadow-xs">
                    0 € KULJETUS
                  </span>
                  <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                    Kaupungin parhaat annokset
                  </h1>
                  <p className="mt-1 text-sm text-white/90">
                    Reilu 5 % komissio ravintoloille — samat hinnat kuin paikan päältä.
                  </p>
                </div>
              </button>

              {topRatedRow[0] && (
                <Link
                  href={`/venue/${topRatedRow[0].slug}`}
                  className="group relative flex h-72 flex-col justify-end overflow-hidden rounded-3xl bg-gray-100 p-7 text-white shadow-sm transition hover:shadow-xl sm:h-80"
                >
                  <img
                    src="/images/hero-feast.jpg"
                    alt={topRatedRow[0].name}
                    className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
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
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onSeeAll={() => {
                setOnlyFreeDelivery(true);
                setShowAllMode(true);
              }}
            />

            <SectionRow
              title="Nopein kuljetus"
              venues={fastestRow}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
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
                  {featuredBrands.map((venue) => (
                    <Link
                      key={venue.id}
                      href={`/venue/${venue.slug}`}
                      className="group flex w-44 shrink-0 flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-xs transition hover:-translate-y-1 hover:shadow-lg"
                    >
                      <div className="h-40 w-full overflow-hidden transition duration-300 group-hover:scale-105">
                        <BrandArtwork name={venue.name} compact />
                      </div>
                      <div className="truncate border-t border-gray-100 bg-white px-3.5 py-2.5 text-xs font-extrabold text-gray-900">
                        {venue.name}
                      </div>
                    </Link>
                  ))}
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
                  <DiscoveryCard
                    key={v.id}
                    venue={v}
                    isFavorite={favorites.has(v.id)}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}
              </div>
            </section>

            <SectionRow
              title="Burgerifaneille"
              venues={burgerRow}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onSeeAll={() => {
                setSelectedType("fast_food");
                setShowAllMode(true);
              }}
            />

            <SectionRow
              title="Parhaat ruokakaupat"
              venues={groceryRow}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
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
          /* Consistent 4-column Grid View with compact top filter bar */
          <section>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-extrabold text-gray-900">
                {filtered.length} toimipaikkaa
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyFreeDelivery((v) => !v)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition ${
                    onlyFreeDelivery
                      ? "border-[#003da5] bg-[#ffd100] text-[#002b75]"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  0 € kuljetus
                </button>

                {[1, 2, 3].map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() =>
                      setSelectedPrice((p) => (p === tier ? null : tier))
                    }
                    className={`rounded-full border px-3 py-1.5 text-xs font-extrabold transition ${
                      selectedPrice === tier
                        ? "border-[#003da5] bg-[#ffd100] text-[#002b75]"
                        : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {"€".repeat(tier)}
                  </button>
                ))}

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
                    className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-bold text-gray-500 hover:bg-gray-50"
                  >
                    Tyhjennä
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {filtered.slice(0, visibleCount).map((venue) => (
                <DiscoveryCard
                  key={venue.id}
                  venue={venue}
                  isFavorite={favorites.has(venue.id)}
                  onToggleFavorite={toggleFavorite}
                />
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
          </section>
        )}
      </main>
    </div>
  );
}
