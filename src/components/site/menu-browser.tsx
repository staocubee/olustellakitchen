"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { DishCard } from "@/components/site/dish-card";
import type { MenuCategory, MenuDish } from "@/lib/types";
import { cn } from "@/lib/utils";

export function MenuBrowser({
  categories,
  dishes,
  initialCategory,
}: {
  categories: MenuCategory[];
  dishes: MenuDish[];
  initialCategory?: string;
}) {
  const [category, setCategory] = useState<string>(
    categories.find((c) => c.slug === initialCategory)?.id ?? "all",
  );
  const [query, setQuery] = useState("");
  const [tags, setTags] = useState<string[]>([]);

  const allTags = useMemo(() => [...new Set(dishes.flatMap((d) => d.dietaryTags))].sort(), [dishes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dishes.filter((d) => {
      if (category !== "all" && d.categoryId !== category) return false;
      if (tags.length && !tags.every((t) => d.dietaryTags.includes(t))) return false;
      if (q && !`${d.name} ${d.description} ${d.dietaryTags.join(" ")}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [dishes, category, query, tags]);

  const groups = useMemo(
    () =>
      categories
        .map((c) => ({ category: c, dishes: filtered.filter((d) => d.categoryId === c.id) }))
        .filter((g) => g.dishes.length > 0),
    [categories, filtered],
  );

  const hasFilters = category !== "all" || query !== "" || tags.length > 0;
  const pill = (active: boolean) =>
    cn(
      "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
      active
        ? "border-charcoal bg-charcoal text-cream"
        : "border-charcoal/15 bg-white/60 text-charcoal/80 hover:border-charcoal/50",
    );

  return (
    <div>
      {/* Sticky filter bar */}
      <div className="sticky top-16 z-30 -mx-5 border-b border-charcoal/10 bg-background/95 px-5 py-3 backdrop-blur-md lg:-mx-8 lg:px-8">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search jollof, egusi, meat pie…"
            aria-label="Search the menu"
            className="field rounded-full pl-10"
          />
        </div>
        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:flex-wrap lg:px-0" role="tablist" aria-label="Categories">
          <button type="button" role="tab" aria-selected={category === "all"} onClick={() => setCategory("all")} className={pill(category === "all")}>
            All
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={category === c.id}
              onClick={() => setCategory(c.id)}
              className={pill(category === c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {allTags.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Dietary</span>
          {allTags.map((tag) => {
            const active = tags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={active}
                onClick={() => setTags((cur) => (active ? cur.filter((t) => t !== tag) : [...cur, tag]))}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                  active
                    ? "border-terracotta bg-terracotta text-white"
                    : "border-terracotta/20 bg-terracotta-soft/40 text-terracotta-deep hover:border-terracotta/60",
                )}
              >
                {tag}
              </button>
            );
          })}
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setCategory("all");
                setQuery("");
                setTags([]);
              }}
              className="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-charcoal hover:underline"
            >
              <X className="h-3 w-3" /> Clear filters
            </button>
          )}
        </div>
      )}

      {groups.length === 0 ? (
        <div className="py-24 text-center">
          <p className="font-serif text-2xl">Nothing matches that just yet.</p>
          <p className="mt-2 text-sm text-muted-foreground">Try a different search, or clear the filters.</p>
        </div>
      ) : (
        <div className="mt-8 space-y-14">
          {groups.map((group, gi) => (
            <section key={group.category.id} aria-labelledby={`cat-${group.category.slug}`}>
              <div className="mb-5 flex items-baseline justify-between border-b border-charcoal/10 pb-3">
                <h2 id={`cat-${group.category.slug}`} className="text-2xl font-medium sm:text-3xl">
                  {group.category.name}
                </h2>
                <span className="text-xs font-medium text-muted-foreground">
                  {group.dishes.length} {group.dishes.length === 1 ? "dish" : "dishes"}
                </span>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {group.dishes.map((dish, i) => (
                  <DishCard key={dish.id} dish={dish} priority={gi === 0 && i < 3} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
