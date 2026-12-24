import { Loading } from "@/components/shared/Loading";
import { SkeletonLine } from "@/components/ui/skeleton";

// A page to read: its title, the line under it and a first paragraph
export default function ContentLoading() {
  return (
    <Loading className="container grid grid-cols-1 gap-10 pt-7 lg:gap-13 lg:pt-13">
      <div className="grid grid-cols-1 gap-4">
        <div className="text-h1">
          <SkeletonLine className="w-140 max-w-4/5" />
        </div>
        <div className="text-[17px]">
          <SkeletonLine className="w-120 max-w-full" />
        </div>
      </div>
      <div className="max-w-170 text-[17px]/[1.65]">
        <SkeletonLine className="w-full" />
        <SkeletonLine className="w-11/12" />
        <SkeletonLine className="w-2/3" />
      </div>
    </Loading>
  );
}
