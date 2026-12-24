import type { Metadata } from "next";
import Link from "next/link";
import { Activity, LayoutGrid, Mail, Package, Settings, ShoppingBag, User, type LucideIcon } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { FilterTabs, ListFilters } from "@/components/admin/list/FilterTabs";
import { Panel } from "@/components/admin/Panel";
import { Message } from "@/components/shared/Message";
import { Pagination } from "@/components/ui/pagination";
import type { ActivityEntity } from "@/lib/api/types";
import { describeActivity, groupByDay } from "@/lib/activity";
import { listHref, oneOf, withParams } from "@/lib/admin-lists";
import { activityPageSize, getActivity, getAdminSettings } from "@/lib/data/admin-store";
import { pageNumber, type SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Activity" };

const path = "/admin/activity";
const tabs: { entity?: ActivityEntity; label: string }[] = [
  { label: "Everything" },
  { entity: "order", label: "Orders" },
  { entity: "product", label: "Products" },
  { entity: "category", label: "Departments" },
  { entity: "user", label: "Accounts" },
  { entity: "newsletter_subscriber", label: "Newsletter" },
  { entity: "store_settings", label: "Settings" },
];
const icons: Record<ActivityEntity, LucideIcon> = {
  order: ShoppingBag,
  product: Package,
  category: LayoutGrid,
  user: User,
  newsletter_subscriber: Mail,
  store_settings: Settings,
};

export default async function ActivityPage(props: { searchParams: Promise<SearchParams> }) {
  const params = await props.searchParams;
  const entity = oneOf(params.type, tabs.flatMap((t) => (t.entity ? [t.entity] : [])));
  const page = pageNumber(params.page);
  const [activity, settings] = await Promise.all([getActivity({ entityType: entity, page }), getAdminSettings()]);
  const clock = new Intl.DateTimeFormat("en-US", { timeStyle: "short", timeZone: settings.timeZoneId });

  return (
    <>
      <AdminPageHeader title="Activity" description="What customers and admins did in the store, newest first" />
      <Panel>
        <ListFilters>
          <FilterTabs
            label="Activity by kind"
            tabs={tabs.map((tab) => ({ label: tab.label, href: listHref(path, withParams(params, { type: tab.entity })), current: tab.entity === entity }))}
          />
        </ListFilters>

        {activity.items.length > 0 ? (
          groupByDay(activity.items, settings.timeZoneId, new Date()).map((group) => (
            <section key={group.label} aria-label={group.label} className="border-b last:border-0">
              <h2 className="px-5 pb-1 pt-4 font-sans text-sm font-medium text-muted-foreground phone:px-4">{group.label}</h2>
              <ul className="pb-2">
                {group.entries.map((entry) => {
                  const { text, href } = describeActivity(entry);
                  const Icon = entry.entityType ? icons[entry.entityType] : Activity;
                  return (
                    <li key={entry.id} className="relative flex items-center gap-3 px-5 py-2 transition-colors has-[a]:hover:bg-muted/60 phone:px-4">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted">
                        <Icon className="size-4 text-muted-foreground" aria-hidden />
                      </span>
                      <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                        {href ? (
                          <Link href={href} className="after:absolute after:inset-0">
                            {text}
                          </Link>
                        ) : (
                          text
                        )}
                      </p>
                      <time dateTime={entry.occurredAtUtc} className="shrink-0 text-sm text-muted-foreground tabular-nums">
                        {clock.format(new Date(entry.occurredAtUtc)).toLowerCase()}
                      </time>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        ) : (
          <Message title="Nothing here yet">Orders, sign-ups and admin changes show up here as they happen.</Message>
        )}
      </Panel>
      <Pagination
        pathname={path}
        searchParams={params}
        page={activity.page}
        totalPages={activity.totalPages}
        totalCount={activity.totalCount}
        pageSize={activityPageSize}
        className="mt-4"
      />
    </>
  );
}
