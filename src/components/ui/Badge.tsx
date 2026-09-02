import type { JSX } from "preact";
import { cx } from "./cx";

type BadgeProps = JSX.IntrinsicElements["span"] & {
  tone?: "moss" | "brick" | "butter" | "neutral";
};

const TONES: Record<string, string> = {
  moss: "bg-moss-soft text-moss",
  brick: "bg-brick-soft text-brick",
  butter: "bg-butter-soft text-ink",
  neutral: "bg-paper text-ink-soft border border-line",
};

export default function Badge({ tone = "neutral", class: cls, ...rest }: BadgeProps) {
  return (
    <span
      class={cx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold font-mono",
        TONES[tone],
        cls,
      )}
      {...rest}
    />
  );
}