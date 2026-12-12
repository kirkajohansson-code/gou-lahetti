"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, HelpCircle, ShieldCheck, X } from "lucide-react";

const STORAGE_KEY = "gou_registered_user";

export function GuestWelcomeBar() {
  const [mounted, setMounted] = useState(false);
  const [isRegistered, setIsRegistered] = useState(true);
  const [dismissed, setDismissed] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authStep, setAuthStep] = useState<"choose" | "email">("choose");
  const [showHelp, setShowHelp] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [justRegistered, setJustRegistered] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      setIsRegistered(Boolean(saved));
    } catch {
      setIsRegistered(false);
    }

    const openAuth = () => {
      setAuthStep("choose");
      setShowAuthModal(true);
    };
    window.addEventListener("gou:open-auth", openAuth);
    return () => window.removeEventListener("gou:open-auth", openAuth);
  }, []);

  if (!mounted) return null;

  const completeAuth = (providerLabel: string, userEmail: string, userName?: string) => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          name: userName || providerLabel,
          email: userEmail,
          provider: providerLabel,
        })
      );
    } catch {
      // ignore storage errors
    }
    setJustRegistered(true);
    setTimeout(() => {
      setIsRegistered(true);
      setShowAuthModal(false);
      setAuthStep("choose");
      setJustRegistered(false);
    }, 1300);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    completeAuth("email", email.trim(), name.trim() || "Ovikko-käyttäjä");
  };

  return (
    <>
      <style jsx global>{`
        @keyframes gouWave {
          0%, 100% { transform: rotate(0deg); }
          20% { transform: rotate(16deg); }
          40% { transform: rotate(-10deg); }
          60% { transform: rotate(14deg); }
          80% { transform: rotate(-6deg); }
        }
        @keyframes gouSlideUp {
          from { opacity: 0; transform: translate(-50%, 24px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
        .gou-wave {
          transform-origin: 70% 70%;
          animation: gouWave 2.2s ease-in-out infinite;
          display: inline-block;
        }
        .gou-slide-up {
          animation: gouSlideUp 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

      {/* Guest bottom welcome bar (hidden once registered or dismissed) */}
      {!isRegistered && !dismissed && (
        <div className="gou-slide-up fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-5xl">
          <div className="relative flex flex-wrap items-center justify-between gap-3 rounded-full bg-[#0a1931] px-5 py-2.5 text-white shadow-2xl ring-1 ring-white/15">
            <div className="flex items-center gap-3.5 text-xs sm:text-sm">
              {/* Animated waving Ovikko mascot badge */}
              <div className="relative -my-3 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#ffd100] bg-[#003da5] shadow-md">
                <span className="gou-wave text-2xl" role="img" aria-label="Moikka">
                  👋
                </span>
              </div>
              <p className="font-medium leading-snug">
                Tervetuloa Ovikkoon! Nauti{" "}
                <span className="font-extrabold text-[#ffd100]">
                  ilmaisesta kuljetuksesta
                </span>{" "}
                ja erikoisedusta ensimmäisessä tilauksessasi.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="rounded-full bg-[#ffd100] px-4 py-1.5 text-xs font-extrabold text-[#002b75] shadow-xs transition hover:bg-[#ffdb33]"
              >
                Rekisteröidy
              </button>
              <button
                type="button"
                aria-label="Sulje tervetulopalkki"
                onClick={() => setDismissed(true)}
                className="rounded-full p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Help & Trust Button (bottom right) */}
      <div className="fixed bottom-5 right-5 z-50">
        {showHelp && (
          <div className="mb-3 w-72 rounded-2xl border border-gray-200 bg-white p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#003da5]" />
                <span className="text-sm font-extrabold text-gray-900">
                  Tarvitsetko apua?
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-gray-600">
              Ovikko-tuki auttaa tilauksissa, rekisteröitymisessä ja maksuissa joka päivä.
            </p>
            <div className="mt-3 space-y-1.5 text-xs font-bold">
              {!isRegistered && (
                <button
                  type="button"
                  onClick={() => {
                    setShowHelp(false);
                    setShowAuthModal(true);
                  }}
                  className="block w-full rounded-xl bg-[#ffd100] px-3 py-2 text-left text-[#002b75] transition hover:bg-[#ffdb33]"
                >
                  Luo tili &amp; lunasta 0 € kuljetus →
                </button>
              )}
              <Link
                href="/info/tuki"
                onClick={() => setShowHelp(false)}
                className="block rounded-xl bg-gray-50 px-3 py-2 text-gray-800 hover:bg-[#e8f0fe] hover:text-[#003da5]"
              >
                Asiakastuki &amp; UKK →
              </Link>
              <Link
                href="/info/yhteystiedot"
                onClick={() => setShowHelp(false)}
                className="block rounded-xl bg-gray-50 px-3 py-2 text-gray-800 hover:bg-[#e8f0fe] hover:text-[#003da5]"
              >
                Ota yhteyttä Ovikko-tiimiin →
              </Link>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowHelp((v) => !v)}
          aria-label="Apua ja tuki"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#003da5] text-[#ffd100] shadow-xl ring-2 ring-white transition hover:scale-105 hover:bg-[#002b75]"
        >
          <HelpCircle className="h-6 w-6" />
        </button>
      </div>

      {/* Quick Registration Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowAuthModal(false)}
              className="absolute right-4 top-4 rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            >
              <X className="h-5 w-5" />
            </button>

            {justRegistered ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
                <h3 className="mt-3 text-xl font-extrabold text-gray-900">
                  Tervetuloa Ovikkoon!
                </h3>
                <p className="mt-1 text-sm text-gray-600">
                  0 € kuljetus on aktivoitu ensimmäiseen tilaukseesi.
                </p>
              </div>
            ) : authStep === "choose" ? (
              <div className="pt-1">
                <h3 className="text-2xl font-black text-gray-900">Tervetuloa!</h3>
                <p className="mt-1 text-sm text-gray-600">
                  Luo tili tai kirjaudu sisään jatkaaksesi
                </p>

                <div className="mt-5 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => completeAuth("Facebook", "facebook@ovikko.fi", "Facebook-käyttäjä")}
                    className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#1877f2] py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#166fe5]"
                  >
                    Jatka Facebookilla
                  </button>

                  <button
                    type="button"
                    onClick={() => completeAuth("Google", "google@ovikko.fi", "Google-käyttäjä")}
                    className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-gray-300 bg-white py-2.5 text-sm font-bold text-gray-800 shadow-xs transition hover:bg-gray-50"
                  >
                    <span className="font-black text-[#4285F4]">G</span>
                    Jatka Googlella
                  </button>

                  <button
                    type="button"
                    onClick={() => completeAuth("Apple", "apple@ovikko.fi", "Apple-käyttäjä")}
                    className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-black py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-gray-900"
                  >
                    Jatka Applella
                  </button>
                </div>

                <div className="my-4 flex items-center gap-3 text-xs text-gray-400">
                  <div className="h-px flex-1 bg-gray-200" />
                  <span>tai</span>
                  <div className="h-px flex-1 bg-gray-200" />
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setAuthStep("email")}
                    className="w-full rounded-xl bg-[#003da5] py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-[#002b75]"
                  >
                    Kirjaudu sisään
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthStep("email")}
                    className="w-full rounded-xl border border-gray-300 bg-white py-2.5 text-sm font-bold text-gray-800 transition hover:bg-gray-50"
                  >
                    Rekisteröidy
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setAuthStep("choose")}
                  className="mb-2 text-xs font-bold text-[#003da5] hover:underline"
                >
                  ← Takaisin
                </button>
                <div className="inline-flex items-center gap-2 rounded-full bg-[#fff3b0] px-3 py-1 text-xs font-extrabold text-[#002b75]">
                  <span>0 € KULJETUS 1. TILAUKSEEN</span>
                </div>
                <h3 className="mt-3 text-2xl font-black text-gray-900">
                  Luo Ovikko-tili sekunneissa
                </h3>
                <p className="mt-1 text-sm text-gray-600">
                  Tallenna osoitteesi, seuraa toimitusta reaaliajassa ja hyödynnä uuden käyttäjän edut.
                </p>

                <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-gray-700">
                      Nimi
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Etunimi Sukunimi"
                      className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-gray-900 focus:border-[#003da5] focus:outline-none focus:ring-2 focus:ring-[#003da5]/20"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-gray-700">
                      Sähköposti *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nimi@esimerkki.fi"
                      className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-gray-900 focus:border-[#003da5] focus:outline-none focus:ring-2 focus:ring-[#003da5]/20"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-full bg-[#003da5] py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#002b75]"
                  >
                    Rekisteröidy &amp; aktivoi 0 € kuljetus
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
