"use client";

import { useEffect, useState } from "react";

/** False on the server and the first client render, true afterwards.
 *  Use it to gate anything read from localStorage (e.g. the cart). */
export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
