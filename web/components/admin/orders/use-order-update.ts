"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { conflictWith } from "@/components/admin/FormRefusal";
import { toast } from "@/components/ui/use-toast";
import { api } from "@/lib/api/browser";
import { failedChange, fieldErrors, type ApiProblem } from "@/lib/api/problems";
import type { AdminOrder, Carrier, OrderStatus } from "@/lib/api/types";
import { hasEnded } from "@/lib/order-progress";

// The order's title, where focus goes once what was pressed has left the page
export const orderTitleId = "order-title";

export type OrderChange = {
  status?: OrderStatus;
  shipping?: { carrier: Carrier | null; trackingNumber: string | null; estimatedDeliveryDate: string | null };
  note?: string;
  emailCustomer?: boolean;
};

// Moves an order on, or corrects its shipping details. It's saved with the version it was opened at, so another admin's
// change in between isn't overwritten. Resolves to the fields the API refused, or null once it's done: `onDone` then
// comes together with the page that shows the change.
export function useOrderUpdate(order: AdminOrder) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [settling, settle] = useTransition();
  // The version that turned out to be an old one, until a later one is loaded
  const [outdated, setOutdated] = useState<string | null>(null);

  const update = async (change: OrderChange, done: string, onDone?: () => void): Promise<Record<string, string> | null> => {
    setSending(true);
    const { carrier, trackingNumber, estimatedDeliveryDate } = change.shipping ?? order;
    const { data, error } = await api.PUT("/api/admin/orders/{orderNumber}", {
      params: { path: { orderNumber: order.orderNumber } },
      body: {
        status: change.status ?? order.status,
        carrier,
        trackingNumber,
        estimatedDeliveryDate,
        note: change.note || null,
        emailCustomer: change.emailCustomer ?? false,
        // The dialog that asks for a refund shows its amount
        confirmRefund: change.status !== undefined && hasEnded(change.status),
        rowVersion: order.rowVersion,
      },
    });
    setSending(false);

    if (!data) {
      if ((error as ApiProblem | undefined)?.code === "EDIT_CONFLICT") setOutdated(order.rowVersion);
      else toast(failedChange("Couldn't update the order", error));
      return fieldErrors(error);
    }
    toast({ variant: "success", title: data.refundPending ? `${done}, the refund is on its way` : done });
    document.getElementById(orderTitleId)?.focus();
    settle(() => {
      onDone?.();
      router.refresh();
    });
    return null;
  };

  return { update, saving: sending || settling, refusal: outdated === order.rowVersion ? conflictWith("This order") : null };
}
