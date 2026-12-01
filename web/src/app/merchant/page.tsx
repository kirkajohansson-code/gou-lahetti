"use client";

import React, { useMemo, useState } from "react";
import {
  Camera,
  Check,
  CheckCircle2,
  ChefHat,
  Flame,
  Plus,
  Sparkles,
  Tag,
  UtensilsCrossed,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { formatEur, getLocalVenues } from "@/lib/venues";
import type { MenuItem, Venue } from "@/types/schema";

interface KitchenOrder {
  id: string;
  customer: string;
  itemsSummary: string;
  totalCents: number;
  status: "new" | "preparing" | "ready";
  timeAgo: string;
}

const INITIAL_ORDERS: KitchenOrder[] = [
  {
    id: "GOU-4821",
    customer: "Mikko K. • Kamppi",
    itemsSummary: "2× Classic Burger, 1× Ranskalaiset, 1× Pepsi",
    totalCents: 2490,
    status: "new",
    timeAgo: "2 min sitten",
  },
  {
    id: "GOU-4819",
    customer: "Laura M. • Punavuori",
    itemsSummary: "1× Juustohampurilainen, 1× Kananugetit",
    totalCents: 1580,
    status: "preparing",
    timeAgo: "8 min sitten",
  },
];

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

  const [tab, setTab] = useState<"kitchen" | "campaigns" | "ai">("kitchen");
  const [orders, setOrders] = useState<KitchenOrder[]>(INITIAL_ORDERS);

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

  const advanceOrder = (id: string) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== id) return o;
        if (o.status === "new") return { ...o, status: "preparing" };
        if (o.status === "preparing") return { ...o, status: "ready" };
        return o;
      })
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
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#ff6b00]">
              <ChefHat className="h-4 w-4" />
              <span>Gou Kauppiasportaali & Keittiötabletti</span>
            </div>
            <h1 className="mt-1 text-3xl font-extrabold text-gray-900">
              {venue.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedVenueId}
              onChange={(e) => setSelectedVenueId(e.target.value)}
              className="max-w-xs rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-semibold text-gray-800 shadow-xs focus:border-[#ff6b00] focus:outline-none"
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
                    ? "bg-[#ff6b00] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                Keittiö & Pikamuutos
              </button>
              <button
                type="button"
                onClick={() => setTab("campaigns")}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  tab === "campaigns"
                    ? "bg-[#ff6b00] text-white"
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
                    ? "bg-[#ff6b00] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>AI-menupäivitys</span>
              </button>
            </div>
          </div>
        </div>

        {/* Kitchen & 1-click Sold Out + Quick Price */}
        {tab === "kitchen" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Live Orders */}
            <div className="space-y-4 lg:col-span-1">
              <h2 className="text-lg font-extrabold text-gray-900">
                Saapuvat tilaukset ({orders.length})
              </h2>
              {orders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-extrabold text-gray-900">
                      #{o.id}
                    </span>
                    <span className="text-xs text-gray-400">{o.timeAgo}</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-gray-600">
                    {o.customer}
                  </p>
                  <p className="mt-2 text-sm text-gray-800">{o.itemsSummary}</p>
                  <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3">
                    <span className="text-sm font-bold text-[#ff6b00]">
                      {formatEur(o.totalCents)}
                    </span>
                    <button
                      type="button"
                      onClick={() => advanceOrder(o.id)}
                      className={`rounded-xl px-3.5 py-1.5 text-xs font-bold text-white transition ${
                        o.status === "new"
                          ? "bg-[#ff6b00] hover:bg-[#e55a00]"
                          : o.status === "preparing"
                            ? "bg-amber-500 hover:bg-amber-600"
                            : "bg-emerald-600"
                      }`}
                    >
                      {o.status === "new"
                        ? "Hyväksy tilaus"
                        : o.status === "preparing"
                          ? "Merkitse valmiiksi"
                          : "Valmis lähetille ✓"}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* 1-click "Loppu tänään" & Quick Price Editor */}
            <div className="space-y-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-gray-900">
                  <UtensilsCrossed className="h-5 w-5 text-[#ff6b00]" />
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
                  className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-[#ff6b00] focus:outline-none"
                />
                <input
                  type="text"
                  value={newDishPrice}
                  onChange={(e) => setNewDishPrice(e.target.value)}
                  className="w-24 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold focus:border-[#ff6b00] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#ff6b00] px-4 py-2 text-xs font-bold text-white hover:bg-[#e55a00]"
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
                        <div
                          key={item.id}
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
                      ? "border-[#ff6b00] bg-[#fff3e8]/40"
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
                        active ? "text-[#ff6b00]" : "text-gray-300"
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
                        ? "bg-[#ff6b00] text-white"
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
              <div className="flex items-center gap-2 text-[#ff6b00]">
                <Sparkles className="h-5 w-5" />
                <h2 className="text-lg font-extrabold text-gray-900">
                  Tekoälyavusteinen menun päivitys (Gemma 4)
                </h2>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Ota puhelimella kuva paperisesta lounaslistasta tai liitä uudet
                hinnat alle — Gemma 4 jäsentää muutokset valmiiksi luonnokseksi.
              </p>

              <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-300 bg-gray-50 p-6 text-center transition hover:border-[#ff6b00]">
                <Camera className="h-8 w-8 text-[#ff6b00]" />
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
                  className="w-full rounded-xl border border-gray-200 p-3 text-sm focus:border-[#ff6b00] focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={runAiMenuParse}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff6b00] py-3 text-sm font-bold text-white shadow-sm hover:bg-[#e55a00]"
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
                          <span className="rounded bg-[#fff3e8] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#e55a00]">
                            Uusi annos
                          </span>
                          <p className="mt-1 text-sm font-bold text-gray-900">
                            {d.nameFi}
                          </p>
                        </div>
                        <span className="text-sm font-extrabold text-[#ff6b00]">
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
      </main>
    </div>
  );
}
