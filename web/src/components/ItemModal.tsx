"use client";

import React, { useMemo, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import type { MenuItem, SelectedOption, Venue } from "@/types/schema";
import { formatEur } from "@/lib/venues";
import { useCart } from "@/context/CartContext";

interface ItemModalProps {
  venue: Venue;
  item: MenuItem | null;
  onClose: () => void;
}

export function ItemModal({ venue, item, onClose }: ItemModalProps) {
  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [selections, setSelections] = useState<Record<string, string[]>>({});

  const selectedOptions: SelectedOption[] = useMemo(() => {
    const list: SelectedOption[] = [];
    if (!item) return list;
    for (const group of item.optionGroups) {
      const pickedIds = selections[group.id] ?? [];
      for (const choice of group.options) {
        if (pickedIds.includes(choice.id)) {
          list.push({
            groupId: group.id,
            groupNameFi: group.nameFi,
            choiceId: choice.id,
            choiceNameFi: choice.nameFi,
            priceDeltaCents: choice.priceDeltaCents,
          });
        }
      }
    }
    return list;
  }, [item, selections]);

  if (!item) return null;

  const toggleChoice = (
    groupId: string,
    choiceId: string,
    maxSelect: number
  ) => {
    setSelections((prev) => {
      const current = prev[groupId] ?? [];
      if (maxSelect === 1) {
        return { ...prev, [groupId]: [choiceId] };
      }
      if (current.includes(choiceId)) {
        return { ...prev, [groupId]: current.filter((id) => id !== choiceId) };
      }
      if (current.length >= maxSelect) {
        return prev;
      }
      return { ...prev, [groupId]: [...current, choiceId] };
    });
  };

  const missingRequired = item.optionGroups.some((g) => {
    const count = (selections[g.id] ?? []).length;
    return count < g.minSelect;
  });

  const optionsDelta = selectedOptions.reduce(
    (s, o) => s + o.priceDeltaCents,
    0
  );
  const totalPrice = (item.priceCents + optionsDelta) * quantity;

  const handleAdd = () => {
    if (missingRequired) return;
    addItem(venue, item, quantity, selectedOptions);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-52 w-full shrink-0 bg-gray-100">
          {item.imageUrl && (
            <img
              src={item.imageUrl}
              alt={item.nameFi}
              className="h-full w-full object-cover"
            />
          )}
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 rounded-full bg-white/90 p-2 text-gray-800 shadow hover:bg-white"
            aria-label="Sulje"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold text-gray-900">{item.nameFi}</h3>
              <p className="text-xs text-gray-400">{item.nameEn}</p>
            </div>
            <span className="shrink-0 text-lg font-bold text-[#009de0]">
              {formatEur(item.priceCents)}
            </span>
          </div>

          <p className="mt-2 text-sm text-gray-600">{item.descriptionFi}</p>

          {item.dietaryTags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {item.dietaryTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {item.optionGroups.length > 0 && (
            <div className="mt-5 space-y-5">
              {item.optionGroups.map((group) => {
                const picked = selections[group.id] ?? [];
                return (
                  <div
                    key={group.id}
                    className="rounded-xl border border-gray-200 p-3.5"
                  >
                    <div className="mb-2.5 flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-gray-900">
                          {group.nameFi}
                        </h4>
                        <p className="text-xs text-gray-500">
                          {group.minSelect > 0
                            ? `Valitse ${group.minSelect}–${group.maxSelect}`
                            : `Valinnainen (enint. ${group.maxSelect})`}
                        </p>
                      </div>
                      {group.minSelect > 0 && (
                        <span className="rounded-full bg-[#e6f6fd] px-2 py-0.5 text-[11px] font-bold text-[#007eb8]">
                          Pakollinen
                        </span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {group.options.map((choice) => {
                        const isChecked = picked.includes(choice.id);
                        return (
                          <button
                            key={choice.id}
                            type="button"
                            onClick={() =>
                              toggleChoice(group.id, choice.id, group.maxSelect)
                            }
                            className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition ${
                              isChecked
                                ? "border-[#009de0] bg-[#e6f6fd]/60 font-semibold text-gray-900"
                                : "border-gray-100 hover:bg-gray-50"
                            }`}
                          >
                            <span>{choice.nameFi}</span>
                            {choice.priceDeltaCents > 0 && (
                              <span className="text-xs font-semibold text-gray-600">
                                +{formatEur(choice.priceDeltaCents)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-gray-200 p-4">
          <div className="flex items-center gap-2 rounded-xl border border-gray-200 px-2 py-2">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="rounded-lg p-1 text-gray-600 hover:bg-gray-100"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-[1.5rem] text-center text-sm font-bold">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="rounded-lg p-1 text-gray-600 hover:bg-gray-100"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={missingRequired}
            onClick={handleAdd}
            className="flex-1 rounded-xl bg-[#009de0] py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#007eb8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Lisää ostoskoriin • {formatEur(totalPrice)}
          </button>
        </div>
      </div>
    </div>
  );
}
