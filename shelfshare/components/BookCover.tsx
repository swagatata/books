import { useState } from "react";

const STATUS_LABEL: Record<string, string> = {
  lendable: "Lendable",
  lent_out: "Lent out",
  private: "",
};

/** Estimates a spine width in pixels from title length, like a real book. */
export function spineWidthFor(title: string): number {
  const clamped = Math.max(6, Math.min(title.length, 46));
  return Math.round(30 + clamped * 1.6); // ~35px thin book, ~110px thick tome
}

export function BookSpine({
  title,
  author,
  hue,
  coverUrl,
  status,
  onClick,
}: {
  title: string;
  author?: string | null;
  hue: number;
  coverUrl?: string | null;
  status?: "private" | "lendable" | "lent_out";
  onClick?: () => void;
}) {
  const width = spineWidthFor(title);
  // Real cover art doesn't read well rotated onto a spine's edge, so a known
  // cover still gets a plain, unrotated thumbnail rather than the vertical
  // title treatment used for the procedural gradient fallback.
  const [broken, setBroken] = useState(false);
  const showCover = Boolean(coverUrl) && !broken;
  return (
    <button
      type="button"
      onClick={onClick}
      title={author ? `${title} — ${author}` : title}
      className="group relative flex h-48 shrink-0 flex-col items-center justify-between overflow-hidden rounded-t-sm rounded-b-[3px] border-x border-b border-black/15 pb-2 pt-3 shadow-[2px_0_4px_rgba(0,0,0,0.15)] transition-transform duration-150 ease-out hover:-translate-y-2 hover:shadow-[3px_2px_8px_rgba(0,0,0,0.25)] focus-visible:-translate-y-2 focus-visible:outline-none"
      style={{
        width,
        background: `linear-gradient(180deg, hsl(${hue} 45% 40%), hsl(${hue} 42% 30%))`,
      }}
    >
      {showCover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl!}
          alt=""
          onError={() => setBroken(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      {status === "lendable" && (
        <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-1 ring-black/20" />
      )}
      {status === "lent_out" && (
        <span className="absolute right-0.5 top-0.5 rounded-full bg-amber-400 px-1 text-[8px] font-bold text-amber-950 ring-1 ring-black/20">
          OUT
        </span>
      )}
      {!showCover && (
        <span
          className="line-clamp-[8] w-full px-0.5 text-center text-[11px] font-semibold leading-tight text-white/95 [text-orientation:mixed] [writing-mode:vertical-rl]"
          style={{ textShadow: "0 1px 2px rgba(0,0,0,0.4)" }}
        >
          {title}
        </span>
      )}
    </button>
  );
}

export function BookCard({
  title,
  author,
  hue,
  coverUrl,
  status,
  onClick,
}: {
  title: string;
  author?: string | null;
  hue: number;
  coverUrl?: string | null;
  status?: "private" | "lendable" | "lent_out";
  onClick?: () => void;
}) {
  const [broken, setBroken] = useState(false);
  const showCover = Boolean(coverUrl) && !broken;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex aspect-[2/3] flex-col justify-between overflow-hidden rounded-lg p-3 text-left shadow-md ring-1 ring-black/10 transition-transform duration-150 ease-out hover:-translate-y-1 hover:shadow-lg focus-visible:-translate-y-1 focus-visible:outline-none"
      style={{
        background: `linear-gradient(155deg, hsl(${hue} 48% 42%), hsl(${hue} 40% 26%))`,
      }}
    >
      {showCover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl!}
          alt=""
          onError={() => setBroken(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      {status && status !== "private" && (
        <span
          className={`relative self-start rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
            status === "lendable" ? "bg-emerald-400 text-emerald-950" : "bg-amber-400 text-amber-950"
          }`}
        >
          {STATUS_LABEL[status]}
        </span>
      )}
      {!showCover && (
        <div>
          <p
            className="line-clamp-4 font-serif text-sm font-semibold leading-snug text-white"
            style={{ textShadow: "0 1px 3px rgba(0,0,0,0.45)" }}
          >
            {title}
          </p>
          {author && (
            <p className="mt-1 line-clamp-1 text-xs text-white/75" style={{ textShadow: "0 1px 2px rgba(0,0,0,0.4)" }}>
              {author}
            </p>
          )}
        </div>
      )}
      {showCover && (
        <div className="relative mt-auto bg-gradient-to-t from-black/70 to-transparent px-1 pb-0.5 pt-4">
          <p className="line-clamp-2 font-serif text-xs font-semibold leading-snug text-white">{title}</p>
        </div>
      )}
    </button>
  );
}
