import "./ContextIllustration.css";

export type ContextIllustrationVariant =
  | "company"
  | "shares"
  | "leadership"
  | "loan"
  | "growth"
  | "loss"
  | "revision"
  | "missing";

export function ContextIllustration({
  variant,
  caption,
  compact = false,
}: {
  variant: ContextIllustrationVariant;
  caption: string;
  compact?: boolean;
}) {
  return (
    <figure className={`context-illustration ${compact ? "is-compact" : ""}`}>
      <svg viewBox="0 0 120 90" aria-hidden="true">
        {variant === "company" && (
          <>
            <path d="M22 75V28h68v47" className="fill-soft" />
            <path d="M18 28h76L56 10 18 28Z" className="fill-gold" />
            <path d="M34 42h12v12H34zm22 0h12v12H56zm22 0h12v12H78zM35 75V61h15v14" className="fill-navy" />
          </>
        )}
        {variant === "shares" && (
          <>
            <circle cx="43" cy="45" r="24" className="fill-soft" />
            <circle cx="77" cy="45" r="24" className="fill-gold" />
            <path d="M43 32v26M32 45h22" className="stroke-navy" />
            <path d="M77 32v26M66 45h22" className="stroke-navy" />
          </>
        )}
        {variant === "leadership" && (
          <>
            <circle cx="38" cy="32" r="12" className="fill-gold" />
            <circle cx="82" cy="32" r="12" className="fill-soft" />
            <path d="M17 75c2-18 12-26 21-26s19 8 21 26M61 75c2-18 12-26 21-26s19 8 21 26" className="fill-soft" />
            <path d="M36 68h48" className="stroke-gold" />
          </>
        )}
        {variant === "loan" && (
          <>
            <rect x="20" y="24" width="80" height="48" rx="5" className="fill-soft" />
            <path d="M35 55l17-17 13 10 20-22" className="stroke-gold" />
            <path d="M72 26h13v13" className="stroke-gold" />
            <circle cx="36" cy="62" r="7" className="fill-gold" />
          </>
        )}
        {variant === "growth" && (
          <>
            <path d="M18 72h84M18 72V22" className="stroke-muted" />
            <path d="M28 64l20-17 14 8 27-34" className="stroke-gold" />
            <path d="M78 21h11v11" className="stroke-gold" />
            <rect x="28" y="58" width="10" height="14" className="fill-gold" />
            <rect x="48" y="43" width="10" height="29" className="fill-soft" />
            <rect x="68" y="50" width="10" height="22" className="fill-gold" />
          </>
        )}
        {variant === "loss" && (
          <>
            <path d="M18 72h84M18 72V22" className="stroke-muted" />
            <path d="M28 29l20 15 14-8 27 31" className="stroke-gold" />
            <path d="M78 67h11v11" className="stroke-gold" />
            <circle cx="88" cy="26" r="13" className="fill-soft" />
            <path d="M82 26h12" className="stroke-navy" />
          </>
        )}
        {variant === "revision" && (
          <>
            <path d="M28 10h48l16 16v54H28z" className="fill-soft" />
            <path d="M76 10v18h16" className="fill-gold" />
            <path d="M39 42h38M39 53h38M39 64h24" className="stroke-navy" />
            <path d="M80 69l12-12 7 7-12 12-9 2z" className="fill-gold" />
          </>
        )}
        {variant === "missing" && (
          <>
            <path d="M26 12h50l16 16v50H26z" className="fill-soft" />
            <path d="M76 12v18h16" className="fill-gold" />
            <circle cx="59" cy="51" r="19" className="fill-navy" />
            <path d="M52 44c1-7 6-10 12-7 5 2 6 9 1 12-3 2-6 4-6 9M59 64v2" className="stroke-gold" />
          </>
        )}
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
