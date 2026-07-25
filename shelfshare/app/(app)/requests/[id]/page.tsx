import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getBookById, getBorrowRequestById, getUserById, listMessagesForRequest } from "@/lib/db/queries";
import { BookCard } from "@/components/BookCover";
import { RequestStatusPanel } from "@/components/RequestStatusPanel";
import { ChatThread } from "@/components/ChatThread";

export const metadata = { title: "Conversation" };

export default async function RequestThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/?next=/requests/${id}`);

  const request = getBorrowRequestById(id);
  if (!request || (request.requesterId !== user.id && request.ownerId !== user.id)) notFound();

  const book = getBookById(request.bookId);
  const role = request.ownerId === user.id ? "owner" : "requester";
  const otherPartyId = role === "owner" ? request.requesterId : request.ownerId;
  const otherParty = getUserById(otherPartyId);
  const messages = listMessagesForRequest(id);

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3 px-4 py-3">
        {book && (
          <div className="w-10 shrink-0">
            <BookCard title={book.title} hue={book.coverHue} />
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-800 dark:text-shelf-50">{book?.title ?? "Book"}</p>
          <p className="text-xs text-ink-400">
            {role === "owner" ? "Borrower" : "Owner"}: {otherParty?.name ?? "Unknown"}
          </p>
        </div>
      </div>

      <RequestStatusPanel requestId={request.id} status={request.status} role={role} />

      <ChatThread requestId={request.id} currentUserId={user.id} initialMessages={messages} />
    </div>
  );
}
