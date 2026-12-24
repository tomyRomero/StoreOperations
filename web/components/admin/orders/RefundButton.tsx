"use client";

import { useId, useState } from "react";
import { FormRefusal } from "@/components/admin/FormRefusal";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { AdminOrder } from "@/lib/api/types";
import { formatMoney } from "@/lib/money";
import { unrefunded, type Ending } from "@/lib/order-progress";
import { useOrderUpdate } from "./use-order-update";

// Ends an order and gives the money back. The amount is said before anything happens.
export function RefundButton({ order, ending, customer, emailByDefault }: { order: AdminOrder; ending: Ending; customer: string; emailByDefault: boolean }) {
  const { update, saving, refusal } = useOrderUpdate(order);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [emailCustomer, setEmailCustomer] = useState(emailByDefault);
  const noteId = useId();
  const cancels = ending === "cancelled";
  const refund = formatMoney(unrefunded(order));

  const end = async () => {
    const refused = await update({ status: ending, note: note.trim(), emailCustomer }, cancels ? "Order cancelled" : "Order refunded");
    if (!refused) setOpen(false);
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => !saving && setOpen(next)}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="w-full">
          {cancels ? "Cancel and refund" : "Refund the order"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="[overflow-wrap:anywhere]">
            {cancels ? "Cancel the order and refund" : "Refund"} {refund} to {order.shipTo.recipientName}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            The money goes back through Stripe, the way it was paid.{cancels && " The items go back into stock."} This can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-2">
          <label htmlFor={noteId} className="font-medium">
            Note for {customer} (optional)
          </label>
          <Textarea id={noteId} rows={3} maxLength={300} className="min-h-21" value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
        <label className="flex items-center justify-between gap-3 font-medium">
          <span className="[overflow-wrap:anywhere]">Email {customer} about it</span>
          <Switch checked={emailCustomer} onCheckedChange={setEmailCustomer} />
        </label>
        <FormRefusal refusal={refusal} />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={saving}>Keep the order</AlertDialogCancel>
          <AlertDialogAction
            disabled={saving}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={(event) => {
              // Stays open while it works, so the result is clear before it closes
              event.preventDefault();
              void end();
            }}
          >
            {saving ? "Working…" : `Refund ${refund}`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
