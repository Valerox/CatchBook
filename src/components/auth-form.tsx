"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";
import type { FieldErrors } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";

/*
 * The switch between logging in and signing up lives in `AuthShell`'s segmented
 * control, so this component only renders the fields themselves.
 */
interface AuthFormProps {
  mode: "login" | "register";
  locale: Locale;
  dict: Dictionary;
  /** Where to go after a successful sign-in. */
  redirectTo: string;
}

export function AuthForm({ mode, locale, dict, redirectTo }: AuthFormProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setFormError(null);
    setFieldErrors({});

    const form = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {
      email: form.get("email"),
      password: form.get("password"),
      locale,
    };
    if (mode === "register") {
      payload.displayName = form.get("displayName");
    }

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        // `refresh` re-renders the server components so the header immediately
        // shows the signed-in state.
        router.push(redirectTo);
        router.refresh();
        return;
      }

      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: FieldErrors;
      };
      if (body.fieldErrors) setFieldErrors(body.fieldErrors);
      if (body.error) setFormError(body.error);
      else if (!body.fieldErrors) setFormError("genericError");
    } catch {
      setFormError("genericError");
    } finally {
      setPending(false);
    }
  }

  /** Resolves an error code from the API against the active dictionary. */
  function message(codeOrUndefined: string | undefined): string | null {
    if (!codeOrUndefined) return null;
    const validation = dict.validation as Record<string, string | undefined>;
    const auth = dict.auth as Record<string, string | undefined>;
    const errors = dict.errors as Record<string, string | undefined>;
    return (
      validation[codeOrUndefined] ??
      auth[codeOrUndefined] ??
      errors[codeOrUndefined] ??
      dict.common.genericError
    );
  }

  const emailError = message(fieldErrors.email?.[0]);
  const passwordError = message(fieldErrors.password?.[0]);
  const displayNameError = message(fieldErrors.displayName?.[0]);

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-[#f0c9c6] bg-[#fdf2f1] px-4 py-3 text-[0.875rem] font-medium text-[#8f1e18]"
        >
          {message(formError)}
        </div>
      )}

      {mode === "register" && (
        <div>
          <label htmlFor="displayName" className="cb-label">
            {dict.auth.displayName}
          </label>
          <input
            id="displayName"
            name="displayName"
            type="text"
            required
            autoComplete="nickname"
            minLength={3}
            maxLength={32}
            aria-invalid={displayNameError ? "true" : undefined}
            aria-describedby="displayName-hint"
            className="cb-field"
          />
          <FieldError message={displayNameError} />
          <p id="displayName-hint" className="cb-hint">
            {dict.auth.displayNameHint}
          </p>
        </div>
      )}

      <div>
        <label htmlFor="email" className="cb-label">
          {dict.auth.email}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="max@beispiel.de"
          aria-invalid={emailError ? "true" : undefined}
          aria-describedby="email-hint"
          className="cb-field"
        />
        <FieldError message={emailError} />
        <p id="email-hint" className="cb-hint">
          {dict.auth.emailHint}
        </p>
      </div>

      <div>
        <label htmlFor="password" className="cb-label">
          {dict.auth.password}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete={mode === "register" ? "new-password" : "current-password"}
          placeholder={mode === "register" ? dict.auth.passwordHint : undefined}
          minLength={mode === "register" ? 10 : undefined}
          aria-invalid={passwordError ? "true" : undefined}
          aria-describedby={mode === "register" ? "password-hint" : undefined}
          className="cb-field"
        />
        <FieldError message={passwordError} />
        {mode === "register" && (
          <p id="password-hint" className="cb-hint">
            {dict.auth.passwordHint}
          </p>
        )}
      </div>

      <Button type="submit" disabled={pending} size="lg" className="w-full">
        {pending
          ? dict.common.saving
          : mode === "login"
            ? dict.auth.submitLogin
            : dict.auth.submitRegister}
      </Button>
    </form>
  );
}
