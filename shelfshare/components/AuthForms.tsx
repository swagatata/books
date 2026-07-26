"use client";

import { useActionState, useState } from "react";
import { logInAction, signUpAction, type AuthActionState } from "@/lib/actions/auth";

const initialState: AuthActionState = {};

export function AuthForms({ next }: { next?: string }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [signInState, signInFormAction, signInPending] = useActionState(logInAction, initialState);
  const [signUpState, signUpFormAction, signUpPending] = useActionState(signUpAction, initialState);

  const state = mode === "signin" ? signInState : signUpState;

  return (
    <div className="w-full max-w-sm">
      <div className="mb-6 flex rounded-xl bg-shelf-100 p-1 dark:bg-ink-800">
        <button
          type="button"
          onClick={() => setMode("signin")}
          className={`flex-1 rounded-lg py-2.5 text-sm font-medium transition-colors ${
            mode === "signin"
              ? "bg-white text-shelf-800 shadow-sm dark:bg-ink-600 dark:text-shelf-50"
              : "text-ink-400"
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => setMode("signup")}
          className={`flex-1 rounded-lg py-2.5 text-sm font-medium transition-colors ${
            mode === "signup"
              ? "bg-white text-shelf-800 shadow-sm dark:bg-ink-600 dark:text-shelf-50"
              : "text-ink-400"
          }`}
        >
          Create account
        </button>
      </div>

      {mode === "signin" ? (
        <form action={signInFormAction} className="flex flex-col gap-3">
          <input type="hidden" name="next" value={next ?? ""} />
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <Field label="Password" name="password" type="password" autoComplete="current-password" required />
          {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
          <SubmitButton pending={signInPending} label="Sign in" pendingLabel="Signing in…" />
        </form>
      ) : (
        <form action={signUpFormAction} className="flex flex-col gap-3">
          <input type="hidden" name="next" value={next ?? ""} />
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            hint="At least 8 characters."
          />
          <Field
            label="Display name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Optional — we'll use your email name"
          />
          {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
          <SubmitButton pending={signUpPending} label="Create account" pendingLabel="Creating account…" />
          <p className="text-center text-xs text-ink-400">You&rsquo;ll start with 3 free credits.</p>
        </form>
      )}
    </div>
  );
}

function Field({
  label,
  name,
  type,
  autoComplete,
  required,
  minLength,
  hint,
  placeholder,
}: {
  label: string;
  name: string;
  type: string;
  autoComplete: string;
  required?: boolean;
  minLength?: number;
  hint?: string;
  placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium text-ink-600 dark:text-shelf-100">{label}</span>
      <input
        name={name}
        type={type}
        autoComplete={autoComplete}
        required={required}
        minLength={minLength}
        placeholder={placeholder}
        className="min-h-11 rounded-lg border border-shelf-200 bg-white px-3.5 py-2.5 text-base text-ink-900 outline-none placeholder:text-ink-300 focus:border-shelf-400 focus:ring-2 focus:ring-shelf-300 dark:border-ink-600 dark:bg-ink-800 dark:text-shelf-50 dark:placeholder:text-ink-500"
      />
      {hint && <span className="text-xs text-ink-400">{hint}</span>}
    </label>
  );
}

function SubmitButton({
  pending,
  label,
  pendingLabel,
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-1 min-h-11 rounded-lg bg-shelf-600 px-4 py-2.5 text-base font-semibold text-white transition-colors hover:bg-shelf-700 disabled:opacity-60"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
