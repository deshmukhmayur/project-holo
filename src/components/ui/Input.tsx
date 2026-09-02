import type { JSX } from "preact";
import { cx } from "./cx";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-butter";

export default function Input({ class: cls, ...rest }: JSX.IntrinsicElements["input"]) {
  return (
    <input
      class={cx(
        "rounded-lg border border-line-strong bg-card px-3 py-2 text-sm text-ink",
        "placeholder:text-ink-soft/60",
        FOCUS,
        cls,
      )}
      {...rest}
    />
  );
}