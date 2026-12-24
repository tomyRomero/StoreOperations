"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { NativeSelect } from "@/components/admin/NativeSelect";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  // The address parameter this select sets, such as "category"
  param: string;
  // The first option clears the parameter
  anyLabel: string;
  options: { value: string; label: string }[];
  className?: string;
};

// A filter as a native select: changing it updates the address, keeps the other filters and goes back to page 1
export function ParamSelect({ label, param, anyLabel, options, className }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const change = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(param, value);
    else params.delete(param);
    params.delete("page");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return (
    <label className={cn("phone:min-w-0 phone:flex-1", className)}>
      <span className="sr-only">{label}</span>
      <NativeSelect
        value={searchParams.get(param) ?? ""}
        onChange={(event) => change(event.target.value)}
        className={cn("h-(--button-height) w-auto phone:w-full", searchParams.has(param) && "border-accent font-medium")}
      >
        <option value="">{anyLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}
