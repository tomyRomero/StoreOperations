import * as React from "react";

import { cn } from "@/lib/utils";

// The console's tables. On a phone the heads go and each row becomes a small grid of three columns (what you tick,
// what it is, what it comes to), so a list never scrolls sideways; each cell says where it goes there.
function Table({ className, ...props }: React.ComponentProps<"table">) {
  return <table className={cn("w-full text-left phone:block", className)} {...props} />;
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead className={cn("phone:hidden", className)} {...props} />;
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return <tbody className={cn("phone:block [&_tr:last-child]:border-0", className)} {...props} />;
}

// Its RowLink covers the whole row
function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      className={cn(
        "relative border-b transition-colors duration-[120ms] has-[a[data-row]]:hover:bg-muted/55 data-[state=selected]:bg-accent-subtle phone:grid phone:grid-cols-[auto_minmax(0,1fr)_auto] phone:items-center phone:gap-x-3 phone:gap-y-0.5 phone:px-4 phone:py-3.5",
        className
      )}
      {...props}
    />
  );
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      scope="col"
      className={cn("h-10 whitespace-nowrap border-b px-3 text-sm font-medium text-muted-foreground first:pl-5 last:pr-5", className)}
      {...props}
    />
  );
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return <td className={cn("px-3 py-2.5 first:pl-5 last:pr-5 phone:p-0!", className)} {...props} />;
}

export { Table, TableHeader, TableBody, TableHead, TableRow, TableCell };
