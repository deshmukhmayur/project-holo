import { useEffect, useRef, useState } from "preact/hooks";
import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";
import { DEFAULT_INFLATION_BPS, formatCompactMinor, formatMinor, formatWholeMinor, ratioToBps } from "../lib/money";
import Card from "./ui/Card";
import Button from "./ui/Button";
import Input from "./ui/Input";
import { cx } from "./ui/cx";

type Series = {
  nominal: number[];
  real: number[];
  assets: number[];
  liabilities: number[];
};

const PRESETS = [
  { label: "5y", months: 60 },
  { label: "10y", months: 120 },
  { label: "20y", months: 240 },
];

const DEFAULT_INFLATION = DEFAULT_INFLATION_BPS / 100;

function token(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

const CHART_COLORS = () => ({
  ink: token("--color-ink", "#27231a"),
  moss: token("--color-moss", "#3e7a52"),
  brick: token("--color-brick", "#bf4a32"),
  line: token("--color-line", "#e9e1ce"),
  lineStrong: token("--color-line-strong", "#d8cdb6"),
});

function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      class="inline-flex rounded-full border border-line-strong bg-card p-0.5 shadow-soft"
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((opt) => (
        <button
          key={opt}
          class={cx(
            "rounded-full px-3 py-1 text-sm capitalize transition-colors",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-butter",
            value === opt
              ? "bg-ink text-paper font-semibold"
              : "text-ink-soft hover:text-ink",
          )}
          aria-pressed={value === opt}
          onClick={() => onChange(opt)}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export default function ProjectionPanel() {
  const [months, setMonths] = useState(240);
  const [inflationPct, setInflationPct] = useState(String(DEFAULT_INFLATION));
  const [mode, setMode] = useState<"real" | "nominal">("real");
  const [series, setSeries] = useState<Series | null>(null);
  const [prepayAmount, setPrepayAmount] = useState("");
  const [prepayDate, setPrepayDate] = useState("");
  const chartRef = useRef<HTMLDivElement>(null);

  const inflationBps = () => ratioToBps(parseFloat(inflationPct || String(DEFAULT_INFLATION)) / 100);

  const run = async (simulated: { loanId: number; amountMinor: number; date: string }[] = []) => {
    const res = await fetch("/api/simulate/net-worth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        months,
        annualInflationBps: inflationBps(),
        simulatedPrepayments: simulated,
      }),
    });
    if (res.ok) setSeries(await res.json());
  };

  useEffect(() => {
    void run();
  }, [months, inflationPct]);

  const baseYear = new Date().getFullYear(); // calendar year at month 0

  useEffect(() => {
    if (!series || !chartRef.current) return;
    const deflator = (1 + inflationBps() / 120_000);
    const deflated = (vals: number[]) => vals.map((v, m) => (m === 0 ? v : v / Math.pow(deflator, m)));

    const data = [
      series.nominal.map((_, m) => m / 12),
      mode === "real" ? series.real : series.nominal,
      mode === "real" ? deflated(series.assets) : series.assets,
      mode === "real" ? deflated(series.liabilities) : series.liabilities,
    ];
    const c = CHART_COLORS();
    const opts = {
      width: chartRef.current.clientWidth,
      height: 300,
      series: [
        {
          // x: years, not timestamps — disable uPlot's time detection
          label: "Year",
          time: false,
          value: (_u: uPlot, v: number | null) =>
            v == null ? "" : `${baseYear + Math.round(v)}`,
        },
        {
          label: mode === "real" ? "Net worth (real)" : "Net worth",
          stroke: c.ink,
          width: 2.5,
          cap: "round",
          value: (_u: uPlot, v: number | null) => (v == null ? "" : formatWholeMinor(v)),
        },
        {
          label: "Assets",
          stroke: c.moss,
          width: 1.5,
          cap: "round",
          value: (_u: uPlot, v: number | null) => (v == null ? "" : formatWholeMinor(v)),
        },
        {
          label: "Liabilities",
          stroke: c.brick,
          width: 1.5,
          cap: "round",
          value: (_u: uPlot, v: number | null) => (v == null ? "" : formatWholeMinor(v)),
        },
      ],
      axes: [
        {
          label: "calendar year",
          stroke: c.line,
          grid: { width: 1, stroke: c.line },
          ticks: { stroke: c.lineStrong },
          values: (_u: uPlot, vals: number[]) =>
            vals.map((v) => `${baseYear + Math.round(v)}`),
        },
        {
          stroke: c.line,
          grid: { show: false },
          ticks: { stroke: c.lineStrong },
          values: (_u: uPlot, vals: number[]) => vals.map((v) => formatCompactMinor(v)),
        },
      ],
    } as uPlot.Options;
    const plot = new uPlot(opts, data as unknown as uPlot.AlignedData, chartRef.current);
    const onResize = () =>
      plot.setSize({ width: chartRef.current?.clientWidth ?? 600, height: 300 });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      plot.destroy();
    };
  }, [series, mode, inflationPct]);

  const addSimulatedPrepayment = async () => {
    const amount = parseFloat(prepayAmount);
    if (!amount || !prepayDate) return;
    const loans: { id: number }[] = await fetch("/api/loans").then((r) => r.json());
    if (loans.length === 0) return;
    await run([
      {
        loanId: loans[0].id,
        amountMinor: Math.round(amount * 100),
        date: prepayDate,
      },
    ]);
    setPrepayAmount("");
    setPrepayDate("");
  };

  return (
    <Card class="space-y-4">
      <div class="flex items-center justify-between gap-4 flex-wrap">
        <h2 class="font-display text-lg font-semibold tracking-tight">Projection</h2>
        <Segmented
          options={["real", "nominal"] as const}
          value={mode}
          onChange={setMode}
          ariaLabel="Value basis"
        />
      </div>

      <div class="flex items-center gap-2 flex-wrap text-sm">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            class={cx(
              "rounded-full px-2.5 py-1 text-sm font-mono transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-butter",
              months === p.months
                ? "bg-butter-soft font-semibold text-ink"
                : "border border-line-strong text-ink-soft hover:bg-butter-soft/50 hover:text-ink",
            )}
            aria-pressed={months === p.months}
            onClick={() => setMonths(p.months)}
          >
            {p.label}
          </button>
        ))}
        <label class="flex items-center gap-1.5 text-sm text-ink-soft">
          <span>Horizon (months)</span>
          <Input
            type="number"
            min="0"
            max="1200"
            value={months}
            onInput={(e) => setMonths(parseInt((e.target as HTMLInputElement).value || "0", 10))}
            class="w-20 px-2 py-1"
          />
        </label>
        <label class="flex items-center gap-1.5 text-sm text-ink-soft">
          <span>Inflation %/yr</span>
          <Input
            type="number"
            step="0.5"
            min="0"
            value={inflationPct}
            onInput={(e) => setInflationPct((e.target as HTMLInputElement).value)}
            class="w-16 px-2"
          />
        </label>
      </div>

      <div ref={chartRef} />

      <div class="flex items-end gap-2 flex-wrap border-t border-line pt-4">
        <label class="text-sm text-ink-soft">
          <span class="block mb-1">Simulate prepayment</span>
          <Input
            type="number"
            step="0.01"
            placeholder="Amount"
            value={prepayAmount}
            onInput={(e) => setPrepayAmount((e.target as HTMLInputElement).value)}
            class="w-28"
          />
        </label>
        <label class="text-sm text-ink-soft">
          <span class="block mb-1">Date</span>
          <Input
            type="date"
            value={prepayDate}
            onInput={(e) => setPrepayDate((e.target as HTMLInputElement).value)}
          />
        </label>
        <Button variant="primary" onClick={addSimulatedPrepayment}>
          Try it
        </Button>
        <Button variant="secondary" onClick={() => void run()}>
          Reset
        </Button>
      </div>

      {series && (
        <div class="text-sm font-mono text-ink-soft">
          Projected at {Math.floor(months / 12)}y:{" "}
          <span class="font-semibold text-ink">
            {formatMinor(
              Math.round(mode === "real" ? series.real[months] : series.nominal[months]),
              "INR",
            )}
          </span>{" "}
          ({mode})
        </div>
      )}
    </Card>
  );
}
