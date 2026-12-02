"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/form-bits";
import { Field, FormMessage, Input } from "@/components/ui";
import type { ActionState } from "@/lib/types";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

export function ProfileForm({ action, fullName, city }: { action: Action; fullName: string; city: string }) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className="space-y-4">
      <FormMessage state={state} />
      <Field label="Full name" name="full_name">
        <Input id="full_name" name="full_name" defaultValue={fullName} maxLength={100} autoComplete="name" />
      </Field>
      <Field label="City" name="city" hint="(optional)">
        <Input id="city" name="city" defaultValue={city} maxLength={100} autoComplete="address-level2" />
      </Field>
      <SubmitButton>Save profile</SubmitButton>
    </form>
  );
}

export function PasswordForm({ action }: { action: Action }) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className="space-y-4">
      <FormMessage state={state} />
      <Field label="New password" name="password" hint="(min 8 characters)">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <Field label="Confirm password" name="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton>Change password</SubmitButton>
    </form>
  );
}
