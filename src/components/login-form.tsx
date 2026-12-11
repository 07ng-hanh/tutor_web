"use client";

import { useActionState } from "react";
import { MailCheck, Lock, Send } from "lucide-react";
import {
  sendMagicLinkAction,
  type MagicLinkState,
} from "@/app/login/actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: MagicLinkState = { status: "idle" };

export function LoginForm({ disabled }: { disabled: boolean }) {
  const [state, formAction, isPending] = useActionState(
    sendMagicLinkAction,
    INITIAL_STATE
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="login-email">Email gia sư (OWNER_EMAIL)</Label>
        <Input
          id="login-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          required
          disabled={disabled || isPending}
          placeholder="tutor@example.com…"
          className="h-11"
        />
      </div>

      <Button
        type="submit"
        size="lg"
        className="h-11 w-full cursor-pointer"
        disabled={disabled || isPending}
      >
        <Send data-icon="inline-start" aria-hidden="true" />
        {isPending ? "Đang gửi liên kết…" : "Gửi liên kết đăng nhập"}
      </Button>

      {state.status === "sent" ? (
        <Alert>
          <MailCheck aria-hidden="true" />
          <AlertTitle>Kiểm tra email</AlertTitle>
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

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
