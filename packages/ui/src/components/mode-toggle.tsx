"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export function ModeToggle() {
  const { theme, setTheme } = useTheme();

  function toggleTheme() {
    setTheme(theme === "dark" ? "light" : "dark");
  }

  return (
    <button
      onClick={toggleTheme}
      className="flex items-center justify-center size-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
    >
      <Sun className="size-4 scale-100 dark:scale-0 transition-all absolute" />
      <Moon className="size-4 scale-0 dark:scale-100 transition-all" />
      <span className="sr-only">Toggle theme</span>
    </button>
  );
}
