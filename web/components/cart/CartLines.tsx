"use client";

import { Fragment } from "react";
import type { CartLine } from "@/lib/api/types";
import { CartLineItem } from "./CartLineItem";
import { useCart } from "./CartProvider";
import { RemovedNotice } from "./RemovedNotice";

type Props = {
  lines: CartLine[];
  // The panel's, or the bag page's
  size: "sm" | "lg";
  onNavigate?: () => void;
};

// The bag's lines, with the way to undo where a line was just removed
export function CartLines({ lines, size, onNavigate }: Props) {
  const { justAdded, lastRemoved } = useCart();
  const gap = lastRemoved && Math.min(lastRemoved.index, lines.length);
  const notice = (
    <li className="border-b">
      <RemovedNotice />
    </li>
  );

  return (
    <ul>
      {lines.map((line, index) => (
        <Fragment key={line.variantId}>
          {gap === index && notice}
          <CartLineItem line={line} size={size} highlighted={line.variantId === justAdded} onNavigate={onNavigate} />
        </Fragment>
      ))}
      {gap === lines.length && notice}
    </ul>
  );
}
