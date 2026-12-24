import type { Metadata } from "next";
import { Unsubscribe } from "@/components/forms/Unsubscribe";
import { getStoreSettings } from "@/lib/data/catalog";

// Kept out of search results: every address here is one subscriber's private link
export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

// Every newsletter links here with the subscriber's own token. The token alone is enough to leave,
// so nobody has to sign in, and nothing on this page says whether the address is still subscribed.
export default async function UnsubscribePage(props: { params: Promise<{ token: string }> }) {
  const { token } = await props.params;
  const settings = await getStoreSettings();

  return (
    <div className="container">
      <Unsubscribe token={token} storeName={settings.storeName} />
    </div>
  );
}
