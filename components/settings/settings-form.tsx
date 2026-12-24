"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ExternalLink, Loader2, Save, ShieldCheck } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { updateProfileAction } from "@/app/actions/profile";
import { normalizeUsername } from "@/lib/validation";

interface SettingsFormProps {
  initial: {
    username: string;
    displayName: string;
    bio: string;
    email: string;
    isAdmin: boolean;
  };
}

export function SettingsForm({ initial }: SettingsFormProps) {
  const router = useRouter();
  const [username, setUsername] = useState(initial.username);
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [bio, setBio] = useState(initial.bio);
  const [savedUsername, setSavedUsername] = useState(initial.username);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const normalized = normalizeUsername(username);
  const usernameChanged = normalized !== savedUsername;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    startTransition(async () => {
      const result = await updateProfileAction({ username, displayName, bio });
      if (result.ok) {
        setUsername(result.username);
        setSavedUsername(result.username);
        toast.success("Profile updated", {
          description: `Your public page is kuwento.vercel.app/${result.username}`,
        });
        router.refresh();
      } else {
        setError(result.error);
        toast.error(result.error);
      }
    });
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="surface-card animate-rise rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-medium text-cream">Your profile</h2>
            <p className="mt-1 text-xs leading-relaxed text-ash">
              Signed in as <span className="text-cream/85">{initial.email}</span>
            </p>
          </div>
          {initial.isAdmin ? (
            <Link
              href="/admin"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gold/10 px-3.5 py-2 text-xs font-bold text-gold ring-1 ring-gold/30 transition-colors hover:bg-gold/15"
            >
              <ShieldCheck aria-hidden className="size-3.5" />
              Admin
            </Link>
          ) : null}
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="settings-username" className="text-xs font-semibold tracking-wide text-cream/85 uppercase">
              Username
            </label>
            <div className="mt-1.5 flex h-12 items-center rounded-2xl border border-white/[0.08] bg-[#121214] px-4 transition-colors focus-within:border-gold/60 focus-within:ring-2 focus-within:ring-gold/25">
              <span className="shrink-0 text-sm text-ash/70">kuwento.vercel.app/</span>
              <input
                id="settings-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                autoCapitalize="none"
                spellCheck={false}
                required
                minLength={3}
                maxLength={24}
                pattern="[a-z0-9_]{3,24}"
                title="3–24 characters: lowercase letters, numbers, or underscores"
                className="min-w-0 flex-1 bg-transparent text-[15px] text-gold outline-none"
              />
            </div>
            <p className="mt-1.5 px-1 text-[11px] text-ash/75">
              3–24 lowercase letters, numbers, or underscores. Changing it updates your public
              link.
            </p>
          </div>

          <div>
            <label htmlFor="settings-display-name" className="text-xs font-semibold tracking-wide text-cream/85 uppercase">
              Display name <span className="font-normal text-ash/70 normal-case">(optional)</span>
            </label>
            <input
              id="settings-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={50}
              placeholder="What should people call you?"
              className="mt-1.5 h-12 w-full rounded-2xl border border-white/[0.08] bg-[#121214] px-4 text-[15px] text-cream placeholder:text-ash/55 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
            />
          </div>

          <div>
            <label htmlFor="settings-bio" className="text-xs font-semibold tracking-wide text-cream/85 uppercase">
              Short bio <span className="font-normal text-ash/70 normal-case">(optional)</span>
            </label>
            <textarea
              id="settings-bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={200}
              rows={3}
              placeholder="A line about you — keep it private-friendly."
              className="mt-1.5 w-full resize-none rounded-2xl border border-white/[0.08] bg-[#121214] p-4 text-[15px] leading-relaxed text-cream placeholder:text-ash/55 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
            />
            <p className="mt-1 px-1 text-right text-[11px] text-ash/70">{bio.length}/200</p>
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-2xl border border-red-400/25 bg-red-400/10 px-4 py-3 text-[13px] leading-relaxed text-red-200"
          >
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="submit"
            disabled={isPending}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-5 py-3 text-sm font-bold text-ink shadow-[0_10px_28px_-10px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99] disabled:opacity-70"
          >
            {isPending ? (
              <Loader2 aria-hidden className="size-4 animate-spin" />
            ) : (
              <Save aria-hidden className="size-4" />
            )}
            {isPending ? "Saving…" : "Save changes"}
          </button>
          <Link
            href={`/${savedUsername}`}
            className="flex items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
          >
            <ExternalLink aria-hidden className="size-4" />
            View public page
          </Link>
        </div>

        {usernameChanged && normalized.length >= 3 ? (
          <p className="mt-3 text-center text-[11px] text-ash/75">
            New public link after saving:{" "}
            <span className="text-gold/90">kuwento.vercel.app/{normalized}</span>
          </p>
        ) : null}
      </form>

      <div className="surface-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
        <div>
          <p className="text-sm font-semibold text-cream">Session</p>
          <p className="mt-0.5 text-xs text-ash">
            Sign out on this device. Your published kwentos stay on KWENTO.
          </p>
        </div>
        <SignOutButton />
      </div>
    </div>
  );
}
