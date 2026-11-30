"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import type { CartItem, MenuItem, SelectedOption, Venue } from "@/types/schema";

interface CartContextValue {
  items: CartItem[];
  venueId: string | null;
  venueName: string | null;
  deliveryFeeCents: number;
  serviceFeeCents: number;
  subtotalCents: number;
  totalCents: number;
  totalCount: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addItem: (
    venue: Venue,
    item: MenuItem,
    quantity: number,
    selectedOptions: SelectedOption[]
  ) => void;
  updateQuantity: (cartKey: string, delta: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [deliveryFeeCents, setDeliveryFeeCents] = useState(290);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const venueId = items[0]?.venueId ?? null;
  const venueName = items[0]?.venueName ?? null;

  const addItem = (
    venue: Venue,
    item: MenuItem,
    quantity: number,
    selectedOptions: SelectedOption[]
  ) => {
    const optionsDelta = selectedOptions.reduce(
      (sum, o) => sum + o.priceDeltaCents,
      0
    );
    const unitPriceCents = item.priceCents + optionsDelta;
    const optionSig = selectedOptions
      .map((o) => `${o.groupId}:${o.choiceId}`)
      .sort()
      .join("|");
    const cartKey = `${venue.id}__${item.id}__${optionSig}`;

    setDeliveryFeeCents(venue.deliveryFeeCents);

    setItems((prev) => {
      // If switching venue, start a fresh cart for the new venue
      const base = prev.length > 0 && prev[0].venueId !== venue.id ? [] : prev;
      const existing = base.find((ci) => ci.cartKey === cartKey);
      if (existing) {
        return base.map((ci) =>
          ci.cartKey === cartKey
            ? { ...ci, quantity: ci.quantity + quantity }
            : ci
        );
      }
      return [
        ...base,
        {
          cartKey,
          venueId: venue.id,
          venueName: venue.name,
          item,
          quantity,
          selectedOptions,
          unitPriceCents,
        },
      ];
    });
  };

  const updateQuantity = (cartKey: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((ci) =>
          ci.cartKey === cartKey ? { ...ci, quantity: ci.quantity + delta } : ci
        )
        .filter((ci) => ci.quantity > 0)
    );
  };

  const clearCart = () => setItems([]);

  const subtotalCents = useMemo(
    () => items.reduce((sum, ci) => sum + ci.unitPriceCents * ci.quantity, 0),
    [items]
  );

  const serviceFeeCents = items.length > 0 ? 99 : 0;
  const activeDeliveryFee = items.length > 0 ? deliveryFeeCents : 0;
  const totalCents = subtotalCents + activeDeliveryFee + serviceFeeCents;
  const totalCount = useMemo(
    () => items.reduce((sum, ci) => sum + ci.quantity, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        venueId,
        venueName,
        deliveryFeeCents: activeDeliveryFee,
        serviceFeeCents,
        subtotalCents,
        totalCents,
        totalCount,
        isCartOpen,
        setIsCartOpen,
        addItem,
        updateQuantity,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
