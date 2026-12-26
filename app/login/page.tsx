import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const instant = false;

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to LetItOut with your email and password.",
  robots: { index: false, follow: false },
};

interface LoginPageProps {
  searchParams: Promise<{
    next?: string;
    denied?: string;
    message?: string;
    mode?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next =
    typeof params.next === "string" && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/more";

  const initialMessage =
    params.denied === "1"
      ? "That area is for LetItOut moderators. Sign in with a moderator account to continue."
      : next === "/share"
        ? "Sharing a story needs an account. Create one below or sign in to continue — your username is shown, never your email."
        : undefined;

  return (
    <AuthForm
      next={next}
      initialMessage={initialMessage}
      initialMode={params.mode === "signup" ? "signup" : "signin"}
    />
  );
}
