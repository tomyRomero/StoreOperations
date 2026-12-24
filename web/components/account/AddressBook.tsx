"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { AddressForm } from "@/components/forms/AddressForm";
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
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";
import { api } from "@/lib/api/browser";
import { problemMessage } from "@/lib/api/problems";
import type { Address } from "@/lib/api/types";
import { addressLines } from "@/lib/format";
import { cn } from "@/lib/utils";

const textButton = "py-1 text-[15px] font-medium underline underline-offset-3 disabled:opacity-50";

export function AddressBook({ addresses }: { addresses: Address[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [adding, setAdding] = useState(addresses.length === 0);
  const addButton = useRef<HTMLButtonElement>(null);

  // A form or a button that goes away hands the focus to what it was about, or to the way to add another
  const focusCard = (id: number) => document.getElementById(`address-${id}`)?.focus();
  const closeEditing = (id: number) => {
    setEditingId(null);
    focusCard(id);
  };
  const closeAdding = () => {
    flushSync(() => setAdding(false));
    addButton.current?.focus();
  };

  const run = async (id: number, action: () => Promise<{ error?: unknown; response: Response }>, done: string) => {
    setBusyId(id);
    const { error, response } = await action();
    setBusyId(null);

    if (!response.ok) {
      toast({ title: "Couldn't update your addresses", description: problemMessage(error), variant: "destructive" });
      return;
    }
    toast({ variant: "success", title: done });
    router.refresh();
  };

  const remove = async (address: Address) => {
    await run(address.id, () => api.DELETE("/api/account/addresses/{id}", { params: { path: { id: address.id } } }), "Address deleted");
    addButton.current?.focus();
  };

  const makeDefault = async (address: Address) => {
    await run(address.id, () => api.POST("/api/account/addresses/{id}/default", { params: { path: { id: address.id } } }), "Default address updated");
    focusCard(address.id);
  };

  const saved = (done: string) => {
    toast({ variant: "success", title: done });
    router.refresh();
  };

  const ordered = [...addresses].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));

  return (
    <div className="grid justify-items-start gap-6">
      {ordered.length > 0 && (
        <ul className="grid w-full gap-4 md:grid-cols-2">
          {ordered.map((address) => (
            <li key={address.id} id={`address-${address.id}`} tabIndex={-1} className={cn("flex flex-col gap-3 rounded-card border bg-card p-5.5 lg:p-6.5", editingId === address.id && "md:col-span-2")}>
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="min-w-0 font-sans font-medium [overflow-wrap:anywhere]">{address.recipientName}</h2>
                {address.isDefault && <span className="shrink-0 text-[15px] text-muted-foreground">Default</span>}
              </div>

              {editingId === address.id ? (
                <AddressForm address={address} submitLabel="Save changes" autoFocus onSaved={() => { closeEditing(address.id); saved("Address updated"); }} onCancel={() => closeEditing(address.id)} />
              ) : (
                <>
                  <p className="-mt-2 whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]">{addressLines(address).join("\n")}</p>
                  <div className="mt-auto flex flex-wrap gap-x-5 gap-y-1">
                    {!address.isDefault && (
                      <button type="button" disabled={busyId !== null} onClick={() => void makeDefault(address)} className={textButton}>
                        {busyId === address.id ? "Saving…" : "Make default"}
                        <span className="sr-only"> for {address.recipientName}</span>
                      </button>
                    )}
                    <button type="button" disabled={busyId !== null} onClick={() => setEditingId(address.id)} className={textButton}>
                      Edit<span className="sr-only"> the address for {address.recipientName}</span>
                    </button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <button type="button" disabled={busyId !== null} className={cn(textButton, "text-muted-foreground hover:text-foreground")}>
                          Remove<span className="sr-only"> the address for {address.recipientName}</span>
                        </button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="rounded-card">
                        <AlertDialogHeader>
                          <AlertDialogTitle>Remove this address?</AlertDialogTitle>
                          <AlertDialogDescription className="text-base">
                            {address.recipientName}, {address.line1}, {address.city}. Past orders keep the address they shipped to.
                            {address.isDefault && ordered.length > 1 && " Your newest other address becomes the default."}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel className={buttonVariants({ variant: "glass", size: "pill", className: "border-border" })}>Keep it</AlertDialogCancel>
                          <AlertDialogAction className={buttonVariants({ variant: "destructive", size: "pill" })} onClick={() => void remove(address)}>
                            Remove address
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <section aria-labelledby="new-address-heading" className="grid w-full max-w-160 gap-5">
          <div className="grid gap-1.5">
            <h2 id="new-address-heading" className="text-2xl font-semibold tracking-[-0.03em]">
              Add an address
            </h2>
            <p className="text-[15px] text-muted-foreground">
              We ship within the United States.{ordered.length === 0 && " With one saved, checkout skips straight to payment."}
            </p>
          </div>
          <AddressForm autoFocus={ordered.length > 0} onSaved={() => { closeAdding(); saved("Address saved"); }} onCancel={ordered.length > 0 ? closeAdding : undefined} />
        </section>
      ) : (
        <Button ref={addButton} variant="glass" size="pill" onClick={() => setAdding(true)}>
          <Plus aria-hidden />
          Add an address
        </Button>
      )}
    </div>
  );
}
