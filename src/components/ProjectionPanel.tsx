import { useEffect, useRef, useState } from "preact/hooks";
import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";
import { formatCompactMinor, formatMinor, formatWholeMinor, ratioToBps } from "../lib/money";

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

const DEFAULT_INFLATION = 8;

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
    const opts: uPlot.Options = {
      width: chartRef.current.clientWidth,
      height: 300,
      series: [
        {
          // x: years, not timestamps — disable uPlot's time detection
          label: "Year",
          time: false,
          value: (_u: uPlot, v: number | null) =>
            v == null ? null : `${baseYear + Math.round(v)}`,
        },
        {
          label: mode === "real" ? "Net worth (real)" : "Net worth",
          stroke: "#1c1917",
          width: 2,
          value: (_u: uPlot, v: number | null) => (v == null ? null : formatWholeMinor(v)),
        },
        {
          label: "Assets",
          stroke: "#16a34a",
          width: 1,
          value: (_u: uPlot, v: number | null) => (v == null ? null : formatWholeMinor(v)),
        },
        {
          label: "Liabilities",
          stroke: "#dc2626",
          width: 1,
          value: (_u: uPlot, v: number | null) => (v == null ? null : formatWholeMinor(v)),
        },
      ],
      axes: [
        {
          label: "calendar year",
          values: (_u: uPlot, vals: number[]) =>
            vals.map((v) => `${baseYear + Math.round(v)}`),
        },
        {
          values: (_u: uPlot, vals: number[]) => vals.map((v) => formatCompactMinor(v)),
        },
      ],
    };
    const plot = new uPlot(opts, data, chartRef.current);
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
    <div class="rounded border border-stone-200 bg-white p-4 space-y-4">
      <div class="flex items-center justify-between gap-4 flex-wrap">
        <h2 class="font-semibold">Projection</h2>
        <div class="flex gap-1">
          {(["real", "nominal"] as const).map((m) => (
            <button
              key={m}
              class={`rounded px-3 py-1 text-sm capitalize ${
                mode === m ? "bg-stone-900 text-white" : "border border-stone-300 hover:bg-stone-50"
              }`}
              onClick={() => setMode(m)}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div class="flex items-center gap-2 flex-wrap text-sm">
        {PRESETS.map((p) => (
          <button
            class={`rounded px-2 py-1 text-sm ${
              months === p.months ? "bg-stone-200 font-medium" : "border border-stone-300 hover:bg-stone-50"
            }`}
            onClick={() => setMonths(p.months)}
          >
            {p.label}
          </button>
        ))}
        <label class="flex items-center gap-1 text-sm">
          <span class="text-stone-600">Horizon (months)</span>
          <input
            type="number"
            min="0"
            max="1200"
            value={months}
            onInput={(e) => setMonths(parseInt((e.target as HTMLInputElement).value || "0", 10))}
            class="w-20 rounded border border-stone-300 px-2 py-1"
          />
        </label>
        <label class="flex items-center gap-1 text-sm">
          <span class="text-stone-600">Inflation %/yr</span>
          <input
            type="number"
            step="0.5"
            min="0"
            value={inflationPct}
            onInput={(e) => setInflationPct((e.target as HTMLInputElement).value)}
            class="w-16 rounded border border-stone-300 px-2 py-1"
          />
        </label>
      </div>

      <div ref={chartRef} />

      <div class="flex items-end gap-2 flex-wrap border-t border-stone-100 pt-3">
        <label class="text-sm">
          <span class="text-stone-600 block">Simulate prepayment</span>
          <input
            type="number"
            step="0.01"
            placeholder="Amount"
            value={prepayAmount}
            onInput={(e) => setPrepayAmount((e.target as HTMLInputElement).value)}
            class="mt-1 w-28 rounded border border-stone-300 px-2 py-1"
          />
        </label>
        <label class="text-sm">
          <span class="text-stone-600 block">Date</span>
          <input
            type="date"
            value={prepayDate}
            onInput={(e) => setPrepayDate((e.target as HTMLInputElement).value)}
            class="rounded border border-stone-300 px-2 py-1"
          />
        </label>
        <button
          class="rounded bg-stone-900 text-white px-3 py-1.5 text-sm hover:bg-stone-700"
          onClick={addSimulatedPrepayment}
        >
          Try it
        </button>
        <button
          class="rounded border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-50"
          onClick={() => void run()}
        >
          Reset
        </button>
      </div>

      {series && (
        <div class="text-sm text-stone-600">
          Projected at {Math.floor(months / 12)}y:{" "}
          <span class="font-medium">
            {formatMinor(
              Math.round(mode === "real" ? series.real[months] : series.nominal[months]),
              "INR",
            )}
          </span>{" "}
          ({mode})
        </div>
      )}
    </div>
  );
}
