import { Landmark, LineChart, Receipt, Sprout } from "lucide-preact";
import { cx } from "./ui/cx";

export const NAV = [
  { href: "/net-worth", label: "Net Worth", Icon: LineChart },
  { href: "/expenses", label: "Expenses", Icon: Receipt },
  { href: "/loans", label: "Loans", Icon: Landmark },
  { href: "/investments", label: "Investments", Icon: Sprout },
];

export function SidebarNav({ current }: { current: string }) {
  return (
    <aside class="hidden md:flex flex-col w-56 border-r border-line bg-paper p-5">
      <a href="/net-worth" class="flex items-baseline gap-1.5 mb-8">
        <span class="font-display text-2xl font-semibold tracking-tight text-ink">Holo</span>
        <span class="w-2 h-2 rounded-full bg-butter translate-y-[-2px]" aria-hidden="true" />
      </a>
      <nav class="flex flex-col gap-1.5" aria-label="Main">
        {NAV.map(({ href, label, Icon }) => {
          const active = current === href;
          return (
            <a
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              class={cx(
                "flex items-center gap-3 rounded-full px-3 py-2 text-sm transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-butter",
                active
                  ? "bg-butter-soft font-semibold text-ink"
                  : "text-ink-soft hover:bg-butter-soft/50 hover:text-ink",
              )}
            >
              <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
              {label}
            </a>
          );
        })}
      </nav>
      <div class="mt-auto text-xs font-mono text-ink-soft/70">₹ · $</div>
    </aside>
  );
}

export function MobileTabBar({ current }: { current: string }) {
  return (
    <nav
      class="md:hidden fixed bottom-0 inset-x-0 bg-card/95 backdrop-blur border-t border-line flex px-2 pb-[env(safe-area-inset-bottom)]"
      aria-label="Main"
    >
      {NAV.map(({ href, label, Icon }) => {
        const active = current === href;
        return (
          <a
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            class={cx(
              "flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium rounded-full transition-colors",
              active ? "text-ink" : "text-ink-soft",
            )}
          >
            <span
              class={cx(
                "flex items-center justify-center w-9 h-7 rounded-full",
                active && "bg-butter-soft",
              )}
            >
              <Icon size={18} strokeWidth={active ? 2.1 : 1.8} aria-hidden="true" />
            </span>
            {label}
          </a>
        );
      })}
    </nav>
  );
}
