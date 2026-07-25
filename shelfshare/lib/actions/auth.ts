"use server";

import { redirect } from "next/navigation";
import { AuthError, clearSessionCookie, logIn, setSessionCookie, signUp } from "@/lib/auth";

export interface AuthActionState {
  error?: string;
}

/** Only ever redirect to a same-app relative path — never an absolute/external URL. */
function safeNext(formData: FormData): string {
  const next = String(formData.get("next") ?? "");
  return next.startsWith("/") && !next.startsWith("//") ? next : "/library";
}

export async function signUpAction(
  _prevState: AuthActionState | undefined,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "");
  const name = String(formData.get("name") ?? "");
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData);

  let userId: string;
  try {
    const user = await signUp({ email, name, password });
    userId = user.id;
  } catch (err) {
    if (err instanceof AuthError) return { error: err.message };
    console.error("signUpAction failed", err);
    return { error: "Something went wrong creating your account. Try again." };
  }

  // redirect() throws internally — it must happen outside the try/catch
  // above, or our generic catch would swallow it as a failure.
  await setSessionCookie(userId);
  redirect(next);
}

export async function logInAction(
  _prevState: AuthActionState | undefined,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData);

  let userId: string;
  try {
    const user = await logIn({ email, password });
    userId = user.id;
  } catch (err) {
    if (err instanceof AuthError) return { error: err.message };
    console.error("logInAction failed", err);
    return { error: "Something went wrong signing you in. Try again." };
  }

  await setSessionCookie(userId);
  redirect(next);
}

export async function logOutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/");
}
