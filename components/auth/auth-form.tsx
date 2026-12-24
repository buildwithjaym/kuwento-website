"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AtSign,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  UserPlus,
  UserRound,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import {
  signInAction,
  signUpAction,
  type AuthFormState,
} from "@/app/login/actions";
import { cn } from "@/lib/utils";

interface AuthFormProps {
  next: string;
  initialMessage?: string;
  initialMode?: "signin" | "signup";
}

export function AuthForm({ next, initialMessage, initialMode = "signin" }: AuthFormProps) {
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [signInState, signInFormAction, signInPending] = useActionState<
    AuthFormState | undefined,
    FormData
  >(signInAction, undefined);
  const [signUpState, signUpFormAction, signUpPending] = useActionState<
    AuthFormState | undefined,
    FormData
  >(signUpAction, undefined);

  const isSignUp = mode === "signup";
  const pending = isSignUp ? signUpPending : signInPending;
  const error = isSignUp ? signUpState?.error : signInState?.error;
  const message = isSignUp ? signUpState?.message : undefined;

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-4 py-10">
      {/* ambient background */}
      <div aria-hidden className="sunset-hills absolute inset-0 -z-10 opacity-70" />
      <div aria-hidden className="starfield absolute inset-0 -z-10 opacity-60" />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(70%_55%_at_50%_100%,rgba(255,198,41,0.22),transparent_70%)]"
      />

      <div className="w-full max-w-md">
        <div className="flex flex-col items-center">
          <Logo size="lg" tagline href="/" />
        </div>

        <div className="surface-card mt-8 rounded-3xl p-5 shadow-[0_30px_90px_-30px_rgba(0,0,0,0.95)] sm:p-7">
          {/* Tabs */}
          <div
            className="grid grid-cols-2 rounded-full border border-white/[0.07] bg-[#111113] p-1"
            role="tablist"
            aria-label="Account access"
          >
            {(
              [
                { value: "signin" as const, label: "Sign in" },
                { value: "signup" as const, label: "Create account" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={mode === tab.value}
                onClick={() => {
                  setMode(tab.value);
                  setShowPassword(false);
                }}
                className={cn(
                  "rounded-full px-4 py-2 text-[13px] font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                  mode === tab.value
                    ? "bg-gold text-ink shadow-[0_6px_18px_-8px_rgba(255,198,41,0.9)]"
                    : "text-ash hover:text-cream",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-5">
            <h1 className="font-display text-[24px] leading-tight font-medium text-cream">
              {isSignUp ? "Claim your username" : "Welcome back"}
            </h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ash">
              {isSignUp
                ? "Your username powers your public page (kuwento.vercel.app/username) and signs the kwentos you share. Your email stays private."
                : "Sign in to share a kwento, manage your profile, or moderate KWENTO."}
            </p>
          </div>

          {initialMessage ? (
            <p className="mt-4 rounded-2xl border border-gold/25 bg-gold/10 px-4 py-3 text-[13px] leading-relaxed text-gold">
              {initialMessage}
            </p>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="mt-4 rounded-2xl border border-red-400/25 bg-red-400/10 px-4 py-3 text-[13px] leading-relaxed text-red-200"
            >
              {error}
            </p>
          ) : null}

          {message ? (
            <p
              role="status"
              className="mt-4 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-[13px] leading-relaxed text-emerald-200"
            >
              {message}
            </p>
          ) : null}

          <form
            key={mode}
            action={isSignUp ? signUpFormAction : signInFormAction}
            className="mt-5 space-y-3.5"
          >
            <input type="hidden" name="next" value={next} />

            {isSignUp ? (
              <div>
                <label htmlFor="auth-username" className="sr-only">
                  Username
                </label>
                <div className="relative">
                  <AtSign
                    aria-hidden
                    className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ash"
                  />
                  <input
                    id="auth-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    minLength={3}
                    maxLength={24}
                    pattern="[a-zA-Z0-9_]{3,24}"
                    title="3–24 characters: lowercase letters, numbers, or underscores"
                    placeholder="username (e.g. buildwithjaym)"
                    className="h-12 w-full rounded-2xl border border-white/[0.08] bg-[#121214] pr-4 pl-11 text-[15px] text-cream placeholder:text-ash/55 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
                  />
                </div>
                <p className="mt-1.5 px-1 text-[11px] text-ash/80">
                  kuwento.vercel.app/<span className="text-gold/90">your_username</span> · 3–24
                  lowercase letters, numbers, underscores.
                </p>
              </div>
            ) : null}

            <div>
              <label htmlFor="auth-email" className="sr-only">
                Email
              </label>
              <div className="relative">
                <AtSign
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ash"
                />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="Email address"
                  className="h-12 w-full rounded-2xl border border-white/[0.08] bg-[#121214] pr-4 pl-11 text-[15px] text-cream placeholder:text-ash/55 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="sr-only">
                Password
              </label>
              <div className="relative">
                <Lock
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ash"
                />
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  required
                  minLength={isSignUp ? 8 : 1}
                  maxLength={72}
                  placeholder={isSignUp ? "Password (at least 8 characters)" : "Password"}
                  className="h-12 w-full rounded-2xl border border-white/[0.08] bg-[#121214] pr-12 pl-11 text-[15px] text-cream placeholder:text-ash/55 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-ash transition-colors hover:text-gold"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden className="size-4" />
                  ) : (
                    <Eye aria-hidden className="size-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={pending}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-6 text-[15px] font-bold text-ink shadow-[0_12px_32px_-10px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b1b1e] active:scale-[0.99] disabled:opacity-70"
            >
              {pending ? (
                <Loader2 aria-hidden className="size-4 animate-spin" />
              ) : isSignUp ? (
                <UserPlus aria-hidden className="size-4" />
              ) : (
                <LogIn aria-hidden className="size-4" />
              )}
              {pending
                ? isSignUp
                  ? "Creating account…"
                  : "Signing in…"
                : isSignUp
                  ? "Create account"
                  : "Sign in"}
            </button>
          </form>

          <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-ash/80">
            <UserRound aria-hidden className="mt-0.5 size-3.5 shrink-0 text-gold/80" />
            Reading and exploring stay anonymous — no account needed. You only need
            one to share a kwento or to moderate.
          </p>
        </div>

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="text-xs font-semibold text-cream/70 underline-offset-4 transition-colors hover:text-gold hover:underline"
          >
            Continue exploring anonymously
          </Link>
        </div>
      </div>
    </div>
  );
}
