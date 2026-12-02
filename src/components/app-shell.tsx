"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { cn } from "@/components/ui";
import { MOBILE_PRIMARY, NAV_ITEMS } from "@/lib/routes";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Logo() {
  return (
    <Link href="/dashboard" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-sm font-semibold tracking-[0.18em] sm:text-base">
      <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white text-[10px]">M</span>
      MOTIVE AI
    </Link>
  );
}

/**
 * Desktop sidebar + mobile top bar + mobile bottom navigation.
 * Only the link lists read the current path (usePathname), and they sit behind <Suspense>
 * so the rest of the shell can be prerendered (Next.js Cache Components rule).
 */
export function AppShell({ children, topRight }: { children: ReactNode; topRight: ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-black"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-white/10 px-4 py-6 lg:flex">
        <div className="px-3">
          <Logo />
        </div>
        <Suspense fallback={<SidebarLinks pathname="" />}>
          <SidebarLinksLive />
        </Suspense>
        <p className="px-3 text-[11px] leading-4 text-white/30">
          AI guidance is preliminary and does not replace a qualified mechanic.
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/10 bg-black/85 px-4 backdrop-blur-md md:px-8">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-2">{topRight}</div>
        </header>

        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-8 md:px-8 lg:pb-12">
          {children}
        </main>
      </div>

      <Suspense fallback={<MobileNav pathname="" />}>
        <MobileNavLive />
      </Suspense>
    </div>
  );
}

function SidebarLinksLive() {
  return <SidebarLinks pathname={usePathname()} />;
}

function SidebarLinks({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Main" className="mt-8 flex-1 space-y-0.5 overflow-y-auto">
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
              active ? "bg-white text-black" : "text-white/60 hover:bg-white/5 hover:text-white"
            )}
          >
            <Icon name={item.icon} className="h-[18px] w-[18px]" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function MobileNavLive() {
  return <MobileNav pathname={usePathname()} />;
}

function MobileNav({ pathname }: { pathname: string }) {
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMoreOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-white/10 bg-black/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        {MOBILE_PRIMARY.map((href) => {
          const item = NAV_ITEMS.find((n) => n.href === href)!;
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px]", active ? "text-white" : "text-white/45")}
            >
              <Icon name={item.icon} />
              {item.label.replace("My ", "").replace("Damage ", "").replace("AI ", "")}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          aria-controls="more-menu"
          className="flex h-16 flex-col items-center justify-center gap-1 text-[11px] text-white/45"
        >
          <Icon name="menu" />
          More
        </button>
      </nav>

      {moreOpen && (
        <div
          id="more-menu"
          role="dialog"
          aria-modal="true"
          aria-label="All sections"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm lg:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-white/15 bg-black p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between px-2">
              <p className="text-sm text-white/60">All sections</p>
              <button type="button" onClick={() => setMoreOpen(false)} className="rounded-full p-2 hover:bg-white/10" aria-label="Close menu" autoFocus>
                <Icon name="close" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-2xl border px-2 py-4 text-center text-xs",
                    isActive(pathname, item.href) ? "border-white bg-white text-black" : "border-white/10 text-white/75"
                  )}
                >
                  <Icon name={item.icon} />
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
