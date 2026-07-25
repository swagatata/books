import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createMessage, getBorrowRequestById, listMessagesForRequest } from "@/lib/db/queries";

export const runtime = "nodejs";

async function requireParticipant(requestId: string) {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in required." as const, status: 401 as const, user: null };
  const request = getBorrowRequestById(requestId);
  if (!request) return { error: "Request not found." as const, status: 404 as const, user: null };
  if (request.requesterId !== user.id && request.ownerId !== user.id) {
    return { error: "Not part of this conversation." as const, status: 403 as const, user: null };
  }
  return { error: null, status: 200 as const, user };
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { error, status, user } = await requireParticipant(id);
  if (error || !user) return NextResponse.json({ error }, { status });

  const url = new URL(request.url);
  const after = url.searchParams.get("after") ?? undefined;
  const messages = listMessagesForRequest(id, after);
  return NextResponse.json({ messages });
}

const MAX_MESSAGE_LENGTH = 2000;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { error, status, user } = await requireParticipant(id);
  if (error || !user) return NextResponse.json({ error }, { status });

  const body = (await request.json().catch(() => null)) as { body?: string } | null;
  const text = body?.body?.trim();
  if (!text) return NextResponse.json({ error: "Message can't be empty." }, { status: 400 });
  if (text.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json({ error: "Message is too long." }, { status: 400 });
  }

  const message = createMessage({ requestId: id, senderId: user.id, body: text });
  return NextResponse.json({ message });
}
