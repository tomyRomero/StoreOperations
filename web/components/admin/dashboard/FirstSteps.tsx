import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Panel } from "@/components/admin/Panel";
import type { StoreSettings } from "@/lib/api/types";
import { plural, returnsSummary, shippingSummary } from "@/lib/format";

// Before the first order there's nothing to chart: what shoppers will find instead, and where to change it
export function FirstSteps({ products, settings }: { products: number; settings: StoreSettings }) {
  const steps = [
    {
      href: products > 0 ? "/admin/products" : "/admin/products/new",
      title: products > 0 ? "Look over your products" : "Add your first product",
      text: products > 0 ? `${plural(products, "product")} in the store` : "The store is empty until you do",
    },
    { href: "/admin/storefront", title: "Make it look like you", text: "Theme, logo, color and the words on the home page" },
    { href: "/admin/settings", title: "Check shipping and returns", text: `${shippingSummary(settings)}. ${returnsSummary(settings)}.` },
    { href: "/", title: "Open the store and buy something", text: "Your first order shows up here" },
  ];

  return (
    <Panel title="Before your first order">
      <ol>
        {steps.map(({ href, title, text }, i) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-3.5 border-t px-5 py-3.5 transition-colors hover:bg-muted/60 phone:px-4">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-accent-subtle text-lg font-semibold text-accent">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{title}</span>
                <span className="block text-sm text-muted-foreground">{text}</span>
              </span>
              <ChevronRight className="size-4.5 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
