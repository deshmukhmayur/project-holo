import { useEffect, useState } from "preact/hooks";
import { formatMinor, formatRateBps } from "../lib/money";

type Snapshot = {
  netWorthMinor: number;
  assetsMinor: number;
  liabilitiesMinor: number;
  investmentsByType: Record<string, number>;
  loansByLender: Record<string, number>;
};

type Rate = { id: number; rateBps: number; source: string; updatedAt: string };

export default function NetWorthApp() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [rate, setRate] = useState<Rate | null>(null);
  const [rateMsg, setRateMsg] = useState<string | null>(null);

  const load = async () => {
    setSnap(await fetch("/api/net-worth").then((r) => r.json()));
    setRate(await fetch("/api/exchange-rates").then((r) => r.json()));
  };

  useEffect(() => {
    void load();
  }, []);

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
    return <p class="text-stone-500">Loading…</p>;
  }

  const empty = snap.assetsMinor === 0 && snap.liabilitiesMinor === 0;

  return (
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-4 flex-wrap">
        <h1 class="text-2xl font-semibold">Net Worth</h1>
        <button
          class="rounded border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-50"
          onClick={fetchRate}
        >
          Fetch exchange rate
        </button>
      </div>

      {empty ? (
        <div class="rounded border border-dashed border-stone-300 p-10 text-center text-stone-500 space-y-2">
          <p class="font-medium">Nothing tracked yet.</p>
          <p class="text-sm">
            Add <a class="underline" href="/investments">Investments</a> and{" "}
            <a class="underline" href="/loans">Loans</a> — your net worth shows up here.
          </p>
        </div>
      ) : (
        <>
          <div class="rounded-lg border border-stone-200 bg-white p-6 text-center">
            <div class="text-sm text-stone-500">Net Worth</div>
            <div class="text-4xl font-semibold tracking-tight">
              {formatMinor(snap.netWorthMinor, "INR")}
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="rounded border border-stone-200 bg-white p-4">
              <div class="text-xs text-stone-500 uppercase tracking-wide">Assets</div>
              <div class="text-xl font-semibold">{formatMinor(snap.assetsMinor, "INR")}</div>
              <ul class="mt-2 space-y-1 text-sm text-stone-600">
                {Object.entries(snap.investmentsByType).map(([type, minor]) => (
                  <li class="flex justify-between">
                    <span class="capitalize">{type.replace("_", " ")}</span>
                    <span>{formatMinor(minor, "INR")}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div class="rounded border border-stone-200 bg-white p-4">
              <div class="text-xs text-stone-500 uppercase tracking-wide">Liabilities</div>
              <div class="text-xl font-semibold">{formatMinor(snap.liabilitiesMinor, "INR")}</div>
              <ul class="mt-2 space-y-1 text-sm text-stone-600">
                {Object.entries(snap.loansByLender).map(([lender, minor]) => (
                  <li class="flex justify-between">
                    <span>{lender}</span>
                    <span>{formatMinor(minor, "INR")}</span>
                  </li>
                ))}
                {Object.keys(snap.loansByLender).length === 0 && (
                  <li class="text-stone-400">No active loans</li>
                )}
              </ul>
            </div>
          </div>
        </>
      )}

      <div class="text-sm text-stone-500">
        INR per USD: <span class="font-medium">{rate ? formatRateBps(rate.rateBps) : "—"}</span>
        {rate && (
          <span class="ml-2 text-xs text-stone-400">
            {rate.source} · updated {new Date(Number(rate.updatedAt) * 1000).toLocaleString()}
          </span>
        )}
        {rateMsg && <span class="ml-2 text-xs text-stone-400">{rateMsg}</span>}
      </div>
    </div>
  );
}
