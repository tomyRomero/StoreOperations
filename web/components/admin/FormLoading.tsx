import { Loading } from "@/components/shared/Loading";
import { FieldsSkeleton, HeaderSkeleton } from "./Skeletons";

// The settings and the newsletter: two panels side by side
export default function FormLoading() {
  return (
    <Loading>
      <HeaderSkeleton />
      <div className="grid grid-cols-2 items-start gap-4.5 max-[1180px]:grid-cols-1 phone:gap-3.5">
        <FieldsSkeleton heights={["h-11", "h-40"]} />
        <FieldsSkeleton heights={["h-11", "h-11"]} />
      </div>
    </Loading>
  );
}
