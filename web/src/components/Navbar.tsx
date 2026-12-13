"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Globe, MapPin, Search, ShoppingBag, X } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useLanguage, type Lang } from "@/context/LanguageContext";
import { formatEur } from "@/lib/venues";

interface NavbarProps {
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onLogoClick?: () => void;
}

const NAV_LABELS: Record<
  Lang,
  {
    becomeCourier: string;
    becomePartner: string;
    courierApp: string;
    searchPlaceholder: string;
    login: string;
    signup: string;
    cart: string;
  }
> = {
  fi: {
    becomeCourier: "Ryhdy lähetiksi",
    becomePartner: "Ravintolakumppaniksi",
    courierApp: "Lähettisovellus",
    searchPlaceholder: "Hae ravintoloita ja annoksia...",
    login: "Kirjaudu",
    signup: "Rekisteröidy",
    cart: "Ostoskori",
  },
  sv: {
    becomeCourier: "Bli bud",
    becomePartner: "Bli restaurangpartner",
    courierApp: "Budapp",
    searchPlaceholder: "Sök efter restauranger och rätter...",
    login: "Logga in",
    signup: "Registrera dig",
    cart: "Varukorg",
  },
  en: {
    becomeCourier: "Become a courier",
    becomePartner: "Restaurant partner",
    courierApp: "Courier app",
    searchPlaceholder: "Search restaurants and dishes...",
    login: "Log in",
    signup: "Sign up",
    cart: "Cart",
  },
};

