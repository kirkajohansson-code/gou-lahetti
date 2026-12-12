"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Bike,
  Car,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Flame,
  Plus,
  Search,
  Shield,
  Store,
  Target,
  Users,
  Utensils,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { AdminVenueOnboarding } from "@/components/AdminVenueOnboarding";
import {
  formatEur,
  getHelsinkiDistrict,
  getLocalVenues,
  HELSINKI_DISTRICTS,
} from "@/lib/venues";
import type { Venue } from "@/types/schema";

interface CourierRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  vehicle: "bike" | "scooter" | "car";
  status: "active" | "pending" | "paused";
  deliveriesCompleted: number;
}

const INITIAL_COURIERS: CourierRecord[] = [
  {
    id: "c-1",
    fullName: "Mikko Virtanen",
    email: "mikko.virtanen@esimerkki.fi",
    phone: "+358 40 555 1021",
    city: "Helsinki",
    vehicle: "bike",
    status: "active",
    deliveriesCompleted: 342,
  },
  {
    id: "c-2",
    fullName: "Sara Korhonen",
    email: "sara.korhonen@esimerkki.fi",
    phone: "+358 44 555 8890",
    city: "Helsinki",
    vehicle: "scooter",
    status: "active",
    deliveriesCompleted: 189,
  },
  {
    id: "c-3",
    fullName: "Aleksi Nieminen",
    email: "aleksi.n@esimerkki.fi",
    phone: "+358 50 555 4412",
    city: "Espoo",
    vehicle: "car",
    status: "pending",
    deliveriesCompleted: 0,
  },
  {
    id: "c-4",
    fullName: "Emma Mäkinen",
    email: "emma.makinen@esimerkki.fi",
    phone: "+358 40 555 7731",
    city: "Helsinki",
    vehicle: "bike",
    status: "paused",
    deliveriesCompleted: 94,
  },
];

const VENUE_TYPE_LABELS: Record<string, string> = {
  restaurant: "Ravintolat",
  fast_food: "Pikaruoka",
  cafe: "Kahvilat",
  bakery: "Leipomot",
  grocery: "Päivittäistavarat",
  pharmacy: "Apteekit",
  beauty: "Kauneus",
  pets: "Lemmikit",
  electronics: "Elektroniikka",
  toys: "Lelut & lapset",
  home: "Koti & DIY",
  flowers: "Kukat",
  fashion: "Vaatteet",
};

