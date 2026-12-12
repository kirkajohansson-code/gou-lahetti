"use client";

import React, { useMemo, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Clock,
  Euro,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  Power,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useLiveOrders } from "@/context/LiveOrdersContext";
import { formatEur } from "@/lib/venues";

export default function CourierAppPage() {
  const {
    orders,
    courierAcceptOrder,
    courierPickUpOrder,
    courierDeliverOrder,
  } = useLiveOrders();

  const [isOnline, setIsOnline] = useState(true);
  const [declinedIds, setDeclinedIds] = useState<string[]>([]);
  const [doorPhotoName, setDoorPhotoName] = useState<string | null>(null);
  const [quickMessageSent, setQuickMessageSent] = useState<string | null>(null);
  const [instantPayoutDone, setInstantPayoutDone] = useState(false);

  // Active gig already accepted by courier
  const activeGig = useMemo(
    () =>
      orders.find(
        (o) =>
          o.courierAccepted &&
          (o.status === "preparing" ||
            o.status === "ready" ||
            o.status === "picked_up")
      ),
    [orders]
  );

  // Available gig offers (dispatched once kitchen accepts -> preparing or ready)
  const availableOffers = useMemo(
    () =>
      orders.filter(
        (o) =>
          !o.courierAccepted &&
          (o.status === "preparing" || o.status === "ready") &&
          !declinedIds.includes(o.id)
      ),
    [orders, declinedIds]
  );

  const deliveredToday = useMemo(
    () => orders.filter((o) => o.status === "delivered"),
    [orders]
  );

  const todayEarningsCents = useMemo(
    () =>
      2400 +
      deliveredToday.reduce((sum, o) => sum + o.courierPayoutCents, 0),
    [deliveredToday]
  );

  const formatTime = (iso?: string) => {
    if (!iso) return "Heti";
    const d = new Date(iso);
    return d.toLocaleTimeString("fi-FI", { hour: "2-digit", minute: "2-digit" });
  };

  const mapsUrl = (address: string) =>
    `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;

  return (
    <div className="min-h-screen bg-gray-100 pb-20">
      <Navbar />

      <main className="mx-auto max-w-md px-4 py-6">
        {/* Top Online/Offline Control Bar */}
        <div className="mb-5 flex items-center justify-between rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
              Ovikko Lähettisovellus • Y-tunnuskuriiri
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-gray-900">
              {isOnline ? "Linjoilla (Vapaa)" : "Offline (Tauolla)"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsOnline((v) => !v)}
            className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-extrabold text-white shadow-sm transition ${
              isOnline
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-gray-500 hover:bg-gray-600"
            }`}
          >
            <Power className="h-4 w-4" />
            <span>{isOnline ? "Online" : "Offline"}</span>
          </button>
        </div>

        {/* Active Delivery Flow */}
        {isOnline && activeGig && (
          <div className="mb-6 space-y-4 rounded-3xl border-2 border-[#003da5] bg-white p-5 shadow-md">
            <div className="flex items-center justify-between">
              <span className="rounded-xl bg-[#ffd100] px-3 py-1 font-mono text-lg font-black text-[#002b75]">
                {activeGig.code}
              </span>
              <span className="rounded-full bg-[#e8f0fe] px-3 py-1 text-xs font-bold text-[#003da5]">
                {activeGig.status === "picked_up"
                  ? "Matkalla asiakkaalle"
                  : activeGig.status === "ready"
                    ? "Valmis noudettavaksi!"
                    : `Nouto klo ${formatTime(activeGig.readyAtIso)}`}
              </span>
            </div>

            {activeGig.status !== "picked_up" ? (
              <>
                <div className="rounded-2xl bg-gray-50 p-4">
                  <p className="text-xs font-bold uppercase text-gray-400">
                    Noutopaikka
                  </p>
                  <p className="mt-0.5 text-xl font-extrabold text-gray-900">
                    {activeGig.venueName}
                  </p>
                  <p className="text-sm text-gray-600">
                    {activeGig.venueAddress}
                  </p>
                  <p className="mt-2 text-xs font-semibold text-gray-700">
                    Tilaus: {activeGig.itemsSummary}
                  </p>
                </div>

                <a
                  href={mapsUrl(activeGig.venueAddress)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#003da5] bg-white py-3.5 text-sm font-extrabold text-[#003da5] hover:bg-[#e8f0fe]"
                >
                  <Navigation className="h-4 w-4" />
                  <span>Navigoi noutopaikkaan (Maps)</span>
                </a>

                <button
                  type="button"
                  onClick={() => courierPickUpOrder(activeGig.id)}
                  className="w-full rounded-2xl bg-[#003da5] py-4 text-base font-extrabold text-white shadow-sm hover:bg-[#002b75]"
                >
                  Tilaus {activeGig.code} kyydissä →
                </button>
              </>
            ) : (
              <>
                <div className="rounded-2xl bg-gray-50 p-4">
                  <p className="text-xs font-bold uppercase text-gray-400">
                    Toimitusosoite
                  </p>
                  <p className="mt-0.5 text-xl font-extrabold text-gray-900">
                    {activeGig.deliveryAddress}
                  </p>
                  <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs font-bold text-amber-900">
                    Oviohje: {activeGig.deliveryNotes}
                  </div>
                </div>

                <a
                  href={mapsUrl(activeGig.deliveryAddress)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#003da5] bg-white py-3.5 text-sm font-extrabold text-[#003da5] hover:bg-[#e8f0fe]"
                >
                  <Navigation className="h-4 w-4" />
                  <span>Navigoi asiakkaalle (Maps)</span>
                </a>

                {/* Masked contact */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setQuickMessageSent("Viesti lähetetty: Ovikoodi ei toimi")
                    }
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 py-2.5 text-xs font-bold text-gray-700 hover:bg-gray-100"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Ovikoodi ei toimi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setQuickMessageSent("Suojattu puhelu yhdistetään...")
                    }
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 py-2.5 text-xs font-bold text-gray-700 hover:bg-gray-100"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Soita (suojattu)</span>
                  </button>
                </div>
                {quickMessageSent && (
                  <p className="text-center text-xs font-semibold text-emerald-700">
                    {quickMessageSent}
                  </p>
                )}

                {/* Chargeback-protection door photo */}
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-gray-300 bg-gray-50 py-3 text-xs font-bold text-gray-700 hover:border-[#003da5]">
                  <Camera className="h-4 w-4 text-[#003da5]" />
                  <span>
                    {doorPhotoName
                      ? `Ovikuva liitetty: ${doorPhotoName}`
                      : "Ota ovikuva (jätettäessä ovelle)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setDoorPhotoName(f.name);
                    }}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    courierDeliverOrder(activeGig.id, doorPhotoName ?? undefined);
                    setDoorPhotoName(null);
                    setQuickMessageSent(null);
                  }}
                  className="w-full rounded-2xl bg-emerald-600 py-4 text-base font-extrabold text-white shadow-sm hover:bg-emerald-700"
                >
                  Kuittaa toimitetuksi • +{formatEur(activeGig.courierPayoutCents)}
                </button>
              </>
            )}
          </div>
        )}

        {/* Transparent KHO-Compliant Gig Offer Cards */}
        {isOnline && !activeGig && (
          <div className="mb-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-gray-500">
                Tarjolla olevat keikat ({availableOffers.length})
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Vapaa hylkäys (ei sanktiota)
              </span>
            </div>

            {availableOffers.length === 0 ? (
              <div className="rounded-3xl border border-gray-200 bg-white p-8 text-center">
                <Clock className="mx-auto h-10 w-10 text-gray-300" />
                <p className="mt-2 font-bold text-gray-800">
                  Odotetaan valmiita keikkoja...
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Keikka tarjotaan automaattisesti, kun ravintola kuittaa
                  valmistusajan Keittiönäkymässä (`/merchant`).
                </p>
              </div>
            ) : (
              availableOffers.map((offer) => (
                <div
                  key={offer.id}
                  className="rounded-3xl border-2 border-[#ffd100] bg-white p-5 shadow-md"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="rounded-lg bg-[#e8f0fe] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#003da5]">
                        {offer.code} • Nouto klo {formatTime(offer.readyAtIso)}
                      </span>
                      <h3 className="mt-2 text-xl font-extrabold text-gray-900">
                        {offer.venueName}
                      </h3>
                    </div>
                    <div className="rounded-2xl bg-emerald-50 px-3 py-2 text-right">
                      <p className="text-[10px] font-bold uppercase text-emerald-700">
                        Palkkio
                      </p>
                      <p className="text-xl font-black text-emerald-700">
                        {formatEur(offer.courierPayoutCents)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 rounded-2xl bg-gray-50 p-3.5 text-sm">
                    <div className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#003da5]" />
                      <div>
                        <p className="text-xs font-bold text-gray-400">
                          NOUTO → TOIMITUS ({offer.distanceKm} km)
                        </p>
                        <p className="font-semibold text-gray-800">
                          {offer.deliveryAddress}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDeclinedIds((prev) => [...prev, offer.id])
                      }
                      className="flex items-center justify-center gap-1 rounded-2xl border border-gray-200 bg-white py-3.5 text-sm font-bold text-gray-600 hover:bg-gray-50"
                    >
                      <X className="h-4 w-4" />
                      <span>Hylkää</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => courierAcceptOrder(offer.id)}
                      className="col-span-2 rounded-2xl bg-[#003da5] py-3.5 text-base font-extrabold text-white shadow-sm hover:bg-[#002b75]"
                    >
                      Hyväksy keikka
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Stripe Express Earnings & Instant Payout Card */}
        <div className="rounded-3xl border border-gray-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-[#003da5]" />
              <h2 className="text-base font-extrabold text-gray-900">
                Ansiot & Stripe Express
              </h2>
            </div>
            <span className="text-xs font-semibold text-gray-400">
              Maksupäivä: Ma
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-gray-50 p-4">
            <div>
              <p className="text-xs font-medium text-gray-500">Tänään</p>
              <p className="text-2xl font-black text-gray-900">
                {formatEur(todayEarningsCents)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500">Tämä viikko</p>
              <p className="text-2xl font-black text-[#003da5]">
                {formatEur(todayEarningsCents + 18400)}
              </p>
            </div>
          </div>

          {instantPayoutDone ? (
            <div className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-emerald-50 py-2.5 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              <span>Pikatilitys lähetetty pankkitilillesi!</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setInstantPayoutDone(true)}
              className="mt-3 flex w-full items-center justify-between rounded-xl border border-gray-200 px-4 py-2.5 text-xs font-bold text-gray-800 hover:bg-gray-50"
            >
              <span className="flex items-center gap-1.5">
                <Euro className="h-4 w-4 text-[#003da5]" />
                Pikatilitys (Instant Payout)
              </span>
              <span className="text-gray-500">Kulu: 0,50 € / 1,0 %</span>
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
