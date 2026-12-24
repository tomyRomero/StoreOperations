import type { Metadata } from "next";
import Link from "next/link";
import { SectionHead } from "@/components/home/SectionHead";
import { ProductThumb } from "@/components/products/ProductThumb";
import { Button } from "@/components/ui/button";
import { optional } from "@/lib/api/answers";
import { getCategories, getProducts, getStoreSettings } from "@/lib/data/catalog";
import { returnsSummary, shippingSummary } from "@/lib/format";
import { formatMoneyBrief } from "@/lib/money";
import { countOf, nounsOf, paragraphs } from "@/lib/storefront";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getStoreSettings();
  return { title: "About us", description: settings.storefront.description ?? undefined, alternates: { canonical: "/about" } };
}

const section = "container pt-15 lg:pt-24";

// The headline, lead and story come from Theme and brand; the rest from the catalog and Store settings
export default async function AboutPage() {
  const [categories, newest, settings] = await Promise.all([getCategories(), optional(getProducts({ sort: "newest", pageSize: 50 }), null), getStoreSettings()]);
  const { one, many } = nounsOf(settings);
  const total = categories.reduce((sum, category) => sum + category.productCount, 0);
  const story = paragraphs(settings.storefront.aboutText);

  const steps = [
    { title: `Pick your ${many}`, text: "Browse by department or search. Every product says whether it's in stock." },
    { title: "Pay securely", text: "Checkout runs on Stripe, so your card details never reach our servers." },
    {
      title: "We ship it",
      text: `${shippingSummary(settings)}, anywhere in the United States. ${returnsSummary(settings)}.`,
    },
    { title: "Follow it home", text: "Every order can be tracked from placed to delivered in your account." },
  ];

  return (
    <>
      <section aria-labelledby="about-heading" className="container grid gap-4 pt-7 lg:pt-13">
        <h1 id="about-heading" className="max-w-4xl text-h1">
          {settings.storefront.tagline ?? `Welcome to ${settings.storeName}.`}
        </h1>
        {settings.storefront.description && <p className="max-w-170 text-pretty text-[17px] text-muted-foreground">{settings.storefront.description}</p>}
      </section>

      {story.length > 0 && (
        <section aria-labelledby="story-heading" className={cn(section, "lg:grid lg:grid-cols-2 lg:items-baseline lg:gap-11")}>
          <SectionHead id="story-heading" title="Our story" />
          <div className="grid max-w-170 gap-4 text-pretty text-[17px]/[1.65] text-ink-2">
            {story.map((paragraph, i) => (
              <p key={i} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>
        </section>
      )}

      {categories.length > 0 && (
        <section aria-labelledby="stock-heading" className={section}>
          <SectionHead id="stock-heading" title="What we stock" />
          <p className="-mt-2 mb-6 max-w-170 text-pretty text-[17px] text-muted-foreground">
            {countOf(total, settings)}
            {categories.length > 1 && ` in ${categories.length} departments`}.
          </p>
          <ul className="grid grid-cols-2 gap-x-2.5 gap-y-6 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] lg:gap-x-4.5">
            {categories.map((category) => {
              // A category has no light of its own, so it's shown in the one of the product in its picture
              const pictured = newest?.items.find((p) => p.imageUrl === category.imageUrl) ?? newest?.items.find((p) => p.categoryId === category.id);
              return (
                <li key={category.id}>
                  <Link href={`/products?category=${category.id}`} className="group grid gap-3 rounded-card">
                    <ProductThumb
                      imageUrl={category.imageUrl}
                      light={pictured?.light ?? null}
                      isCutOut={pictured?.isCutOut ?? true}
                      sizes="(min-width: 1024px) 220px, 45vw"
                      className="aspect-square rounded-card border bg-card p-4"
                    />
                    <span className="grid px-1">
                      <span className="font-medium underline-offset-3 [overflow-wrap:anywhere] group-hover:underline">{category.name}</span>
                      <span className="text-[15px] text-muted-foreground">
                        {countOf(category.productCount, settings)}
                        {category.fromPriceCents !== null && `, from ${formatMoneyBrief(category.fromPriceCents)}`}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="how-heading" className={section}>
        <SectionHead id="how-heading" title="How ordering works" />
        <ol className="grid gap-x-11 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <li key={step.title} className="grid content-start gap-1.5">
              <span aria-hidden className="mb-2 grid size-7.5 place-items-center rounded-full bg-surface-3 text-[15px] font-medium tabular-nums">
                {i + 1}
              </span>
              <h3 className="text-h4">{step.title}</h3>
              <p className="text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="talk-heading" className={section}>
        <div className="flex flex-wrap items-center justify-between gap-6 border-t pt-8 lg:pt-11">
          <div className="grid gap-2">
            <h2 id="talk-heading" className="text-h2">
              Not sure what you need?
            </h2>
            <p className="text-[17px] text-muted-foreground">Ask about a {one} or an order. A real person reads every message.</p>
          </div>
          <Button asChild size="pill">
            <Link href="/contact">Send us a message</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
