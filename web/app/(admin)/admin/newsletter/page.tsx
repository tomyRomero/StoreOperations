import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ListFilters } from "@/components/admin/list/FilterTabs";
import { ListSearch } from "@/components/admin/list/ListSearch";
import { NewsletterForm } from "@/components/admin/newsletter/NewsletterForm";
import { SubscribersTable } from "@/components/admin/newsletter/SubscribersTable";
import { Panel } from "@/components/admin/Panel";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { getAdminSettings, getSubscribers, subscribersPageSize } from "@/lib/data/admin-store";
import { matches } from "@/lib/format";
import { pageNumber, searchText, type SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Newsletter" };

const path = "/admin/newsletter";

export default async function NewsletterPage(props: { searchParams: Promise<SearchParams> }) {
  const params = await props.searchParams;
  const search = searchText(params.q);
  const page = pageNumber(params.page);

  // The send button counts everyone, whatever the search shows
  const [subscribers, everyone, settings] = await Promise.all([
    getSubscribers({ search, page }),
    search ? getSubscribers({}) : null,
    getAdminSettings(),
  ]);
  const total = (everyone ?? subscribers).totalCount;

  return (
    <>
      <AdminPageHeader title="Newsletter" description={`${total.toLocaleString("en-US")} ${total === 1 ? "person is" : "people are"} subscribed`} />
      <div className="grid grid-cols-2 items-start gap-4.5 max-[1180px]:grid-cols-1">
        <Panel title="Write a newsletter">
          <div className="px-5 pb-5 pt-1 phone:px-4">
            <NewsletterForm subscriberCount={total} />
          </div>
        </Panel>

        <div className="min-w-0">
          <Panel
            title="Subscribers"
            aside={
              search && (
                <span aria-live="polite" className="text-sm text-muted-foreground">
                  {matches(subscribers.totalCount, "subscriber")}
                </span>
              )
            }
          >
            {total > 0 && (
              <ListFilters>
                <ListSearch label="Search subscribers by email" placeholder="Email" className="w-full" />
              </ListFilters>
            )}
            {subscribers.items.length > 0 ? (
              <SubscribersTable subscribers={subscribers.items} timeZone={settings.timeZoneId} />
            ) : search ? (
              <Message
                title="No subscribers match"
                action={
                  <Button asChild variant="outline">
                    <Link href={path}>Show everyone</Link>
                  </Button>
                }
              >
                Try another part of the address.
              </Message>
            ) : (
              <Message title="No subscribers yet">People join from the sign-up box in the store&apos;s footer.</Message>
            )}
          </Panel>
          <Pagination
            pathname={path}
            searchParams={params}
            page={subscribers.page}
            totalPages={subscribers.totalPages}
            totalCount={subscribers.totalCount}
            pageSize={subscribersPageSize}
            className="mt-4"
          />
        </div>
      </div>
    </>
  );
}
