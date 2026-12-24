"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { RowLink } from "@/components/admin/list/RowLink";
import { BulkBar, focusList, SelectBox, useSelection } from "@/components/admin/list/selection";
import { SortableHead } from "@/components/admin/list/SortableHead";
import { OrderStatusBadge } from "@/components/shared/OrderStatusBadge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/use-toast";
import { api } from "@/lib/api/browser";
import { failedChange } from "@/lib/api/problems";
import type { AdminOrderSummary, OrderStatus } from "@/lib/api/types";
import { formatMoment, orderStatusLabel, plural } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { endingOf, hasEnded, unrefunded } from "@/lib/order-progress";
import { forgetPacking } from "@/lib/packing";
import { OrderTotal } from "./OrderTotal";
import { Pile } from "./Pile";

type Props = {
  orders: AdminOrderSummary[];
  // When the page was made, so "Today" is the same on the server and in the browser
  now: Date;
  timeZone: string;
  sort: string;
  // Where each sortable header leads
  sortHrefs: { placed: string; total: string };
  // Store settings: whether customers hear about status changes unless the admin says otherwise
  emailByDefault: boolean;
};

// What ticked orders can become. The first two are a day's work, a button of their own; the others wait in a menu.
const steps: { status: OrderStatus; label: string }[] = [
  { status: "shipped", label: "Mark as shipped" },
  { status: "delivered", label: "Mark as delivered" },
];
const endings: { status: OrderStatus; label: string }[] = [
  { status: "cancelled", label: "Cancel and refund" },
  { status: "refunded", label: "Refund" },
];

