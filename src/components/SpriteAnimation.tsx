import "./SpriteAnimation.css";

export type SpriteAnimationVariant = "factory" | "financial";

export function SpriteAnimation({
  variant,
  className = "",
  staticFrame,
}: {
  variant: SpriteAnimationVariant;
  className?: string;
  staticFrame?: 0 | 1 | 2 | 3;
}) {
  return (
    <div
      aria-hidden="true"
      className={`sprite-animation sprite-${variant} ${staticFrame !== undefined ? `sprite-static-${staticFrame}` : ""} ${className}`}
    />
  );
}
