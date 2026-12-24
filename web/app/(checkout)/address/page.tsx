import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChooseAddress } from "@/components/checkout/ChooseAddress";
import { GuestDetails } from "@/components/checkout/GuestDetails";
import { getAddresses } from "@/lib/data/account";
import { getStoreSettings } from "@/lib/data/catalog";
import { getCurrentUser } from "@/lib/session";
import { signInPath } from "@/lib/sign-in-path";

export const metadata: Metadata = { title: "Checkout: shipping" };

// Shipping comes from Store settings, so it matches what payment will charge. A guest gives their email
// and address here, unless the store asks for an account.
const Page = async (props: { searchParams: Promise<{ address?: string }> }) => {
  const searchParams = await props.searchParams;
  const [user, settings] = await Promise.all([getCurrentUser(), getStoreSettings()]);

  if (!user) {
    if (!settings.guestCheckout) redirect(signInPath("/address"));
    // Nobody types their own details into the demo
    if (settings.demo) redirect("/checkout");
    return (
      <div className="container pb-15 pt-5 lg:pb-24 lg:pt-9">
        <GuestDetails shipping={settings} />
      </div>
    );
  }

  // Admin accounts don't buy from the store; the bag says so
  if (user.isAdmin) redirect("/cart");

  const addresses = await getAddresses();
  return (
    <div className="container pb-15 pt-5 lg:pb-24 lg:pt-9">
      <ChooseAddress addresses={addresses} selectedId={Number(searchParams.address) || undefined} shipping={settings} />
    </div>
  );
};

export default Page;
