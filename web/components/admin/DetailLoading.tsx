import { Loading } from "@/components/shared/Loading";
import { FieldsSkeleton, HeaderSkeleton, ListSkeleton } from "./Skeletons";

function Detail({ actions, children }: { actions?: boolean; children: React.ReactNode }) {
  return (
    <Loading>
      <HeaderSkeleton back actions={actions} />
      <div className="grid grid-cols-[minmax(0,1fr)_336px] items-start gap-4.5 max-[1180px]:grid-cols-[minmax(0,1fr)_300px] max-[1000px]:grid-cols-1 phone:gap-3.5">{children}</div>
    </Loading>
  );
}

// A product or a department: its form, with the rest beside it
export function FormDetailLoading() {
  return (
    <Detail actions>
      <FieldsSkeleton heights={["h-11", "h-11", "h-30"]} />
      <FieldsSkeleton heights={["h-30"]} />
    </Detail>
  );
}

// An order or a customer: what was bought, with whose it is beside it
export function RecordLoading() {
  return (
    <Detail>
      <ListSkeleton count={5} />
      <ListSkeleton count={2} />
    </Detail>
  );
}