export default function AdminDashboardPage() {
  const [tab, setTab] = useState<"venues" | "couriers" | "marketing" | "onboarding">("venues");
  const [venues, setVenues] = useState<Venue[]>(() => getLocalVenues());
  const [venueQuery, setVenueQuery] = useState("");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("all");
  const [gapFilter, setGapFilter] = useState<
    "all" | "not_on_wolt" | "wolt_and_own_site" | "wolt_only" | "unverified"
  >("not_on_wolt");
  const [couriers, setCouriers] = useState<CourierRecord[]>(INITIAL_COURIERS);

  // Quick-add courier form state
  const [showAddCourier, setShowAddCourier] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newVehicle, setNewVehicle] = useState<"bike" | "scooter" | "car">("bike");

  const totalItems = useMemo(
    () =>
      venues.reduce(
        (sum, v) =>
          sum + v.categories.reduce((cSum, cat) => cSum + cat.items.length, 0),
        0
      ),
    [venues]
  );

  const openVenuesCount = useMemo(
    () => venues.filter((v) => v.isOpen).length,
    [venues]
  );

  const activeCouriersCount = useMemo(
    () => couriers.filter((c) => c.status === "active").length,
    [couriers]
  );

  const pendingCouriersCount = useMemo(
    () => couriers.filter((c) => c.status === "pending").length,
    [couriers]
  );

  const typeCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of venues) {
      map[v.venueType] = (map[v.venueType] ?? 0) + 1;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [venues]);

  const filteredVenues = useMemo(() => {
    const q = venueQuery.trim().toLowerCase();
    return venues
      .filter((v) => {
        if (selectedType !== "all" && v.venueType !== selectedType) return false;
        if (selectedCity !== "all" && v.city !== selectedCity) return false;
        if (
          selectedCity === "Helsinki" &&
          selectedDistrict !== "all" &&
          getHelsinkiDistrict(v) !== selectedDistrict
        ) {
          return false;
        }
        if (!q) return true;
        return (
          v.name.toLowerCase().includes(q) ||
          v.address.toLowerCase().includes(q) ||
          v.venueType.toLowerCase().includes(q) ||
          v.city.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const typeCmp = a.venueType.localeCompare(b.venueType, "fi");
        if (typeCmp !== 0) return typeCmp;
        return a.name.localeCompare(b.name, "fi");
      });
  }, [venues, venueQuery, selectedType, selectedCity]);

  const updateVenueWoltStatus = (
    id: string,
    woltStatus: NonNullable<Venue["woltStatus"]>
  ) => {
    setVenues((prev) =>
      prev.map((v) => (v.id === id ? { ...v, woltStatus } : v))
    );
  };

  const getEffectiveGapBucket = (
    v: Venue
  ): "not_on_wolt" | "wolt_and_own_site" | "wolt_only" | "unverified" => {
    if (v.woltStatus === "wolt_and_own_site") return "wolt_and_own_site";
    if (v.woltStatus === "wolt_only") return "wolt_only";
    if (
      v.woltCheckMethod === "website_check" ||
      v.woltCheckMethod === "search_api"
    ) {
      return "not_on_wolt";
    }
    return "unverified";
  };

  const gapCounts = useMemo(() => {
    const counts = {
      not_on_wolt: 0,
      wolt_and_own_site: 0,
      wolt_only: 0,
      unverified: 0,
    };
    for (const v of venues) {
      counts[getEffectiveGapBucket(v)] += 1;
    }
    return counts;
  }, [venues]);

  const gapFilteredVenues = useMemo(() => {
    const q = venueQuery.trim().toLowerCase();
    return venues
      .filter((v) => {
        const bucket = getEffectiveGapBucket(v);
        if (gapFilter !== "all" && bucket !== gapFilter) return false;
        if (selectedType !== "all" && v.venueType !== selectedType) return false;
        if (selectedCity !== "all" && v.city !== selectedCity) return false;
        if (
          selectedCity === "Helsinki" &&
          selectedDistrict !== "all" &&
          getHelsinkiDistrict(v) !== selectedDistrict
        ) {
          return false;
        }
        if (!q) return true;
        return (
          v.name.toLowerCase().includes(q) ||
          v.address.toLowerCase().includes(q) ||
          v.venueType.toLowerCase().includes(q) ||
          v.city.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const typeCmp = a.venueType.localeCompare(b.venueType, "fi");
        if (typeCmp !== 0) return typeCmp;
        return a.name.localeCompare(b.name, "fi");
      });
  }, [venues, gapFilter, venueQuery, selectedType, selectedCity]);

  const exportLeadsCsv = () => {
    const headers = [
      "Nimi",
      "Tyyppi",
      "Osoite",
      "Postinumero",
      "Kotisivu",
      "Wolt-tila",
      "Tarkistustapa",
    ];
    const rows = gapFilteredVenues.map((v) => [
      `"${v.name.replace(/"/g, '""')}"`,
      v.venueType,
      `"${v.address.replace(/"/g, '""')}"`,
      v.postalCode,
      v.website ?? "",
      v.woltStatus ?? "not_on_wolt",
      v.woltCheckMethod ?? "",
    ]);
    const csv = [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gou-helsinki-liidit-${gapFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleVenueOpen = (id: string) => {
    setVenues((prev) =>
      prev.map((v) => (v.id === id ? { ...v, isOpen: !v.isOpen } : v))
    );
  };

  const updateCourierStatus = (
    id: string,
    status: CourierRecord["status"]
  ) => {
    setCouriers((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status } : c))
    );
  };

  const handleAddCourier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCouriers((prev) => [
      {
        id: `c-${Date.now()}`,
        fullName: newName.trim(),
        email: newEmail.trim() || "lahetti@ovikko.fi",
        phone: newPhone.trim() || "+358 40 000 0000",
        city: "Helsinki",
        vehicle: newVehicle,
        status: "active",
        deliveriesCompleted: 0,
      },
      ...prev,
    ]);
    setNewName("");
    setNewEmail("");
    setNewPhone("");
    setShowAddCourier(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#003da5]">
              <Shield className="h-4 w-4" />
              <span>Ovikko Hallintapaneeli</span>
            </div>
            <h1 className="mt-1 text-3xl font-extrabold text-gray-900">
              Admin Dashboard
            </h1>
          </div>

          <div className="flex rounded-xl border border-gray-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setTab("venues")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                tab === "venues"
                  ? "bg-[#003da5] text-white"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <Store className="h-4 w-4" />
              <span>Ravintolat ({venues.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("couriers")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                tab === "couriers"
                  ? "bg-[#003da5] text-white"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Lähetit ({couriers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("marketing")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                tab === "marketing"
                  ? "bg-[#003da5] text-white"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <Target className="h-4 w-4" />
              <span>Gap-analyysi ({gapCounts.not_on_wolt})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("onboarding")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                tab === "onboarding"
                  ? "bg-[#ffd100] text-[#002b75]"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <Plus className="h-4 w-4" />
              <span>Perusta / Ota haltuun</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-gray-500">
              <span className="text-xs font-semibold uppercase">Toimipaikat</span>
              <Store className="h-5 w-5 text-[#003da5]" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-gray-900">
              {venues.length}
            </p>
            <p className="mt-1 text-xs text-emerald-600">
              {openVenuesCount} avoinna nyt
            </p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-gray-500">
              <span className="text-xs font-semibold uppercase">Tuotteita</span>
              <Utensils className="h-5 w-5 text-[#003da5]" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-gray-900">
              {totalItems}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Generoitu Gemma 4:llä
            </p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-gray-500">
              <span className="text-xs font-semibold uppercase">
                Aktiiviset lähetit
              </span>
              <Bike className="h-5 w-5 text-[#003da5]" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-gray-900">
              {activeCouriersCount}
            </p>
            <p className="mt-1 text-xs text-amber-600">
              {pendingCouriersCount} hakemusta odottaa
            </p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-gray-500">
              <span className="text-xs font-semibold uppercase">
                Keskitoimitusaika
              </span>
              <Clock className="h-5 w-5 text-[#003da5]" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-gray-900">24 min</p>
            <p className="mt-1 text-xs text-gray-500">Helsinki keskusta</p>
          </div>
        </div>

        {/* Venues Tab */}
        {tab === "venues" && (
          <div className="space-y-4">
            {/* Industry / vertical filter pills */}
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-xs">
              <button
                type="button"
                onClick={() => setSelectedType("all")}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  selectedType === "all"
                    ? "bg-[#003da5] text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                Kaikki toimialat ({venues.length})
              </button>
              {typeCounts.map(([type, count]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSelectedType(type)}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    selectedType === type
                      ? "bg-[#003da5] text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {VENUE_TYPE_LABELS[type] ?? type} ({count})
                </button>
              ))}
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 p-4">
                <h2 className="text-lg font-bold text-gray-900">
                  Yritykset toimialoittain ({filteredVenues.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedCity}
                    onChange={(e) => setSelectedCity(e.target.value)}
                    className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-semibold text-gray-700"
                  >
                    <option value="all">Kaikki kaupungit</option>
                    <option value="Helsinki">Helsinki</option>
                    <option value="Espoo">Espoo</option>
                    <option value="Vantaa">Vantaa</option>
                    <option value="Turku">Turku</option>
                    <option value="Tampere">Tampere</option>
                  </select>
                  <div className="relative w-56">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <input
                      type="search"
                      value={venueQuery}
                      onChange={(e) => setVenueQuery(e.target.value)}
                      placeholder="Hae nimellä tai osoitteella..."
                      className="w-full rounded-lg border border-gray-200 py-1.5 pl-9 pr-3 text-sm focus:border-[#003da5] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Toimipaikka</th>
                    <th className="px-4 py-3">Tyyppi</th>
                    <th className="px-4 py-3">Osoite</th>
                    <th className="px-4 py-3">Tuotteita</th>
                    <th className="px-4 py-3">Kuljetus</th>
                    <th className="px-4 py-3">Tila</th>
                    <th className="px-4 py-3 text-right">Toiminnot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredVenues.map((v) => {
                    const itemCount = v.categories.reduce(
                      (s, c) => s + c.items.length,
                      0
                    );
                    return (
                      <tr key={v.id} className="hover:bg-gray-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-gray-900">
                            {v.name}
                          </div>
                          {v.businessId ? (
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="rounded bg-[#fff3b0] px-1.5 py-0.5 font-mono font-bold text-[#002b75]">
                                Y-tunnus: {v.businessId}
                              </span>
                              {v.legalName && v.legalName !== v.name && (
                                <span className="text-gray-500">
                                  ({v.legalName})
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="mt-0.5 text-[11px] text-gray-400">
                              Y-tunnus: —
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-md bg-[#e8f0fe] px-2 py-0.5 text-xs font-bold text-[#003da5]">
                            {VENUE_TYPE_LABELS[v.venueType] ?? v.venueType}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {v.address}, {v.city}
                        </td>
                        <td className="px-4 py-3 text-gray-700">{itemCount}</td>
                        <td className="px-4 py-3 text-gray-700">
                          {v.deliveryFeeCents === 0
                            ? "Ilmainen"
                            : formatEur(v.deliveryFeeCents)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              v.isOpen
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-gray-100 text-gray-500"
                            }`}
                          >
                            {v.isOpen ? "Avoinna" : "Suljettu"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleVenueOpen(v.id)}
                              className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                            >
                              {v.isOpen ? "Sulje" : "Avaa"}
                            </button>
                            <Link
                              href={`/venue/${v.slug}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#e8f0fe] px-2.5 py-1 text-xs font-semibold text-[#002b75] hover:bg-[#d2e3fc]"
                            >
                              <span>Näytä</span>
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </div>
          </div>
        )}

        {/* Couriers Tab */}
        {tab === "couriers" && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 p-4">
                <h2 className="text-lg font-bold text-gray-900">
                  Lähetit ja hakemukset
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddCourier((s) => !s)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#003da5] px-4 py-2 text-xs font-bold text-white hover:bg-[#002b75]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Lisää lähetti</span>
                </button>
              </div>

              {showAddCourier && (
                <form
                  onSubmit={handleAddCourier}
                  className="grid grid-cols-1 gap-3 border-b border-gray-200 bg-gray-50 p-4 sm:grid-cols-5"
                >
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Koko nimi"
                    className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
                  />
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="Sähköposti"
                    className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
                  />
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="Puhelin"
                    className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
                  />
                  <select
                    value={newVehicle}
                    onChange={(e) =>
                      setNewVehicle(e.target.value as "bike" | "scooter" | "car")
                    }
                    className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="bike">Pyörä</option>
                    <option value="scooter">Skootteri</option>
                    <option value="car">Auto</option>
                  </select>
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700"
                  >
                    Tallenna
                  </button>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-3">Nimi</th>
                      <th className="px-4 py-3">Yhteystiedot</th>
                      <th className="px-4 py-3">Kulkuneuvo</th>
                      <th className="px-4 py-3">Kuljetukset</th>
                      <th className="px-4 py-3">Tila</th>
                      <th className="px-4 py-3 text-right">Hallinta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {couriers.map((c) => (
                      <tr key={c.id} className="hover:bg-gray-50/70">
                        <td className="px-4 py-3 font-semibold text-gray-900">
                          {c.fullName}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-600">
                          <div>{c.email}</div>
                          <div>{c.phone}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1.5 text-gray-700">
                            {c.vehicle === "car" ? (
                              <Car className="h-4 w-4 text-gray-400" />
                            ) : (
                              <Bike className="h-4 w-4 text-gray-400" />
                            )}
                            {c.vehicle === "bike"
                              ? "Pyörä"
                              : c.vehicle === "scooter"
                                ? "Skootteri"
                                : "Auto"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {c.deliveriesCompleted}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              c.status === "active"
                                ? "bg-emerald-50 text-emerald-700"
                                : c.status === "pending"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-gray-100 text-gray-500"
                            }`}
                          >
                            {c.status === "active" && (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            {c.status === "active"
                              ? "Aktiivinen"
                              : c.status === "pending"
                                ? "Odottaa"
                                : "Tauolla"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-2">
                            {c.status !== "active" && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateCourierStatus(c.id, "active")
                                }
                                className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                              >
                                Hyväksy
                              </button>
                            )}
                            {c.status === "active" && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateCourierStatus(c.id, "paused")
                                }
                                className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-100"
                              >
                                Aseta tauolle
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Marketing / Wolt Gap Analysis Tab */}
        {tab === "marketing" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => setGapFilter("not_on_wolt")}
                className={`rounded-2xl border p-5 text-left transition ${
                  gapFilter === "not_on_wolt"
                    ? "border-orange-400 bg-orange-50/70 ring-2 ring-orange-200"
                    : "border-gray-200 bg-white hover:bg-gray-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-orange-700">
                    Ei Woltissa (Kuumimmat liidit)
                  </span>
                  <Flame className="h-5 w-5 text-orange-500" />
                </div>
                <p className="mt-2 text-3xl font-extrabold text-gray-900">
                  {gapCounts.not_on_wolt}
                </p>
                <p className="mt-1 text-xs text-gray-600">
                  5 % + 1 € -malli välittömästi kiinnostava
                </p>
              </button>

              <button
                type="button"
                onClick={() => setGapFilter("wolt_and_own_site")}
                className={`rounded-2xl border p-5 text-left transition ${
                  gapFilter === "wolt_and_own_site"
                    ? "border-[#003da5] bg-[#e8f0fe]/70 ring-2 ring-[#003da5]/20"
                    : "border-gray-200 bg-white hover:bg-gray-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-[#002b75]">
                    Woltissa + oma tilaus
                  </span>
                  <Target className="h-5 w-5 text-[#003da5]" />
                </div>
                <p className="mt-2 text-3xl font-extrabold text-gray-900">
                  {gapCounts.wolt_and_own_site}
                </p>
                <p className="mt-1 text-xs text-gray-600">
                  Ohjaavat jo asiakkaita omille sivuilleen
                </p>
              </button>

              <button
                type="button"
                onClick={() => setGapFilter("wolt_only")}
                className={`rounded-2xl border p-5 text-left transition ${
                  gapFilter === "wolt_only"
                    ? "border-gray-400 bg-gray-100 ring-2 ring-gray-200"
                    : "border-gray-200 bg-white hover:bg-gray-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-gray-600">
                    Woltissa / Ketju
                  </span>
                  <Store className="h-5 w-5 text-gray-500" />
                </div>
                <p className="mt-2 text-3xl font-extrabold text-gray-900">
                  {gapCounts.wolt_only}
                </p>
                <p className="mt-1 text-xs text-gray-600">
                  Valtakunnalliset ketjut ja Wolt-kumppanit
                </p>
              </button>

              <button
                type="button"
                onClick={() => setGapFilter("unverified")}
                className={`rounded-2xl border p-5 text-left transition ${
                  gapFilter === "unverified"
                    ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                    : "border-gray-200 bg-white hover:bg-gray-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-amber-800">
                    Tarkistamaton
                  </span>
                  <Clock className="h-5 w-5 text-amber-600" />
                </div>
                <p className="mt-2 text-3xl font-extrabold text-gray-900">
                  {gapCounts.unverified}
                </p>
                <p className="mt-1 text-xs text-gray-600">
                  Ei kotisivua OSM:ssä — Wolt-tilaa ei ole vahvistettu
                </p>
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 p-4">
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-bold text-gray-900">
                    Myyntiliidit ({gapFilteredVenues.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setGapFilter("all")}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      gapFilter === "all"
                        ? "bg-gray-900 text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    Näytä kaikki ({venues.length})
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedCity}
                    onChange={(e) => {
                      setSelectedCity(e.target.value);
                      setSelectedDistrict("all");
                    }}
                    className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-semibold text-gray-700 focus:border-[#003da5] focus:outline-none"
                  >
                    <option value="all">Kaikki kaupungit</option>
                    <option value="Helsinki">Helsinki</option>
                    <option value="Espoo">Espoo</option>
                    <option value="Vantaa">Vantaa</option>
                    <option value="Turku">Turku</option>
                    <option value="Tampere">Tampere</option>
                  </select>
                  {selectedCity === "Helsinki" && (
                    <select
                      value={selectedDistrict}
                      onChange={(e) => setSelectedDistrict(e.target.value)}
                      className="rounded-lg border border-[#003da5]/40 bg-[#e8f0fe] px-3 py-1.5 text-sm font-semibold text-[#003da5] focus:border-[#003da5] focus:outline-none"
                    >
                      <option value="all">Kaikki kaupunginosat</option>
                      {HELSINKI_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    type="search"
                    value={venueQuery}
                    onChange={(e) => setVenueQuery(e.target.value)}
                    placeholder="Hae liidiä..."
                    className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm focus:border-[#003da5] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={exportLeadsCsv}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Download className="h-4 w-4" />
                    <span>Vie CSV-liidilista</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-3">Toimipaikka</th>
                      <th className="px-4 py-3">Osoite</th>
                      <th className="px-4 py-3">Kotisivu</th>
                      <th className="px-4 py-3">Tarkistustapa</th>
                      <th className="px-4 py-3">Wolt-status</th>
                      <th className="px-4 py-3 text-right">Päivitä tila</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {gapFilteredVenues.map((v) => {
                      const status = v.woltStatus ?? "not_on_wolt";
                      return (
                        <tr key={v.id} className="hover:bg-gray-50/70">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-gray-900">
                              {v.name}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                              <span className="capitalize">{v.venueType}</span>
                              {v.businessId && (
                                <span className="rounded bg-[#fff3b0] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#002b75]">
                                  {v.businessId}
                                </span>
                              )}
                              {v.legalName && v.legalName !== v.name && (
                                <span className="text-[11px] text-gray-400">
                                  ({v.legalName})
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-gray-600">
                            {v.address}, {v.postalCode}
                          </td>
                          <td className="px-4 py-3">
                            {v.website ? (
                              <a
                                href={v.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#003da5] hover:underline"
                              >
                                Avaa sivu <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <span className="text-xs text-gray-400">
                                Ei kotisivua
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                v.woltCheckMethod === "search_api"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : v.woltCheckMethod === "website_check"
                                    ? "bg-[#e8f0fe] text-[#003da5]"
                                    : v.woltCheckMethod === "chain_registry"
                                      ? "bg-purple-50 text-purple-700"
                                      : "bg-gray-100 text-gray-500"
                              }`}
                            >
                              {v.woltCheckMethod === "search_api"
                                ? "Hakukoneindeksi"
                                : v.woltCheckMethod === "website_check"
                                  ? "Kotisivu tarkistettu"
                                  : v.woltCheckMethod === "chain_registry"
                                    ? "Ketjurekisteri"
                                    : "Ei kotisivua"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {(() => {
                              const bucket = getEffectiveGapBucket(v);
                              return (
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                    bucket === "not_on_wolt"
                                      ? "bg-orange-50 text-orange-700"
                                      : bucket === "wolt_and_own_site"
                                        ? "bg-[#e8f0fe] text-[#002b75]"
                                        : bucket === "unverified"
                                          ? "bg-amber-50 text-amber-800"
                                          : "bg-gray-100 text-gray-600"
                                  }`}
                                >
                                  {bucket === "not_on_wolt"
                                    ? "Ei Woltissa (tarkistettu)"
                                    : bucket === "wolt_and_own_site"
                                      ? "Wolt + oma tilaus"
                                      : bucket === "unverified"
                                        ? "Tarkistamaton"
                                        : "Woltissa / Ketju"}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <select
                              value={status}
                              onChange={(e) =>
                                updateVenueWoltStatus(
                                  v.id,
                                  e.target.value as NonNullable<
                                    Venue["woltStatus"]
                                  >
                                )
                              }
                              className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700"
                            >
                              <option value="not_on_wolt">Ei Woltissa</option>
                              <option value="wolt_and_own_site">
                                Wolt + oma tilaus
                              </option>
                              <option value="wolt_only">
                                Woltissa / Ketju
                              </option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        {/* Merchant Onboarding / Claim Venue + Photo Menu Builder Tab */}
        {tab === "onboarding" && (
          <AdminVenueOnboarding
            existingVenues={venues}
            onSaveVenue={(newVenue) => {
              setVenues((prev) => {
                const exists = prev.some((v) => v.id === newVenue.id);
                return exists
                  ? prev.map((v) => (v.id === newVenue.id ? newVenue : v))
                  : [newVenue, ...prev];
              });
            }}
          />
        )}
      </main>
    </div>
  );
}
