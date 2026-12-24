import { Skeleton, SkeletonLine } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";

// A page's title and the line under it, with the way back on a page that has one, and the buttons where a phone has them
// under it (AdminPageHeader)
export function HeaderSkeleton({ back = false, actions = false }: { back?: boolean; actions?: boolean }) {
  return (
    <div className="mb-5 grid gap-2 phone:mb-4">
      {back && (
        <div className="py-1">
          <SkeletonLine className="w-20" />
        </div>
      )}
      <div className="grid gap-1">
        <div className="text-[27px]/[1.15] phone:text-[25px]">
          <SkeletonLine className="w-48" />
        </div>
        <SkeletonLine className="w-64 max-w-full" />
      </div>
      {actions && <Skeleton className="mt-1.5 hidden h-11 w-40 rounded-field phone:block" />}
    </div>
  );
}

// Rows of a list: a name over a detail, and a figure at the end. On a phone an order also has its photos under them.
export function RowsSkeleton({ count, photos = false }: { count: number; photos?: boolean }) {
  return Array.from({ length: count }, (_, index) => (
    <div key={index} className={cn("flex items-center gap-3 border-t px-5 py-2.25 first:border-0 phone:px-4", photos && "phone:items-start phone:py-3.5")}>
      <Skeleton className={cn("size-10 rounded-[9px]", photos && "phone:mt-0.5 phone:size-5 phone:rounded-md")} />
      <div className="flex-1">
        <SkeletonLine className="w-40 max-w-full" />
        <div className="text-sm">
          <SkeletonLine className="w-24" />
        </div>
        {photos && (
          <div className="hidden phone:block">
            <div className="mt-0.5 py-1 text-sm">
              <SkeletonLine className="w-28" />
            </div>
            <div className="mt-2 flex gap-1.25">
              <Skeleton className="size-10 rounded-[9px]" />
              <Skeleton className="size-10 rounded-[9px]" />
            </div>
          </div>
        )}
      </div>
      <SkeletonLine className="w-16" />
    </div>
  ));
}

// Rows in a panel with a title
export function ListSkeleton({ count, className }: { count: number; className?: string }) {
  return (
    <Panel className={className}>
      <div className="border-b px-5 py-3.5 text-[16.5px]/snug phone:px-4">
        <SkeletonLine className="w-24" />
      </div>
      <RowsSkeleton count={count} />
    </Panel>
  );
}

// A panel of a form, with a field for each height
export function FieldsSkeleton({ heights }: { heights: string[] }) {
  return (
    <Panel>
      <div className="px-5 pb-2.5 pt-3.5 text-[16.5px]/snug phone:px-4">
        <SkeletonLine className="w-24" />
      </div>
      <div className="grid gap-4.5 px-5 pb-5 pt-1 phone:px-4">
        {heights.map((height, index) => (
          <div key={index} className="grid gap-2">
            <SkeletonLine className="w-28" />
            <Skeleton className={cn("rounded-field", height)} />
          </div>
        ))}
      </div>
    </Panel>
  );
}
