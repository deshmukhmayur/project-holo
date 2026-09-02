import { useEffect, useRef, useState } from "preact/hooks";
import { ArrowDownRight, ArrowUpRight, RefreshCw } from "lucide-preact";
import { DEFAULT_INFLATION_BPS, formatRateBps, formatWholeMinor } from "../lib/money";
import Card from "./ui/Card";
import Badge from "./ui/Badge";
import Button from "./ui/Button";

type Snapshot = {
  netWorthMinor: number;
  assetsMinor: number;
  liabilitiesMinor: number;
  investmentsByType: Record<string, number>;
  loansByLender: Record<string, number>;
};

type Rate = { id: number; rateBps: number; source: string; updatedAt: string };

const PROJ_MONTHS = 12;
const COUNT_MS = 600;

const prefersReducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function Sparkline({ values }: { values: number[] }) {
  const width = 168;
  const height = 44;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - 4 - ((v - min) / span) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      class="sparkline text-ink"
      aria-hidden="true"
    >
      <polyline
        points={pts}
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        pathLength={100}
        stroke-dasharray={100}
        stroke-dashoffset={100}
      />
    </svg>
  );
}

export default function NetWorthApp() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [rate, setRate] = useState<Rate | null>(null);
  const [rateMsg, setRateMsg] = useState<string | null>(null);
  const [proj, setProj] = useState<number[] | null>(null);
  const [displayed, setDisplayed] = useState<number | null>(null);
  const hasAnimated = useRef(false);

  const load = async () => {
    setSnap(await fetch("/api/net-worth").then((r) => r.json()));
    setRate(await fetch("/api/exchange-rates").then((r) => r.json()));
  };

  useEffect(() => {
    void load();
    void fetch("/api/simulate/net-worth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ months: PROJ_MONTHS, annualInflationBps: DEFAULT_INFLATION_BPS, simulatedPrepayments: [] }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((sim) => setProj(sim ? sim.real.slice(0, PROJ_MONTHS + 1) : null));
  }, []);

  useEffect(() => {
    if (!snap || displayed !== null) return;
    if (prefersReducedMotion() || hasAnimated.current) {
      setDisplayed(snap.netWorthMinor);
      return;
    }
    hasAnimated.current = true;
    const target = snap.netWorthMinor;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / COUNT_MS, 1);
      setDisplayed(Math.round(target * easeOut(t)));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [snap]);

  const fetchRate = async () => {
    const res = await fetch("/api/exchange-rates", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    const result = await res.json();
    setRate({ id: 1, rateBps: result.rateBps, source: result.source, updatedAt: result.updatedAt });
    setRateMsg(result.fellBack ? "Fetch failed — using last known rate." : "Rate fetched from Frankfurter.");
    await load();
  };

  if (!snap) {
    return (
      <div class="space-y-4" aria-busy="true" aria-label="Loading net worth">
        <div class="h-64 rounded-2xl bg-card border border-line shadow-soft animate-pulse" />
        <div class="grid grid-cols-2 gap-3">
          <div class="h-40 rounded-2xl bg-card border border-line shadow-soft animate-pulse" />
          <div class="h-40 rounded-2xl bg-card border border-line shadow-soft animate-pulse" />
        </div>
      </div>
    );
  }

  const empty = snap.assetsMinor === 0 && snap.liabilitiesMinor === 0;
  const heroMinor = displayed ?? snap.netWorthMinor;
  const deltaMinor = proj ? proj[PROJ_MONTHS] - proj[0] : null;

  return (
    <div class="space-y-5">
      <div class="flex items-center justify-between gap-4 flex-wrap">
        <h1 class="font-display text-2xl font-semibold tracking-tight">Net Worth</h1>
        <Button variant="secondary" onClick={fetchRate}>
          <RefreshCw size={14} aria-hidden="true" class="mr-1.5 inline -mt-0.5" />
          Fetch exchange rate
        </Button>
      </div>

      {empty ? (
        <Card class="border-dashed text-center py-12 space-y-2">
          <p class="font-display text-xl font-semibold">Nothing tracked yet.</p>
          <p class="text-sm text-ink-soft">
            Add <a class="underline decoration-butter decoration-2 underline-offset-2" href="/investments">Investments</a> and{" "}
            <a class="underline decoration-butter decoration-2 underline-offset-2" href="/loans">Loans</a> — your net worth shows up here.
          </p>
        </Card>
      ) : (
        <>
          <Card class="p-7 md:p-8" data-testid="hero-figure">
            <div class="text-xs font-mono uppercase tracking-[0.18em] text-ink-soft">Net worth</div>
            <div class="mt-2 flex items-end justify-between gap-4 flex-wrap">
              <div class="font-display font-semibold tracking-tight text-5xl md:text-7xl leading-none tabular-nums">
                {formatWholeMinor(heroMinor)}
              </div>
              {deltaMinor !== null && (
                <Badge tone={deltaMinor >= 0 ? "moss" : "brick"}>
                  {deltaMinor >= 0 ? <ArrowUpRight size={12} aria-hidden="true" /> : <ArrowDownRight size={12} aria-hidden="true" />}
                  {deltaMinor >= 0 ? "+" : ""}
                  {formatWholeMinor(deltaMinor)} · 12m proj.
                </Badge>
              )}
            </div>
            {proj && (
              <div class="mt-4 flex items-end gap-3">
                <Sparkline values={proj} />
                <div class="text-xs font-mono text-ink-soft leading-tight">
                  next 12 months
                  <br />
                  real terms
                </div>
              </div>
            )}
          </Card>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card>
              <div class="text-xs font-mono uppercase tracking-[0.18em] text-moss">Assets</div>
              <div class="mt-1 font-display text-2xl font-semibold tracking-tight">
                {formatWholeMinor(snap.assetsMinor)}
              </div>
              <ul class="mt-3 space-y-1.5 text-sm text-ink-soft">
                {Object.entries(snap.investmentsByType).map(([type, minor]) => (
                  <li class="flex justify-between gap-2">
                    <span class="capitalize">{type.replace("_", " ")}</span>
                    <span class="font-mono text-ink">{formatWholeMinor(minor)}</span>
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <div class="text-xs font-mono uppercase tracking-[0.18em] text-brick">Liabilities</div>
              <div class="mt-1 font-display text-2xl font-semibold tracking-tight">
                {formatWholeMinor(snap.liabilitiesMinor)}
              </div>
              <ul class="mt-3 space-y-1.5 text-sm text-ink-soft">
                {Object.entries(snap.loansByLender).map(([lender, minor]) => (
                  <li class="flex justify-between gap-2">
                    <span>{lender}</span>
                    <span class="font-mono text-ink">{formatWholeMinor(minor)}</span>
                  </li>
                ))}
                {Object.keys(snap.loansByLender).length === 0 && (
                  <li class="text-ink-soft/60">No active loans</li>
                )}
              </ul>
            </Card>
          </div>
        </>
      )}

      <div class="text-sm font-mono text-ink-soft">
        INR per USD: <span class="font-semibold text-ink">{rate ? formatRateBps(rate.rateBps) : "—"}</span>
        {rate && (
          <span class="ml-2 text-xs">
            {rate.source} · updated {new Date(Number(rate.updatedAt) * 1000).toLocaleString()}
          </span>
        )}
        {rateMsg && <span class="ml-2 text-xs">{rateMsg}</span>}
      </div>
    </div>
  );
}
