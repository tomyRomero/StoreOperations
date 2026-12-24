import { Children, isValidElement } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { OnThisPage } from "./OnThisPage";

type Fact = { big: string; small: string };

type PageProps = {
  title: string;
  lead: React.ReactNode;
  // Up to three numbers worth seeing first, such as "$10" over "flat shipping per order"
  facts?: Fact[];
  // ContentSections; their titles make the page's contents
  children: React.ReactNode;
};

// A section's anchor, from its title: "Cookies and your browser" is #cookies-and-your-browser
const anchor = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const sectionTitle = "text-2xl font-semibold tracking-[-0.03em]";

// A page to read: its contents beside one column of text
export function ContentPage({ title, lead, facts, children }: PageProps) {
  const sections = Children.toArray(children)
    .filter(isValidElement<{ title: string }>)
    .map((section) => ({ id: anchor(section.props.title), title: section.props.title }));

  return (
    <div className="container grid gap-10 pt-7 lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-x-11 lg:gap-y-13 lg:pt-13">
      <div className="grid gap-4 lg:col-span-2">
        <h1 className="text-h1">{title}</h1>
        <p className="max-w-170 text-pretty text-[17px] text-muted-foreground">{lead}</p>
      </div>

      <OnThisPage sections={sections} />
      <div className="grid max-w-170 gap-10">
        {facts && facts.length > 0 && (
          <ul aria-label="At a glance" className="grid grid-cols-3 gap-5 border-b pb-8">
            {facts.map((fact) => (
              <li key={fact.small} className="grid content-start gap-1">
                <span className="text-h2">{fact.big}</span>
                <span className="text-[15px]/snug text-muted-foreground">{fact.small}</span>
              </li>
            ))}
          </ul>
        )}
        {children}
        <section aria-labelledby="question-heading" className="grid justify-items-start gap-1.5 border-t pt-8">
          <h2 id="question-heading" className={sectionTitle}>
            Still have a question?
          </h2>
          <p className="text-[17px] text-muted-foreground">A person replies by email.</p>
          <Button asChild variant="glass" size="pill" className="mt-3">
            <Link href="/contact">Contact us</Link>
          </Button>
        </section>
      </div>
    </div>
  );
}

// One titled section. Its anchor comes from the title, so the page's contents can link to it.
export function ContentSection({ title, children }: { title: string; children: React.ReactNode }) {
  const id = anchor(title);
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="grid scroll-mt-28 gap-3 text-pretty text-[17px]/[1.65] text-ink-2 [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-3 [&_li]:pl-1 [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-2 [&_ul]:pl-5 [&_ul]:marker:text-faint"
    >
      <h2 id={`${id}-heading`} className={`${sectionTitle} leading-tight text-foreground`}>
        {title}
      </h2>
      {children}
    </section>
  );
}
