"use client";

import Link from "next/link";
import { Check, Truck, Undo2, X, type LucideIcon } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import type { ProductDetail, StoreSettings } from "@/lib/api/types";
import { shippingFor, toFreeShipping } from "@/lib/cart";
import { dispatchTime, returnsOffer, shippingOffer } from "@/lib/format";
import { formatMoneyBrief } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useVariant } from "./use-variant";

// Whether the pick can be had and when it leaves, what shipping it costs, and how it goes back. All of it
// from Store settings.
export function ProductNotes({ product, settings }: { product: ProductDetail; settings: StoreSettings }) {
  const { stock, priceCents } = useVariant(product);
  const { cart } = useCart();
  const inBag = cart?.subtotalCents ?? 0;
  const { dispatchDays, lowStockThreshold } = settings;

  const availability =
    stock <= 0
      ? { icon: X, title: "Sold out", text: product.stock > 0 ? "Another choice is in stock" : null, color: "text-sale" }
      : {
          icon: Check,
          ...(stock <= lowStockThreshold ? { title: `Only ${stock} left`, color: "text-warning" } : { title: "In stock", color: undefined }),
          text: dispatchDays !== null ? `Leaves ${dispatchTime(dispatchDays)}` : null,
        };

  const offer = shippingOffer(settings);
  const missing = toFreeShipping(inBag + priceCents, settings);
  const shipping =
    missing === null
      ? offer.text
      : missing > 0
        ? `${formatMoneyBrief(settings.shippingFlatRateCents)} below that. Add ${formatMoneyBrief(missing)} more and it is free`
        : shippingFor(priceCents, settings) === 0
          ? "This ships free"
          : "With the rest of your bag, this ships free";

  return (
    <ul className="divide-y border-y text-[15.5px]">
      <Note icon={availability.icon} title={availability.title} color={availability.color} iconColor={availability.color ?? "text-success"} live>
        {availability.text}
      </Note>
      {stock > 0 && (
        <Note icon={Truck} title={offer.title}>
          {shipping}
        </Note>
      )}
      <Note icon={Undo2} title={returnsOffer(settings).title}>
        <Link href="/shipping-returns" className="inline-block py-0.5 text-foreground underline underline-offset-3">
          Shipping and returns
        </Link>
      </Note>
    </ul>
  );
}

type NoteProps = { icon: LucideIcon; title: string; color?: string; iconColor?: string; live?: boolean; children: React.ReactNode };

function Note({ icon: Icon, title, color, iconColor = "text-muted-foreground", live = false, children }: NoteProps) {
  return (
    <li className="flex gap-3.5 py-3.5" aria-live={live ? "polite" : undefined}>
      <Icon className={cn("mt-0.5 size-5 shrink-0", iconColor)} aria-hidden />
      <div>
        <p className={cn("font-medium", color)}>{title}</p>
        {children && <div className="text-muted-foreground">{children}</div>}
      </div>
    </li>
  );
}
