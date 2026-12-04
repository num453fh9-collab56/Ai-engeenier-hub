"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, FlaskConical, Menu } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { LogoMark } from "@/components/logo";
import { SearchCommand } from "@/components/search-command";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Button } from "@/components/ui/button";
import { MubeenNotifications } from "@/components/mubeen-notifications";
import type { TrackInfo } from "@/lib/tracks";

const resources = [
  { href: "/roadmap", label: "Learning roadmap" },
  { href: "/catalog", label: "Course catalog" },
  { href: "/progress", label: "My progress" },
  { href: "/career", label: "Career guide" },
  { href: "/playground", label: "Playground" },
  { href: "/directory", label: "AI tools directory" },
  { href: "/benchmarks", label: "Benchmarks" },
  { href: "/tools/decision-matrix", label: "Decision tools" },
  { href: "/glossary", label: "Glossary" },
];

export function Header({ tracks }: { tracks: TrackInfo[] }) {
  const pathname = usePathname();
  const inLab = pathname === "/";
  const inLearn = pathname === "/learn" || pathname?.startsWith("/docs/");

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-1 px-3 sm:gap-3 sm:px-8">
        <Link
          href="/"
          aria-label="AI Engineering Hub home"
          className="hidden min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary min-[360px]:inline-flex"
        >
          <LogoMark size={24} />
          <span className="hidden md:inline">AI Engineering <span className="text-primary">Hub</span></span>
        </Link>

        <nav aria-label="Primary" className="flex shrink-0 items-center sm:gap-1">
          <Button variant={inLab ? "secondary" : "ghost"} className="min-h-11 min-w-11 px-2 sm:px-3" asChild>
            <Link href="/" aria-label="Agent Test Lab" aria-current={inLab ? "page" : undefined}>
              <FlaskConical className="hidden sm:block" aria-hidden="true" />
              <span className="sm:hidden">Lab</span>
              <span className="hidden sm:inline">Agent Test Lab</span>
            </Link>
          </Button>
          <Button variant={inLearn ? "secondary" : "ghost"} className="min-h-11 min-w-11 px-2 sm:px-3" asChild>
            <Link href="/learn" aria-current={inLearn ? pathname === "/learn" ? "page" : "location" : undefined}>
              <BookOpen className="hidden sm:block" aria-hidden="true" /> Learn
            </Link>
          </Button>
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger asChild>
              <Button variant="ghost" className="min-h-11 min-w-11 px-2 sm:px-3" aria-label="Resources">
                <Menu aria-hidden="true" />
                <span className="hidden lg:inline">Resources</span>
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="start"
                sideOffset={8}
                collisionPadding={12}
                className="z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] w-56 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
              >
                {resources.map(({ href, label }) => (
                  <DropdownMenu.Item key={href} asChild>
                    <Link
                      href={href}
                      aria-current={pathname === href ? "page" : undefined}
                      className="flex min-h-11 items-center rounded-md px-3 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground aria-[current=page]:font-semibold"
                    >
                      {label}
                    </Link>
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </nav>

        <div className="ml-auto flex shrink-0 items-center sm:gap-1">
          <SearchCommand />
          <ThemeSwitcher />
          <MubeenNotifications tracks={tracks} />
        </div>
      </div>
    </header>
  );
}
