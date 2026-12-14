import Link from "next/link";
import {
  AlertCircle,
  BookOpenCheck,
  CalendarDays,
  ClipboardEdit,
  FolderKanban,
  Home,
  Languages,
  LogOut,
  Users,
} from "lucide-react";
import { signOutAction } from "@/app/login/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

interface AppShellProps {
  ownerEmail: string;
  activeNav:
    | "dashboard"
    | "quick-log"
    | "students"
    | "vocab"
    | "errors"
    | "schedule"
    | "exams";
  primaryStudentId?: string;
  children: React.ReactNode;
}

export function AppShell({
  ownerEmail,
  activeNav,
  primaryStudentId,
  children,
}: AppShellProps) {
  const studentHref = "/students";
  const vocabHref = primaryStudentId
    ? `/students/${primaryStudentId}?tab=vocab`
    : "/students";
  const errorsHref = primaryStudentId
    ? `/students/${primaryStudentId}?tab=errors`
    : "/students";

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2 font-semibold text-foreground transition-colors hover:text-primary"
            >
              <BookOpenCheck className="size-5 text-primary" aria-hidden="true" />
              <span className="text-sm sm:text-base">Gia sư 1-1</span>
            </Link>

            <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 md:flex">
              <Link
                href="/"
                className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors ${
                  activeNav === "dashboard"
                    ? "bg-accent text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Home className="size-4" aria-hidden="true" />
                Trang chủ
              </Link>
              <Link
                href="/quick-log"
                className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors ${
                  activeNav === "quick-log"
                    ? "bg-accent text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <ClipboardEdit className="size-4" aria-hidden="true" />
                Ghi chú
              </Link>
              <Link
                href={studentHref}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors ${
                  activeNav === "students"
                    ? "bg-accent text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Users className="size-4" aria-hidden="true" />
                Học sinh
              </Link>
              <Link
                href={vocabHref}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors ${
                  activeNav === "vocab"
                    ? "bg-accent text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Languages className="size-4" aria-hidden="true" />
                Từ vựng
              </Link>
              <Link
                href={errorsHref}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors ${
                  activeNav === "errors"
                    ? "bg-accent text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <AlertCircle className="size-4" aria-hidden="true" />
                Lỗi lặp
              </Link>
              <Link
                href="/schedule"
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors ${
                  activeNav === "schedule"
                    ? "bg-accent text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <CalendarDays className="size-4" aria-hidden="true" />
                Lịch học
              </Link>
              <Link
                href="/exams"
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors ${
                  activeNav === "exams"
                    ? "bg-accent text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <FolderKanban className="size-4" aria-hidden="true" />
                Kho đề
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <span
              className="hidden max-w-40 truncate text-xs text-muted-foreground xl:inline"
              title={ownerEmail}
            >
              {ownerEmail}
            </span>
            <form action={signOutAction}>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                className="min-h-9 cursor-pointer"
              >
                <LogOut data-icon="inline-start" aria-hidden="true" />
                <span className="hidden sm:inline">Đăng xuất</span>
                <span className="sm:hidden">Thoát</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 md:py-7 md:pb-10"
      >
        {children}
      </main>

      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur-xs md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="grid grid-cols-5">
          <Link
            href="/"
            className={`flex min-h-13 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
              activeNav === "dashboard"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Home className="size-5" aria-hidden="true" />
            <span>Trang chủ</span>
          </Link>
          <Link
            href="/schedule"
            className={`flex min-h-13 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
              activeNav === "schedule"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <CalendarDays className="size-5" aria-hidden="true" />
            <span>Lịch</span>
          </Link>
          <Link
            href="/quick-log"
            className={`flex min-h-13 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
              activeNav === "quick-log"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ClipboardEdit className="size-5" aria-hidden="true" />
            <span>Ghi chú</span>
          </Link>
          <Link
            href="/exams"
            className={`flex min-h-13 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
              activeNav === "exams"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FolderKanban className="size-5" aria-hidden="true" />
            <span>Kho đề</span>
          </Link>
          <Link
            href={studentHref}
            className={`flex min-h-13 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
              activeNav === "students"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users className="size-5" aria-hidden="true" />
            <span>Học sinh</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
