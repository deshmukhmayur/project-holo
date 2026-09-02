import type { JSX } from "preact";
import { cx } from "./cx";

type CardProps = JSX.IntrinsicElements["div"] & { pad?: boolean };

export default function Card({ pad = true, class: cls, ...rest }: CardProps) {
  return (
    <div
      class={cx(
        "rounded-2xl border border-line bg-card shadow-soft",
        pad && "p-5",
        cls,
      )}
      {...rest}
    />
  );
}