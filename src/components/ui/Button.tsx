import type { JSX } from "preact";
import { cx } from "./cx";

type ButtonProps = JSX.IntrinsicElements["button"] & {
  variant?: "primary" | "secondary" | "destructive";
};

const VARIANTS: Record<string, string> = {
  primary:
    "bg-ink text-paper hover:bg-ink/85 shadow-soft",
  secondary:
    "bg-card text-ink border border-line-strong hover:bg-butter-soft/60",
  destructive:
    "bg-brick-soft text-brick border border-brick/30 hover:bg-brick hover:text-card",
};

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-butter";

export default function Button({ variant = "secondary", class: cls, ...rest }: ButtonProps) {
  return (
    <button
      class={cx(
        "rounded-full px-4 py-2 text-sm font-medium transition-colors",
        "disabled:opacity-50 disabled:pointer-events-none",
        FOCUS,
        VARIANTS[variant],
        cls,
      )}
      {...rest}
    />
  );
}