export function Navbar({
  searchQuery = "",
  onSearchChange,
  onLogoClick,
}: NavbarProps) {
  const { totalCount, totalCents, setIsCartOpen } = useCart();
  const { lang, setLang } = useLanguage();
  const t = NAV_LABELS[lang];

  const [savedAddress, setSavedAddress] = useState<string>("");
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [addrStreet, setAddrStreet] = useState("");
  const [addrCity, setAddrCity] = useState("Helsinki");
  const [addrDoorCode, setAddrDoorCode] = useState("");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("gou_delivery_address");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.street) {
          setSavedAddress(`${parsed.street}, ${parsed.city || "Helsinki"}`);
          setAddrStreet(parsed.street);
          setAddrCity(parsed.city || "Helsinki");
          setAddrDoorCode(parsed.doorCode || "");
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrStreet.trim()) return;
    const label = `${addrStreet.trim()}, ${addrCity}`;
    setSavedAddress(label);
    try {
      window.localStorage.setItem(
        "gou_delivery_address",
        JSON.stringify({
          street: addrStreet.trim(),
          city: addrCity,
          doorCode: addrDoorCode.trim(),
        })
      );
    } catch {
      // ignore
    }
    setShowAddressModal(false);
  };

  return (
    <div className="sticky top-0 z-40">
      {/* Foodora-style top banner in vibrant Chiquita Banana Yellow (#ffd100) */}
      <div className="bg-[#ffd100] px-4 py-2 text-[#002b75]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-3 text-xs font-extrabold">
          <Link
            href="/couriers"
            className="rounded-lg border border-[#002b75]/40 px-3.5 py-1 uppercase tracking-wide transition hover:bg-[#002b75] hover:text-[#ffd100]"
          >
            {t.becomeCourier}
          </Link>
          <Link
            href="/partner"
            className="rounded-lg border border-[#002b75]/40 px-3.5 py-1 uppercase tracking-wide transition hover:bg-[#002b75] hover:text-[#ffd100]"
          >
            {t.becomePartner}
          </Link>
          <Link
            href="/merchant"
            className="hidden rounded-lg border border-[#002b75]/40 bg-[#002b75]/10 px-3 py-1 uppercase tracking-wide transition hover:bg-[#002b75] hover:text-[#ffd100] sm:inline-block"
          >
            Myyjän dashboard
          </Link>
          <Link
            href="/courier-app"
            className="hidden rounded-lg border border-[#002b75]/40 bg-[#002b75]/10 px-3 py-1 uppercase tracking-wide transition hover:bg-[#002b75] hover:text-[#ffd100] sm:inline-block"
          >
            Kuljettajan dashboard
          </Link>
          <Link
            href="/track"
            className="hidden rounded-lg border border-[#002b75]/30 px-3 py-1 uppercase tracking-wide transition hover:bg-[#002b75] hover:text-[#ffd100] lg:inline-block"
          >
            Tilauksen seuranta
          </Link>
          <Link
            href="/admin"
            className="hidden rounded-lg border border-[#002b75]/40 bg-[#002b75] px-3 py-1 uppercase tracking-wide text-[#ffd100] transition hover:bg-[#003da5] md:inline-block"
          >
            Ovikko Admin
          </Link>
        </div>
      </div>

      {/* Crisp white main header */}
      <header className="border-b border-gray-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            scroll={true}
            onClick={() => {
              onLogoClick?.();
              if (typeof window !== "undefined") {
                window.scrollTo({ top: 0, behavior: "instant" });
              }
            }}
            className="flex items-center gap-2 text-2xl font-black tracking-tight text-[#003da5]"
          >
            <img
              src="/images/ovikko-logo.jpg"
              alt="Ovikko logo"
              className="h-9 w-9 rounded-xl object-cover shadow-xs"
            />
            <span>Ovikko</span>
          </Link>

          <button
            type="button"
            onClick={() => setShowAddressModal(true)}
            className="hidden items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-3.5 py-1.5 text-sm font-semibold text-gray-800 transition hover:border-[#003da5] hover:bg-white md:flex"
          >
            <MapPin className="h-4 w-4 text-[#003da5]" />
            <span className="max-w-[240px] truncate">
              {savedAddress || "Valitse toimitusosoite • Helsinki"}
            </span>
          </button>

          {onSearchChange && (
            <div className="relative hidden max-w-sm flex-1 lg:block">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full rounded-full border border-gray-200 bg-gray-50 py-2 pl-10 pr-4 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#003da5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#003da5]/15"
              />
            </div>
          )}

          <div className="flex items-center gap-2">
            {/* Language switcher: FI / SV / EN */}
            <div className="hidden items-center gap-1 rounded-full border border-gray-200 bg-gray-50 px-2 py-1 text-[11px] font-extrabold text-gray-700 sm:flex">
              <Globe className="h-3.5 w-3.5 text-[#003da5]" />
              {(["fi", "sv", "en"] as Lang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`rounded-full px-1.5 py-0.5 uppercase transition ${lang === code
                    ? "bg-[#ffd100] text-[#002b75]"
                    : "text-gray-500 hover:text-gray-900"
                    }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("gou:open-auth"))}
              className="hidden rounded-full border border-gray-300 bg-white px-3.5 py-2 text-xs font-bold text-gray-800 transition hover:bg-gray-50 md:inline-flex"
            >
              {t.login}
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("gou:open-auth"))}
              className="hidden rounded-full bg-[#ffd100] px-3.5 py-2 text-xs font-extrabold text-[#002b75] shadow-xs transition hover:bg-[#ffdb33] lg:inline-flex"
            >
              {t.signup}
            </button>
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="flex items-center gap-2 rounded-full bg-[#003da5] px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#002b75]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">{t.cart}</span>
              {totalCount > 0 && (
                <span className="flex items-center gap-1.5 rounded-full bg-[#ffd100] px-2 py-0.5 text-xs font-black text-[#002b75]">
                  <span>{totalCount}</span>
                  <span>•</span>
                  <span>{formatEur(totalCents)}</span>
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Interactive Delivery Address Modal */}
      {showAddressModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowAddressModal(false)}
              className="absolute right-4 top-4 rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-xl font-black text-gray-900">
              Minne toimitetaan?
            </h3>
            <p className="mt-1 text-xs text-gray-500">
              Osoite ja ovikoodi tallentuvat automaattisesti ostoskoriin ja lähetille.
            </p>
            <form onSubmit={handleSaveAddress} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700">
                  Katuosoite *
                </label>
                <input
                  type="text"
                  required
                  value={addrStreet}
                  onChange={(e) => setAddrStreet(e.target.value)}
                  placeholder="Esim. Mannerheimintie 20 A 12"
                  className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-gray-900 focus:border-[#003da5] focus:outline-none focus:ring-2 focus:ring-[#003da5]/20"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">
                    Kaupunki
                  </label>
                  <select
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-[#003da5] focus:outline-none"
                  >
                    {["Helsinki", "Espoo", "Vantaa", "Turku", "Tampere"].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">
                    Ovikoodi / rappu
                  </label>
                  <input
                    type="text"
                    value={addrDoorCode}
                    onChange={(e) => setAddrDoorCode(e.target.value)}
                    placeholder="Esim. 1234#"
                    className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-gray-900 focus:border-[#003da5] focus:outline-none focus:ring-2 focus:ring-[#003da5]/20"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="mt-2 w-full rounded-full bg-[#003da5] py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#002b75]"
              >
                Tallenna toimitusosoite
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
