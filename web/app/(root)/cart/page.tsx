import type { Metadata } from "next";
import { CartPageContents } from "@/components/cart/CartPageContents";
import { getStoreSettings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Your bag" };

export default async function CartPage() {
  // Shipping comes from Store settings, so the bag shows what checkout will charge
  const settings = await getStoreSettings();

  return (
    <div className="container pt-7 lg:pt-13">
      <CartPageContents shipping={settings} lowStockThreshold={settings.lowStockThreshold} guestCheckout={settings.guestCheckout} />
    </div>
  );
}
