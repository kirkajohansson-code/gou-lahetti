"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChefHat,
  Percent,
  Rocket,
  Store,
  TrendingUp,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useLanguage, type Lang } from "@/context/LanguageContext";
import { searchPrhCompanies, type PrhCompanyResult } from "@/lib/prh";

const PARTNER_COPY: Record<
  Lang,
  {
    badge: string;
    heroTitle: string;
    heroSubtitle: string;
    openKitchen: string;
    formTitle: string;
    formSubtitle: string;
    submitBtn: string;
    successTitle: string;
    successBody: string;
    benefitsTitle: string;
    benefits: { title: string; desc: string }[];
    stepsTitle: string;
    steps: { num: string; title: string; desc: string }[];
  }
> = {
  fi: {
    badge: "Ovikko Kumppaneille • Vain 5 % komissio",
    heroTitle: "Kasvata ravintolasi tai kauppasi myyntiä reilulla mallilla",
    heroSubtitle:
      "Tavoita tuhansia uusia asiakkaita Helsingissä, Espoossa, Vantaalla, Turussa ja Tampereella — ilman 30 % alustakomissioita tai sitovia määräaikoja.",
    openKitchen: "Avaa kauppiaan keittiönäyttö →",
    formTitle: "Liity Ovikko-kumppaniksi",
    formSubtitle: "0 € aloitusmaksu • Avaus jopa 24 tunnissa",
    submitBtn: "Lähetä kumppanihakemus",
    successTitle: "Hakemus vastaanotettu!",
    successBody:
      "Ovikko-kumppanitiimi on sinuun yhteydessä 24 tunnin sisällä menun ja keittiönäytön aktivoinnista.",
    benefitsTitle: "Miksi yli 1 700 toimipaikkaa valitsee Ovikon?",
    benefits: [
      {
        title: "Vain 5 % reilu komissio",
        desc: "Pidä kate itselläsi. Voit pitää verkkohinnat samoina kuin paikan päällä.",
      },
      {
        title: "Valmis keittiönäyttö & AI-menu",
        desc: "Vastaanota tilaukset selkeällä hälytyksellä, merkitse tuotteet loppuneiksi 1 klikkauksella.",
      },
      {
        title: "Nopeat tilitykset & ALV-raportit",
        desc: "Automaattiset Stripe-tilitykset ja Suomen 13,5 % / 25,5 % ALV-erittelyt kirjanpitoon.",
      },
    ],
    stepsTitle: "Näin pääset alkuun 3 askeleessa",
    steps: [
      {
        num: "1",
        title: "Täytä yrityksesi tiedot",
        desc: "Syötä toimipaikan nimi, Y-tunnus ja yhteystiedot viereiselle lomakkeelle.",
      },
      {
        num: "2",
        title: "Menu & kuvat kuntoon",
        desc: "Tuomme ruokalistasi ja logosi suoraan Ovikko-alustalle — voit muokata hintoja milloin vain.",
      },
      {
        num: "3",
        title: "Ala vastaanottaa tilauksia",
        desc: "Avaa keittiönäyttö tabletilla tai selaimessa ja Ovikko-lähetit hoitavat kuljetuksen.",
      },
    ],
  },
  sv: {
    badge: "För Ovikko-partners • Endast 5 % provision",
    heroTitle: "Öka din restaurangs eller butiks försäljning med Gou",
    heroSubtitle:
      "Nå tusentals nya kunder i Helsingfors, Esbo, Vanda, Åbo och Tammerfors — utan höga plattformsavgifter eller bindningstid.",
    openKitchen: "Öppna köksdisplayen →",
    formTitle: "Bli Ovikko-partner",
    formSubtitle: "0 € startavgift • Igång inom 24 timmar",
    submitBtn: "Skicka partneransökan",
    successTitle: "Ansökan mottagen!",
    successBody:
      "Vårt partnerteam kontaktar dig inom 24 timmar för att aktivera din meny och köksdisplay.",
    benefitsTitle: "Varför välja Ovikko som partner?",
    benefits: [
      {
        title: "Endast 5 % rättvis provision",
        desc: "Behåll din marginal och erbjud samma priser online som på plats.",
      },
      {
        title: "Modern köksdisplay & menyverktyg",
        desc: "Ta emot beställningar tydligt och markera slutsålda rätter med ett klick.",
      },
      {
        title: "Snabba utbetalningar & momsunderlag",
        desc: "Automatiska utbetalningar via Stripe med tydlig momsspecifikation.",
      },
    ],
    stepsTitle: "Kom igång i 3 enkla steg",
    steps: [
      {
        num: "1",
        title: "Fyll i dina företagsuppgifter",
        desc: "Ange restaurangens eller butikens namn, FO-nummer och kontaktuppgifter.",
      },
      {
        num: "2",
        title: "Vi publicerar din meny",
        desc: "Din meny och logotyp läggs upp snabbt — och du kan uppdatera priser när som helst.",
      },
      {
        num: "3",
        title: "Börja ta emot beställningar",
        desc: "Öppna köksdisplayen i webbläsaren så sköter Ovikko-buden leveransen.",
      },
    ],
  },
  en: {
    badge: "For Ovikko Partners • Only 5% commission",
    heroTitle: "Grow your restaurant or store sales with fair fees",
    heroSubtitle:
      "Reach thousands of local customers across Helsinki, Espoo, Vantaa, Turku, and Tampere — without 30% platform commissions or lock-in contracts.",
    openKitchen: "Open Merchant Kitchen Display →",
    formTitle: "Become a Ovikko Partner",
    formSubtitle: "€0 setup fee • Live in 24 hours",
    submitBtn: "Submit partner application",
    successTitle: "Application received!",
    successBody:
      "Our partner onboarding team will reach out within 24 hours to activate your menu and kitchen display.",
    benefitsTitle: "Why local businesses choose Gou",
    benefits: [
      {
        title: "Only 5% fair commission",
        desc: "Keep your margins healthy and offer the same fair prices online as in-store.",
      },
      {
        title: "Instant Kitchen Display & menu control",
        desc: "Accept orders with 1 tap, set prep times, and mark items sold out instantly.",
      },
      {
        title: "Fast payouts & Finnish VAT reports",
        desc: "Automated Stripe payouts with ready-to-file 13.5% / 25.5% VAT breakdowns.",
      },
    ],
    stepsTitle: "Get started in 3 steps",
    steps: [
      {
        num: "1",
        title: "Share your business details",
        desc: "Enter your venue name, Business ID (Y-tunnus), and contact details.",
      },
      {
        num: "2",
        title: "Menu & brand setup",
        desc: "We import your menu and official logo — edit prices anytime in the portal.",
      },
      {
        num: "3",
        title: "Start receiving orders",
        desc: "Open the Kitchen Display on any tablet or browser while Ovikko couriers deliver.",
      },
    ],
  },
};

