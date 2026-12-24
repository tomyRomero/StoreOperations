"use client";

import { useSyncExternalStore } from "react";

// What has been ticked off while an order is being packed. It helps whoever stands at the table, so it stays in their
// browser and goes once the order ships.
const keyOf = (orderNumber: string) => `packing-${orderNumber}`;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

// A browser that keeps nothing (a private window with storage off) just forgets the ticks
function read(orderNumber: string): string {
  try {
    return localStorage.getItem(keyOf(orderNumber)) ?? "";
  } catch {
    return "";
  }
}

function write(orderNumber: string, value: string) {
  try {
    if (value) localStorage.setItem(keyOf(orderNumber), value);
    else localStorage.removeItem(keyOf(orderNumber));
  } catch {
    return;
  }
  listeners.forEach((listener) => listener());
}

// The variants already in the box, and a way to put one in or take it out
export function usePacking(orderNumber: string) {
  const saved = useSyncExternalStore(subscribe, () => read(orderNumber), () => "");
  const packed = saved.split(",").filter(Boolean).map(Number);
  const toggle = (variantId: number) =>
    write(orderNumber, (packed.includes(variantId) ? packed.filter((id) => id !== variantId) : [...packed, variantId]).join());
  return { packed, toggle };
}

export function forgetPacking(orderNumber: string) {
  write(orderNumber, "");
}
