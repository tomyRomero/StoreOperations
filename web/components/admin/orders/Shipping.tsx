"use client";

import { useState } from "react";
import { FormRefusal } from "@/components/admin/FormRefusal";
import { Panel } from "@/components/admin/Panel";
import { CopyButton } from "@/components/shared/CopyButton";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { AdminOrder } from "@/lib/api/types";
import { carrierName, formatDay } from "@/lib/format";
import { hasEnded } from "@/lib/order-progress";
import { ShippingForm } from "./ShippingForm";
import { useOrderUpdate } from "./use-order-update";

type Props = { order: AdminOrder; customer: string; emailByDefault: boolean };

// How an order travels: the form that ships it, then its tracking and the step after
export function Shipping({ order, customer, emailByDefault }: Props) {
  const { update, saving, refusal } = useOrderUpdate(order);
  const [editing, setEditing] = useState<boolean>();
  const [emailCustomer, setEmailCustomer] = useState(emailByDefault);

  if (order.status === "pending") {
    return (
      <Panel title="Ship it">
        <ShippingForm order={order} customer={customer} emailByDefault={emailByDefault} />
      </Panel>
    );
  }

  const { carrier, trackingNumber, trackingUrl, estimatedDeliveryDate } = order;
  const ended = hasEnded(order.status);
  const known = carrier || trackingNumber || estimatedDeliveryDate;
  if (ended && !known) return null;

  return (
    <Panel
      title="Shipping"
      aside={
        !ended &&
        !editing && (
          // Closing the form again brings the focus back to it
          <button autoFocus={editing === false} type="button" onClick={() => setEditing(true)} className="py-1 text-[14.5px] font-medium text-accent underline-offset-3 hover:underline">
            {known ? "Change" : "Add tracking"}
          </button>
        )
      }
    >
      {editing ? (
        <ShippingForm order={order} customer={customer} emailByDefault={emailByDefault} onClose={() => setEditing(false)} />
      ) : (
        <div className="grid gap-4 px-5 pb-5 phone:px-4">
          {known ? (
            <dl className="grid gap-2">
              {(carrier || trackingNumber) && (
                <div>
                  <dt className="text-sm text-muted-foreground">{carrier ? carrierName(carrier) : "Tracking number"}</dt>
                  <dd className="flex items-center gap-1 [overflow-wrap:anywhere]">
                    {trackingUrl ? (
                      <a href={trackingUrl} target="_blank" rel="noopener noreferrer" className="py-0.5 font-medium text-accent underline-offset-3 hover:underline">
                        {trackingNumber}
                        <span className="sr-only"> (opens the carrier&apos;s page in a new tab)</span>
                      </a>
                    ) : (
                      (trackingNumber ?? "No tracking number")
                    )}
                    {trackingNumber && <CopyButton value={trackingNumber} label="Copy the tracking number" />}
                  </dd>
                </div>
              )}
              {estimatedDeliveryDate && (
                <div>
                  <dt className="text-sm text-muted-foreground">Expected delivery</dt>
                  <dd>{formatDay(estimatedDeliveryDate)}</dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="text-muted-foreground">It went out without a tracking number.</p>
          )}
          {order.nextStatuses.includes("delivered") && (
            <>
              <label className="flex items-center justify-between gap-3 border-t pt-4 font-medium">
                <span className="[overflow-wrap:anywhere]">Email {customer} that it arrived</span>
                <Switch checked={emailCustomer} onCheckedChange={setEmailCustomer} />
              </label>
              <FormRefusal refusal={refusal} />
              <Button
                variant="action"
                loading={saving}
                className="h-11.5 text-base phone:h-12.5"
                onClick={() => void update({ status: "delivered", emailCustomer }, "Order marked as delivered")}
              >
                Mark as delivered
              </Button>
            </>
          )}
        </div>
      )}
    </Panel>
  );
}
