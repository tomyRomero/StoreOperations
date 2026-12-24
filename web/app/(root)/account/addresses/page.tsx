import type { Metadata } from "next";
import { AddressBook } from "@/components/account/AddressBook";
import { getAddresses } from "@/lib/data/account";

export const metadata: Metadata = { title: "Addresses" };

export default async function AddressesPage() {
  const addresses = await getAddresses();

  return (
    <div className="grid gap-6">
      <h1 className="text-h1">Addresses</h1>
      <AddressBook addresses={addresses} />
    </div>
  );
}
