import { collection, getDocs } from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";
import type { CartItem, Venue } from "@/types/schema";
import localVenues from "@/data/venues.json";

export const HELSINKI_DISTRICTS = [
  "Kamppi & Keskusta",
  "Punavuori & Ullanlinna",
  "Kallio & Sörnäinen",
  "Töölö & Meilahti",
  "Pasila & Vallila",
  "Kruununhaka & Katajanokka",
  "Kalasatama & Herttoniemi",
  "Lauttasaari",
] as const;

export function getHelsinkiDistrict(venue: Venue): string | null {
  if (venue.city !== "Helsinki") return null;
  const pc = (venue.postalCode || "").trim();
  if (["00120", "00140", "00150"].includes(pc)) return "Punavuori & Ullanlinna";
  if (["00500", "00530"].includes(pc)) return "Kallio & Sörnäinen";
  if (["00250", "00260", "00270"].includes(pc)) return "Töölö & Meilahti";
  if (["00240", "00510", "00520", "00550"].includes(pc)) return "Pasila & Vallila";
  if (["00130", "00160", "00170"].includes(pc)) return "Kruununhaka & Katajanokka";
  if (["00540", "00580", "00800", "00810"].includes(pc)) return "Kalasatama & Herttoniemi";
  if (["00200", "00210"].includes(pc)) return "Lauttasaari";
  if (["00100", "00180"].includes(pc)) return "Kamppi & Keskusta";

  // Coordinate fallback for OSM nodes missing postcode
  const { lat, lng } = venue.coordinates;
  if (lng < 24.90) return "Lauttasaari";
  if (lat > 60.178 && lng >= 24.972) return "Kalasatama & Herttoniemi";
  if (lat > 60.177 && lng >= 24.944) return "Kallio & Sörnäinen";
  if (lat > 60.190 && lng >= 24.925) return "Pasila & Vallila";
  if (lat > 60.174 && lng < 24.944) return "Töölö & Meilahti";
  if (lat < 60.166 && lng < 24.950) return "Punavuori & Ullanlinna";
  if (lng >= 24.950) return "Kruununhaka & Katajanokka";
  return "Kamppi & Keskusta";
}

export function formatEur(cents: number): string {
  const euros = (cents / 100).toFixed(2).replace(".", ",");
  return `${euros} €`;
}

export function getLocalVenues(): Venue[] {
  return localVenues as unknown as Venue[];
}

export async function fetchVenues(): Promise<Venue[]> {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDocs(collection(db, "venues"));
      if (!snap.empty) {
        return snap.docs.map((d) => d.data() as Venue);
      }
    } catch (err) {
      console.warn("Firestore read failed, falling back to local venues snapshot:", err);
    }
  }
  return getLocalVenues();
}

export function getVenueBySlug(slug: string): Venue | undefined {
  return getLocalVenues().find((v) => v.slug === slug);
}

export interface VatBreakdownLine {
  rate: number;
  label: string;
  grossCents: number;
  vatCents: number;
}

export function calculateVatBreakdown(
  items: CartItem[],
  deliveryFeeCents: number,
  serviceFeeCents: number,
  courierVatRegistered = true,
  isRestaurantOwnDelivery = false
): VatBreakdownLine[] {
  const map = new Map<string, { rate: number; label: string; grossCents: number }>();

  const addGross = (key: string, rate: number, label: string, cents: number) => {
    const prev = map.get(key);
    if (prev) {
      prev.grossCents += cents;
    } else {
      map.set(key, { rate, label, grossCents: cents });
    }
  };

  for (const ci of items) {
    // Normalize legacy 14.0 / 10.0 to Finland's 2026 reduced rate 13.5%
    const rawRate = ci.item.vatRate ?? 13.5;
    const rate = rawRate === 25.5 ? 25.5 : 13.5;
    const label = `Sis. ALV ${String(rate).replace(".", ",")} %`;
    addGross(String(rate), rate, label, ci.unitPriceCents * ci.quantity);
  }

  // Service fee carries 25.5% VAT
  if (serviceFeeCents > 0) {
    addGross("25.5", 25.5, "Sis. ALV 25,5 %", serviceFeeCents);
  }

  // Delivery fee VAT depends on courier's vatRegistered status or restaurant's own delivery
  if (deliveryFeeCents > 0) {
    if (isRestaurantOwnDelivery) {
      addGross("13.5", 13.5, "Sis. ALV 13,5 %", deliveryFeeCents);
    } else if (courierVatRegistered) {
      addGross("25.5", 25.5, "Sis. ALV 25,5 %", deliveryFeeCents);
    } else {
      addGross(
        "0_small",
        0,
        "Kuljetus ALV 0 % (ALV-vapautettu pienyrittäjä)",
        deliveryFeeCents
      );
    }
  }

  return Array.from(map.values())
    .sort((a, b) => a.rate - b.rate)
    .map(({ rate, label, grossCents }) => {
      const vatCents =
        rate === 0 ? 0 : Math.round(grossCents - grossCents / (1 + rate / 100));
      return { rate, label, grossCents, vatCents };
    });
}
