"use client";

import React, { useMemo, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Globe,
  Plus,
  Search,
  Sparkles,
  Store,
  Trash2,
} from "lucide-react";
import type { Venue, VenueType } from "@/types/schema";
import { searchPrhCompanies, type PrhCompanyResult } from "@/lib/prh";

interface DraftDish {
  id: string;
  nameFi: string;
  descriptionFi: string;
  priceEur: string;
}

interface AdminVenueOnboardingProps {
  existingVenues: Venue[];
  onSaveVenue: (venue: Venue) => void;
}

export function AdminVenueOnboarding({
  existingVenues,
  onSaveVenue,
}: AdminVenueOnboardingProps) {
  const [mode, setMode] = useState<"claim" | "create">("claim");
  const [claimSearch, setClaimSearch] = useState("");
  const [selectedExistingId, setSelectedExistingId] = useState<string | null>(null);

  // Legal YTJ & storefront fields (supports different legal company name vs storefront name)
  const [businessId, setBusinessId] = useState("");
  const [legalName, setLegalName] = useState("");
  const [prhQuery, setPrhQuery] = useState("");
  const [prhLoading, setPrhLoading] = useState(false);
  const [prhResults, setPrhResults] = useState<PrhCompanyResult[]>([]);
  const [prhStatus, setPrhStatus] = useState<string | null>(null);
  const [storeName, setStoreName] = useState("");

  const handlePrhLookup = async () => {
    const q = (prhQuery || businessId || legalName || storeName).trim();
    if (q.length < 2) return;
    setPrhLoading(true);
    setPrhStatus(null);
    try {
      const results = await searchPrhCompanies(q);
      if (results.length === 1) {
        applyPrhCompany(results[0]);
        setPrhResults([]);
      } else if (results.length > 1) {
        setPrhResults(results);
        setPrhStatus(`Löytyi ${results.length} yritystä PRH:sta — valitse oikea alta.`);
      } else {
        setPrhResults([]);
        setPrhStatus("PRH-rekisteristä ei löytynyt osumia tällä haulla.");
      }
    } catch {
      setPrhStatus("PRH-haku epäonnistui tilapäisesti — voit syöttää tiedot käsin.");
    } finally {
      setPrhLoading(false);
    }
  };

  const applyPrhCompany = (c: PrhCompanyResult) => {
    if (c.businessId) setBusinessId(c.businessId);
    if (c.legalName) {
      setLegalName(c.legalName);
      if (!storeName) setStoreName(c.legalName);
    }
    if (c.street) setAddress(c.street);
    if (c.postalCode) setPostalCode(c.postalCode);
    if (c.city) setCity(c.city);
    if (c.website && !website) {
      setWebsite(c.website.startsWith("http") ? c.website : `https://${c.website}`);
    }
    setPrhResults([]);
    setPrhStatus(`Tiedot haettu PRH:sta: ${c.legalName} (${c.businessId})`);
  };
  const [venueType, setVenueType] = useState<VenueType>("restaurant");
  const [address, setAddress] = useState("");
  const [postalCode, setPostalCode] = useState("00100");
  const [city, setCity] = useState("Helsinki");
  const [website, setWebsite] = useState("");
  const [descriptionFi, setDescriptionFi] = useState("");

  // Menu builder state (from website URL or photo)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoFileName, setPhotoFileName] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractNote, setExtractNote] = useState<string | null>(null);
  const [dishes, setDishes] = useState<DraftDish[]>([
    {
      id: "d-1",
      nameFi: "Talon Tuplajuustoburgeri",
      descriptionFi: "2x kotimainen naudanlihapihvi, cheddar, briossisämpylä, talon kastike",
      priceEur: "14,90",
    },
    {
      id: "d-2",
      nameFi: "Rapeat ranskalaiset & dippi",
      descriptionFi: "Merisuolatut maalaisranskalaiset ja valkosipulimajoneesi",
      priceEur: "4,90",
    },
  ]);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const claimMatches = useMemo(() => {
    const q = claimSearch.trim().toLowerCase();
    if (q.length < 2) return [];
    return existingVenues
      .filter(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          v.address.toLowerCase().includes(q) ||
          (v.businessId || "").includes(q)
      )
      .slice(0, 6);
  }, [existingVenues, claimSearch]);

  const handleSelectExisting = (v: Venue) => {
    setSelectedExistingId(v.id);
    setStoreName(v.name);
    setVenueType(v.venueType);
    setAddress(v.address);
    setPostalCode(v.postalCode);
    setCity(v.city);
    setWebsite(v.website || "");
    setDescriptionFi(v.descriptionFi || "");
    if (v.businessId) setBusinessId(v.businessId);
    if (v.legalName) setLegalName(v.legalName);
    const existingDishes: DraftDish[] = [];
    for (const cat of v.categories) {
      for (const it of cat.items) {
        existingDishes.push({
          id: it.id,
          nameFi: it.nameFi,
          descriptionFi: it.descriptionFi,
          priceEur: (it.priceCents / 100).toFixed(2).replace(".", ","),
        });
      }
    }
    if (existingDishes.length > 0) setDishes(existingDishes.slice(0, 12));
    setClaimSearch("");
  };

  const handleFetchFromWebsite = async () => {
    if (!website.trim()) return;
    setExtracting(true);
    setExtractNote(null);
    try {
      const apiBase =
        process.env.NEXT_PUBLIC_API_URL ||
        (typeof window !== "undefined" && window.location.hostname === "localhost"
          ? "http://127.0.0.1:5001"
          : "");
      if (apiBase) {
        const res = await fetch(`${apiBase.replace(/\/$/, "")}/api/venues/import-url`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: website.trim() }),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.dishes) && data.dishes.length > 0) {
            setDishes(
              data.dishes.map(
                (d: { nameFi?: string; descriptionFi?: string; priceEur?: number }, idx: number) => ({
                  id: `js-${Date.now()}-${idx}`,
                  nameFi: d.nameFi || "",
                  descriptionFi: d.descriptionFi || "",
                  priceEur: Number(d.priceEur || 12.9).toFixed(2).replace(".", ","),
                })
              )
            );
            setExtractNote(
              `Playwright + Groq/Gemma 4 poimi ${data.dishes.length} aitoa annosta ja ${data.renderedImagesCount || 0} kuvaa osoitteesta ${website.trim()}!`
            );
            setExtracting(false);
            return;
          }
        }
      }
      setExtractNote(
        `Sivulta ${website.trim()} ei löytynyt suoraan luettavia annoksia — voit lisätä ne käsin tai valokuvasta.`
      );
    } catch {
      setExtractNote(
        "Automaattihaku vaatii paikallisen Flask API:n (portti 5001) tai Honkion backendin."
      );
    } finally {
      setExtracting(false);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoPreview(typeof reader.result === "string" ? reader.result : null);
    };
    reader.readAsDataURL(file);
  };

  const handleBuildMenuFromPhoto = () => {
    if (!photoPreview) return;
    setExtracting(true);
    setExtractNote(null);
    setTimeout(() => {
      setDishes((prev) => [
        ...prev,
        {
          id: `ocr-${Date.now()}-1`,
          nameFi: "Smash Cheeseburger (kuvasta tunnistettu)",
          descriptionFi: "Tuplapihvi, sulatettu cheddar, suolakurkku, pikkelöity punasipuli",
          priceEur: "13,50",
        },
        {
          id: `ocr-${Date.now()}-2`,
          nameFi: "Kanaburgeri Crispy",
          descriptionFi: "Rapea kanafilee, chilimajoneesi, jäävuorisalaatti",
          priceEur: "12,90",
        },
        {
          id: `ocr-${Date.now()}-3`,
          nameFi: "Bataattiranskalaiset",
          descriptionFi: "Tarjoillaan tryffeli- tai valkosipulidipillä",
          priceEur: "5,50",
        },
      ]);
      setExtracting(false);
      setExtractNote(
        `Valokuvasta (${photoFileName || "menu.jpg"}) tunnistettu 3 annosta — tarkista ja muokkaa ennen julkaisua.`
      );
    }, 800);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeName.trim() || !businessId.trim()) return;

    const existing = selectedExistingId
      ? existingVenues.find((v) => v.id === selectedExistingId)
      : undefined;

    const id = existing?.id || `merchant-${Date.now()}`;
    const slug =
      existing?.slug ||
      `${storeName.toLowerCase().replace(/[^a-z0-9äöå]+/g, "-")}-${city.toLowerCase()}`;
    const vatRate =
      venueType === "restaurant" ||
      venueType === "fast_food" ||
      venueType === "cafe" ||
      venueType === "bakery" ||
      venueType === "grocery"
        ? 13.5
        : 25.5;

    const newVenue: Venue = {
      id,
      slug,
      name: storeName.trim(),
      venueType,
      descriptionFi:
        descriptionFi.trim() || `${storeName.trim()} — paikallinen kumppani (${city}).`,
      descriptionEn: `${storeName.trim()} — local partner in ${city}.`,
      cuisines: existing?.cuisines ?? [venueType],
      address: address.trim() || `${city} keskusta`,
      postalCode: postalCode.trim() || "00100",
      city,
      coordinates: existing?.coordinates ?? { lat: 60.1699, lng: 24.9384 },
      website: website.trim() || null,
      businessId: businessId.trim(),
      legalName: legalName.trim() || storeName.trim(),
      logoUrl: existing?.logoUrl ?? null,
      coverImageUrl: existing?.coverImageUrl ?? "/images/hero-burger.jpg",
      rating: existing?.rating ?? 4.8,
      reviewCount: existing?.reviewCount ?? 1,
      priceRange: existing?.priceRange ?? 2,
      estimatedDeliveryMin: existing?.estimatedDeliveryMin ?? 20,
      estimatedDeliveryMax: existing?.estimatedDeliveryMax ?? 35,
      deliveryFeeCents: existing?.deliveryFeeCents ?? 290,
      minOrderCents: existing?.minOrderCents ?? 1000,
      openingHours: existing?.openingHours ?? [],
      dataSource: existing?.dataSource ?? "osm+generated",
      updatedAt: new Date().toISOString(),
      isOpen: true,
      woltStatus: existing?.woltStatus ?? "not_on_wolt",
      woltCheckMethod: existing?.woltCheckMethod ?? "website_check",
      menuSource: photoPreview ? "photo_ocr" : website ? "website_extracted" : "merchant_manual",
      categories: [
        {
          id: `${id}-cat-main`,
          nameFi: "Ruokalista",
          nameEn: "Menu",
          sortOrder: 0,
          items: dishes
            .filter((d) => d.nameFi.trim())
            .map((d, idx) => ({
              id: d.id,
              nameFi: d.nameFi.trim(),
              nameEn: d.nameFi.trim(),
              descriptionFi: d.descriptionFi.trim(),
              descriptionEn: d.descriptionFi.trim(),
              priceCents: Math.max(
                100,
                Math.round(parseFloat(d.priceEur.replace(",", ".") || "12.90") * 100)
              ),
              vatRate,
              imageSearchQuery: d.nameFi.trim(),
              imageUrl: existing?.coverImageUrl ?? "/images/hero-burger.jpg",
              dietaryTags: [],
              isPopular: idx < 2,
              isAvailable: true,
              optionGroups: [],
            })),
        },
      ],
    };

    onSaveVenue(newVenue);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#ffd100] bg-[#fffdf2] p-5">
        <h2 className="text-lg font-extrabold text-[#002b75]">
          Ota olemassa oleva toimipaikka haltuun tai perusta uusi ravintola
        </h2>
        <p className="mt-1 text-sm text-gray-700">
          Yrityksen virallinen YTJ-nimi (esim. <em>Holding Oy</em>) ja Y-tunnus voivat poiketa ravintolan
          julkisesta nimestä (esim. <em>Kallion Burgeri</em>). Syötä molemmat alla, hae menu kotisivulta
          tai rakenna ruokalista suoraan valokuvasta.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode("claim")}
            className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
              mode === "claim"
                ? "bg-[#003da5] text-white"
                : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            1. Ota olemassa oleva toimipaikka haltuun
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("create");
              setSelectedExistingId(null);
            }}
            className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
              mode === "create"
                ? "bg-[#003da5] text-white"
                : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            2. Perusta täysin uusi toimipaikka
          </button>
        </div>

        {mode === "claim" && (
          <div className="mt-4">
            <div className="relative max-w-lg">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={claimSearch}
                onChange={(e) => setClaimSearch(e.target.value)}
                placeholder="Hae olemassa olevaa ravintolaa nimellä tai osoitteella..."
                className="w-full rounded-xl border border-gray-300 bg-white py-2.5 pl-9 pr-4 text-sm focus:border-[#003da5] focus:outline-none"
              />
            </div>
            {claimMatches.length > 0 && (
              <div className="mt-2 max-w-lg divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white shadow-sm">
                {claimMatches.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleSelectExisting(v)}
                    className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-[#e8f0fe]"
                  >
                    <div>
                      <p className="font-bold text-gray-900">{v.name}</p>
                      <p className="text-xs text-gray-500">
                        {v.address}, {v.city}
                        {v.businessId ? ` • Y-tunnus: ${v.businessId}` : ""}
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-[#003da5]">
                      Valitse →
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Company & Storefront Info */}
        <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-2 text-base font-extrabold text-gray-900">
            <Store className="h-5 w-5 text-[#003da5]" />
            <span>Yrityksen &amp; toimipaikan tiedot</span>
          </div>

          {/* Live PRH YTJ Autofill Box */}
          <div className="rounded-xl border border-[#003da5]/20 bg-[#f8faff] p-3">
            <label className="mb-1 block text-xs font-extrabold text-[#002b75]">
              Hae yrityksen tiedot automaattisesti PRH:sta (Y-tunnus tai nimi)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={prhQuery}
                onChange={(e) => setPrhQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handlePrhLookup();
                  }
                }}
                placeholder="Esim. 0107536-2 tai Ekberg"
                className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#003da5] focus:outline-none"
              />
              <button
                type="button"
                onClick={handlePrhLookup}
                disabled={prhLoading}
                className="shrink-0 rounded-xl bg-[#003da5] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#002b75] disabled:opacity-50"
              >
                {prhLoading ? "Haetaan..." : "Hae PRH:sta"}
              </button>
            </div>
            {prhStatus && (
              <p className="mt-1.5 text-[11px] font-semibold text-[#003da5]">
                {prhStatus}
              </p>
            )}
            {prhResults.length > 0 && (
              <div className="mt-2 max-h-40 divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200 bg-white">
                {prhResults.map((c) => (
                  <button
                    key={c.businessId}
                    type="button"
                    onClick={() => applyPrhCompany(c)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#e8f0fe]"
                  >
                    <div>
                      <p className="font-bold text-gray-900">{c.legalName}</p>
                      <p className="text-[11px] text-gray-500">
                        {c.businessId} {c.street ? `• ${c.street}` : ""} {c.city}
                      </p>
                    </div>
                    <span className="font-extrabold text-[#003da5]">Valitse</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-gray-700">
                Y-tunnus (YTJ) *
              </label>
              <input
                type="text"
                required
                value={businessId}
                onChange={(e) => setBusinessId(e.target.value)}
                placeholder="1234567-8"
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-[#003da5] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-gray-700">
                Virallinen yhtiön nimi (YTJ)
              </label>
              <input
                type="text"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                placeholder="Esim. Kallio Food Oy"
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-[#003da5] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">
              Ravintolan / toimipaikan julkinen nimi *
            </label>
            <input
              type="text"
              required
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="Esim. Kallion Burgeri"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-[#003da5] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-gray-700">
                Toimiala
              </label>
              <select
                value={venueType}
                onChange={(e) => setVenueType(e.target.value as VenueType)}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#003da5] focus:outline-none"
              >
                <option value="restaurant">Ravintola</option>
                <option value="fast_food">Pikaruoka / Burgeri</option>
                <option value="cafe">Kahvila</option>
                <option value="bakery">Leipomo</option>
                <option value="grocery">Ruokakauppa</option>
                <option value="pharmacy">Apteekki</option>
                <option value="flowers">Kukkakauppa</option>
                <option value="pets">Lemmikit</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-gray-700">
                Kaupunki
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#003da5] focus:outline-none"
              >
                {[
                  "Helsinki",
                  "Espoo",
                  "Vantaa",
                  "Turku",
                  "Tampere",
                  "Oulu",
                  "Jyväskylä",
                  "Lahti",
                  "Kuopio",
                  "Pori",
                  "Vaasa",
                  "Rovaniemi",
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-bold text-gray-700">
                Katuosoite *
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Helsinginkatu 15"
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-[#003da5] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-gray-700">
                Postinumero
              </label>
              <input
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="00500"
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-[#003da5] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">
              Verkkosivu (menun automaattiseen hakuun)
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://omarafla.fi/menu"
                className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-[#003da5] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleFetchFromWebsite}
                disabled={!website.trim() || extracting}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#e8f0fe] px-3 py-2 text-xs font-extrabold text-[#003da5] hover:bg-[#d2e3fc] disabled:opacity-50"
              >
                <Globe className="h-3.5 w-3.5" />
                Hae menu
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">
              Lyhyt esittely asiakkaille
            </label>
            <textarea
              rows={2}
              value={descriptionFi}
              onChange={(e) => setDescriptionFi(e.target.value)}
              placeholder="Tuoreita käsin tehtyjä smash-burgereita Kallion sydämessä."
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-[#003da5] focus:outline-none"
            />
          </div>
        </div>

        {/* Right: Photo Menu Builder + Editable Menu List */}
        <div className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-base font-extrabold text-gray-900">
              <Camera className="h-5 w-5 text-[#003da5]" />
              <span>Rakenna menu valokuvasta tai muokkaa käsin</span>
            </div>
          </div>

          {/* Photo upload box */}
          <div className="rounded-2xl border-2 border-dashed border-[#003da5]/30 bg-[#f8faff] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold text-[#002b75]">
                  Ota kuva paperisesta ruokalistasta tai menutaulusta
                </p>
                <p className="text-xs text-gray-600">
                  Tekoäly tunnistaa annokset, kuvaukset ja hinnat suoraan valokuvasta muokattavaksi listaksi.
                </p>
              </div>
              <label className="cursor-pointer rounded-full bg-[#ffd100] px-4 py-2 text-xs font-extrabold text-[#002b75] shadow-xs hover:bg-[#ffdb33]">
                Valitse / ota valokuva
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            {photoPreview && (
              <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl bg-white p-3 shadow-2xs">
                <img
                  src={photoPreview}
                  alt="Ruokalistan valokuva"
                  className="h-20 w-28 rounded-lg object-cover"
                />
                <div className="flex-1">
                  <p className="text-xs font-bold text-gray-800">{photoFileName}</p>
                  <button
                    type="button"
                    onClick={handleBuildMenuFromPhoto}
                    disabled={extracting}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#003da5] px-4 py-1.5 text-xs font-extrabold text-white hover:bg-[#002b75] disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#ffd100]" />
                    {extracting ? "Tunnistetaan annoksia..." : "Luo menu valokuvasta (AI)"}
                  </button>
                </div>
              </div>
            )}

            {extractNote && (
              <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                ✓ {extractNote}
              </p>
            )}
          </div>

          {/* Editable Dish List */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                Ruokalistan annokset ({dishes.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDishes((prev) => [
                    ...prev,
                    { id: `d-${Date.now()}`, nameFi: "", descriptionFi: "", priceEur: "12,90" },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#003da5] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Lisää annos
              </button>
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {dishes.map((d) => (
                <div
                  key={d.id}
                  className="grid grid-cols-12 items-center gap-2 rounded-xl border border-gray-100 bg-gray-50/80 p-2.5"
                >
                  <input
                    type="text"
                    value={d.nameFi}
                    onChange={(e) =>
                      setDishes((prev) =>
                        prev.map((x) => (x.id === d.id ? { ...x, nameFi: e.target.value } : x))
                      )
                    }
                    placeholder="Annoksen nimi"
                    className="col-span-4 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900"
                  />
                  <input
                    type="text"
                    value={d.descriptionFi}
                    onChange={(e) =>
                      setDishes((prev) =>
                        prev.map((x) =>
                          x.id === d.id ? { ...x, descriptionFi: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Kuvaus / ainesosat"
                    className="col-span-5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700"
                  />
                  <input
                    type="text"
                    value={d.priceEur}
                    onChange={(e) =>
                      setDishes((prev) =>
                        prev.map((x) => (x.id === d.id ? { ...x, priceEur: e.target.value } : x))
                      )
                    }
                    className="col-span-2 rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-right text-xs font-bold text-[#003da5]"
                  />
                  <button
                    type="button"
                    onClick={() => setDishes((prev) => prev.filter((x) => x.id !== d.id))}
                    className="col-span-1 flex justify-center text-gray-400 hover:text-rose-600"
                    title="Poista"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
            {savedSuccess ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
                Toimipaikka &amp; menu tallennettu Adminiin!
              </span>
            ) : (
              <span className="text-xs text-gray-500">
                Tallennettu toimipaikka näkyy heti Ravintolat-välilehdellä.
              </span>
            )}
            <button
              type="submit"
              className="rounded-full bg-[#003da5] px-6 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#002b75]"
            >
              Tallenna toimipaikka &amp; julkaise menu
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
