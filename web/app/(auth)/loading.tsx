import { Loading } from "@/components/shared/Loading";
import { Skeleton, SkeletonLine } from "@/components/ui/skeleton";

// Every page here is a title over a short form
export default function AuthLoading() {
  return (
    <Loading className="grid gap-8">
      <div className="grid gap-3 text-[17px]">
        <div className="text-[36px]/none lg:text-[44px]/none">
          <SkeletonLine className="w-64 max-w-full" />
        </div>
        <SkeletonLine className="w-full" />
      </div>
      <div className="grid gap-5.5">
        {[0, 1].map((n) => (
          <div key={n} className="grid gap-2">
            <SkeletonLine className="w-20" />
            <Skeleton className="h-13 rounded-field" />
          </div>
        ))}
        <Skeleton className="h-13 rounded-button" />
      </div>
      <div className="grid gap-3">
        <SkeletonLine className="w-52" />
        <SkeletonLine className="w-60" />
      </div>
    </Loading>
  );
}
