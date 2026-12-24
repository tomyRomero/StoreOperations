import Link from "next/link";
import { StoreOpsMark } from "@/components/brand/StoreOpsMark";
import { AdminNav } from "./AdminNav";
import { AdminUserMenu } from "./AdminUserMenu";
import { StoreCard } from "./StoreCard";

// Beside every console page from tablets up, down to its icons where the page needs the room
export function ConsoleSidebar({ storeName, toShip }: { storeName: string; toShip: number }) {
  return (
    <aside className="border-r phone:hidden">
      <div className="sticky top-(--demo-bar) flex h-[calc(100vh-var(--demo-bar))] flex-col px-3.5 py-4.5 rail:px-2.75">
        <Link href="/admin" className="mb-3 flex w-fit items-center gap-2.5 rounded-lg px-2.5 py-1 rail:mx-auto rail:px-0">
          <StoreOpsMark />
          <span className="text-base font-semibold tracking-[-0.02em] rail:sr-only">StoreOps</span>
          <span className="sr-only">, console home</span>
        </Link>
        <StoreCard storeName={storeName} />
        {/* Room for the focus ring, which a box that scrolls would cut off */}
        <div className="-mx-1.5 my-2 min-h-0 flex-1 overflow-y-auto p-1.5">
          <AdminNav toShip={toShip} />
        </div>
        <AdminUserMenu />
      </div>
    </aside>
  );
}
