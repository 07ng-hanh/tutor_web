"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  function handleToggle() {
    const root = document.documentElement;
    const nextIsDark = !root.classList.contains("dark");
    root.classList.toggle("dark", nextIsDark);
    try {
      window.localStorage.setItem("tutor-theme", nextIsDark ? "dark" : "light");
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={handleToggle}
      aria-label="Chuyển chế độ sáng hoặc tối (Dark mode)"
      title="Đổi giao diện Sáng / Tối"
      className="size-9 cursor-pointer"
    >
      <Sun className="hidden size-4 dark:block" aria-hidden="true" />
      <Moon className="block size-4 dark:hidden" aria-hidden="true" />
    </Button>
  );
}
