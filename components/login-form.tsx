"use client";

import { startTransition, useActionState, useState } from "react";
import { InlineError } from "@/components/manual-form";
import { login, type ActionState } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: ActionState = { error: null };

export function LoginForm() {
  const [state, dispatch, pending] = useActionState(login, initial);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const next: Record<string, string> = {};
        if (!username.trim()) next.username = "Enter your username.";
        if (password.length < 8) next.password = "Password must be at least 8 characters.";
        if (Object.keys(next).length > 0) {
          setErrors(next);
          return;
        }
        setErrors({});
        const formData = new FormData();
        formData.set("username", username);
        formData.set("password", password);
        startTransition(() => {
          dispatch(formData);
        });
      }}
    >
      {state.error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      ) : null}
      <div className="grid gap-2">
        <Label htmlFor="username">Username</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          className="h-11"
        />
        <InlineError message={errors.username} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="h-11"
        />
        <InlineError message={errors.password} />
      </div>
      <Button type="submit" className="h-11" disabled={pending} loading={pending} loadingText="Signing in...">
        Sign in
      </Button>
    </form>
  );
}
