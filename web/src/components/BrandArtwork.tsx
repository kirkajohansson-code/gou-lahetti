"use client";

import React from "react";

interface BrandArtworkProps {
  name: string;
  compact?: boolean;
}

export function hasBrandArtwork(name: string): boolean {
  const n = name.toLowerCase();
  return [
    "k-supermarket",
    "k-market",
    "k-citymarket",
    "alepa",
    "s-market",
    "yliopiston apteekki",
    "mcdonald",
    "hesburger",
    "burger king",
    "bastard burgers",
    "naughty brgr",
    "robert's coffee",
    "siipiweikot",
    "cafe ekberg",
    "subway",
    "espresso house",
  ].some((k) => n.includes(k));
}

export function BrandArtwork({ name, compact = false }: BrandArtworkProps) {
  const n = name.toLowerCase();

  if (n.includes("k-supermarket")) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#002855] px-4 text-center select-none">
        <div className="flex items-baseline gap-1">
          <span className="border-b-4 border-t-4 border-[#ff6600] px-0.5 text-2xl font-black leading-none text-[#ff6600]">
            K
          </span>
          <span className={`${compact ? "text-xl" : "text-2xl"} font-black tracking-tight text-white`}>
            Supermarket
          </span>
        </div>
        {!compact && (
          <span className="mt-1.5 text-[9px] font-bold tracking-[0.16em] text-white/80">
            TAVALLISTA PAREMPI RUOKAKAUPPA
          </span>
        )}
      </div>
    );
  }

  if (n.includes("k-market")) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#641c34] px-4 text-center select-none">
        <div className="flex items-baseline gap-1">
          <span className="border-b-4 border-t-4 border-[#ff6600] px-0.5 text-2xl font-black leading-none text-[#ff6600]">
            K
          </span>
          <span className={`${compact ? "text-2xl" : "text-3xl"} font-black tracking-tight text-white`}>
            Market
          </span>
        </div>
        {!compact && (
          <span className="mt-1.5 text-[9px] font-bold tracking-[0.18em] text-[#ff8c42]">
            OMAN KYLÄN KAUPPA
          </span>
        )}
      </div>
    );
  }

  if (n.includes("k-citymarket")) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#ff6600] px-4 text-center select-none">
        <div className="flex items-baseline gap-1">
          <span className="border-b-4 border-t-4 border-white px-0.5 text-2xl font-black leading-none text-white">
            K
          </span>
          <span className="text-2xl font-black tracking-tight text-white">
            Citymarket
          </span>
        </div>
      </div>
    );
  }

  if (n.includes("alepa")) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#ffd100] px-4 text-center select-none">
        <span className="text-4xl font-black italic tracking-tighter text-[#00843d]">
          Alepa
        </span>
        {!compact && (
          <span className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#005a28]">
            Korttelikauppasi
          </span>
        )}
      </div>
    );
  }

  if (n.includes("s-market")) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#0072ce] px-4 text-center select-none">
        <span className="text-3xl font-black tracking-tight text-white">
          S-Market
        </span>
        {!compact && (
          <span className="mt-1 text-[9px] font-bold uppercase tracking-[0.18em] text-[#ffd100]">
            Sinun ruokakauppasi
          </span>
        )}
      </div>
    );
  }

  if (n.includes("yliopiston apteekki")) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#007a33] px-4 text-center select-none">
        <span className="font-serif text-6xl font-bold leading-none tracking-tighter text-white">
          YA
        </span>
      </div>
    );
  }

  if (n.includes("mcdonald")) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#1b4d2e] p-6 select-none">
        <svg viewBox="0 0 120 96" className="h-24 w-28" fill="none">
          <path
            d="M14 88 C14 20, 44 10, 56 60 C68 10, 98 20, 98 88"
            stroke="#ffbc0d"
            strokeWidth="12"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  if (n.includes("hesburger")) {
    return (
      <div className="flex h-full w-full items-center justify-center gap-2.5 bg-white px-4 select-none">
        <span className="text-2xl text-[#009fe3]">★</span>
        <span className="text-6xl font-black leading-none text-[#e31837]">H</span>
        <span className="text-2xl text-[#009fe3]">★</span>
      </div>
    );
  }

  if (n.includes("burger king")) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#f5ebdc] px-4 text-center select-none">
        <div className="w-24 rounded-t-full bg-[#ff8732] py-1.5" />
        <span className="my-0.5 text-2xl font-black leading-none tracking-tight text-[#d62300]">
          BURGER
        </span>
        <span className="mb-0.5 text-2xl font-black leading-none tracking-tight text-[#d62300]">
          KING
        </span>
        <div className="w-24 rounded-b-full bg-[#ff8732] py-1.5" />
      </div>
    );
  }

  if (n.includes("bastard burgers")) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#111111] px-4 text-center select-none">
        <span className="text-2xl font-black uppercase leading-none tracking-tight text-[#ffd100]">
          BASTARD
        </span>
        <span className="mt-1 text-lg font-black uppercase leading-none tracking-[0.18em] text-white">
          BURGERS
        </span>
      </div>
    );
  }

  if (n.includes("naughty brgr")) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#18181b] px-4 text-center select-none">
        <span className="text-xl font-black uppercase leading-none tracking-widest text-[#fb7185]">
          NAUGHTY
        </span>
        <span className="mt-1 text-2xl font-black uppercase leading-none tracking-tight text-white">
          BRGR
        </span>
      </div>
    );
  }

  if (n.includes("robert's coffee")) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#3b2314] px-4 text-center select-none">
        <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full border-2 border-[#e6ccb2]/60 px-2">
          <span className="text-xs font-black uppercase tracking-widest text-[#f3e5d8]">
            ROBERT&apos;S
          </span>
          <span className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[#ddb892]">
            COFFEE
          </span>
        </div>
      </div>
    );
  }

  if (n.includes("siipiweikot")) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#b91c1c] px-4 text-center select-none">
        <span className="text-xl font-black uppercase italic tracking-tight text-[#ffd100]">
          SIIPIWEIKOT
        </span>
        <span className="mt-1 text-[9px] font-bold uppercase tracking-[0.2em] text-white/90">
          EST. 1993
        </span>
      </div>
    );
  }

  if (n.includes("cafe ekberg")) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#1e3a5f] px-4 text-center select-none">
        <span className="font-serif text-2xl font-bold tracking-widest text-[#fde68a]">
          EKBERG
        </span>
        <span className="mt-1 text-[10px] font-semibold tracking-[0.28em] text-white/80">
          1852
        </span>
      </div>
    );
  }

  if (n.includes("subway")) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#008c15] px-4 text-center select-none">
        <span className="text-3xl font-black italic tracking-tight">
          <span className="text-[#ffc600]">SUB</span>
          <span className="text-white">WAY</span>
        </span>
      </div>
    );
  }

  if (n.includes("espresso house")) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#2c1a12] px-4 text-center select-none">
        <span className="text-sm font-black uppercase tracking-[0.22em] text-[#e8d5c4]">
          ESPRESSO
        </span>
        <span className="mt-0.5 text-lg font-black uppercase tracking-[0.18em] text-white">
          HOUSE
        </span>
      </div>
    );
  }

  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="flex h-full w-full items-center justify-center bg-[#003da5] text-4xl font-black text-[#ffd100] select-none">
      {initials || "G"}
    </div>
  );
}
