import { ImageResponse } from "next/og";
import { getLibraryByShareToken, getUserById, listLendableBooksForLibrary } from "@/lib/db/queries";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Shelfshare library preview";

export default async function OgImage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const library = getLibraryByShareToken(token);
  if (!library) {
    return new ImageResponse(
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#14161a", alignItems: "center", justifyContent: "center", color: "#f5f6f7", fontSize: 48 }}>
        Library not found
      </div>,
      { ...size },
    );
  }

  const owner = getUserById(library.userId);
  const books = listLendableBooksForLibrary(library.id);
  const ownerName = owner?.name ?? "Someone";
  const featured = books.slice(0, 5);

  const hueToColor = (hue: number) => `hsl(${hue}, 45%, 55%)`;

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        background: "linear-gradient(145deg, #2c1c0c 0%, #452c14 40%, #603f1c 100%)",
        padding: "60px",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", marginBottom: "40px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "64px",
            height: "64px",
            borderRadius: "50%",
            background: "#9c6a2e",
            color: "#fbf7f0",
            fontSize: "28px",
            fontWeight: 700,
          }}
        >
          {ownerName.charAt(0).toUpperCase()}
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginLeft: "20px" }}>
          <div style={{ fontSize: "42px", fontWeight: 700, color: "#fbf7f0" }}>
            {ownerName}&apos;s Library
          </div>
          <div style={{ fontSize: "22px", color: "#e4cfa8", marginTop: "4px" }}>
            {books.length} {books.length === 1 ? "book" : "books"} available to borrow
          </div>
        </div>
      </div>

      {/* Book spines */}
      <div style={{ display: "flex", flex: 1, alignItems: "flex-end", gap: "12px" }}>
        {featured.map((book, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
              alignItems: "center",
              width: "90px",
              height: `${280 - i * 20}px`,
              borderRadius: "6px 8px 8px 6px",
              background: hueToColor(book.coverHue ?? (i * 60 + 20)),
              padding: "16px 8px",
              boxShadow: "4px 4px 12px rgba(0,0,0,0.4)",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "13px",
                fontWeight: 600,
                color: "rgba(255,255,255,0.95)",
                textAlign: "center",
                lineHeight: "1.2",
                overflow: "hidden",
                maxHeight: "60px",
              }}
            >
              {book.title.length > 30 ? book.title.slice(0, 28) + "…" : book.title}
            </div>
          </div>
        ))}
        {books.length > 5 && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "90px",
              height: "180px",
              borderRadius: "6px",
              background: "rgba(251, 247, 240, 0.1)",
              border: "2px dashed rgba(251, 247, 240, 0.3)",
              color: "#e4cfa8",
              fontSize: "18px",
              fontWeight: 600,
            }}
          >
            +{books.length - 5} more
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "32px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ fontSize: "26px" }}>📚</div>
          <div style={{ fontSize: "24px", fontWeight: 700, color: "#cfa96b" }}>Shelfshare</div>
        </div>
        <div style={{ fontSize: "18px", color: "#e4cfa8" }}>
          Borrow real books from people near you
        </div>
      </div>
    </div>,
    { ...size },
  );
}
