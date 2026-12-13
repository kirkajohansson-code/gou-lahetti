"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  BellRing,
  Camera,
  Check,
  CheckCircle2,
  ChefHat,
  Flame,
  PauseCircle,
  Plus,
  Printer,
  Receipt,
  Sparkles,
  Tag,
  UtensilsCrossed,
  Volume2,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { AdminVenueOnboarding } from "@/components/AdminVenueOnboarding";
import {
  MerchantMenuBuilder,
  loadMerchantCategories,
} from "@/components/MerchantMenuBuilder";
import { useLiveOrders } from "@/context/LiveOrdersContext";
import { formatEur, getLocalVenues } from "@/lib/venues";
import type { MenuItem, Venue } from "@/types/schema";

interface AiDraftChange {
  id: string;
  nameFi: string;
  oldPriceCents?: number;
  newPriceCents: number;
  action: "update" | "add";
}

export default function MerchantPortalPage() {
  const allVenues = useMemo(() => getLocalVenues(), []);
  const [selectedVenueId, setSelectedVenueId] = useState<string>(
    allVenues[0]?.id ?? ""
  );
  const [venuesState, setVenuesState] = useState<Record<string, Venue>>(() =>
    Object.fromEntries(allVenues.map((v) => [v.id, v]))
  );

  const {
    orders,
    acceptInKitchen,
    rejectInKitchen,
    markReadyForPickup,
  } = useLiveOrders();

  const [tab, setTab] = useState<"kitchen" | "menu" | "setup" | "campaigns" | "ai" | "payouts">("kitchen");

  // Hydrate any merchant-edited menu from localStorage
  useEffect(() => {
    if (!selectedVenueId) return;
    const saved = loadMerchantCategories(selectedVenueId);
    if (saved && saved.length > 0) {
      setVenuesState((prev) => {
        const cur = prev[selectedVenueId];
        if (!cur) return prev;
        return { ...prev, [selectedVenueId]: { ...cur, categories: saved } };
      });
    }
  }, [selectedVenueId]);
  const [paused30Min, setPaused30Min] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [wakeLockActive, setWakeLockActive] = useState(false);

  // Request Screen Wake Lock API so kitchen tablet stays awake
  useEffect(() => {
    let sentinel: { release?: () => Promise<void> } | null = null;
    const nav = navigator as unknown as {
      wakeLock?: { request: (type: "screen") => Promise<{ release?: () => Promise<void> }> };
    };
    if (nav.wakeLock) {
      nav.wakeLock
        .request("screen")
        .then((s) => {
          sentinel = s;
          setWakeLockActive(true);
        })
        .catch(() => setWakeLockActive(false));
    }
    return () => {
      sentinel?.release?.();
    };
  }, []);

  const hasNewOrders = orders.some((o) => o.status === "new");

  // Audible Web Audio alert beep when new orders are waiting
  useEffect(() => {
    if (!hasNewOrders || !soundEnabled) return;
    const playBeep = () => {
      try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = 880;
        gain.gain.value = 0.08;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        setTimeout(() => {
          osc.stop();
          ctx.close();
        }, 250);
      } catch {
        // AudioContext requires user gesture on some browsers
      }
    };
    const interval = setInterval(playBeep, 5000);
    return () => clearInterval(interval);
  }, [hasNewOrders, soundEnabled]);

  // Quick-add dish form
  const [newDishName, setNewDishName] = useState("");
  const [newDishPrice, setNewDishPrice] = useState("12.90");

  // Campaigns
  const [activeCampaigns, setActiveCampaigns] = useState<string[]>([
    "free_delivery",
  ]);

  // AI menu update state
  const [aiFileName, setAiFileName] = useState<string | null>(null);
  const [aiRawText, setAiRawText] = useState(
    "Lounaslista:\nLohikeitto 13,50 €\nPäivän pasta Carbonara 14,90 €\nUusi: Halloumisalaatti 15,50 €"
  );
  const [aiDrafts, setAiDrafts] = useState<AiDraftChange[]>([]);
  const [aiApplied, setAiApplied] = useState(false);

  const venue = venuesState[selectedVenueId] ?? allVenues[0];

  const [editingOptionsItemId, setEditingOptionsItemId] = useState<string | null>(
    null
  );
  const [newOptGroupType, setNewOptGroupType] = useState<"remove" | "extra">("extra");
  const [newOptName, setNewOptName] = useState("");
  const [newOptPrice, setNewOptPrice] = useState("1,50");

  const addOptionToItem = (catId: string, itemId: string) => {
    if (!venue) return;
    const label = newOptName.trim();
    if (!label) return;
    const priceCents =
      newOptGroupType === "remove"
        ? 0
        : Math.max(0, Math.round(parseFloat(newOptPrice.replace(",", ".") || "0") * 100));
    const groupTitle =
      newOptGroupType === "remove" ? "Poista annoksesta" : "Lisätäytteet";
    const groupId = `${itemId}-${newOptGroupType}`;

    setVenuesState((prev) => {
      const current = prev[venue.id];
      return {
        ...prev,
        [venue.id]: {
          ...current,
          categories: current.categories.map((c) => {
            if (c.id !== catId) return c;
            return {
              ...c,
              items: c.items.map((it) => {
                if (it.id !== itemId) return it;
                const groups = [...(it.optionGroups ?? [])];
                const existingIdx = groups.findIndex(
                  (g) => g.id === groupId || g.nameFi === groupTitle
                );
                const newChoice = {
                  id: `${groupId}-${Date.now()}`,
                  nameFi: label,
                  nameEn: label,
                  priceDeltaCents: priceCents,
                  isDefault: false,
                };
                if (existingIdx >= 0) {
                  groups[existingIdx] = {
                    ...groups[existingIdx],
                    options: [...groups[existingIdx].options, newChoice],
                  };
                } else {
                  groups.push({
                    id: groupId,
                    nameFi: groupTitle,
                    nameEn: newOptGroupType === "remove" ? "Remove ingredients" : "Extra toppings",
                    minSelect: 0,
                    maxSelect: 10,
                    options: [newChoice],
                  });
                }
                return { ...it, optionGroups: groups };
              }),
            };
          }),
        },
      };
    });
    setNewOptName("");
  };

  const removeOptionFromItem = (
    catId: string,
    itemId: string,
    groupId: string,
    optId: string
  ) => {
    if (!venue) return;
    setVenuesState((prev) => {
      const current = prev[venue.id];
      return {
        ...prev,
        [venue.id]: {
          ...current,
          categories: current.categories.map((c) => {
            if (c.id !== catId) return c;
            return {
              ...c,
              items: c.items.map((it) => {
                if (it.id !== itemId) return it;
                return {
                  ...it,
                  optionGroups: (it.optionGroups ?? [])
                    .map((g) =>
                      g.id === groupId
                        ? { ...g, options: g.options.filter((o) => o.id !== optId) }
                        : g
                    )
                    .filter((g) => g.options.length > 0),
                };
              }),
            };
          }),
        },
      };
    });
  };

  const toggleItemAvailability = (catId: string, itemId: string) => {
    if (!venue) return;
    setVenuesState((prev) => {
      const current = prev[venue.id];
      return {
        ...prev,
        [venue.id]: {
          ...current,
          categories: current.categories.map((cat) =>
            cat.id !== catId
              ? cat
              : {
                  ...cat,
                  items: cat.items.map((item) =>
                    item.id !== itemId
                      ? item
                      : { ...item, isAvailable: !item.isAvailable }
                  ),
                }
          ),
        },
      };
    });
  };

  const updateItemPrice = (catId: string, itemId: string, newEuros: string) => {
    const parsed = Number(newEuros.replace(",", "."));
    if (!venue || Number.isNaN(parsed) || parsed < 0.5) return;
    const cents = Math.round(parsed * 100);
    setVenuesState((prev) => {
      const current = prev[venue.id];
      return {
        ...prev,
        [venue.id]: {
          ...current,
          categories: current.categories.map((cat) =>
            cat.id !== catId
              ? cat
              : {
                  ...cat,
                  items: cat.items.map((item) =>
                    item.id !== itemId ? item : { ...item, priceCents: cents }
                  ),
                }
          ),
        },
      };
    });
  };

  const handleAddDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!venue || !newDishName.trim()) return;
    const cents = Math.max(
      50,
      Math.round(Number(newDishPrice.replace(",", ".")) * 100) || 1290
    );
    const newItem: MenuItem = {
      id: `merchant-${Date.now()}`,
      nameFi: newDishName.trim(),
      nameEn: newDishName.trim(),
      descriptionFi: "Kauppiaan lisäämä uusi annos.",
      descriptionEn: "New dish added by merchant.",
      priceCents: cents,
      vatRate: 14.0,
      imageSearchQuery: newDishName.trim(),
      dietaryTags: [],
      isPopular: false,
      isAvailable: true,
      optionGroups: [],
    };
    setVenuesState((prev) => {
      const current = prev[venue.id];
      const cats = [...current.categories];
      if (cats.length > 0) {
        cats[0] = { ...cats[0], items: [newItem, ...cats[0].items] };
      }
      return { ...prev, [venue.id]: { ...current, categories: cats } };
    });
    setNewDishName("");
  };

  const toggleCampaign = (id: string) => {
    setActiveCampaigns((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const runAiMenuParse = () => {
    setAiApplied(false);
    const lines = aiRawText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: AiDraftChange[] = [];
    for (const line of lines) {
      const m = line.match(/(.+?)\s+(\d+[.,]\d{1,2})\s*€?/);
      if (m) {
        const name = m[1].replace(/^Uusi:\s*/i, "").trim();
        const priceCents = Math.round(Number(m[2].replace(",", ".")) * 100);
        parsed.push({
          id: `draft-${parsed.length + 1}`,
          nameFi: name,
          newPriceCents: priceCents,
          action: "add",
        });
      }
    }
    setAiDrafts(
      parsed.length > 0
        ? parsed
        : [
            {
              id: "draft-1",
              nameFi: "Päivän lounasannos",
              newPriceCents: 1390,
              action: "add",
            },
          ]
    );
  };

  const applyAiDrafts = () => {
    if (!venue || aiDrafts.length === 0) return;
    setVenuesState((prev) => {
      const current = prev[venue.id];
      const newItems: MenuItem[] = aiDrafts.map((d) => ({
        id: `ai-${Date.now()}-${d.id}`,
        nameFi: d.nameFi,
        nameEn: d.nameFi,
        descriptionFi: "Lisätty AI-menupäivityksellä paperilistasta.",
        descriptionEn: "Added via AI menu update.",
        priceCents: d.newPriceCents,
        vatRate: 14.0,
        imageSearchQuery: d.nameFi,
        dietaryTags: [],
        isPopular: false,
        isAvailable: true,
        optionGroups: [],
      }));
      const cats = [...current.categories];
      if (cats.length > 0) {
        cats[0] = { ...cats[0], items: [...newItems, ...cats[0].items] };
      }
      return { ...prev, [venue.id]: { ...current, categories: cats } };
    });
    setAiApplied(true);
    setAiDrafts([]);
  };

  if (!venue) return null;

  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#003da5]">
              <ChefHat className="h-4 w-4" />
              <span>Ovikko · Myyjän & Ravintolan Dashboard</span>
            </div>
            <h1 className="mt-1 text-3xl font-extrabold text-gray-900">
              {venue.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedVenueId}
              onChange={(e) => setSelectedVenueId(e.target.value)}
              className="max-w-xs rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-semibold text-gray-800 shadow-xs focus:border-[#003da5] focus:outline-none"
            >
              {allVenues.slice(0, 60).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.city})
                </option>
              ))}
            </select>

            <div className="flex rounded-xl border border-gray-200 bg-white p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setTab("kitchen")}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  tab === "kitchen"
                    ? "bg-[#003da5] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                Keittiö & Pikamuutos
              </button>
              <button
                type="button"
                onClick={() => setTab("menu")}
                className={`flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  tab === "menu"
                    ? "bg-[#003da5] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <UtensilsCrossed className="h-3.5 w-3.5" />
                <span>Menu & Tuotteet</span>
              </button>
              <button
                type="button"
                onClick={() => setTab("setup")}
                className={`flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  tab === "setup"
                    ? "bg-[#ffd100] text-[#002b75]"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Perusta / Tuo menu</span>
              </button>
              <button
                type="button"
                onClick={() => setTab("campaigns")}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  tab === "campaigns"
                    ? "bg-[#003da5] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                Kampanjat
              </button>
              <button
                type="button"
                onClick={() => setTab("ai")}
                className={`flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  tab === "ai"
                    ? "bg-[#003da5] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>AI-menu</span>
              </button>
              <button
                type="button"
                onClick={() => setTab("payouts")}
                className={`flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  tab === "payouts"
                    ? "bg-[#003da5] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <Receipt className="h-3.5 w-3.5" />
                <span>Tilitykset</span>
              </button>
            </div>
          </div>
        </div>

        {/* High-contrast Kitchen Quick Controls Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPaused30Min((p) => !p)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                paused30Min
                  ? "bg-rose-600 text-white"
                  : "border border-gray-200 bg-gray-50 text-gray-800 hover:bg-rose-50 hover:text-rose-700"
              }`}
            >
              <PauseCircle className="h-4 w-4" />
              <span>
                {paused30Min
                  ? "Tilaukset tauotettu (30 min) — Jatka"
                  : "Tauota tilaukset 30 minuutiksi"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${
                soundEnabled
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-gray-200 bg-gray-50 text-gray-500"
              }`}
            >
              <Volume2 className="h-4 w-4" />
              <span>Hälytysääni: {soundEnabled ? "Päällä" : "Pois"}</span>
            </button>
          </div>
          <span className="text-xs font-semibold text-gray-500">
            Näyttö hereillä (Wake Lock):{" "}
            <strong className="text-emerald-700">
              {wakeLockActive ? "Aktiivinen" : "Valmis"}
            </strong>
          </span>
        </div>

        {/* Perusta ravintola / Tuo menu URL:sta tai valokuvasta */}
        {tab === "setup" && (
          <AdminVenueOnboarding
            existingVenues={Object.values(venuesState)}
            onSaveVenue={(newVenue) => {
              setVenuesState((prev) => ({
                ...prev,
                [newVenue.id]: newVenue,
              }));
              setSelectedVenueId(newVenue.id);
              setTab("menu");
            }}
          />
        )}

        {/* Menu & Products Builder with Image Upload */}
        {tab === "menu" && (
          <MerchantMenuBuilder
            venue={venue}
            onUpdateCategories={(nextCategories) =>
              setVenuesState((prev) => ({
                ...prev,
                [venue.id]: { ...prev[venue.id], categories: nextCategories },
              }))
            }
          />
        )}

        {/* Kitchen & 1-click Sold Out + Quick Price */}
        {tab === "kitchen" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Live Orders with 90s SMS fallback, 1-tap prep times & Bluetooth print */}
            <div className="space-y-4 lg:col-span-1">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-gray-900">
                <BellRing className={`h-5 w-5 ${hasNewOrders ? "animate-bounce text-rose-600" : "text-[#003da5]"}`} />
                <span>Tilausjono ({orders.filter((o) => o.status !== "delivered" && o.status !== "rejected").length})</span>
              </h2>
              {orders
                .filter((o) => o.status !== "delivered" && o.status !== "rejected")
                .map((o) => (
                  <div
                    key={o.id}
                    className={`rounded-2xl border-2 bg-white p-4 shadow-sm ${
                      o.status === "new"
                        ? "border-rose-500 ring-2 ring-rose-200"
                        : "border-gray-200"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg bg-[#ffd100] px-2.5 py-0.5 font-mono text-base font-black text-[#002b75]">
                        {o.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2 py-1 text-[11px] font-bold text-gray-600 hover:bg-gray-50"
                        title="Tulosta lämpökuitti"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>Kuitti</span>
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs font-bold text-gray-500">
                      {o.venueName} • {o.customerName}
                    </p>
                    <p className="mt-2 text-base font-bold text-gray-900">
                      {o.itemsSummary}
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-[#003da5]">
                      {formatEur(o.totalCents)}
                    </p>

                    {o.status === "new" ? (
                      <div className="mt-3 space-y-2 border-t border-gray-100 pt-3">
                        <p className="text-[11px] font-bold text-rose-600">
                          SMS-varmistus 90 s kuluttua, jos ei kuitata — valitse valmistusaika:
                        </p>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[15, 20, 30, 45].map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              onClick={() => acceptInKitchen(o.id, mins)}
                              className="rounded-xl bg-[#003da5] py-2.5 text-xs font-extrabold text-white hover:bg-[#002b75]"
                            >
                              {mins} min
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            rejectInKitchen(o.id, "Keittiössä ruuhkaa")
                          }
                          className="w-full rounded-lg border border-gray-200 py-1.5 text-xs font-semibold text-gray-500 hover:bg-rose-50 hover:text-rose-700"
                        >
                          Hylkää tilaus (ruuhka / loppunut)
                        </button>
                      </div>
                    ) : o.status === "preparing" ? (
                      <div className="mt-3 border-t border-gray-100 pt-3">
                        <p className="mb-2 text-xs font-semibold text-amber-700">
                          Valmistusaika: {o.prepMinutes} min • Lähetti kutsuttu
                        </p>
                        <button
                          type="button"
                          onClick={() => markReadyForPickup(o.id)}
                          className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-extrabold text-white hover:bg-emerald-700"
                        >
                          Valmis noudettavaksi ({o.code}) ✓
                        </button>
                      </div>
                    ) : (
                      <div className="mt-3 rounded-xl bg-emerald-50 p-2.5 text-center text-xs font-bold text-emerald-700">
                        {o.status === "picked_up"
                          ? "Lähetti noutanut tilauksen ✓"
                          : "Odottaa lähettiä tiskillä"}
                      </div>
                    )}
                  </div>
                ))}
            </div>

            {/* 1-click "Loppu tänään" & Quick Price Editor */}
            <div className="space-y-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-gray-900">
                  <UtensilsCrossed className="h-5 w-5 text-[#003da5]" />
                  <span>Pikamuutos: Loppu tänään & hinnat</span>
                </h2>
              </div>

              <form
                onSubmit={handleAddDish}
                className="flex flex-wrap gap-2 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-xs"
              >
                <input
                  type="text"
                  value={newDishName}
                  onChange={(e) => setNewDishName(e.target.value)}
                  placeholder="Lisää uusi annos nopeasti..."
                  className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-[#003da5] focus:outline-none"
                />
                <input
                  type="text"
                  value={newDishPrice}
                  onChange={(e) => setNewDishPrice(e.target.value)}
                  className="w-24 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold focus:border-[#003da5] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#003da5] px-4 py-2 text-xs font-bold text-white hover:bg-[#002b75]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Lisää</span>
                </button>
              </form>

              <div className="space-y-4">
                {venue.categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs"
                  >
                    <div className="border-b border-gray-100 bg-gray-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-gray-600">
                      {cat.nameFi}
                    </div>
                    <div className="divide-y divide-gray-100">
                      {cat.items.map((item) => (
                        <div key={item.id}>
                        <div
                          className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${
                            !item.isAvailable ? "bg-rose-50/40 opacity-75" : ""
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-sm font-bold ${
                                !item.isAvailable
                                  ? "text-gray-400 line-through"
                                  : "text-gray-900"
                              }`}
                            >
                              {item.nameFi}
                            </p>
                            <p className="truncate text-xs text-gray-500">
                              {item.descriptionFi}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="flex items-center rounded-lg border border-gray-200 bg-white px-2 py-1">
                              <input
                                type="text"
                                defaultValue={(item.priceCents / 100)
                                  .toFixed(2)
                                  .replace(".", ",")}
                                onBlur={(e) =>
                                  updateItemPrice(cat.id, item.id, e.target.value)
                                }
                                className="w-14 text-right text-xs font-bold text-gray-800 focus:outline-none"
                              />
                              <span className="ml-1 text-xs text-gray-400">€</span>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setEditingOptionsItemId((cur) =>
                                  cur === item.id ? null : item.id
                                )
                              }
                              className="rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#003da5] hover:bg-[#e8f0fe]"
                            >
                              Täytteet ({(item.optionGroups ?? []).reduce((s, g) => s + g.options.length, 0)})
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                toggleItemAvailability(cat.id, item.id)
                              }
                              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                                item.isAvailable
                                  ? "bg-emerald-50 text-emerald-700 hover:bg-rose-50 hover:text-rose-700"
                                  : "bg-rose-600 text-white hover:bg-emerald-600"
                              }`}
                            >
                              {item.isAvailable ? "Saatavilla" : "Loppu tänään"}
                            </button>
                          </div>
                        </div>

                        {editingOptionsItemId === item.id && (
                          <div className="mt-2 rounded-2xl border border-[#003da5]/20 bg-[#f8faff] p-4">
                            <p className="text-xs font-extrabold text-[#002b75]">
                              Muokkaa annoksen täytteitä ja poistoja ({item.nameFi})
                            </p>

                            <div className="mt-3 space-y-2.5">
                              {(item.optionGroups ?? []).map((g) => (
                                <div key={g.id} className="rounded-xl bg-white p-3 shadow-2xs">
                                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-500">
                                    {g.nameFi}
                                  </p>
                                  <div className="mt-2 flex flex-wrap gap-1.5">
                                    {g.options.map((opt) => (
                                      <span
                                        key={opt.id}
                                        className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-semibold text-gray-800"
                                      >
                                        <span>{opt.nameFi}</span>
                                        {opt.priceDeltaCents > 0 && (
                                          <span className="font-bold text-[#003da5]">
                                            +{formatEur(opt.priceDeltaCents)}
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            removeOptionFromItem(
                                              cat.id,
                                              item.id,
                                              g.id,
                                              opt.id
                                            )
                                          }
                                          className="ml-0.5 text-gray-400 hover:text-rose-600"
                                        >
                                          ×
                                        </button>
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>

                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <select
                                value={newOptGroupType}
                                onChange={(e) =>
                                  setNewOptGroupType(
                                    e.target.value as "remove" | "extra"
                                  )
                                }
                                className="rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-800"
                              >
                                <option value="extra">Lisätäyte (+ €)</option>
                                <option value="remove">Poista annoksesta (0 €)</option>
                              </select>
                              <input
                                type="text"
                                value={newOptName}
                                onChange={(e) => setNewOptName(e.target.value)}
                                placeholder={
                                  newOptGroupType === "remove"
                                    ? "Esim. Ilman sipulia"
                                    : "Esim. Lisächeddar"
                                }
                                className="min-w-[160px] flex-1 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-900"
                              />
                              {newOptGroupType === "extra" && (
                                <input
                                  type="text"
                                  value={newOptPrice}
                                  onChange={(e) => setNewOptPrice(e.target.value)}
                                  placeholder="1,50"
                                  className="w-16 rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 text-right text-xs font-bold text-gray-900"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => addOptionToItem(cat.id, item.id)}
                                className="rounded-xl bg-[#003da5] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#002b75]"
                              >
                                + Lisää
                              </button>
                            </div>
                          </div>
                        )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Campaigns Tab */}
        {tab === "campaigns" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              {
                id: "free_delivery",
                title: "0 € kuljetus (ravintolan kampanja)",
                desc: "Kasvattaa tilausmäärää keskimäärin +25 % hiljaisina tunteina.",
                badge: "Suosituin",
              },
              {
                id: "bogo",
                title: "2 yhden hinnalla (valitut annokset)",
                desc: "Loistava tapa houkutella uusia kanta-asiakkaita.",
                badge: "Korkea konversio",
              },
              {
                id: "discount_15",
                title: "-15 % koko ruokalistasta",
                desc: "Automaattinen alennus ostoskorissa kampanja-aikana.",
                badge: "Nopea käynnistys",
              },
            ].map((c) => {
              const active = activeCampaigns.includes(c.id);
              return (
                <div
                  key={c.id}
                  className={`rounded-2xl border p-5 shadow-xs transition ${
                    active
                      ? "border-[#003da5] bg-[#e8f0fe]/40"
                      : "border-gray-200 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                      <Tag className="h-3 w-3" />
                      {c.badge}
                    </span>
                    <Flame
                      className={`h-5 w-5 ${
                        active ? "text-[#003da5]" : "text-gray-300"
                      }`}
                    />
                  </div>
                  <h3 className="mt-3 text-base font-extrabold text-gray-900">
                    {c.title}
                  </h3>
                  <p className="mt-1 text-xs text-gray-600">{c.desc}</p>
                  <button
                    type="button"
                    onClick={() => toggleCampaign(c.id)}
                    className={`mt-4 w-full rounded-xl py-2 text-xs font-bold transition ${
                      active
                        ? "bg-[#003da5] text-white"
                        : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {active ? "Kampanja päällä ✓" : "Aktivoi kampanja"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* AI Menu Update Tab */}
        {tab === "ai" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2 text-[#003da5]">
                <Sparkles className="h-5 w-5" />
                <h2 className="text-lg font-extrabold text-gray-900">
                  Tekoälyavusteinen menun päivitys (Gemma 4)
                </h2>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Ota puhelimella kuva paperisesta lounaslistasta tai liitä uudet
                hinnat alle — Gemma 4 jäsentää muutokset valmiiksi luonnokseksi.
              </p>

              <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-300 bg-gray-50 p-6 text-center transition hover:border-[#003da5]">
                <Camera className="h-8 w-8 text-[#003da5]" />
                <span className="mt-2 text-sm font-bold text-gray-800">
                  {aiFileName
                    ? `Valittu kuva: ${aiFileName}`
                    : "Lataa kuva paperisesta ruokalistasta"}
                </span>
                <span className="mt-0.5 text-xs text-gray-500">
                  JPG, PNG tai PDF
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setAiFileName(f.name);
                  }}
                />
              </label>

              <div className="mt-4">
                <label className="mb-1 block text-xs font-semibold text-gray-700">
                  Tai liitä uusi lounaslista / hintamuutokset tekstinä:
                </label>
                <textarea
                  rows={4}
                  value={aiRawText}
                  onChange={(e) => setAiRawText(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 p-3 text-sm focus:border-[#003da5] focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={runAiMenuParse}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#003da5] py-3 text-sm font-bold text-white shadow-sm hover:bg-[#002b75]"
              >
                <Sparkles className="h-4 w-4" />
                <span>Lue muutokset luonnokseksi</span>
              </button>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
              <h3 className="text-lg font-extrabold text-gray-900">
                Esikatselu ja hyväksyntä
              </h3>
              {aiApplied && (
                <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" />
                  <span>
                    Muutokset hyväksytty ja lisätty suoraan ruokalistalle!
                  </span>
                </div>
              )}

              {aiDrafts.length === 0 && !aiApplied ? (
                <p className="mt-6 text-sm text-gray-500">
                  Klikkaa vasemmalta <strong>Lue muutokset luonnokseksi</strong>{" "}
                  nähdäksesi tekoälyn tunnistamat annokset ja hinnat ennen
                  julkaisua.
                </p>
              ) : (
                aiDrafts.length > 0 && (
                  <div className="mt-4 space-y-3">
                    {aiDrafts.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between rounded-xl border border-gray-100 bg-gray-50 p-3"
                      >
                        <div>
                          <span className="rounded bg-[#e8f0fe] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#002b75]">
                            Uusi annos
                          </span>
                          <p className="mt-1 text-sm font-bold text-gray-900">
                            {d.nameFi}
                          </p>
                        </div>
                        <span className="text-sm font-extrabold text-[#003da5]">
                          {formatEur(d.newPriceCents)}
                        </span>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={applyAiDrafts}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-4 w-4" />
                      <span>Hyväksy kaikki muutokset yhdellä painalluksella</span>
                    </button>
                  </div>
                )
              )}
            </div>
          </div>
        )}

        {/* Stripe Connect Express Payouts & VAT Accounting Tab */}
        {tab === "payouts" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs lg:col-span-2">
              <h2 className="text-lg font-extrabold text-gray-900">
                Tilitykset & kirjanpito (Stripe Connect Express)
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Kuukausittainen koontiraportti tilitoimistolle: myynnit, 5 % Ovikko-komissio ja Suomen ALV-kannat.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl bg-gray-50 p-4">
                  <p className="text-xs font-semibold text-gray-500">Bruttomyynti (kk)</p>
                  <p className="mt-1 text-2xl font-black text-gray-900">4 280,00 €</p>
                </div>
                <div className="rounded-xl bg-[#e8f0fe] p-4">
                  <p className="text-xs font-semibold text-[#003da5]">Ovikko-komissio (5 %)</p>
                  <p className="mt-1 text-2xl font-black text-[#003da5]">214,00 €</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-4">
                  <p className="text-xs font-semibold text-emerald-700">Tilitettävä saldo</p>
                  <p className="mt-1 text-2xl font-black text-emerald-700">4 066,00 €</p>
                </div>
              </div>

              <div className="mt-5 space-y-2 border-t border-gray-100 pt-4 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>ALV 13,5 % (elintarvikkeet & ravintolaruoka)</span>
                  <span className="font-bold text-gray-900">509,07 €</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>ALV 25,5 % (komissio & kuljetustuki)</span>
                  <span className="font-bold text-gray-900">43,48 €</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
              <h3 className="text-base font-extrabold text-gray-900">
                Stripe Connect Express
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Tilitykset maksetaan automaattisesti ravintolan pankkitilille joka maanantai.
              </p>
              <a
                href="https://dashboard.stripe.com"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 block w-full rounded-xl bg-[#003da5] py-3 text-center text-sm font-bold text-white hover:bg-[#002b75]"
              >
                Avaa Stripe Express -paneeli →
              </a>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
