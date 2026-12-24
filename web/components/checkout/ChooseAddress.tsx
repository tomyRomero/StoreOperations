"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../ui/button";
import { AddressForm } from "../forms/AddressForm";
import { CheckoutFrame } from "./CheckoutFrame";
import { DeliveryStep } from "./CheckoutSteps";
import type { Address } from "@/lib/api/types";
import type { ShippingSettings } from "@/lib/cart";
import { addressLines } from "@/lib/format";

type Props = {
  addresses: Address[];
  // The address checkout last used, so changing it starts from it
  selectedId?: number;
  shipping: ShippingSettings;
};

const textButton = "justify-self-start py-1 text-[15px] font-medium underline underline-offset-3";

// Checkout's first step for a customer. Tax depends on the address, so it comes before payment.
export function ChooseAddress({ addresses, selectedId, shipping }: Props) {
  const router = useRouter();
  const initial = addresses.find((a) => a.id === selectedId) ?? addresses.find((a) => a.isDefault) ?? addresses[0];
  const [chosenId, setChosenId] = useState(initial?.id);
  const [adding, setAdding] = useState(addresses.length === 0);
  const [going, setGoing] = useState(false);

  const continueWith = (id: number) => {
    setGoing(true);
    router.push(`/checkout?address=${id}`);
  };

  return (
    <CheckoutFrame shipping={shipping}>
      <DeliveryStep>
        {adding ? (
          // The address book's form, with this page's button
          <div className="grid gap-4 [&_[type=submit]]:h-13 [&_[type=submit]]:w-full [&_[type=submit]]:font-medium">
            <AddressForm submitLabel="Save and continue to payment" autoFocus={addresses.length > 0} onSaved={(address) => continueWith(address.id)} />
            {addresses.length > 0 && (
              <button type="button" onClick={() => setAdding(false)} className={textButton}>
                Use a saved address
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4">
            <fieldset className="grid gap-2.5">
              <legend className="sr-only">Your addresses</legend>
              {addresses.map((address) => (
                <label
                  key={address.id}
                  className="group/address flex cursor-pointer gap-3.5 rounded-field border border-input bg-card px-4.5 py-4 transition-colors hover:border-foreground has-checked:border-foreground has-checked:shadow-[inset_0_0_0_1px_var(--foreground)] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-ring"
                >
                  <input
                    type="radio"
                    name="address"
                    value={address.id}
                    checked={chosenId === address.id}
                    onChange={() => setChosenId(address.id)}
                    className="sr-only"
                  />
                  <span aria-hidden className="mt-0.5 size-5 shrink-0 rounded-full border-[1.5px] border-input group-has-checked/address:border-[6px] group-has-checked/address:border-foreground" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="block font-medium">{address.recipientName}</span>
                    <span className="block text-[15px] text-muted-foreground">{addressLines(address).join(", ")}</span>
                  </span>
                  {address.isDefault && <span className="ml-auto shrink-0 text-[15px] text-muted-foreground">Default</span>}
                </label>
              ))}
            </fieldset>
            <button type="button" onClick={() => setAdding(true)} className={textButton}>
              Add a new address
            </button>
            <Button size="pill" loading={going} disabled={chosenId === undefined} onClick={() => chosenId !== undefined && continueWith(chosenId)}>
              Continue to payment
            </Button>
          </div>
        )}
      </DeliveryStep>
    </CheckoutFrame>
  );
}
