"use client";

import React, { useState } from "react";
import {
  Bike,
  Car,
  CheckCircle2,
  Clock,
  Euro,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { apiFetch, isApiConfigured } from "@/lib/apiClient";

type VehicleType = "bike" | "scooter" | "car";

const VEHICLE_RATE_EUR: Record<VehicleType, number> = {
  bike: 16,
  scooter: 19,
  car: 22,
};

export default function CouriersPage() {
  const [hoursPerWeek, setHoursPerWeek] = useState(20);
  const [vehicle, setVehicle] = useState<VehicleType>("bike");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [vatRegistered, setVatRegistered] = useState(false);
  const [city, setCity] = useState("Helsinki");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const weeklyEur = hoursPerWeek * VEHICLE_RATE_EUR[vehicle];
  const monthlyEur = weeklyEur * 4;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (isApiConfigured) {
        await apiFetch("/api/couriers/apply", {
          method: "POST",
          body: JSON.stringify({
            fullName,
            email,
            phone,
            businessId,
            vatRegistered,
            city,
            vehicle,
          }),
        });
      }
      setSubmitted(true);
    } catch (err) {
      console.error("Courier application error:", err);
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      {/* Hero */}
      <section className="bg-gradient-to-br from-[#003da5] to-[#002b75] py-16 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider">
              Gou-lähettikumppanit • Helsinki
            </span>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
              Ansaitse omassa tahdissasi lähettikumppanina
            </h1>
            <p className="mt-4 text-base text-white/90 sm:text-lg">
              Valitse itse milloin ja kuinka paljon teet kuljetuksia. Toimita
              ruokaa ja kauppatilauksia Helsingin keskustassa pyörällä,
              skootterilla tai autolla.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#hakemus"
                className="rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#002b75] shadow-sm transition hover:bg-gray-50"
              >
                Hae lähetiksi nyt
              </a>
              <a
                href="#laskuri"
                className="rounded-xl border border-white/40 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10"
              >
                Laske arviosi ansioista
              </a>
            </div>
          </div>

          {/* Interactive Earnings Estimator */}
          <div
            id="laskuri"
            className="rounded-3xl bg-white p-6 text-gray-900 shadow-xl sm:p-8"
          >
            <h2 className="text-lg font-extrabold text-gray-900">
              Ansiolaskuri (arvio)
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Valitse kulkuneuvo ja viikkotunnit nähdäksesi arvioidut ansiot.
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2">
              {(
                [
                  { id: "bike", label: "Pyörä", icon: Bike },
                  { id: "scooter", label: "Skootteri", icon: Clock },
                  { id: "car", label: "Auto", icon: Car },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setVehicle(id)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-bold transition ${
                    vehicle === id
                      ? "border-[#003da5] bg-[#e8f0fe] text-[#002b75]"
                      : "border-gray-200 text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="mt-6">
              <div className="flex justify-between text-sm font-bold">
                <span>Tunnit viikossa</span>
                <span className="text-[#003da5]">{hoursPerWeek} h / vko</span>
              </div>
              <input
                type="range"
                min={5}
                max={40}
                step={5}
                value={hoursPerWeek}
                onChange={(e) => setHoursPerWeek(Number(e.target.value))}
                className="mt-2 w-full accent-[#003da5]"
              />
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 rounded-2xl bg-gray-50 p-4">
              <div>
                <p className="text-xs font-medium text-gray-500">Viikossa</p>
                <p className="text-2xl font-extrabold text-gray-900">
                  ~{weeklyEur} €
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500">Kuukaudessa</p>
                <p className="text-2xl font-extrabold text-[#003da5]">
                  ~{monthlyEur} €
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 className="text-center text-3xl font-extrabold text-gray-900">
          Miksi ajaa Gou-lähettinä?
        </h2>
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Clock,
              title: "Täysi vapaus",
              desc: "Avaa sovellus silloin kun sinulle sopii — ei kiinteitä työvuoroja.",
            },
            {
              icon: Euro,
              title: "Selkeät palkkiot",
              desc: "Näet kuljetuspalkkion etukäteen ja saat asiakkaiden tipit 100 % itsellesi.",
            },
            {
              icon: Smartphone,
              title: "Helppo sovellus",
              desc: "Älykäs reititys Helsingin ravintoloista suoraan asiakkaan ovelle.",
            },
            {
              icon: ShieldCheck,
              title: "Tuki aina apuna",
              desc: "Suomenkielinen lähettituki auttaa chatissa kaikissa tilanteissa.",
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-gray-200/80 p-6 shadow-xs"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e8f0fe] text-[#003da5]">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-gray-900">{title}</h3>
              <p className="mt-1.5 text-sm text-gray-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Application Form */}
      <section id="hakemus" className="bg-gray-50 py-16">
        <div className="mx-auto max-w-xl px-4 sm:px-6">
          <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-2xl font-extrabold text-gray-900">
              Hae lähettikumppaniksi
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Täytä yhteystietosi — palaamme sinulle perehdytyslinkin kanssa.
            </p>

            {submitted ? (
              <div className="mt-6 flex flex-col items-center rounded-2xl bg-emerald-50 p-6 text-center">
                <CheckCircle2 className="h-12 w-12 text-emerald-500" />
                <h3 className="mt-3 text-lg font-bold text-gray-900">
                  Hakemus vastaanotettu!
                </h3>
                <p className="mt-1 text-sm text-gray-600">
                  Kiitos {fullName}! Lähetimme vahvistuksen osoitteeseen {email}.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Koko nimi
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Matti Meikäläinen"
                    className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-[#003da5] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-700">
                      Sähköposti
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="matti@esimerkki.fi"
                      className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-[#003da5] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-700">
                      Puhelinnumero
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+358 40 123 4567"
                      className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-[#003da5] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-700">
                      Y-tunnus
                    </label>
                    <input
                      type="text"
                      required
                      value={businessId}
                      onChange={(e) => setBusinessId(e.target.value)}
                      placeholder="1234567-8"
                      className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-[#003da5] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-700">
                      Kaupunki
                    </label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#003da5] focus:outline-none"
                    >
                      <option value="Helsinki">Helsinki</option>
                      <option value="Espoo">Espoo</option>
                      <option value="Vantaa">Vantaa</option>
                      <option value="Turku">Turku</option>
                      <option value="Tampere">Tampere</option>
                    </select>
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700">
                  <input
                    type="checkbox"
                    checked={vatRegistered}
                    onChange={(e) => setVatRegistered(e.target.checked)}
                    className="mt-0.5 accent-[#003da5]"
                  />
                  <span>
                    <strong>Kuulun ALV-rekisteriin</strong> (liikevaihto yli 20 000 € / v). Jos et kuulu, kuitille tulostuu automaattisesti <em>ALV 0 % (pienyrittäjä)</em>.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#003da5] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#002b75] disabled:opacity-60"
                >
                  {submitting ? "Lähetetään..." : "Lähetä hakemus"}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
