"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useLiveOrders } from "@/context/LiveOrdersContext";
import { calculateVatBreakdown, formatEur } from "@/lib/venues";
import { apiFetch, isApiConfigured } from "@/lib/apiClient";
import type { Order } from "@/types/schema";

export function CartDrawer() {
  const {
    items,
    venueId,
    venueName,
    deliveryFeeCents,
    serviceFeeCents,
    subtotalCents,
    totalCents,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    clearCart,
  } = useCart();
  const { createLiveOrder } = useLiveOrders();

  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">("delivery");
  const [address, setAddress] = useState("Mannerheimintie 10, 00100 Helsinki");
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "card" | "apple_pay" | "mobilepay"
  >("mobilepay");
  const [mobilePayPhone, setMobilePayPhone] = useState("+358 40 123 4567");
  const [cardNumber, setCardNumber] = useState("4242 •••• •••• 4242");
  const [cardExpiry, setCardExpiry] = useState("12/28");
  const [cardCvc, setCardCvc] = useState("424");
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (!isCartOpen) return;
    try {
      const raw = window.localStorage.getItem("gou_delivery_address");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.street) {
          setAddress(`${parsed.street}, ${parsed.city || "Helsinki"}`);
        }
        if (parsed.doorCode) {
          setNotes(`Ovikoodi: ${parsed.doorCode}`);
        }
      }
    } catch {
      // ignore
    }
  }, [isCartOpen]);

  if (!isCartOpen) return null;

  const effectiveDeliveryFeeCents = fulfillment === "pickup" ? 0 : deliveryFeeCents;
  const effectiveTotalCents =
    subtotalCents + effectiveDeliveryFeeCents + serviceFeeCents;

  const vatBreakdown = calculateVatBreakdown(
    items,
    effectiveDeliveryFeeCents,
    serviceFeeCents
  );

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!venueId || !venueName || items.length === 0) return;

    setSubmitting(true);
    const order: Order = {
      venueId,
      venueName,
      items: items.map((ci) => ({
        itemId: ci.item.id,
        nameFi: ci.item.nameFi,
        quantity: ci.quantity,
        unitPriceCents: ci.unitPriceCents,
        vatRate: ci.item.vatRate,
        selectedOptions: ci.selectedOptions,
      })),
      subtotalCents,
      deliveryFeeCents,
      serviceFeeCents,
      totalCents,
      deliveryAddress: address,
      deliveryNotes: notes,
      paymentMethod,
      status: "received",
      createdAt: new Date().toISOString(),
    };

    try {
      const liveOrder = createLiveOrder({
        venueId,
        venueName,
        venueAddress: "Helsinki",
        customerName: "Asiakas",
        deliveryAddress: address,
        deliveryNotes: notes || "Ei lisäohjeita",
        itemsSummary: items
          .map((ci) => `${ci.quantity}× ${ci.item.nameFi}`)
          .join(", "),
        totalCents,
      });
      let orderId = liveOrder.code;
      if (isApiConfigured) {
        const res = await apiFetch("/api/orders", {
          method: "POST",
          body: JSON.stringify(order),
        });
        if (res.ok) {
          const saved = await res.json();
          if (saved.code) orderId = saved.code;
        }
      }
      setConfirmedOrderId(orderId);
      clearCart();
    } catch (err) {
      console.error("Order submission error:", err);
      setConfirmedOrderId(`#G${Math.floor(10 + Math.random() * 89)}`);
      clearCart();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Ostoskori</h2>
            {venueName && (
              <p className="text-xs font-medium text-gray-500">{venueName}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrderId(null);
              setIsCartOpen(false);
            }}
            className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
            aria-label="Sulje ostoskori"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {confirmedOrderId ? (
            <div className="flex flex-col items-center py-10 text-center">
              <CheckCircle2 className="mb-3 h-14 w-14 text-emerald-500" />
              <h3 className="text-xl font-bold text-gray-900">
                Tilaus vastaanotettu!
              </h3>
              <p className="mt-1 text-sm text-gray-600">
                Tilausnumero:{" "}
                <span className="font-mono font-bold text-gray-900">
                  #{confirmedOrderId}
                </span>
              </p>
              <p className="mt-3 text-sm text-gray-500">
                Toimitusosoite: {address}
              </p>
              <Link
                href="/track"
                onClick={() => {
                  setConfirmedOrderId(null);
                  setIsCartOpen(false);
                }}
                className="mt-6 inline-flex rounded-full bg-[#ffd100] px-6 py-3 text-sm font-black text-[#002b75] shadow-sm transition hover:bg-[#ffdb33]"
              >
                Seuraa tilausta reaaliajassa →
              </Link>
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrderId(null);
                  setIsCartOpen(false);
                }}
                className="mt-3 text-xs font-bold text-gray-500 hover:text-gray-800"
              >
                Palaa selaamaan
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center py-16 text-center text-gray-500">
              <ShoppingBag className="mb-3 h-12 w-12 text-gray-300" />
              <p className="font-medium text-gray-700">Ostoskorisi on tyhjä</p>
              <p className="mt-1 text-sm">
                Lisää annoksia ravintolasta aloittaaksesi tilauksen.
              </p>
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleCheckout} className="space-y-6">
              {/* Delivery / Pickup Toggle */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-gray-100 p-1">
                <button
                  type="button"
                  onClick={() => setFulfillment("delivery")}
                  className={`rounded-xl py-2 text-xs font-extrabold transition ${
                    fulfillment === "delivery"
                      ? "bg-white text-[#003da5] shadow-xs"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  Kotiinkuljetus ({formatEur(deliveryFeeCents)})
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillment("pickup")}
                  className={`rounded-xl py-2 text-xs font-extrabold transition ${
                    fulfillment === "pickup"
                      ? "bg-[#ffd100] text-[#002b75] shadow-xs"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  Nouto itse (0,00 €)
                </button>
              </div>

              <div className="space-y-3">
                {items.map((ci) => (
                  <div
                    key={ci.cartKey}
                    className="flex items-start justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50/70 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-gray-900">
                        {ci.item.nameFi}
                      </p>
                      {ci.selectedOptions.length > 0 && (
                        <p className="mt-0.5 text-xs text-gray-500">
                          {ci.selectedOptions
                            .map((o) => o.choiceNameFi)
                            .join(", ")}
                        </p>
                      )}
                      <p className="mt-1 text-sm font-semibold text-[#003da5]">
                        {formatEur(ci.unitPriceCents * ci.quantity)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 rounded-full border border-gray-200 bg-white px-1.5 py-1">
                      <button
                        type="button"
                        onClick={() => updateQuantity(ci.cartKey, -1)}
                        className="rounded-full p-1 text-gray-600 hover:bg-gray-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[1.25rem] text-center text-sm font-bold">
                        {ci.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(ci.cartKey, 1)}
                        className="rounded-full p-1 text-gray-600 hover:bg-gray-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 border-t border-gray-200 pt-4">
                <h3 className="text-sm font-bold text-gray-900">
                  Toimitustiedot
                </h3>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    Katuosoite
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-[#003da5] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    Ohjeet lähetille (ovikoodi tms.)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Esim. Ovikoodi 1234, jätä ovelle"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-[#003da5] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-gray-600">
                    Maksutapa
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "mobilepay", label: "MobilePay" },
                        { id: "apple_pay", label: "Apple Pay" },
                        { id: "card", label: "Kortti" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                          paymentMethod === m.id
                            ? "border-[#003da5] bg-[#e8f0fe] text-[#002b75]"
                            : "border-gray-200 text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* Payment method details */}
                  <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
                    {paymentMethod === "mobilepay" && (
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-600">
                          MobilePay-puhelinnumero
                        </label>
                        <input
                          type="tel"
                          required
                          value={mobilePayPhone}
                          onChange={(e) => setMobilePayPhone(e.target.value)}
                          className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm focus:border-[#003da5] focus:outline-none"
                        />
                        <p className="mt-1.5 text-[11px] text-gray-500">
                          Hyväksy maksu MobilePay-sovelluksessa tilauksen lähettämisen jälkeen.
                        </p>
                      </div>
                    )}

                    {paymentMethod === "apple_pay" && (
                      <div className="flex items-center justify-between text-xs text-gray-700">
                        <div>
                          <p className="font-bold text-gray-900">Apple Pay Express</p>
                          <p className="text-gray-500">
                            Vahvistetaan Touch ID:llä tai Face ID:llä.
                          </p>
                        </div>
                        <span className="rounded-md bg-black px-2.5 py-1 font-semibold text-white">
                           Pay
                        </span>
                      </div>
                    )}

                    {paymentMethod === "card" && (
                      <div className="space-y-2.5">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-gray-600">
                            Kortin numero (testikortti)
                          </label>
                          <input
                            type="text"
                            required
                            value={cardNumber}
                            onChange={(e) => setCardNumber(e.target.value)}
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 font-mono text-sm focus:border-[#003da5] focus:outline-none"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="mb-1 block text-xs font-medium text-gray-600">
                              Voimassa (KK/VV)
                            </label>
                            <input
                              type="text"
                              required
                              value={cardExpiry}
                              onChange={(e) => setCardExpiry(e.target.value)}
                              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 font-mono text-sm focus:border-[#003da5] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-gray-600">
                              CVC
                            </label>
                            <input
                              type="text"
                              required
                              value={cardCvc}
                              onChange={(e) => setCardCvc(e.target.value)}
                              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 font-mono text-sm focus:border-[#003da5] focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-gray-200 pt-4 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>Tuotteet</span>
                  <span>{formatEur(subtotalCents)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Kuljetusmaksu</span>
                  <span>
                    {deliveryFeeCents === 0
                      ? "Ilmainen"
                      : formatEur(deliveryFeeCents)}
                  </span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Palvelumaksu</span>
                  <span>{formatEur(serviceFeeCents)}</span>
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold text-gray-900">
                  <span>Yhteensä</span>
                  <span>{formatEur(totalCents)}</span>
                </div>

                <div className="pt-2 text-xs text-gray-400">
                  {vatBreakdown.map((v) => (
                    <div key={v.label} className="flex justify-between">
                      <span>{v.label}</span>
                      <span>{formatEur(v.vatCents)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </form>
          )}
        </div>

        {items.length > 0 && !confirmedOrderId && (
          <div className="border-t border-gray-200 p-4">
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="w-full rounded-xl bg-[#003da5] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#002b75] disabled:opacity-60"
            >
              {submitting
                ? "Lähetetään tilausta..."
                : `Tilaa ja maksa • ${formatEur(totalCents)}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
