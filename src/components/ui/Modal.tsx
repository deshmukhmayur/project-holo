import { useEffect } from "preact/hooks";
import type { JSX } from "preact";
import { cx } from "./cx";
import Card from "./Card";

type ModalProps = JSX.IntrinsicElements["div"] & {
  title: string;
  onClose: () => void;
};

export default function Modal({ title, onClose, class: cls, children, ...rest }: ModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      class="fixed inset-0 bg-ink/40 flex items-center justify-center p-4 z-50"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <Card
        role="dialog"
        aria-modal="true"
        aria-label={title}
        class={cx("w-full max-w-md space-y-3 max-h-[90vh] overflow-y-auto", cls)}
        {...rest}
      >
        <h2 class="font-display text-lg font-semibold tracking-tight">{title}</h2>
        {children}
      </Card>
    </div>
  );
}
