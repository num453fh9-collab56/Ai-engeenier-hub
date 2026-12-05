"use client";

import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { DropdownMenu } from "radix-ui";

export function ThemeSwitcher({ className }: { className: string }) {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <DropdownMenu.Item
      className={className}
      onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Sun className="hidden size-4 dark:block" aria-hidden="true" />
      <Moon className="size-4 dark:hidden" aria-hidden="true" />
      Toggle theme
    </DropdownMenu.Item>
  );
}
