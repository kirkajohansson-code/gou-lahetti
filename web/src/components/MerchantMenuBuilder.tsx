"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Check,
  ExternalLink,
  FolderPlus,
  Image as ImageIcon,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { formatEur } from "@/lib/venues";
import type { DietaryTag, MenuCategory, MenuItem, VatRate, Venue } from "@/types/schema";

const DIETARY_OPTIONS: { code: DietaryTag; label: string }[] = [
  { code: "L", label: "Laktoositon" },
  { code: "G", label: "Gluteeniton" },
  { code: "V", label: "Vegaaninen" },
  { code: "M", label: "Maidoton" },
];

export const MERCHANT_MENU_STORAGE_KEY = "ovikko_merchant_menus_v1";

/** Compress uploaded image file to a lightweight JPEG data URL (max 800px) */
function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Kuvan lukeminen epäonnistui"));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Kuva ei kelpaa"));
      img.onload = () => {
        const MAX_DIM = 800;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function saveMerchantCategories(venueId: string, categories: MenuCategory[]) {
  try {
    const raw = localStorage.getItem(MERCHANT_MENU_STORAGE_KEY);
    const map: Record<string, MenuCategory[]> = raw ? JSON.parse(raw) : {};
    map[venueId] = categories;
    localStorage.setItem(MERCHANT_MENU_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadMerchantCategories(venueId: string): MenuCategory[] | null {
  try {
    const raw = localStorage.getItem(MERCHANT_MENU_STORAGE_KEY);
    if (!raw) return null;
    const map: Record<string, MenuCategory[]> = JSON.parse(raw);
    return map[venueId] ?? null;
  } catch {
    return null;
  }
}

interface Props {
  venue: Venue;
  onUpdateCategories: (nextCategories: MenuCategory[]) => void;
}

export function MerchantMenuBuilder({ venue, onUpdateCategories }: Props) {
  const [newCategoryName, setNewCategoryName] = useState("");
  const [activeCatId, setActiveCatId] = useState<string>(
    venue.categories[0]?.id ?? ""
  );

  // Product editor state (used for both creating new and editing existing)
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingCatId, setEditingCatId] = useState<string>(
    venue.categories[0]?.id ?? ""
  );
  const [nameFi, setNameFi] = useState("");
  const [descriptionFi, setDescriptionFi] = useState("");
  const [priceEur, setPriceEur] = useState("12,90");
  const [vatRate, setVatRate] = useState<VatRate>(13.5);
  const [imageUrl, setImageUrl] = useState("");
  const [dietaryTags, setDietaryTags] = useState<DietaryTag[]>([]);
  const [isPopular, setIsPopular] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showSaved = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 3000);
  };

  const commitCategories = (next: MenuCategory[], notice?: string) => {
    onUpdateCategories(next);
    saveMerchantCategories(venue.id, next);
    if (notice) showSaved(notice);
  };

  const resetForm = () => {
    setEditingItemId(null);
    setNameFi("");
    setDescriptionFi("");
    setPriceEur("12,90");
    setVatRate(13.5);
    setImageUrl("");
    setDietaryTags([]);
    setIsPopular(false);
    if (venue.categories[0]) {
      setEditingCatId(activeCatId || venue.categories[0].id);
    }
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    const newCat: MenuCategory = {
      id: `cat-${Date.now()}`,
      nameFi: trimmed,
      nameEn: trimmed,
      sortOrder: venue.categories.length + 1,
      items: [],
    };
    const next = [...venue.categories, newCat];
    commitCategories(next, `Kategoria "${trimmed}" lisätty`);
    setNewCategoryName("");
    setActiveCatId(newCat.id);
    setEditingCatId(newCat.id);
  };

  const handleDeleteCategory = (catId: string) => {
    if (venue.categories.length <= 1) return;
    const next = venue.categories.filter((c) => c.id !== catId);
    commitCategories(next, "Kategoria poistettu");
    if (activeCatId === catId) {
      setActiveCatId(next[0]?.id ?? "");
      setEditingCatId(next[0]?.id ?? "");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const dataUrl = await compressImageFile(file);
      setImageUrl(dataUrl);
    } catch {
      alert("Kuvan käsittely epäonnistui. Kokeile JPG- tai PNG-kuvaa.");
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const toggleTag = (code: DietaryTag) => {
    setDietaryTags((prev) =>
      prev.includes(code) ? prev.filter((t) => t !== code) : [...prev, code]
    );
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nameFi.trim();
    if (!trimmedName) return;

    const targetCatId = editingCatId || venue.categories[0]?.id;
    const priceCents = Math.max(
      50,
      Math.round(parseFloat(priceEur.replace(",", ".") || "0") * 100)
    );

    // Ensure at least one category exists
    let baseCategories = [...venue.categories];
    let resolvedCatId = targetCatId;
    if (baseCategories.length === 0) {
      const defaultCat: MenuCategory = {
        id: `cat-${Date.now()}`,
        nameFi: "Suosituimmat",
        nameEn: "Popular",
        sortOrder: 1,
        items: [],
      };
      baseCategories = [defaultCat];
      resolvedCatId = defaultCat.id;
    }

    if (editingItemId) {
      // Update existing item (and move category if changed)
      let existingItem: MenuItem | undefined;
      const withoutOld = baseCategories.map((c) => {
        const found = c.items.find((i) => i.id === editingItemId);
        if (found) existingItem = found;
        return { ...c, items: c.items.filter((i) => i.id !== editingItemId) };
      });
      const updatedItem: MenuItem = {
        ...(existingItem ?? {
          id: editingItemId,
          optionGroups: [],
          isAvailable: true,
        }),
        nameFi: trimmedName,
        nameEn: trimmedName,
        descriptionFi: descriptionFi.trim() || "Tuore annos keittiöstämme.",
        descriptionEn: descriptionFi.trim() || "Freshly prepared dish.",
        priceCents,
        vatRate,
        imageUrl: imageUrl.trim() || undefined,
        imageSearchQuery: trimmedName,
        dietaryTags,
        isPopular,
        isAvailable: existingItem?.isAvailable ?? true,
        optionGroups: existingItem?.optionGroups ?? [],
      };
      const next = withoutOld.map((c) =>
        c.id === resolvedCatId ? { ...c, items: [updatedItem, ...c.items] } : c
      );
      commitCategories(next, `Tuote "${trimmedName}" päivitetty`);
      resetForm();
    } else {
      const newItem: MenuItem = {
        id: `prod-${Date.now()}`,
        nameFi: trimmedName,
        nameEn: trimmedName,
        descriptionFi: descriptionFi.trim() || "Tuore annos keittiöstämme.",
        descriptionEn: descriptionFi.trim() || "Freshly prepared dish.",
        priceCents,
        vatRate,
        imageUrl: imageUrl.trim() || undefined,
        imageSearchQuery: trimmedName,
        dietaryTags,
        isPopular,
        isAvailable: true,
        optionGroups: [],
      };
      const next = baseCategories.map((c) =>
        c.id === resolvedCatId ? { ...c, items: [newItem, ...c.items] } : c
      );
      commitCategories(next, `Tuote "${trimmedName}" lisätty menuun`);
      resetForm();
    }
  };

  const startEditItem = (catId: string, item: MenuItem) => {
    setEditingItemId(item.id);
    setEditingCatId(catId);
    setNameFi(item.nameFi);
    setDescriptionFi(item.descriptionFi || "");
    setPriceEur((item.priceCents / 100).toFixed(2).replace(".", ","));
    setVatRate(item.vatRate ?? 13.5);
    setImageUrl(item.imageUrl || "");
    setDietaryTags(item.dietaryTags || []);
    setIsPopular(Boolean(item.isPopular));
    window.scrollTo({ top: 180, behavior: "smooth" });
  };

  const handleDeleteItem = (catId: string, itemId: string) => {
    const next = venue.categories.map((c) =>
      c.id === catId ? { ...c, items: c.items.filter((i) => i.id !== itemId) } : c
    );
    commitCategories(next, "Tuote poistettu menusta");
    if (editingItemId === itemId) resetForm();
  };

  const handleToggleAvailable = (catId: string, itemId: string) => {
    const next = venue.categories.map((c) =>
      c.id === catId
        ? {
            ...c,
            items: c.items.map((i) =>
              i.id === itemId ? { ...i, isAvailable: !i.isAvailable } : i
            ),
          }
        : c
    );
    commitCategories(next);
  };

  const totalItems = venue.categories.reduce((acc, c) => acc + c.items.length, 0);

  return (
    <div className="space-y-6">
      {/* Top bar: summary + live storefront link */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900">
            Menun & tuotteiden rakentaja
          </h2>
          <p className="mt-0.5 text-sm text-gray-500">
            Lisää osastoja, tuotteita, hintoja ja omia tuotekuvia. Muutokset tallentuvat heti ja näkyvät asiakkaille kauppasivullasi.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              {savedNotice}
            </span>
          )}
          <span className="rounded-xl bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-700">
            {venue.categories.length} osastoa • {totalItems} tuotetta
          </span>
          <Link
            href={`/venue/${venue.slug}/`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#003da5] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#002b75]"
          >
            <span>Katso kauppasivu</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT: Add / Edit Product Form */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handleSaveProduct}
            className="sticky top-24 space-y-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-gray-900">
                {editingItemId ? (
                  <>
                    <Pencil className="h-4 w-4 text-[#003da5]" />
                    <span>Muokkaa tuotetta</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 text-[#003da5]" />
                    <span>Lisää uusi tuote</span>
                  </>
                )}
              </h3>
              {editingItemId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center gap-1 rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-bold text-gray-600 hover:bg-gray-200"
                >
                  <X className="h-3.5 w-3.5" />
                  Peruuta
                </button>
              )}
            </div>

            {/* Product Image Upload + URL */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">
                Tuotekuva
              </label>
              <div className="flex items-start gap-4">
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50">
                  {imageUrl ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imageUrl}
                        alt={nameFi || "Tuotekuva"}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setImageUrl("")}
                        title="Poista kuva"
                        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center text-gray-400">
                      <ImageIcon className="h-6 w-6" />
                      <span className="mt-1 text-[10px] font-semibold">Ei kuvaa</span>
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingImg}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#003da5] bg-[#003da5]/5 px-3 py-2 text-xs font-bold text-[#003da5] transition hover:bg-[#003da5]/10"
                  >
                    {uploadingImg ? (
                      <span>Käsitellään kuvaa...</span>
                    ) : (
                      <>
                        <Camera className="h-4 w-4" />
                        <span>Lataa kuva / Ota valokuva</span>
                      </>
                    )}
                  </button>
                  <div className="relative">
                    <Upload className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-gray-400" />
                    <input
                      type="url"
                      value={imageUrl.startsWith("data:") ? "" : imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="Tai liitä kuvan URL (https://...)"
                      className="w-full rounded-xl border border-gray-200 py-2 pl-8 pr-3 text-xs text-gray-800 focus:border-[#003da5] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Name */}
            <div>
              <label className="mb-1 block text-xs font-bold text-gray-700">
                Tuotteen / annoksen nimi *
              </label>
              <input
                type="text"
                required
                value={nameFi}
                onChange={(e) => setNameFi(e.target.value)}
                placeholder="Esim. Talon Juustoburgeri tai Margherita-pizza"
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm font-medium text-gray-900 focus:border-[#003da5] focus:outline-none"
              />
            </div>

            {/* Category + Price + VAT */}
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-6">
                <label className="mb-1 block text-xs font-bold text-gray-700">
                  Osasto / kategoria
                </label>
                <select
                  value={editingCatId}
                  onChange={(e) => setEditingCatId(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-medium text-gray-800 focus:border-[#003da5] focus:outline-none"
                >
                  {venue.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameFi}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-3">
                <label className="mb-1 block text-xs font-bold text-gray-700">
                  Hinta (€) *
                </label>
                <input
                  type="text"
                  required
                  value={priceEur}
                  onChange={(e) => setPriceEur(e.target.value)}
                  placeholder="12,90"
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-bold text-gray-900 focus:border-[#003da5] focus:outline-none"
                />
              </div>
              <div className="col-span-3">
                <label className="mb-1 block text-xs font-bold text-gray-700">
                  ALV %
                </label>
                <select
                  value={vatRate}
                  onChange={(e) => setVatRate(Number(e.target.value) as VatRate)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-2 py-2.5 text-sm font-medium text-gray-800 focus:border-[#003da5] focus:outline-none"
                >
                  <option value={13.5}>13,5 %</option>
                  <option value={25.5}>25,5 %</option>
                </select>
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="mb-1 block text-xs font-bold text-gray-700">
                Kuvaus ja ainesosat
              </label>
              <textarea
                rows={3}
                value={descriptionFi}
                onChange={(e) => setDescriptionFi(e.target.value)}
                placeholder="Esim. Kotimainen naudanlihapihvi, cheddar, pikkelöity punasipuli, talon majoneesi..."
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-gray-800 focus:border-[#003da5] focus:outline-none"
              />
            </div>

            {/* Dietary tags + Popular */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-gray-700">
                Erityisruokavaliot & nosto
              </label>
              <div className="flex flex-wrap gap-2">
                {DIETARY_OPTIONS.map((opt) => {
                  const active = dietaryTags.includes(opt.code);
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => toggleTag(opt.code)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                        active
                          ? "border-[#003da5] bg-[#003da5] text-white"
                          : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                      }`}
                    >
                      {opt.code} · {opt.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setIsPopular((p) => !p)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                    isPopular
                      ? "border-[#ffd100] bg-[#ffd100] text-[#002b75]"
                      : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  Suosittu
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ffd100] px-4 py-3 text-sm font-extrabold text-[#002b75] shadow-xs transition hover:bg-[#f0c400]"
            >
              <Check className="h-4 w-4" />
              <span>
                {editingItemId ? "Tallenna muutokset" : "Lisää tuote menuun"}
              </span>
            </button>
          </form>
        </div>

        {/* RIGHT: Categories & Product List */}
        <div className="space-y-5 lg:col-span-7">
          {/* Add new category bar */}
          <form
            onSubmit={handleAddCategory}
            className="flex flex-wrap items-center gap-2 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs"
          >
            <FolderPlus className="h-4 w-4 shrink-0 text-[#003da5]" />
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Uusi osasto / kategoria (esim. Pizzat, Juomat, Jälkiruoat)..."
              className="min-w-[200px] flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900 focus:border-[#003da5] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#003da5] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#002b75]"
            >
              + Lisää osasto
            </button>
          </form>

          {/* Category sections */}
          {venue.categories.map((cat) => (
            <div
              key={cat.id}
              className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs"
            >
              <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/70 px-5 py-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-extrabold text-gray-900">
                    {cat.nameFi}
                  </h3>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-gray-500 shadow-2xs">
                    {cat.items.length} kpl
                  </span>
                </div>
                {venue.categories.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-gray-400 transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Poista osasto
                  </button>
                )}
              </div>

              {cat.items.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-gray-400">
                  Ei vielä tuotteita tässä osastossa. Lisää tuote vasemmalla olevalla lomakkeella.
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {cat.items.map((item) => (
                    <div
                      key={item.id}
                      className={`flex items-center gap-4 px-5 py-3.5 transition ${
                        !item.isAvailable ? "bg-gray-50/80 opacity-60" : "hover:bg-gray-50/50"
                      }`}
                    >
                      {/* Thumbnail */}
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-gray-100 bg-gray-100">
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt={item.nameFi}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-gray-300">
                            <ImageIcon className="h-5 w-5" />
                          </div>
                        )}
                      </div>

                      {/* Info */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-bold text-gray-900">
                            {item.nameFi}
                          </span>
                          {item.isPopular && (
                            <span className="rounded-md bg-[#ffd100]/40 px-1.5 py-0.5 text-[10px] font-extrabold text-[#002b75]">
                              Suosittu
                            </span>
                          )}
                          {item.dietaryTags?.map((t) => (
                            <span
                              key={t}
                              className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold text-gray-600"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-gray-500">
                          {item.descriptionFi}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-xs font-extrabold text-[#003da5]">
                          <span>{formatEur(item.priceCents)}</span>
                          <span className="text-[10px] font-semibold text-gray-400">
                            ALV {item.vatRate ?? 13.5} %
                          </span>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleAvailable(cat.id, item.id)}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                            item.isAvailable
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-red-50 text-red-700 hover:bg-red-100"
                          }`}
                        >
                          {item.isAvailable ? "Saatavilla" : "Loppu"}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditItem(cat.id, item)}
                          title="Muokkaa tuotetta ja kuvaa"
                          className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-600 hover:border-[#003da5] hover:text-[#003da5]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(cat.id, item.id)}
                          title="Poista tuote"
                          className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-400 hover:border-red-300 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
