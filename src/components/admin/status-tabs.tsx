import Link from "next/link";
import { cn } from "@/lib/utils";

/** Filter pills driven by the ?status= query parameter. */
export function StatusTabs({
  basePath,
  current,
  tabs,
}: {
  basePath: string;
  current: string;
  tabs: { value: string; label: string; count: number }[];
}) {
  return (
    <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
      {tabs.map((tab) => {
        const active = tab.value === current;
        return (
          <Link
            key={tab.value}
            href={tab.value === "ALL" ? basePath : `${basePath}?status=${tab.value}`}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
              active ? "border-charcoal bg-charcoal text-cream" : "border-charcoal/15 bg-card text-charcoal/80 hover:border-charcoal/50",
            )}
          >
            {tab.label}
            <span className={cn("rounded-full px-1.5 text-[0.7rem]", active ? "bg-cream/20" : "bg-charcoal/10")}>{tab.count}</span>
          </Link>
        );
      })}
    </div>
  );
}