export default function PartnerPage() {
  const { lang } = useLanguage();
  const copy = PARTNER_COPY[lang];

  const [venueName, setVenueName] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [prhLoading, setPrhLoading] = useState(false);
  const [prhMatches, setPrhMatches] = useState<PrhCompanyResult[]>([]);
  const [prhMsg, setPrhMsg] = useState<string | null>(null);
  const [vertical, setVertical] = useState("Ravintola");

  const handlePartnerPrhLookup = async () => {
    const q = (businessId || venueName).trim();
    if (q.length < 2) return;
    setPrhLoading(true);
    setPrhMsg(null);
    try {
      const results = await searchPrhCompanies(q);
      if (results.length === 1) {
        const c = results[0];
        if (c.businessId) setBusinessId(c.businessId);
        if (c.legalName) setVenueName(c.legalName);
        if (c.city) setCity(c.city);
        setPrhMatches([]);
        setPrhMsg(`Haettu PRH:sta: ${c.legalName} (${c.businessId})`);
      } else if (results.length > 1) {
        setPrhMatches(results);
        setPrhMsg(`Löytyi ${results.length} yritystä — valitse omasi:`);
      } else {
        setPrhMatches([]);
        setPrhMsg("Ei osumia PRH-rekisterissä — voit syöttää tiedot käsin.");
      }
    } catch {
      setPrhMsg("PRH-haku ei juuri nyt vastannut — voit syöttää tiedot käsin.");
    } finally {
      setPrhLoading(false);
    }
  };
  const [city, setCity] = useState("Helsinki");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  const icons = [Percent, ChefHat, TrendingUp];

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      {/* Split Hero + Partner Signup Card */}
      <section className="bg-gradient-to-br from-[#003da5] via-[#002b75] to-[#0a1931] py-14 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-block rounded-full bg-[#ffd100] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#002b75]">
              {copy.badge}
            </span>
            <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">
              {copy.heroTitle}
            </h1>
            <p className="mt-4 max-w-xl text-base text-white/90 sm:text-lg">
              {copy.heroSubtitle}
            </p>

            <div className="mt-8 grid max-w-lg grid-cols-3 gap-4 rounded-2xl bg-white/10 p-4 backdrop-blur-xs">
              <div>
                <p className="text-2xl font-black text-[#ffd100]">5 %</p>
                <p className="text-xs text-white/80">Komissio</p>
              </div>
              <div>
                <p className="text-2xl font-black text-[#ffd100]">0 €</p>
                <p className="text-xs text-white/80">Aloitusmaksu</p>
              </div>
              <div>
                <p className="text-2xl font-black text-[#ffd100]">24 h</p>
                <p className="text-xs text-white/80">Avausaika</p>
              </div>
            </div>

            <div className="mt-6">
              <Link
                href="/merchant"
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white hover:text-[#002b75]"
              >
                <Store className="h-4 w-4" />
                {copy.openKitchen}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-white p-6 text-gray-900 shadow-2xl sm:p-7">
              {submitted ? (
                <div className="py-10 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
                  <h2 className="mt-3 text-2xl font-black text-gray-900">
                    {copy.successTitle}
                  </h2>
                  <p className="mt-2 text-sm text-gray-600">
                    {copy.successBody}
                  </p>
                  <Link
                    href="/merchant"
                    className="mt-6 inline-flex rounded-full bg-[#003da5] px-6 py-2.5 text-sm font-extrabold text-white hover:bg-[#002b75]"
                  >
                    {copy.openKitchen}
                  </Link>
                </div>
              ) : (
                <>
                  <h2 className="text-2xl font-black text-gray-900">
                    {copy.formTitle}
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-[#003da5]">
                    {copy.formSubtitle}
                  </p>

                  <form onSubmit={handleSubmit} className="mt-5 space-y-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={venueName}
                        onChange={(e) => setVenueName(e.target.value)}
                        placeholder="Ravintolan / yrityksen nimi tai Y-tunnus *"
                        className="flex-1 rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-[#003da5] focus:outline-none focus:ring-2 focus:ring-[#003da5]/20"
                      />
                      <button
                        type="button"
                        onClick={handlePartnerPrhLookup}
                        disabled={prhLoading}
                        className="shrink-0 rounded-xl bg-[#e8f0fe] px-3 py-2 text-xs font-extrabold text-[#003da5] hover:bg-[#d2e3fc] disabled:opacity-50"
                      >
                        {prhLoading ? "..." : "Hae PRH"}
                      </button>
                    </div>
                    {prhMsg && (
                      <p className="text-[11px] font-semibold text-[#003da5]">
                        {prhMsg}
                      </p>
                    )}
                    {prhMatches.length > 0 && (
                      <div className="max-h-36 divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200 bg-gray-50">
                        {prhMatches.map((c) => (
                          <button
                            key={c.businessId}
                            type="button"
                            onClick={() => {
                              setBusinessId(c.businessId);
                              setVenueName(c.legalName);
                              if (c.city) setCity(c.city);
                              setPrhMatches([]);
                              setPrhMsg(`Valittu PRH:sta: ${c.legalName} (${c.businessId})`);
                            }}
                            className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#e8f0fe]"
                          >
                            <span className="font-bold text-gray-900">
                              {c.legalName} ({c.businessId})
                            </span>
                            <span className="font-extrabold text-[#003da5]">Valitse</span>
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={businessId}
                        onChange={(e) => setBusinessId(e.target.value)}
                        placeholder="Y-tunnus (1234567-8) *"
                        className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-[#003da5] focus:outline-none focus:ring-2 focus:ring-[#003da5]/20"
                      />
                      <select
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:border-[#003da5] focus:outline-none"
                      >
                        {["Helsinki", "Espoo", "Vantaa", "Turku", "Tampere"].map(
                          (c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <select
                      value={vertical}
                      onChange={(e) => setVertical(e.target.value)}
                      className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#003da5] focus:outline-none"
                    >
                      {[
                        "Ravintola",
                        "Pikaruoka / Pizzeria",
                        "Kahvila / Leipomo",
                        "Ruokakauppa",
                        "Apteekki / Hyvinvointi",
                        "Kukkakauppa / Lahjat",
                        "Muu erikoiskauppa",
                      ].map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Yhteyshenkilön nimi *"
                      className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-[#003da5] focus:outline-none focus:ring-2 focus:ring-[#003da5]/20"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Sähköposti *"
                        className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-[#003da5] focus:outline-none focus:ring-2 focus:ring-[#003da5]/20"
                      />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Puhelinnumero *"
                        className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-[#003da5] focus:outline-none focus:ring-2 focus:ring-[#003da5]/20"
                      />
                    </div>
                    <button
                      type="submit"
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[#ffd100] py-3 text-sm font-black text-[#002b75] shadow-sm transition hover:bg-[#ffdb33]"
                    >
                      <Rocket className="h-4 w-4" />
                      {copy.submitBtn}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 className="text-center text-3xl font-extrabold text-gray-900">
          {copy.benefitsTitle}
        </h2>
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {copy.benefits.map((b, i) => {
            const Icon = icons[i] ?? Store;
            return (
              <div
                key={b.title}
                className="rounded-3xl border border-gray-200 bg-white p-6 shadow-xs"
              >
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff3b0] text-[#003da5]">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-extrabold text-gray-900">
                  {b.title}
                </h3>
                <p className="mt-2 text-sm text-gray-600">{b.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3 Steps */}
      <section className="border-t border-gray-100 bg-[#fffdf2] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-extrabold text-[#002b75]">
            {copy.stepsTitle}
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {copy.steps.map((s) => (
              <div
                key={s.num}
                className="rounded-3xl border border-[#ffd100]/60 bg-white p-6 shadow-xs"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#ffd100] text-lg font-black text-[#002b75]">
                  {s.num}
                </span>
                <h3 className="mt-4 text-lg font-extrabold text-gray-900">
                  {s.title}
                </h3>
                <p className="mt-1.5 text-sm text-gray-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
