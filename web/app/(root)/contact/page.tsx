import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/forms/ContactForm";
import { getStoreSettings } from "@/lib/data/catalog";
import { getCurrentUser } from "@/lib/session";
import { nounsOf } from "@/lib/storefront";

export async function generateMetadata(): Promise<Metadata> {
  const { one } = nounsOf(await getStoreSettings());
  return { title: "Contact us", description: `Questions about a ${one} or an order? Send us a message.`, alternates: { canonical: "/contact" } };
}

const row = "flex flex-wrap justify-between gap-x-6 border-b py-3.5";

// Messages go to the support email in Store settings, so the admin can change it without a release
export default async function ContactPage() {
  const [user, settings] = await Promise.all([getCurrentUser(), getStoreSettings()]);
  const { one } = nounsOf(settings);
  const phone = settings.storefront.contactPhone;
  const address = settings.storefront.contactAddress;

  const ways = [
    ...(settings.supportEmail ? [{ label: "Email us", text: settings.supportEmail, href: `mailto:${settings.supportEmail}` }] : []),
    ...(phone ? [{ label: "Call us", text: phone, href: `tel:${phone.replace(/[^\d+]/g, "")}` }] : []),
    { label: "Where's my order?", ...(user ? { text: "See your orders", href: "/account/orders" } : { text: "Find your order", href: "/orders/find" }) },
    { label: "Returns", text: "Shipping and returns", href: "/shipping-returns" },
  ];

  return (
    <div className="container grid gap-12 pt-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-18 lg:pt-13">
      <div className="grid content-start gap-8">
        <div className="grid gap-4">
          <h1 className="text-h1">
            Talk to
            <br />a person.
          </h1>
          {settings.supportEmail && (
            <p className="max-w-115 text-pretty text-[17px] text-muted-foreground">
              Questions about a {one}, an order or a delivery? Send a message and we&apos;ll reply by email.
            </p>
          )}
        </div>
        <dl className="max-w-130 border-t">
          {ways.map(({ label, text, href }) => (
            <div key={href} className={row}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 [overflow-wrap:anywhere]">
                <Link href={href} className="py-1 font-medium underline underline-offset-3">
                  {text}
                </Link>
              </dd>
            </div>
          ))}
          {address && (
            <div className={row}>
              <dt className="text-muted-foreground">Address</dt>
              <dd className="whitespace-pre-line text-right">{address}</dd>
            </div>
          )}
        </dl>
      </div>

      <section aria-labelledby="contact-form-heading">
        {/* Messages go to the support email, so without one the form would only fail */}
        {settings.supportEmail ? (
          <ContactForm />
        ) : (
          <div className="grid gap-2">
            <h2 id="contact-form-heading" className="text-h3">
              Send a message
            </h2>
            <p className="max-w-130 text-muted-foreground">
              Our inbox isn&apos;t open yet, so we can&apos;t take messages here for now. Your orders and our shipping and returns rules are
              linked on this page.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
