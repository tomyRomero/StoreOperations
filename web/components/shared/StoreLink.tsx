"use client";

import Link from "next/link";
import { useStoreBrand } from "@/components/StoreBrandProvider";
import { useSignOut } from "@/lib/use-sign-out";

type Props = Omit<React.ComponentProps<typeof Link>, "href" | "onClick"> & { href?: string };

// From the console to the store. Admin accounts can't shop, so in the demo it leaves the admin on the way, and stays
// in this tab because the console closes with it.
export function StoreLink({ href = "/", target, ...props }: Props) {
  const { isDemo } = useStoreBrand();
  const signOut = useSignOut();
  if (!isDemo) return <Link href={href} target={target} {...props} />;

  return (
    <Link
      {...props}
      href={href}
      // What was fetched ahead would still be the admin's page
      prefetch={false}
      onClick={(event) => {
        // Theme and brand's preview stops every link (PreviewGuard)
        if (event.defaultPrevented) return;
        event.preventDefault();
        void signOut(href);
      }}
    />
  );
}
