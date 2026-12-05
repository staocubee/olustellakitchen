"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellOff, BellRing } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const KEY = "olustella-alerts";
const POLL_MS = 30_000;

const alertsOn = () => {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
};

/** Two short tones. Browsers only allow sound after the page has been tapped or clicked once. */
function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [0, 0.22].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = i === 0 ? 880 : 1175;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offset + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.22);
    });
    window.setTimeout(() => ctx.close().catch(() => {}), 900);
  } catch {
    /* sound is a nicety — never let it break the page */
  }
}

type Pulse = {
  pending: { orders: number; bookings: number };
  latest: { kind: "order" | "booking"; reference: string; customerName: string; at: string } | null;
};

/**
 * Mounted once in the admin layout. While any admin page is open it checks for
 * new orders/bookings every 30 seconds and, when one arrives, shows a message,
 * plays a chime, raises a browser notification and refreshes the lists.
 */
export function LiveAlerts() {
  const router = useRouter();
  const lastSeen = useRef<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const baseTitle = document.title;

    async function check() {
      try {
        const res = await fetch("/api/admin/pulse", { cache: "no-store" });
        if (!res.ok) return;
        const pulse = (await res.json()) as Pulse;
        if (cancelled) return;
        const at = pulse.latest?.at ?? null;

        if (!started.current) {
          started.current = true; // first check only sets the baseline
          lastSeen.current = at;
          return;
        }
        if (!pulse.latest || !at || (lastSeen.current && at <= lastSeen.current)) return;
        lastSeen.current = at;

        const isOrder = pulse.latest.kind === "order";
        const title = isOrder ? `New order ${pulse.latest.reference}` : `New booking ${pulse.latest.reference}`;
        const href = isOrder ? `/admin/orders?q=${pulse.latest.reference}` : "/admin/bookings";

        router.refresh();
        toast.success(title, {
          description: `From ${pulse.latest.customerName}`,
          duration: 20_000,
          action: { label: "View", onClick: () => router.push(href) },
        });

        if (!alertsOn()) return;
        chime();
        if (document.hidden) document.title = `● ${title}`;
        if ("Notification" in window && Notification.permission === "granted") {
          const n = new Notification(title, { body: `From ${pulse.latest.customerName}`, tag: pulse.latest.reference, icon: "/icon.png" });
          n.onclick = () => {
            window.focus();
            router.push(href);
            n.close();
          };
        }
      } catch {
        /* offline or signed out — try again on the next tick */
      }
    }

    const restoreTitle = () => {
      if (!document.hidden && document.title.startsWith("● ")) document.title = baseTitle;
    };

    check();
    const timer = window.setInterval(check, POLL_MS);
    document.addEventListener("visibilitychange", restoreTitle);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", restoreTitle);
    };
  }, [router]);

  return null;
}

/** Lets each person switch sound + pop-up alerts on or off for their own browser. */
export function NotificationToggle() {
  const [ready, setReady] = useState(false);
  const [on, setOn] = useState(true);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");

  useEffect(() => {
    setOn(alertsOn());
    setPermission("Notification" in window ? Notification.permission : "unsupported");
    setReady(true);
  }, []);

  async function enable() {
    try {
      localStorage.setItem(KEY, "on");
    } catch {
      /* private mode — alerts still work for this visit */
    }
    setOn(true);
    chime();
    if ("Notification" in window && Notification.permission === "default") {
      setPermission(await Notification.requestPermission());
    }
    toast.success("Alerts are on for this device.");
  }

  function disable() {
    try {
      localStorage.setItem(KEY, "off");
    } catch {
      /* ignore */
    }
    setOn(false);
  }

  if (!ready) return <div className="h-11" />;

  const popups = permission === "granted";
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-start gap-2.5 text-sm leading-relaxed">
        {on ? <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-whatsapp" /> : <BellOff className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
        <span>
          {!on && "Sound and pop-up alerts are off on this device. New orders still appear in the lists."}
          {on && popups && "Sound and pop-up alerts are on. Keep the admin open in a tab to receive them."}
          {on && permission === "default" && "Sound alerts are on. Press the button to allow pop-up notifications too."}
          {on && permission === "denied" && "Sound alerts are on. Pop-ups are blocked in this browser's site settings — allow notifications there to get them."}
          {on && permission === "unsupported" && "Sound alerts are on. This browser doesn't support pop-up notifications."}
        </span>
      </p>
      <div className="flex shrink-0 gap-2">
        {(!on || permission === "default") && (
          <Button type="button" size="sm" variant="terracotta" onClick={enable}>
            <Bell /> {on ? "Allow pop-ups" : "Turn alerts on"}
          </Button>
        )}
        {on && (
          <Button type="button" size="sm" variant="outline" onClick={disable}>
            <BellOff /> Turn off
          </Button>
        )}
      </div>
    </div>
  );
}
