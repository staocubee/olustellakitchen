"use client";

import { useState } from "react";
import Image from "next/image";
import { UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Fills its (relative, sized) parent with an image. If there is no image, or it
 * fails to load, a warm branded placeholder is shown instead of a broken icon.
 */
export function SmartImage({
  src,
  alt,
  sizes = "(max-width: 768px) 100vw, 33vw",
  priority,
  className,
}: {
  src: string | null | undefined;
  alt: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const usable = src && /^(https:\/\/|\/)/.test(src) && !failed;

  if (!usable) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-cream-deep via-saffron-soft to-terracotta-soft"
      >
        <UtensilsCrossed className="h-8 w-8 text-terracotta/40" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  );
}
