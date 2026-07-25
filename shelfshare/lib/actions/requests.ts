"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  acceptRequest,
  BorrowError,
  cancelRequest,
  declineRequest,
  markReturned,
  requestBorrow,
} from "@/lib/credits";

export interface RequestActionResult {
  error?: string;
}

/**
 * Bound with `.bind(null, bookId)` before being passed to `useActionState`,
 * so the client form only needs to supply the message field — see
 * BorrowRequestPanel. Mirrors the signUp/logIn action shape: validate in a
 * try/catch, then redirect() outside it (redirect() throws internally, so
 * catching it here would misreport a successful request as a failure).
 */
export async function requestBorrowAction(
  bookId: string,
  _prevState: RequestActionResult | undefined,
  formData: FormData,
): Promise<RequestActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in required." };
  const message = String(formData.get("message") ?? "");

  let requestId: string;
  try {
    const request = requestBorrow(user.id, bookId, message);
    requestId = request.id;
  } catch (err) {
    if (err instanceof BorrowError) return { error: err.message };
    console.error("requestBorrowAction failed", err);
    return { error: "Something went wrong. Try again." };
  }

  redirect(`/requests/${requestId}`);
}

async function runOwnerOrRequesterAction(
  requestId: string,
  fn: (userId: string, requestId: string) => unknown,
): Promise<RequestActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in required." };
  try {
    fn(user.id, requestId);
    return {};
  } catch (err) {
    if (err instanceof BorrowError) return { error: err.message };
    console.error("request action failed", err);
    return { error: "Something went wrong. Try again." };
  }
}

export async function acceptRequestAction(requestId: string) {
  return runOwnerOrRequesterAction(requestId, acceptRequest);
}

export async function declineRequestAction(requestId: string) {
  return runOwnerOrRequesterAction(requestId, declineRequest);
}

export async function cancelRequestAction(requestId: string) {
  return runOwnerOrRequesterAction(requestId, cancelRequest);
}

export async function markReturnedAction(requestId: string) {
  return runOwnerOrRequesterAction(requestId, markReturned);
}
