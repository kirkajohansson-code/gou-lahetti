"use client";

import React from "react";
import Link from "next/link";
import {
  Bike,
  CheckCircle2,
  ChefHat,
  Clock,
  MapPin,
  Package,
  Receipt,
  ShoppingBag,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useLiveOrders, type LiveOrderStatus } from "@/context/LiveOrdersContext";
import { formatEur } from "@/lib/venues";

const STEPS: {
  key: LiveOrderStatus;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    key: "new",
    label: "Tilaus vastaanotettu",
    desc: "Odotetaan ravintolan vahvistusta",
    icon: Receipt,
  },
  {
    key: "preparing",
    label: "Valmistetaan keittiössä",
    desc: "Keittiö valmistaa annoksiasi parhaillaan",
    icon: ChefHat,
  },
  {
    key: "ready",
    label: "Valmis noudettavaksi",
    desc: "Tilaus odottaa Ovikko-lähettiä",
    icon: Package,
  },
  {
    key: "picked_up",
    label: "Lähetti matkalla",
    desc: "Tilauksesi on matkalla kotiovellesi",
    icon: Bike,
  },
  {
    key: "delivered",
    label: "Toimitettu",
    desc: "Hyvää ruokahalua!",
    icon: CheckCircle2,
  },
];

const STATUS_INDEX: Record<LiveOrderStatus, number> = {
  new: 0,
  preparing: 1,
  ready: 2,
  picked_up: 3,
  delivered: 4,
  rejected: 0,
};

export default function TrackOrderPage() {
  const { orders } = useLiveOrders();
  const latest = orders[0];

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-black text-gray-900">
              Tilauksen seuranta
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Reaaliaikainen tilanne synkronoituu suoraan keittiönäytön ja lähettisovelluksen kanssa.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-full border border-gray-300 bg-white px-4 py-2 text-xs font-bold text-gray-800 hover:bg-gray-50"
          >
            ← Takaisin etusivulle
          </Link>
        </div>

        {!latest ? (
          <div className="rounded-3xl border border-gray-200 bg-white p-12 text-center shadow-xs">
            <ShoppingBag className="mx-auto h-12 w-12 text-gray-300" />
            <h2 className="mt-4 text-xl font-extrabold text-gray-900">
              Ei aktiivisia tilauksia vielä
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              Kun teet tilauksen mistä tahansa ravintolasta tai kaupasta, näet sen etenemisen reaaliajassa täällä.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex rounded-full bg-[#003da5] px-6 py-3 text-sm font-extrabold text-white hover:bg-[#002b75]"
            >
              Selaa ravintoloita
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Active Order Card */}
            <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
              <div className="bg-gradient-to-r from-[#003da5] to-[#002b75] p-6 text-white">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="inline-block rounded-full bg-[#ffd100] px-3 py-0.5 text-xs font-black text-[#002b75]">
                      Noutokoodi {latest.code}
                    </span>
                    <h2 className="mt-2 text-2xl font-black">
                      {latest.venueName}
                    </h2>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-white/85">
                      <MapPin className="h-3.5 w-3.5" />
                      {latest.deliveryAddress}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-4 py-3 text-right backdrop-blur-xs">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#ffd100]">
                      Arvioitu aika
                    </p>
                    <p className="mt-0.5 flex items-center justify-end gap-1.5 text-2xl font-black">
                      <Clock className="h-5 w-5" />
                      {latest.prepMinutes ? `${latest.prepMinutes + 10} min` : "20–30 min"}
                    </p>
                  </div>
                </div>
              </div>

              {/* 5-step progress tracker */}
              <div className="p-6">
                <div className="space-y-4">
                  {STEPS.map((step, idx) => {
                    const currentIdx = STATUS_INDEX[latest.status] ?? 0;
                    const done = idx <= currentIdx;
                    const active = idx === currentIdx;
                    const Icon = step.icon;
                    return (
                      <div key={step.key} className="flex items-start gap-4">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 transition ${
                            active
                              ? "border-[#003da5] bg-[#ffd100] text-[#002b75] shadow-sm"
                              : done
                                ? "border-[#003da5] bg-[#003da5] text-white"
                                : "border-gray-200 bg-gray-50 text-gray-400"
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="pt-0.5">
                          <p
                            className={`text-sm font-extrabold ${
                              done ? "text-gray-900" : "text-gray-400"
                            }`}
                          >
                            {step.label}
                          </p>
                          <p className="text-xs text-gray-500">{step.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Items & Receipt */}
                <div className="mt-6 border-t border-gray-100 pt-5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-400">
                    Tilatut tuotteet
                  </h3>
                  <p className="mt-2 text-sm font-medium text-gray-800">
                    {latest.itemsSummary}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 text-base font-black text-gray-900">
                    <span>Yhteensä</span>
                    <span>{formatEur(latest.totalCents)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Order History */}
            {orders.length > 1 && (
              <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-xs">
                <h3 className="text-lg font-extrabold text-gray-900">
                  Aiemmat tilaukset ({orders.length - 1})
                </h3>
                <div className="mt-4 divide-y divide-gray-100">
                  {orders.slice(1).map((o) => (
                    <div
                      key={o.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                    >
                      <div>
                        <p className="font-bold text-gray-900">
                          {o.venueName} <span className="text-xs text-gray-400">{o.code}</span>
                        </p>
                        <p className="text-xs text-gray-500">{o.deliveryAddress}</p>
                      </div>
                      <span className="font-extrabold text-[#003da5]">
                        {formatEur(o.totalCents)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
