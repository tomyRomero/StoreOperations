import { SubscribeForm } from "@/components/forms/SubscribeForm";

// The home page's newsletter band. The footer leaves its own form out on this page.
export function NewsletterBand({ many }: { many: string }) {
  return (
    <section aria-labelledby="newsletter-band-heading" className="container pt-15 lg:pt-24">
      <div className="grid items-center gap-5 rounded-card border bg-card px-5 py-7 lg:grid-cols-2 lg:gap-12 lg:p-12">
        <div className="grid gap-2">
          <h2 id="newsletter-band-heading" className="text-h2">
            Be first to hear
          </h2>
          <p className="text-[17px] text-muted-foreground">New {many} and sales by email. Unsubscribe in one click.</p>
        </div>
        <SubscribeForm />
      </div>
    </section>
  );
}
