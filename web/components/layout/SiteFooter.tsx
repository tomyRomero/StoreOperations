import { Fragment } from "react";
import Link from "next/link";
import { StoreLogo } from "@/components/brand/StoreLogo";
import type { Category, StoreSettings } from "@/lib/api/types";
import { socialLinksOf } from "@/lib/storefront";
import { FooterNewsletter } from "./FooterNewsletter";

type Props = {
  categories: Category[];
  // The support email, phone, address and social links each show only when the store has set them
  settings: StoreSettings;
  // Offered only while something is on a deal
  hasDeals: boolean;
  // Someone who works here is offered the console
  isStaff: boolean;
};

const linkClasses = "py-[5px] max-lg:py-2.75 text-[15px] text-muted-foreground transition-colors duration-[120ms] hover:text-foreground";
const headingClasses = "mb-2 font-sans text-base font-medium";

export function SiteFooter({ categories, settings, hasDeals, isStaff }: Props) {
  const { storeName, supportEmail } = settings;
  const { contactPhone, contactAddress } = settings.storefront;
  const social = socialLinksOf(settings);
  // Out of sight while the page above it loads: what arrives a moment later (the bag, the account) would move it
  return (
    <footer className="mt-15 border-t pb-7 pt-9 peer-has-[[role=status][aria-busy=true]]:invisible lg:mt-24 lg:pb-10 lg:pt-13">
      <div className="container grid grid-cols-2 gap-7 lg:grid-cols-[1.7fr_1fr_1fr_1fr] lg:gap-10">
        <div className="col-span-2 grid content-start gap-4 lg:col-span-1 lg:max-w-100">
          <Link href="/" className="flex min-h-11 w-fit items-center rounded-lg lg:min-h-0">
            <StoreLogo />
            <span className="sr-only">, home</span>
          </Link>
          <FooterNewsletter homeHasBand={settings.storefront.homeSections.includes("newsletter")} />
        </div>

        <nav aria-label="Shop" className="grid max-lg:row-span-2 content-start justify-items-start">
          <h2 className={headingClasses}>Shop</h2>
          {categories.map((category) => (
            <Link key={category.id} href={`/products?category=${category.id}`} className={linkClasses}>
              {category.name}
            </Link>
          ))}
          <Link href="/products" className={linkClasses}>
            Everything
          </Link>
          {hasDeals && (
            <Link href="/products?sale=1" className={linkClasses}>
              Sale
            </Link>
          )}
        </nav>

        <nav aria-label="Help" className="grid content-start justify-items-start">
          <h2 className={headingClasses}>Help</h2>
          <Link href="/orders/find" className={linkClasses}>
            Find your order
          </Link>
          <Link href="/shipping-returns" className={linkClasses}>
            Shipping and returns
          </Link>
          <Link href="/contact" className={linkClasses}>
            Contact
          </Link>
          {contactPhone && (
            <a href={`tel:${contactPhone.replace(/[^\d+]/g, "")}`} className={linkClasses}>
              {contactPhone}
            </a>
          )}
          {supportEmail && (
            // A narrow column wraps the address after the @, never inside a word
            <a href={`mailto:${supportEmail}`} className={`${linkClasses} max-w-full break-words`}>
              {supportEmail.split("@").map((part, i) => (
                <Fragment key={i}>
                  {i > 0 && (
                    <>
                      @<wbr />
                    </>
                  )}
                  {part}
                </Fragment>
              ))}
            </a>
          )}
        </nav>

        <nav aria-label={storeName} className="grid content-start justify-items-start">
          <h2 className={headingClasses}>{storeName}</h2>
          <Link href="/about" className={linkClasses}>
            About
          </Link>
          <Link href="/privacy" className={linkClasses}>
            Privacy
          </Link>
          {isStaff && (
            <Link href="/admin" className={linkClasses}>
              Staff
            </Link>
          )}
        </nav>
      </div>

      <div className="container mt-6 flex flex-wrap justify-between gap-x-6 gap-y-2 text-sm text-muted-foreground lg:mt-10">
        <p>{[`© ${new Date().getFullYear()} ${storeName}`, ...(contactAddress?.split("\n") ?? [])].join(", ")}</p>
        {social.length > 0 && (
          <ul aria-label={`${storeName} elsewhere`} className="flex flex-wrap gap-x-5 gap-y-2">
            {social.map((link) => (
              <li key={link.name}>
                <a href={link.href} rel="me noopener" target="_blank" className="inline-block py-1 transition-colors hover:text-foreground">
                  {link.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </footer>
  );
}
