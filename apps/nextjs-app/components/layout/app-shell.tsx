"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Bell,
  ChevronDown,
  Menu,
  Plus,
  Search,
  X,
} from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { ROLE_LABELS } from "@/lib/constants";
import type { SidebarCounts } from "@/lib/queries/tickets";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";

const ADMIN_LINKS = [
  { href: "/admin/users", label: "Users" },
  { href: "/admin/departments", label: "Departments" },
  { href: "/admin/sla", label: "SLA Policies" },
];

export function AppShell({
  profile,
  departmentName,
  counts,
  children,
}: {
  profile: Profile;
  departmentName: string | null;
  counts: SidebarCounts;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const adminMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAdminMenuOpen(false);
        setMobileOpen(false);
        return;
      }
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      searchRef.current?.focus();
    }

    function onPointerDown(event: MouseEvent) {
      if (
        adminMenuRef.current &&
        !adminMenuRef.current.contains(event.target as Node)
      ) {
        setAdminMenuOpen(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, []);

  const navItems: Array<{
    href: string;
    label: string;
    badge?: number;
    badgeTone?: "neutral" | "danger";
  }> = [
    { href: "/dashboard", label: "Dashboard" },
    {
      href: "/tickets",
      label: profile.role === "student" ? "My Tickets" : "Tickets",
      badge: counts.open > 0 ? counts.open : counts.total,
    },
    ...(profile.role !== "student"
      ? [
          {
            href: "/escalations",
            label: "Escalations",
            badge: counts.overdue > 0 ? counts.overdue : undefined,
            badgeTone: "danger" as const,
          },
          { href: "/analytics", label: "Analytics" },
        ]
      : []),
    { href: "/network", label: "Network" },
  ];

  const isAdminRoute = pathname.startsWith("/admin");
  const warmRoute = (href: string) => router.prefetch(href);

  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand + Horizontal Nav */}
          <div className="flex min-w-0 items-center gap-6">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className="rounded-md p-1.5 text-ink-soft hover:bg-canvas md:hidden"
                aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
                aria-expanded={mobileOpen}
              >
                {mobileOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
              <Link
                href="/dashboard"
                prefetch={false}
                onMouseEnter={() => warmRoute("/dashboard")}
                className="flex shrink-0 items-center gap-2.5"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ink text-[11px] font-semibold tracking-tight text-white">
                  CO
                </span>
                <span className="text-[14px] font-semibold tracking-tight text-ink">
                  Campus Ops
                </span>
              </Link>
            </div>

            <nav
              aria-label="Primary"
              className="hidden h-14 items-center gap-1 md:flex"
            >
              {navItems.map((item) => {
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    onMouseEnter={() => warmRoute(item.href)}
                    onFocus={() => warmRoute(item.href)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-14 items-center gap-1.5 border-b-2 px-2.5 text-[13px] transition-colors",
                      active
                        ? "border-accent font-medium text-ink"
                        : "border-transparent font-normal text-muted hover:text-ink",
                    )}
                  >
                    <span>{item.label}</span>
                    {typeof item.badge === "number" && (
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[10.5px] font-medium leading-none num",
                          item.badgeTone === "danger"
                            ? "bg-danger-soft text-danger"
                            : active
                              ? "bg-ink text-white"
                              : "bg-[#f3f4f6] text-ink-soft",
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}

              {profile.role === "admin" && (
                <div ref={adminMenuRef} className="relative flex h-14 items-center">
                  <button
                    type="button"
                    onClick={() => setAdminMenuOpen((v) => !v)}
                    aria-expanded={adminMenuOpen}
                    className={cn(
                      "inline-flex h-14 items-center gap-1 border-b-2 px-2.5 text-[13px] transition-colors",
                      isAdminRoute
                        ? "border-accent font-medium text-ink"
                        : "border-transparent font-normal text-muted hover:text-ink",
                    )}
                  >
                    Admin
                    <ChevronDown
                      className={cn(
                        "h-3.5 w-3.5 text-faint transition-transform",
                        adminMenuOpen && "rotate-180",
                      )}
                    />
                  </button>

                  {adminMenuOpen && (
                    <div className="absolute left-0 top-[52px] z-50 w-44 rounded-lg border border-line bg-surface p-1 shadow-[0_6px_16px_rgba(17,24,39,0.08)]">
                      {ADMIN_LINKS.map((link) => {
                        const active =
                          pathname === link.href ||
                          pathname.startsWith(`${link.href}/`);
                        return (
                          <Link
                            key={link.href}
                            href={link.href}
                            prefetch={false}
                            onMouseEnter={() => warmRoute(link.href)}
                            onClick={() => setAdminMenuOpen(false)}
                            className={cn(
                              "block rounded-md px-2.5 py-1.5 text-[12.5px] transition-colors",
                              active
                                ? "bg-accent-soft font-medium text-accent"
                                : "text-ink-soft hover:bg-canvas hover:text-ink",
                            )}
                          >
                            {link.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </nav>
          </div>

          {/* Right: Search + Primary CTA + Bell + User */}
          <div className="flex shrink-0 items-center gap-2.5">
            <form
              className="hidden lg:block"
              onSubmit={(event) => {
                event.preventDefault();
                const value = searchRef.current?.value.trim() ?? "";
                router.push(
                  value
                    ? `/tickets?q=${encodeURIComponent(value)}`
                    : "/tickets",
                );
              }}
            >
              <label className="sr-only" htmlFor="global-command-search">
                Search tickets
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
                <input
                  key={searchParams.get("q") ?? ""}
                  ref={searchRef}
                  id="global-command-search"
                  type="search"
                  defaultValue={searchParams.get("q") ?? ""}
                  placeholder="Search tickets…"
                  className="h-8 w-48 rounded-md border border-line bg-canvas pl-8 pr-7 text-[12.5px] text-ink outline-none transition-colors placeholder:text-faint hover:border-line-strong focus:border-accent focus:bg-surface xl:w-56"
                />
                <kbd
                  aria-hidden
                  className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-line bg-surface px-1 text-[10px] font-medium text-faint"
                >
                  /
                </kbd>
              </div>
            </form>

            {profile.role !== "admin" && (
              <Link
                href="/tickets/new"
                prefetch={false}
                onMouseEnter={() => warmRoute("/tickets/new")}
                className="inline-flex h-8 items-center gap-1 rounded-md bg-accent px-2.5 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-hover"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span className="hidden sm:inline">New ticket</span>
              </Link>
            )}

            <Link
              href={
                profile.role === "student"
                  ? "/tickets?sla=overdue"
                  : "/escalations"
              }
              prefetch={false}
              onMouseEnter={() =>
                warmRoute(
                  profile.role === "student"
                    ? "/tickets?sla=overdue"
                    : "/escalations",
                )
              }
              title={
                counts.overdue > 0
                  ? `${counts.overdue} overdue tickets`
                  : "No overdue tickets"
              }
              aria-label="Overdue notifications"
              className="relative flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-muted transition-colors hover:border-line hover:bg-canvas hover:text-ink"
            >
              <Bell className="h-4 w-4" strokeWidth={1.75} />
              {counts.overdue > 0 && (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-accent" />
              )}
            </Link>

            <div className="hidden h-4 w-px bg-line sm:block" />

            <Link
              href="/profile"
              prefetch={false}
              onMouseEnter={() => warmRoute("/profile")}
              title={`${profile.full_name} · ${ROLE_LABELS[profile.role]}${
                departmentName ? ` · ${departmentName}` : ""
              }`}
              className="flex items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-canvas"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-[10.5px] font-semibold text-white">
                {initials(profile.full_name)}
              </span>
              <span className="hidden text-left leading-tight xl:block">
                <span className="block max-w-[110px] truncate text-[12px] font-medium text-ink">
                  {profile.full_name.split(" ")[0]}
                </span>
                <span className="block text-[10.5px] text-muted">
                  {ROLE_LABELS[profile.role]}
                </span>
              </span>
            </Link>

            <form action={signOut}>
              <button
                type="submit"
                className="rounded-md border border-line-strong bg-surface px-2.5 py-1 text-[12px] font-medium text-ink-soft transition-colors hover:bg-canvas hover:text-ink"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>

        {/* Admin Horizontal Sub-bar */}
        {profile.role === "admin" && isAdminRoute && (
          <div className="border-t border-line bg-canvas/70">
            <div className="mx-auto flex h-10 max-w-[1320px] items-center gap-5 px-4 sm:px-6 lg:px-8">
              <span className="text-[11px] font-medium uppercase tracking-wider text-faint">
                Administration
              </span>
              {ADMIN_LINKS.map((link) => {
                const active =
                  pathname === link.href ||
                  pathname.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    prefetch={false}
                    onMouseEnter={() => warmRoute(link.href)}
                    className={cn(
                      "inline-flex h-10 items-center border-b-2 text-[12.5px] transition-colors",
                      active
                        ? "border-accent font-medium text-ink"
                        : "border-transparent text-muted hover:text-ink",
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Mobile Horizontal Drawer */}
        {mobileOpen && (
          <div className="border-t border-line bg-surface px-4 py-3 md:hidden">
            <nav aria-label="Mobile navigation" className="space-y-1">
              {navItems.map((item) => {
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center justify-between rounded-md px-3 py-2 text-[13px]",
                      active
                        ? "bg-accent-soft font-medium text-accent"
                        : "text-ink-soft hover:bg-canvas",
                    )}
                  >
                    <span>{item.label}</span>
                    {typeof item.badge === "number" && (
                      <span className="rounded bg-[#f3f4f6] px-1.5 py-0.5 text-[11px] font-medium text-ink-soft num">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
              {profile.role === "admin" && (
                <div className="mt-2 border-t border-line pt-2">
                  <p className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-faint">
                    Administration
                  </p>
                  {ADMIN_LINKS.map((link) => {
                    const active =
                      pathname === link.href ||
                      pathname.startsWith(`${link.href}/`);
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        prefetch={false}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "block rounded-md px-3 py-2 text-[13px]",
                          active
                            ? "bg-accent-soft font-medium text-accent"
                            : "text-ink-soft hover:bg-canvas",
                        )}
                      >
                        {link.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </nav>
          </div>
        )}
      </header>

      <main className="px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[1320px] space-y-5">
          {children}
        </div>
      </main>
    </div>
  );
}
