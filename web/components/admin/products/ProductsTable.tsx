"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { RowLink } from "@/components/admin/list/RowLink";
import { BulkBar, focusList, SelectBox, useSelection } from "@/components/admin/list/selection";
import { SortableHead } from "@/components/admin/list/SortableHead";
import { StockText } from "@/components/admin/products/StockText";
import { Thumb } from "@/components/admin/Thumb";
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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/use-toast";
import { api } from "@/lib/api/browser";
import { failedChange } from "@/lib/api/problems";
import type { AdminCategory, AdminProductSummary } from "@/lib/api/types";
import { plural } from "@/lib/format";
import { formatMoneyBrief, startingPrice } from "@/lib/money";
import { cn } from "@/lib/utils";

type Props = {
  products: AdminProductSummary[];
  categories: AdminCategory[];
  sort: string;
  sortHrefs: { name: string; price: string; sold: string; stock: string };
};

type Pending = { action: "archive" } | { action: "end_deal" } | { action: "move"; category: AdminCategory };

// A bulk action applies only to the ticked products it makes sense for, and the dialog says which
export function ProductsTable({ products, categories, sort, sortHrefs }: Props) {
  const router = useRouter();
  const selection = useSelection(products.map((p) => p.id));
  const [pending, setPending] = useState<Pending | null>(null);
  const [working, setWorking] = useState(false);
  // "Move to" opens the dialog from a menu item that's gone by the time it closes, so focus goes back to the
  // menu's button. Archive and End deal are buttons, which the dialog returns focus to by itself.
  const moveButton = useRef<HTMLButtonElement>(null);
  const fromMenu = useRef(false);

  const chosen = products.filter((p) => selection.isSelected(p.id));
  const eligibleFor = (p: Pending | null) => {
    if (!p) return [];
    if (p.action === "archive") return chosen.filter((product) => product.archivedAtUtc === null);
    if (p.action === "end_deal") return chosen.filter((product) => product.onDeal);
    return chosen.filter((product) => product.categoryId !== p.category.id);
  };
  const eligible = eligibleFor(pending);
  const toArchive = eligibleFor({ action: "archive" }).length;
  const onDeal = eligibleFor({ action: "end_deal" }).length;

  const apply = async () => {
    if (!pending || eligible.length === 0) return;
    setWorking(true);
    const { data, error } = await api.POST("/api/admin/products/bulk", {
      body: { ids: eligible.map((p) => p.id), action: pending.action, categoryId: pending.action === "move" ? pending.category.id : null },
    });
    setWorking(false);
    const done = pending;
    setPending(null);

    if (!data) {
      toast(failedChange("Couldn't change the products", error));
      return;
    }

    const verb = done.action === "archive" ? "archived" : done.action === "end_deal" ? "taken off sale" : `moved to ${done.category.name}`;
    if (data.succeeded.length > 0) toast({ variant: "success", title: `${plural(data.succeeded.length, "product")} ${verb}` });
    if (data.failed.length > 0) {
      const name = (id: number) => products.find((p) => p.id === id)?.name ?? `Product ${id}`;
      toast({
        variant: "destructive",
        title: `${plural(data.failed.length, "product wasn't", "products weren't")} changed`,
        description: data.failed.map((f) => `${name(f.id)}: ${f.message}`).join(" "),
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
              <SelectBox label="Select all products on this page" checked={selection.all} indeterminate={selection.some} onChange={selection.toggleAll} />
            </TableHead>
            <SortableHead label="Product" column="name" sort={sort} href={sortHrefs.name} />
            <TableHead className="@max-4xl:hidden">Department</TableHead>
            <SortableHead label="Price" column="price" sort={sort} href={sortHrefs.price} className="text-right [&>a]:flex-row-reverse" />
            <SortableHead label="Sold in 30 days" column="sold" sort={sort} href={sortHrefs.sold} className="text-right [&>a]:flex-row-reverse" />
            <SortableHead label="Stock" column="stock" sort={sort} href={sortHrefs.stock} className="text-right [&>a]:flex-row-reverse" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.map((product) => {
            const selected = selection.isSelected(product.id);
            return (
              <TableRow key={product.id} data-state={selected ? "selected" : undefined}>
                <TableCell className="phone:row-span-2">
                  <SelectBox label={`Select ${product.name}`} checked={selected} onChange={() => selection.toggle(product.id)} />
                </TableCell>
                <TableCell className="phone:row-span-2">
                  <div className="flex items-center gap-3">
                    <Thumb photo={product} size={46} className={cn(product.archivedAtUtc !== null && "opacity-60 grayscale")} />
                    <div className="min-w-36 [overflow-wrap:anywhere] phone:min-w-0">
                      <RowLink href={`/admin/products/${product.id}`}>{product.name}</RowLink>
                      <span className="block text-sm text-muted-foreground">
                        {product.archivedAtUtc !== null ? "Archived" : product.variantCount > 1 && plural(product.variantCount, "variant")}
                        <span className="hidden phone:block">{product.soldIn30Days.toLocaleString("en-US")} sold in 30 days</span>
                      </span>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground @max-4xl:hidden">{product.categoryName}</TableCell>
                <TableCell className="whitespace-nowrap text-right tabular-nums phone:col-start-3 phone:row-start-1">
                  {product.onDeal && (
                    <span className="mr-2 text-sm text-muted-foreground phone:mr-1.5">
                      {product.compareAtPriceCents === null ? (
                        "Some on sale"
                      ) : (
                        <>
                          <span className="sr-only">was </span>
                          <s>{formatMoneyBrief(product.compareAtPriceCents)}</s>
                        </>
                      )}
                    </span>
                  )}
                  <span className="font-medium">{startingPrice(product)}</span>
                </TableCell>
                <TableCell className="text-right tabular-nums phone:hidden">{product.soldIn30Days.toLocaleString("en-US")}</TableCell>
                <TableCell className="text-right phone:col-start-3 phone:row-start-2">
                  <StockText product={product} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      <BulkBar selection={selection} noun="product">
        <Button variant="outline" disabled={onDeal === 0} onClick={() => setPending({ action: "end_deal" })}>
          End deal
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button ref={moveButton} variant="outline">
              Move to
              <ChevronDown aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-64">
            <DropdownMenuLabel className="text-sm font-medium">Move to a department</DropdownMenuLabel>
            {categories.map((category) => {
              // Products already in this category stay put, so it's offered only if something would move
              const n = eligibleFor({ action: "move", category }).length;
              return (
                <DropdownMenuItem
                  key={category.id}
                  disabled={n === 0}
                  onSelect={() => {
                    fromMenu.current = true;
                    setPending({ action: "move", category });
                  }}
                >
                  <span className="flex-1">{category.name}</span>
                  {n > 0 && n < chosen.length && (
                    <span className="text-muted-foreground tabular-nums">
                      {n} of {chosen.length}
                    </span>
                  )}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="outline" disabled={toArchive === 0} onClick={() => setPending({ action: "archive" })}>
          Archive
        </Button>
      </BulkBar>

      <AlertDialog open={pending !== null} onOpenChange={(open) => !open && !working && setPending(null)}>
        <AlertDialogContent
          className="empty:hidden"
          onCloseAutoFocus={(event) => {
            const ticked = chosen.length > 0;
            const opened = fromMenu.current;
            fromMenu.current = false;
            if (ticked && !opened) return;
            event.preventDefault();
            if (ticked) moveButton.current?.focus();
            else focusList();
          }}
        >
          {pending && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {pending.action === "archive"
                    ? `Archive ${plural(eligible.length, "product")}?`
                    : pending.action === "end_deal"
                      ? `End the deal on ${plural(eligible.length, "product")}?`
                      : `Move ${plural(eligible.length, "product")} to ${pending.category.name}?`}
                </AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div className="grid gap-2">
                    {pending.action === "archive" && (
                      <p>They leave the store and customers&apos; carts. Past orders keep them, and each can be restored from its page.</p>
                    )}
                    {pending.action === "end_deal" && <p>Their prices go back to the regular price.</p>}
                    <p>{eligible.map((p) => p.name).join(", ")}</p>
                    {eligible.length < chosen.length && (
                      <p>
                        {plural(chosen.length - eligible.length, "selected product doesn't", "selected products don't")} need this and{" "}
                        {chosen.length - eligible.length === 1 ? "is" : "are"} left as {chosen.length - eligible.length === 1 ? "it is" : "they are"}.
                      </p>
                    )}
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={working}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={working || eligible.length === 0}
                  onClick={(event) => {
                    event.preventDefault();
                    void apply();
                  }}
                >
                  {working ? "Working…" : pending.action === "archive" ? "Archive" : pending.action === "end_deal" ? "End deals" : "Move"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
