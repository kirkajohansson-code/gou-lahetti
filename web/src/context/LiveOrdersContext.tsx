"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type LiveOrderStatus =
  | "new"           // Waiting for kitchen acceptance (flashing + alarm)
  | "preparing"     // Chef accepted with prepMinutes; courier dispatched mid-prep
  | "ready"         // Chef pressed "Valmis noudettavaksi"
  | "picked_up"     // Courier verified #code & swiped "Tilaus kyydissä"
  | "delivered"     // Courier delivered (with optional door photo)
  | "rejected";     // Kitchen rejected with reason

export interface LiveOrder {
  id: string;
  code: string; // e.g. #A42
  venueId: string;
  venueName: string;
  venueAddress: string;
  customerName: string;
  deliveryAddress: string;
  deliveryNotes: string;
  itemsSummary: string;
  totalCents: number;
  courierPayoutCents: number;
  distanceKm: number;
  status: LiveOrderStatus;
  prepMinutes?: number;
  readyAtIso?: string;
  rejectedReason?: string;
  courierAccepted?: boolean;
  doorPhotoName?: string;
  createdAt: string;
}

const STORAGE_KEY = "gou_live_orders_v1";

const SEED_ORDERS: LiveOrder[] = [
  {
    id: "ord-seed-1",
    code: "#A42",
    venueId: "seed-hki-mcd",
    venueName: "McDonald’s Kamppi",
    venueAddress: "Urho Kekkosen katu 1, Helsinki",
    customerName: "Mikko K.",
    deliveryAddress: "Mannerheimintie 18 B 14, 00100 Helsinki",
    deliveryNotes: "Ovikoodi 4821, 3. kerros, jätä ovelle",
    itemsSummary: "2× Big Mac -ateria, 1× Kananugetit 6 kpl (L)",
    totalCents: 2680,
    courierPayoutCents: 600,
    distanceKm: 1.8,
    status: "new",
    createdAt: new Date(Date.now() - 45_000).toISOString(),
  },
  {
    id: "ord-seed-2",
    code: "#B17",
    venueId: "osm-293903989",
    venueName: "Hesburger",
    venueAddress: "Helsinki keskusta",
    customerName: "Laura M.",
    deliveryAddress: "Bulevardi 12 A 5, 00120 Helsinki",
    deliveryNotes: "Soita ovikelloa M. Virtanen",
    itemsSummary: "1× Kerroshampurilainen (G), 1× Ranskalaiset, 1× Cola Zero",
    totalCents: 1590,
    courierPayoutCents: 550,
    distanceKm: 1.2,
    status: "preparing",
    prepMinutes: 20,
    readyAtIso: new Date(Date.now() + 12 * 60_000).toISOString(),
    createdAt: new Date(Date.now() - 8 * 60_000).toISOString(),
  },
];

interface LiveOrdersContextValue {
  orders: LiveOrder[];
  createLiveOrder: (
    order: Omit<LiveOrder, "id" | "code" | "status" | "createdAt" | "courierPayoutCents" | "distanceKm">
  ) => LiveOrder;
  acceptInKitchen: (id: string, prepMinutes: number) => void;
  rejectInKitchen: (id: string, reason: string) => void;
  markReadyForPickup: (id: string) => void;
  courierAcceptOrder: (id: string) => void;
  courierPickUpOrder: (id: string) => void;
  courierDeliverOrder: (id: string, doorPhotoName?: string) => void;
}

const LiveOrdersContext = createContext<LiveOrdersContextValue | null>(null);

function generateCode(): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const letter = letters[Math.floor(Math.random() * letters.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `#${letter}${num}`;
}

export function LiveOrdersProvider({ children }: { children: React.ReactNode }) {
  const [orders, setOrders] = useState<LiveOrder[]>(SEED_ORDERS);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as LiveOrder[];
        if (Array.isArray(parsed) && parsed.length > 0) setOrders(parsed);
      }
    } catch {
      // ignore storage errors
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setOrders(JSON.parse(e.newValue));
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const persist = (updater: (prev: LiveOrder[]) => LiveOrder[]) => {
    setOrders((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const createLiveOrder: LiveOrdersContextValue["createLiveOrder"] = (input) => {
    const created: LiveOrder = {
      ...input,
      id: `ord-${Date.now()}`,
      code: generateCode(),
      courierPayoutCents: 600,
      distanceKm: Number((1.1 + Math.random() * 2.2).toFixed(1)),
      status: "new",
      createdAt: new Date().toISOString(),
    };
    persist((prev) => [created, ...prev]);
    return created;
  };

  const acceptInKitchen = (id: string, prepMinutes: number) => {
    const readyAtIso = new Date(Date.now() + prepMinutes * 60_000).toISOString();
    persist((prev) =>
      prev.map((o) =>
        o.id === id ? { ...o, status: "preparing", prepMinutes, readyAtIso } : o
      )
    );
  };

  const rejectInKitchen = (id: string, reason: string) => {
    persist((prev) =>
      prev.map((o) =>
        o.id === id ? { ...o, status: "rejected", rejectedReason: reason } : o
      )
    );
  };

  const markReadyForPickup = (id: string) => {
    persist((prev) =>
      prev.map((o) => (o.id === id ? { ...o, status: "ready" } : o))
    );
  };

  const courierAcceptOrder = (id: string) => {
    persist((prev) =>
      prev.map((o) => (o.id === id ? { ...o, courierAccepted: true } : o))
    );
  };

  const courierPickUpOrder = (id: string) => {
    persist((prev) =>
      prev.map((o) =>
        o.id === id ? { ...o, status: "picked_up", courierAccepted: true } : o
      )
    );
  };

  const courierDeliverOrder = (id: string, doorPhotoName?: string) => {
    persist((prev) =>
      prev.map((o) =>
        o.id === id ? { ...o, status: "delivered", doorPhotoName } : o
      )
    );
  };

  return (
    <LiveOrdersContext.Provider
      value={{
        orders,
        createLiveOrder,
        acceptInKitchen,
        rejectInKitchen,
        markReadyForPickup,
        courierAcceptOrder,
        courierPickUpOrder,
        courierDeliverOrder,
      }}
    >
      {children}
    </LiveOrdersContext.Provider>
  );
}

export function useLiveOrders(): LiveOrdersContextValue {
  const ctx = useContext(LiveOrdersContext);
  if (!ctx) throw new Error("useLiveOrders must be used within LiveOrdersProvider");
  return ctx;
}
