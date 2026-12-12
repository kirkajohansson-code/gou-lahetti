import React from "react";
import Link from "next/link";

const FOOTER_COLUMNS = [
  {
    title: "Ovikko-kumppaniksi",
    links: [
      { label: "Läheteille", href: "/couriers" },
      { label: "Kauppiaille", href: "/merchant" },
      { label: "Lähettisovellus", href: "/courier-app" },
      { label: "Yrityskumppaneille", href: "/info/kumppaneille" },
    ],
  },
  {
    title: "Yritys",
    links: [
      { label: "Tietoa Gousta", href: "/info/tietoa-meista" },
      { label: "Reilu 5 % malli", href: "/info/reilu-malli" },
      { label: "Työpaikat", href: "/info/tyopaikat" },
      { label: "Vastuullisuus", href: "/info/vastuullisuus" },
      { label: "Turvallisuus", href: "/info/turvallisuus" },
      { label: "Sijoittajat", href: "/info/sijoittajat" },
      { label: "Yhteisösäännöt", href: "/info/yhteisosaannot" },
    ],
  },
  {
    title: "Palvelut",
    links: [
      { label: "Ovikko Express", href: "/info/gou-express" },
      { label: "Ovikko Market", href: "/info/gou-market" },
      { label: "Gou+ -jäsenyys", href: "/info/gou-plus" },
      { label: "Ovikko Yrityksille", href: "/info/gou-yrityksille" },
      { label: "Lahjakortit", href: "/info/lahjakortit" },
    ],
  },
  {
    title: "Hyödyllisiä linkkejä",
    links: [
      { label: "Asiakastuki", href: "/info/tuki" },
      { label: "Media & lehdistö", href: "/info/media" },
      { label: "Yhteystiedot", href: "/info/yhteystiedot" },
      { label: "Oiva-raportit", href: "/info/oiva" },
      { label: "Ilmianna ongelma", href: "/info/ilmianna" },
      { label: "Alennuskoodit", href: "/info/alennuskoodit" },
      { label: "Kehittäjille & API", href: "/info/kehittajat" },
      { label: "Tuoteturvallisuus", href: "/info/tuoteturvallisuus" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-16 border-t-4 border-[#ffd100] bg-[#0a1931] text-gray-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5">
          {/* Brand column */}
          <div className="col-span-2 md:col-span-1">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-2xl font-black tracking-tight text-white"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ffd100] text-lg text-[#002b75]">
                G
              </span>
              <span>Ovikko</span>
            </Link>
            <p className="mt-3 text-xs leading-relaxed text-gray-400">
              Suomalainen, reilumpi ruoka- ja kauppakuljetusalusta. 5 % komissio
              ravintoloille ja täysi vapaus Y-tunnusläheteille.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white">
                Web-sovellus (PWA)
              </span>
              <span className="rounded-lg border border-[#ffd100]/40 bg-[#ffd100]/10 px-2.5 py-1 text-[11px] font-semibold text-[#ffd100]">
                Suomi • FI
              </span>
            </div>
          </div>

          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#ffd100]">
                {col.title}
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-gray-300 transition hover:text-white hover:underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom legal bar */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-gray-400">
          <div className="flex flex-wrap items-center gap-4">
            <span>📍 Suomi (Helsinki, Espoo, Vantaa, Turku, Tampere)</span>
            <Link href="/info/evasteet" className="hover:text-white">
              Evästeet
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/info/saavutettavuus" className="hover:text-white">
              Saavutettavuusseloste
            </Link>
            <Link href="/info/kayttoehdot" className="hover:text-white">
              Käyttöehdot
            </Link>
            <Link href="/info/tietosuoja" className="hover:text-white">
              Tietosuojaseloste
            </Link>
            <span className="font-semibold text-white">© Ovikko 2026</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
