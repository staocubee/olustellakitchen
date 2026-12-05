import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[0.7rem] font-semibold leading-5 [&_svg]:size-3",
  {
    variants: {
      variant: {
        default: "border-transparent bg-charcoal text-cream",
        saffron: "border-transparent bg-saffron text-charcoal",
        terracotta: "border-transparent bg-terracotta text-white",
        soft: "border-terracotta/15 bg-terracotta-soft/60 text-terracotta-deep",
        outline: "border-charcoal/15 bg-white/60 text-charcoal/80",
        success: "border-emerald-200 bg-emerald-50 text-emerald-800",
        muted: "border-stone-200 bg-stone-100 text-stone-600",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
