import { collection, getDocs } from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";
import type { CartItem, Venue } from "@/types/schema";
import localVenues from "@/data/venues.json";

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
  grossCents: number;
  vatCents: number;
}

export function calculateVatBreakdown(
  items: CartItem[],
  deliveryFeeCents: number,
  serviceFeeCents: number
): VatBreakdownLine[] {
  const map = new Map<number, number>();

  for (const ci of items) {
    const rate = ci.item.vatRate ?? 14.0;
    const gross = ci.unitPriceCents * ci.quantity;
    map.set(rate, (map.get(rate) ?? 0) + gross);
  }

  // Delivery & service fees carry 25.5% VAT in Finland
  const feeGross = deliveryFeeCents + serviceFeeCents;
  if (feeGross > 0) {
    map.set(25.5, (map.get(25.5) ?? 0) + feeGross);
  }

  return Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([rate, grossCents]) => {
      const vatCents = Math.round(grossCents - grossCents / (1 + rate / 100));
      return { rate, grossCents, vatCents };
    });
}
