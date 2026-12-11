"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, Lock, LogIn } from "lucide-react";
import {
  signInWithPasswordAction,
  type LoginActionState,
} from "@/app/login/actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: LoginActionState = { status: "idle" };

export function LoginForm({ disabled }: { disabled: boolean }) {
  const [state, formAction, isPending] = useActionState(
    signInWithPasswordAction,
    INITIAL_STATE
  );
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input
        type="text"
        name="username"
        autoComplete="username"
        value="gia-su-1-1"
        readOnly
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />

      <div className="flex flex-col gap-2">
        <Label htmlFor="login-password">Mật khẩu giáo viên</Label>
        <div className="relative">
          <Input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            disabled={disabled || isPending}
            placeholder="Nhập mật khẩu…"
            className="h-12 pr-12"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            disabled={disabled || isPending}
            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            aria-pressed={showPassword}
            className="absolute right-0.5 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
          >
            {showPassword ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <Button
        type="submit"
        size="lg"
        className="h-12 w-full cursor-pointer"
        disabled={disabled || isPending}
      >
        <LogIn data-icon="inline-start" aria-hidden="true" />
        {isPending ? "Đang đăng nhập…" : "Đăng nhập"}
      </Button>

      {state.status === "error" ? (
        <Alert variant="destructive">
          <Lock aria-hidden="true" />
          <AlertTitle>Không thể đăng nhập</AlertTitle>
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}
    </form>
  );
}