// A bulk status change applies only to the ticked orders that allow it (a delivered order can't be
// shipped again), and the API checks each one again.
export function OrdersTable({ orders, now, timeZone, sort, sortHrefs, emailByDefault }: Props) {
  const router = useRouter();
  const selection = useSelection(orders.map((o) => o.orderNumber));
  const [target, setTarget] = useState<OrderStatus | null>(null);
  const [emailCustomers, setEmailCustomers] = useState(emailByDefault);
  const [working, setWorking] = useState(false);
  // The dialog opens from a menu item that no longer exists when it closes, so focus goes back to the menu's button
  const menuButton = useRef<HTMLButtonElement>(null);
  const fromMenu = useRef(false);

  const chosen = orders.filter((o) => selection.isSelected(o.orderNumber));
  const eligibleFor = (status: OrderStatus) => chosen.filter((o) => (hasEnded(status) ? endingOf(o) === status : o.nextStatuses.includes(status)));
  const eligible = target ? eligibleFor(target) : [];
  const refundTotal = eligible.reduce((sum, o) => sum + unrefunded(o), 0);

  const ask = (status: OrderStatus, menu: boolean) => {
    fromMenu.current = menu;
    setEmailCustomers(emailByDefault);
    setTarget(status);
  };

  const apply = async () => {
    if (!target || eligible.length === 0) return;
    setWorking(true);
    const { data, error } = await api.POST("/api/admin/orders/bulk-status", {
      body: {
        orders: eligible.map(({ orderNumber, rowVersion }) => ({ orderNumber, rowVersion })),
        status: target,
        emailCustomer: emailCustomers,
        // Only ever true after the admin confirmed the refund amount in the dialog
        confirmRefund: hasEnded(target),
      },
    });
    setWorking(false);
    setTarget(null);

    if (!data) {
      toast(failedChange("Couldn't change the orders", error));
      return;
    }

    if (target !== "delivered") data.succeeded.forEach(forgetPacking);
    const label = orderStatusLabel(target).toLowerCase();
    if (data.succeeded.length > 0) {
      toast({
        variant: "success",
        title: `${plural(data.succeeded.length, "order")} marked ${label}`,
        description: hasEnded(target) ? "The money is on its way back. An order says so until Stripe confirms its refund." : undefined,
      });
    }
    if (data.failed.length > 0) {
      toast({
        variant: "destructive",
        title: `${plural(data.failed.length, "order wasn't", "orders weren't")} changed`,
        description: data.failed.map((f) => `${f.id}: ${f.message}`).join(" "),
      });
    }
    selection.clear();
    router.refresh();
  };

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-13">
              <SelectBox label="Select all orders on this page" checked={selection.all} indeterminate={selection.some} onChange={selection.toggleAll} />
            </TableHead>
            <TableHead>Customer</TableHead>
            <TableHead className="@max-4xl:hidden">Items</TableHead>
            <SortableHead label="Placed" column="placed" sort={sort} href={sortHrefs.placed} />
            <TableHead>Status</TableHead>
            <SortableHead label="Total" column="total" sort={sort} href={sortHrefs.total} className="text-right [&>a]:flex-row-reverse" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => {
            const selected = selection.isSelected(order.orderNumber);
            return (
              <TableRow key={order.orderNumber} data-state={selected ? "selected" : undefined}>
                <TableCell className="phone:self-start phone:pt-0.5!">
                  <SelectBox label={`Select order ${order.orderNumber}, ${order.customerName}`} checked={selected} onChange={() => selection.toggle(order.orderNumber)} />
                </TableCell>
                <TableCell className="min-w-36 [overflow-wrap:anywhere] phone:min-w-0">
                  <RowLink href={`/admin/orders/${order.orderNumber}`} className="block">
                    {order.customerName}
                  </RowLink>
                  <span className="block text-sm text-muted-foreground">{order.orderNumber}</span>
                </TableCell>
                <TableCell className="min-[821px]:@max-4xl:hidden phone:col-[2/-1] phone:row-start-3 phone:mt-1.5">
                  <Pile order={order} />
                </TableCell>
                <TableCell className="whitespace-nowrap phone:col-[2/-1] phone:row-start-2 phone:mr-38 phone:whitespace-normal phone:text-sm phone:text-muted-foreground">
                  {formatMoment(order.placedAtUtc, timeZone, now)}
                </TableCell>
                <TableCell className="phone:col-[2/-1] phone:row-start-2 phone:justify-self-end">
                  <OrderStatusBadge status={order.status} />
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums phone:col-start-3 phone:row-start-1 phone:self-start">
                  <OrderTotal order={order} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      <BulkBar selection={selection} noun="order">
        {endings.some(({ status }) => eligibleFor(status).length > 0) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button ref={menuButton} variant="outline">
                More
                <ChevronDown aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="w-60">
              {endings.map(({ status, label }) => {
                const n = eligibleFor(status).length;
                return (
                  <DropdownMenuItem key={status} disabled={n === 0} variant="destructive" onSelect={() => ask(status, true)}>
                    <span className="flex-1">{label}</span>
                    {n < chosen.length && (
                      <span className="tabular-nums">
                        {n} of {chosen.length}
                      </span>
                    )}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {steps.map(({ status, label }) => {
          const n = eligibleFor(status).length;
          return (
            n > 0 && (
              <Button key={status} variant="action" onClick={() => ask(status, false)}>
                {n < chosen.length ? `${label} (${n})` : label}
              </Button>
            )
          );
        })}
      </BulkBar>

      <AlertDialog open={target !== null} onOpenChange={(open) => !open && !working && setTarget(null)}>
        <AlertDialogContent
          className="empty:hidden"
          onCloseAutoFocus={(event) => {
            const ticked = chosen.length > 0;
            if (ticked && !fromMenu.current) return;
            event.preventDefault();
            if (ticked) menuButton.current?.focus();
            else focusList();
          }}
        >
          {target && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {hasEnded(target)
                    ? `Refund ${formatMoney(refundTotal)} on ${plural(eligible.length, "order")}?`
                    : `Mark ${plural(eligible.length, "order")} as ${orderStatusLabel(target).toLowerCase()}?`}
                </AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div className="grid gap-2">
                    {hasEnded(target) && (
                      <p>
                        What each order hasn&apos;t had back yet goes to the card it was paid with, through Stripe, and it&apos;s marked {orderStatusLabel(target).toLowerCase()}.
                        Orders that hadn&apos;t shipped go back into stock. This can&apos;t be undone.
                      </p>
                    )}
                    <p>{eligible.map((o) => `${o.customerName} (${o.orderNumber})`).join(", ")}</p>
                    {eligible.length < chosen.length && (
                      <p>
                        {plural(chosen.length - eligible.length, "selected order")} can&apos;t become{" "}
                        {orderStatusLabel(target).toLowerCase()} and {chosen.length - eligible.length === 1 ? "is" : "are"} left as{" "}
                        {chosen.length - eligible.length === 1 ? "it is" : "they are"}.
                      </p>
                    )}
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <label className="flex items-center gap-3 font-medium">
                <Switch checked={emailCustomers} onCheckedChange={setEmailCustomers} />
                Email the customers about it
              </label>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={working}>{hasEnded(target) ? "Keep the orders" : "Cancel"}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(event) => {
                    // Stays open while it works, so the result is clear before it closes
                    event.preventDefault();
                    void apply();
                  }}
                  disabled={working}
                  className={hasEnded(target) ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined}
                >
                  {working
                    ? "Working…"
                    : hasEnded(target)
                      ? `Refund ${formatMoney(refundTotal)}`
                      : `Mark as ${orderStatusLabel(target).toLowerCase()}`}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
