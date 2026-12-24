import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Checkout } from "@/components/checkout/Checkout";
import { GuestCheckout } from "@/components/checkout/GuestCheckout";
import { getAddresses } from "@/lib/data/account";
import { getStoreSettings } from "@/lib/data/catalog";
import { getCurrentUser } from "@/lib/session";
import { signInPath } from "@/lib/sign-in-path";

export const metadata: Metadata = { title: "Checkout: payment" };

// Pays for the bag, shipped to the address chosen in the step before (or the default address). A guest
// pays with the details from their first step.
const Page = async (props: { searchParams: Promise<{ address?: string }> }) => {
  const searchParams = await props.searchParams;
  const [user, settings] = await Promise.all([getCurrentUser(), getStoreSettings()]);

  if (!user) {
    if (!settings.guestCheckout) redirect(signInPath("/checkout"));
    return (
      <div className="container pb-15 pt-5 lg:pb-24 lg:pt-9">
        {settings.demo ? (
          <Checkout guest={{ email: settings.demo.shopperEmail, address: settings.demo.shopperAddress }} shipping={settings} />
        ) : (
          <GuestCheckout shipping={settings} />
        )}
      </div>
    );
  }

  // Admin accounts don't buy from the store; the bag says so
  if (user.isAdmin) redirect("/cart");

  const addresses = await getAddresses();
  const chosen = Number(searchParams.address);
  const address = addresses.find((a) => a.id === chosen) ?? addresses.find((a) => a.isDefault);
  if (!address) redirect("/address");

  return (
    <div className="container pb-15 pt-5 lg:pb-24 lg:pt-9">
      <Checkout address={address} shipping={settings} />
    </div>
  );
};

export default Page;
