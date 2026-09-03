import type { JSX } from "preact";
import { cx } from "./cx";
import Card from "./Card";

type FigureProps = {
  label: string;
  eyebrowClass?: string;
  aside?: JSX.Element;
  children: JSX.Element | string;
};

export default function Figure({ label, eyebrowClass, aside, children }: FigureProps) {
  return (
    <Card class="p-6 md:p-7">
      <div
        class={cx(
          "text-xs font-mono uppercase tracking-[0.18em] text-ink-soft",
          eyebrowClass,
        )}
      >
        {label}
      </div>
      <div class="mt-2 flex items-end justify-between gap-4 flex-wrap">
        <div class="font-display font-semibold tracking-tight text-3xl md:text-4xl leading-none tabular-nums">
          {children}
        </div>
        {aside && <div class="pb-1">{aside}</div>}
      </div>
    </Card>
  );
}
