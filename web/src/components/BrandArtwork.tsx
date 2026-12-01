"use client";

import React from "react";

interface OfficialBrandConfig {
  match: string;
  logoUrl: string;
  bg: string;
  padding?: string;
}

/**
 * Official, unaltered brand logos only.
 * Never redraw or modify third-party trademarks.
 */
const OFFICIAL_BRANDS: OfficialBrandConfig[] = [
  {
    match: "mcdonald",
    logoUrl: "https://upload.wikimedia.org/wikipedia/commons/3/36/McDonald%27s_Golden_Arches.svg",
    bg: "bg-[#1b4d2e]",
    padding: "p-6",
  },
  {
    match: "burger king",
    logoUrl: "https://upload.wikimedia.org/wikipedia/commons/c/cc/Burger_King_2020.svg",
    bg: "bg-[#f5ebdc]",
    padding: "p-5",
  },
  {
    match: "hesburger",
    logoUrl: "https://www.google.com/s2/favicons?domain=hesburger.fi&sz=256",
    bg: "bg-white",
    padding: "p-5",
  },
  {
    match: "subway",
    logoUrl: "https://upload.wikimedia.org/wikipedia/commons/5/5c/Subway_2016_logo.svg",
    bg: "bg-white",
    padding: "p-5",
  },
  {
    match: "k-supermarket",
    logoUrl: "https://www.google.com/s2/favicons?domain=k-ruoka.fi&sz=256",
    bg: "bg-white",
    padding: "p-5",
  },
  {
    match: "k-market",
    logoUrl: "https://www.google.com/s2/favicons?domain=k-ruoka.fi&sz=256",
    bg: "bg-white",
    padding: "p-5",
  },
  {
    match: "alepa",
    logoUrl: "https://www.google.com/s2/favicons?domain=s-kaupat.fi&sz=256",
    bg: "bg-white",
    padding: "p-5",
  },
  {
    match: "s-market",
    logoUrl: "https://www.google.com/s2/favicons?domain=s-kaupat.fi&sz=256",
    bg: "bg-white",
    padding: "p-5",
  },
  {
    match: "robert's coffee",
    logoUrl: "https://www.google.com/s2/favicons?domain=robertscoffee.com&sz=256",
    bg: "bg-white",
    padding: "p-5",
  },
  {
    match: "cafe ekberg",
    logoUrl: "https://www.google.com/s2/favicons?domain=ekberg.fi&sz=256",
    bg: "bg-white",
    padding: "p-5",
  },
  {
    match: "siipiweikot",
    logoUrl: "https://www.google.com/s2/favicons?domain=siipiweikot.fi&sz=256",
    bg: "bg-white",
    padding: "p-5",
  },
  {
    match: "bastard burgers",
    logoUrl: "https://www.google.com/s2/favicons?domain=bastardburgers.com&sz=256",
    bg: "bg-white",
    padding: "p-5",
  },
  {
    match: "naughty brgr",
    logoUrl: "https://www.google.com/s2/favicons?domain=naughtybrgr.com&sz=256",
    bg: "bg-white",
    padding: "p-5",
  },
  {
    match: "espresso house",
    logoUrl: "https://www.google.com/s2/favicons?domain=espressohouse.com&sz=256",
    bg: "bg-white",
    padding: "p-5",
  },
];

export function hasBrandArtwork(name: string): boolean {
  const n = name.toLowerCase();
  return OFFICIAL_BRANDS.some((b) => n.includes(b.match));
}

interface BrandArtworkProps {
  name: string;
  compact?: boolean;
}

export function BrandArtwork({ name }: BrandArtworkProps) {
  const n = name.toLowerCase();
  const brand = OFFICIAL_BRANDS.find((b) => n.includes(b.match));

  if (!brand) {
    return null;
  }

  return (
    <div
      className={`flex h-full w-full items-center justify-center ${brand.bg} ${brand.padding ?? "p-5"}`}
    >
      <img
        src={brand.logoUrl}
        alt={name}
        loading="lazy"
        className="max-h-full max-w-full object-contain"
      />
    </div>
  );
}
