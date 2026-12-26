import type { Metadata } from "next";
import Link from "next/link";
import { Info, LockKeyhole } from "lucide-react";
import { BackButton } from "@/components/layout/back-button";
import { SettingsForm } from "@/components/settings/settings-form";
import { getSessionProfile } from "@/lib/auth";
import { SITE_HOST } from "@/lib/brand";

export const instant = false;

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your LetItOut username, profile, and account.",
};

export default async function SettingsPage() {
  const session = await getSessionProfile();

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/more" />
        <h1 className="text-[15px] font-semibold text-cream">Settings</h1>
        <span className="size-10" aria-hidden />
      </div>

      <div className="mt-4">
        <h2 className="font-display text-[28px] leading-tight font-medium text-cream md:text-4xl">
          Your account
        </h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ash">
          Reading and exploring are anonymous. Sharing a story needs an account so
          every story has a storyteller.
        </p>
      </div>

      <div className="mt-5">
        {session?.profile ? (
          <SettingsForm
            initial={{
              username: session.profile.username,
              displayName: session.profile.display_name ?? "",
              bio: session.profile.bio ?? "",
              email: session.email ?? "",
              isAdmin: session.profile.is_admin,
            }}
          />
        ) : (
          <div className="surface-card animate-rise rounded-3xl p-6 text-center">
            <div className="mx-auto grid size-16 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
              <LockKeyhole aria-hidden className="size-7" />
            </div>
            <h3 className="mt-4 font-display text-xl font-medium text-cream">
              You&apos;re browsing anonymously
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ash">
              Create an account with email and password to share stories and claim
              your page at{" "}
              <span className="text-gold/90">{SITE_HOST}/your_username</span>.
            </p>
            <div className="mx-auto mt-5 flex max-w-xs flex-col gap-2.5">
              <Link
                href="/login?next=/more/settings"
                className="rounded-full bg-gold px-5 py-3 text-sm font-bold text-ink transition-all hover:brightness-105"
              >
                Sign in or create account
              </Link>
              <Link
                href="/share"
                className="rounded-full border border-white/12 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
              >
                Share a story
              </Link>
            </div>
          </div>
        )}
      </div>

      <div className="surface-card mt-5 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-gold">
            <Info aria-hidden className="size-4.5" />
          </span>
          <div className="min-w-0 flex-1 text-xs leading-relaxed text-ash">
            <p className="text-sm font-semibold text-cream">LetItOut · v1.0</p>
            <p className="mt-1">
              Every place has a story. Your story goes live right away, your exact
              location is never stored, and moderators can remove anything unsafe.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 font-semibold text-gold/85">
              <Link href="/more/privacy" className="hover:text-gold">
                Privacy Policy
              </Link>
              <Link href="/more/guidelines" className="hover:text-gold">
                Community Guidelines
              </Link>
              <Link href="/more/how-it-works" className="hover:text-gold">
                How LetItOut Works
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
