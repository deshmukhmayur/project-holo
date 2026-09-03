import type { JSX } from "preact";
import { cx } from "./cx";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-butter";

export default function Select({ class: cls, ...rest }: JSX.IntrinsicElements["select"]) {
  return (
    <select
      class={cx(
        "rounded-lg border border-line-strong bg-card px-3 py-2 text-sm text-ink",
        FOCUS,
        cls,
      )}
      {...rest}
    />
  );
}
