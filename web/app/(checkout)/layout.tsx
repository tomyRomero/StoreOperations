import Link from "next/link";
import { StoreLogo } from "@/components/brand/StoreLogo";
import { CartProvider } from "@/components/cart/CartProvider";
import { DemoBar } from "@/components/demo/DemoBar";
import { SkipLink } from "@/components/layout/SkipLink";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { getStoreSettings } from "@/lib/data/catalog";

// Checkout has no store navigation to wander off to, only the way back to the bag and the store
export default async function CheckoutLayout({ children }: { children: React.ReactNode }) {
  const { storeName, demo } = await getStoreSettings();

  return (
    <CartProvider>
      <SkipLink />
      {demo && <DemoBar />}
      <header className="container flex h-15 items-center gap-2 lg:h-18">
        <Link href="/" className="mr-auto flex min-h-11 items-center rounded-lg">
          <StoreLogo />
          <span className="sr-only">, back to the store</span>
        </Link>
        <Link href="/cart" className="px-2 py-2.5 text-[15px] text-muted-foreground transition-colors hover:text-foreground">
          Back to bag
        </Link>
        <ThemeToggle className="size-11 justify-center rounded-full hover:bg-foreground/6 max-lg:-mr-3 lg:size-10" />
      </header>
      <main id="main" tabIndex={-1} className="peer flex-1 outline-none">
        {children}
      </main>
      <footer className="border-t peer-has-[[role=status][aria-busy=true]]:invisible">
        <div className="container flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-7 text-sm text-muted-foreground">
          <p>
            © {new Date().getFullYear()} {storeName}
          </p>
          <nav aria-label="Help" className="flex gap-5">
            <Link href="/shipping-returns" className="py-1 transition-colors hover:text-foreground">
              Shipping and returns
            </Link>
            <Link href="/contact" className="py-1 transition-colors hover:text-foreground">
              Contact
            </Link>
          </nav>
        </div>
      </footer>
    </CartProvider>
  );
}
