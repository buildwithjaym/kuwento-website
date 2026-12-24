"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  firstZodError,
  signInSchema,
  signUpSchema,
} from "@/lib/validation";

export interface AuthFormState {
  error?: string;
  message?: string;
}

function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  if (next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login")) {
    return next;
  }
  return "/more";
}

export async function signInAction(
  _prev: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: firstZodError(parsed.error) };

  const supabase = await createClient();
  if (!supabase) {
    return {
      error: "Sign in is unavailable until Supabase is configured in .env.local.",
    };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes("invalid login")) {
      return { error: "Incorrect email or password." };
    }
    if (message.includes("email not confirmed")) {
      return {
        error:
          "Please confirm your email first. Check your inbox for the confirmation link.",
      };
    }
    return { error: "We couldn't sign you in right now. Please try again." };
  }

  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

export async function signUpAction(
  _prev: AuthFormState | undefined,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse({
    username: formData.get("username"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: firstZodError(parsed.error) };

  const supabase = await createClient();
  if (!supabase) {
    return {
      error: "Sign up is unavailable until Supabase is configured in .env.local.",
    };
  }

  // Friendly early check; the DB unique constraint + trigger remain the source of truth.
  const { data: existing } = await supabase
    .from("public_profiles")
    .select("id")
    .eq("username", parsed.data.username)
    .maybeSingle();
  if (existing) return { error: "That username is already taken. Try another one." };

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { username: parsed.data.username },
    },
  });

  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes("already registered") || message.includes("already been registered")) {
      return { error: "An account with this email already exists. Try signing in." };
    }
    if (message.includes("database error") || message.includes("duplicate")) {
      return { error: "That username is already taken. Try another one." };
    }
    return { error: "We couldn't create your account right now. Please try again." };
  }

  if (!data.session) {
    return {
      message:
        "Account created! Check your email for the confirmation link, then sign in.",
    };
  }

  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/");
}
