"use client";

import { startTransition, useActionState, useState } from "react";
import { InlineError } from "@/components/manual-form";
import { changePassword } from "@/lib/user-actions";
import type { ActionState } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: ActionState = { error: null };

export function PasswordForm() {
  const [state, dispatch, pending] = useActionState(changePassword, initial);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  return (
    <form
      className="grid max-w-md gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const next: Record<string, string> = {};
        if (!currentPassword) next.currentPassword = "Enter your current password.";
        if (newPassword.length < 8) next.newPassword = "Password must be at least 8 characters.";
        if (newPassword !== confirmPassword) next.confirmPassword = "The new passwords do not match.";
        if (Object.keys(next).length > 0) {
          setErrors(next);
          return;
        }
        setErrors({});
        const formData = new FormData();
        formData.set("currentPassword", currentPassword);
        formData.set("newPassword", newPassword);
        formData.set("confirmPassword", confirmPassword);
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
        <Label htmlFor="currentPassword">Current password</Label>
        <Input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          className="h-11"
        />
        <InlineError message={errors.currentPassword} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="newPassword">New password</Label>
        <Input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          className="h-11"
        />
        <p className="text-xs text-muted-foreground">At least 8 characters.</p>
        <InlineError message={errors.newPassword} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="confirmPassword">Confirm new password</Label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          className="h-11"
        />
        <InlineError message={errors.confirmPassword} />
      </div>
      <Button type="submit" disabled={pending} loading={pending} loadingText="Saving...">
        Change password
      </Button>
    </form>
  );
}
