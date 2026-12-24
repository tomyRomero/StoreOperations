import { Lock, Truck, Undo2 } from "lucide-react";
import type { StoreSettings } from "@/lib/api/types";
import { dispatchTime, returnsOffer, shippingOffer } from "@/lib/format";
import { cn } from "@/lib/utils";

// What the store does about shipping, returns and accounts, all from Store settings. One it doesn't offer isn't
// mentioned.
export function StorePromises({ settings }: { settings: StoreSettings }) {
  const { dispatchDays, returnPolicy, guestCheckout } = settings;
  const shipping = shippingOffer(settings);

  const promises = [
    { icon: Truck, title: shipping.title, text: `${shipping.text}${dispatchDays !== null ? ` Orders leave ${dispatchTime(dispatchDays)}.` : ""}` },
    ...(returnPolicy !== "no_returns" ? [{ icon: Undo2, ...returnsOffer(settings) }] : []),
    ...(guestCheckout ? [{ icon: Lock, title: "Pay as a guest", text: "No account needed. Follow the order from a private link." }] : []),
  ];

  return (
    <section aria-label="Shipping, returns and paying" className="container mt-15 lg:mt-24">
      <ul className={cn("grid gap-5.5 border-t pt-7 lg:gap-12 lg:pt-9", ["", "lg:grid-cols-2", "lg:grid-cols-3"][promises.length - 1])}>
        {promises.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-4">
            <Icon className="size-6 shrink-0 text-accent" strokeWidth={1.7} aria-hidden />
            <div>
              <h3 className="font-sans font-medium leading-[1.3] tracking-[-0.01em]">{title}</h3>
              <p className="max-w-[34ch] text-[15px] text-muted-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
