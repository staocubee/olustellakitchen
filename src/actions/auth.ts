"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";

export type LoginState = { error?: string; email?: string };

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const callbackUrl = String(formData.get("callbackUrl") ?? "");
  // Only ever redirect back into the admin area — never to an outside URL.
  const redirectTo = callbackUrl.startsWith("/admin") ? callbackUrl : "/admin";
  try {
    await signIn("credentials", { email, password: formData.get("password"), redirectTo });
    return {};
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        email, // hand the email back so the field isn't wiped after a typo in the password
        error:
          error.type === "CredentialsSignin"
            ? "That email or password is not correct."
            : "We couldn't sign you in. Please try again.",
      };
    }
    throw error; // the successful redirect is thrown — let it through
  }
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}
