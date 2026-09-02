import { useEffect, useState } from "preact/hooks";
import { Trash2 } from "lucide-preact";
import { convertMinor, formatBps, formatMinor, formatRateBps, ratioToBps, toMinor } from "../lib/money";

const TYPES = [
  "stock", "mutual_fund", "etf", "fixed_deposit", "ppf", "epf", "cash", "rsu", "espp", "other",
] as const;

type Investment = {
  id: number;
  name: string | null;
  currentValueMinor: number;
  currency: "INR" | "USD";
  type: (typeof TYPES)[number];
  sipAmountMinor: number | null;
  sipDayOfMonth: number | null;
  expectedReturnBps: number | null;
  shares: number | null;
  startDate: string;
  paidBy: string;
};

export default function InvestmentsApp() {
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [rateBps, setRateBps] = useState<number | null>(null);
  const [editing, setEditing] = useState<Investment | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    currentValue: "",
    currency: "INR",
    type: "mutual_fund",
    sipAmount: "",
    sipDay: "5",
    expectedReturn: "",
    startDate: new Date().toISOString().slice(0, 10),
    paidBy: "",
  });

  const load = async () => {
    setInvestments(await fetch("/api/investments").then((r) => r.json()));
  };

  useEffect(() => {
    void load();
    void fetch("/api/exchange-rates")
      .then((r) => r.json())
      .then((rate) => setRateBps(rate.rateBps));
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: "", currentValue: "", currency: "INR", type: "mutual_fund",
      sipAmount: "", sipDay: "5", expectedReturn: "",
      startDate: new Date().toISOString().slice(0, 10), paidBy: "",
    });
    setError(null);
    setShowForm(true);
  };

  const openEdit = (inv: Investment) => {
    setEditing(inv);
    setForm({
      name: inv.name ?? "",
      currentValue: (inv.currentValueMinor / 100).toString(),
      currency: inv.currency,
      type: inv.type,
      sipAmount: inv.sipAmountMinor != null ? (inv.sipAmountMinor / 100).toString() : "",
      sipDay: inv.sipDayOfMonth?.toString() ?? "5",
      expectedReturn: inv.expectedReturnBps != null ? (inv.expectedReturnBps / 100).toString() : "",
      startDate: inv.startDate,
      paidBy: inv.paidBy,
    });
    setError(null);
    setShowForm(true);
  };

  const submit = async (e: Event) => {
    e.preventDefault();
    setError(null);
    const body: Record<string, unknown> = {
      name: form.name || null,
      currentValueMinor: toMinor(parseFloat(form.currentValue)),
      currency: form.currency,
      type: form.type,
      expectedReturnBps: form.expectedReturn ? ratioToBps(parseFloat(form.expectedReturn) / 100) : null,
      startDate: form.startDate,
      paidBy: form.paidBy,
      sipAmountMinor: form.sipAmount ? toMinor(parseFloat(form.sipAmount)) : null,
      sipDayOfMonth: form.sipAmount ? parseInt(form.sipDay, 10) : null,
    };
    const res = await fetch(
      editing ? `/api/investments/${editing.id}` : "/api/investments",
      {
        method: editing ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    if (!res.ok) {
      const err = await res.json();
      setError(err.details?.[0]?.message ?? err.error);
      return;
    }
    setShowForm(false);
    await load();
  };

  const remove = async (id: number) => {
    await fetch(`/api/investments/${id}`, { method: "DELETE" });
    await load();
  };

  const totalInr = investments.reduce(
    (sum, i) => sum + (i.currency === "INR" ? i.currentValueMinor : convertMinor(i.currentValueMinor, rateBps ?? 830_000)),
    0,
  );

  return (
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-4 flex-wrap">
        <h1 class="text-2xl font-semibold">Investments</h1>
        <button
          class="rounded bg-ink text-paper px-4 py-2 text-sm hover:bg-ink/85"
          onClick={openCreate}
        >
          + Add Investment
        </button>
      </div>

      {investments.length === 0 ? (
        <div class="rounded border border-dashed border-line-strong p-10 text-center text-ink-soft">
          No investments yet. Add everything value-holding: stocks, mutual funds, FDs, PPF, EPF, cash…
        </div>
      ) : (
        <div class="space-y-2">
          {investments.map((inv) => (
            <div class="rounded border border-line bg-card p-4 flex items-center justify-between gap-4">
              <button class="text-left" onClick={() => openEdit(inv)}>
                <div class="font-medium">{inv.name ?? inv.type}</div>
                <div class="text-sm text-ink-soft">
                  {inv.type} · {inv.paidBy}
                  {inv.expectedReturnBps != null && <> · {formatBps(inv.expectedReturnBps)} expected</>}
                  {inv.sipAmountMinor != null && (
                    <>
                      {" "}· SIP {formatMinor(inv.sipAmountMinor, inv.currency)} on day{" "}
                      {inv.sipDayOfMonth}
                    </>
                  )}
                </div>
              </button>
              <div class="flex items-center gap-4">
                <div class="text-right">
                  <div class="font-semibold">{formatMinor(inv.currentValueMinor, inv.currency)}</div>
                  <div class="text-xs text-ink-soft/60">updated {inv.startDate}</div>
                </div>
                <button
                  class="text-ink-soft/60 hover:text-brick"
                  onClick={() => remove(inv.id)}
                  aria-label="Delete"
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
          <div class="text-right text-sm text-ink-soft">
            Approx. total (INR):{" "}
            <span class="font-medium">{formatMinor(totalInr, "INR")}</span>
          </div>
        </div>
      )}

      {showForm && (
        <div
          class="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50"
          onClick={(e) => e.target === e.currentTarget && setShowForm(false)}
        >
          <form
            class="bg-card rounded-2xl shadow-lg p-6 w-full max-w-md space-y-3 max-h-[90vh] overflow-y-auto"
            onSubmit={submit}
          >
            <h2 class="text-lg font-semibold">
              {editing ? "Update Investment" : "Add Investment"}
            </h2>
            <div class="grid grid-cols-2 gap-3">
              <label class="text-sm block col-span-2">
                <span class="text-ink-soft">Name (optional)</span>
                <input
                  value={form.name}
                  onInput={(e) => setForm({ ...form, name: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Current value</span>
                <input
                  type="number" step="0.01" min="0" required
                  value={form.currentValue}
                  onInput={(e) => setForm({ ...form, currentValue: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Currency</span>
                <select
                  value={form.currency}
                  onInput={(e) => setForm({ ...form, currency: (e.target as HTMLSelectElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                >
                  <option value="INR">INR ₹</option>
                  <option value="USD">USD $</option>
                </select>
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Type</span>
                <select
                  value={form.type}
                  onInput={(e) => setForm({ ...form, type: (e.target as HTMLSelectElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                >
                  {TYPES.map((t) => (
                    <option value={t}>{t.replace("_", " ")}</option>
                  ))}
                </select>
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Expected return %/yr</span>
                <input
                  type="number" step="0.01" min="0"
                  value={form.expectedReturn}
                  onInput={(e) => setForm({ ...form, expectedReturn: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                  placeholder="e.g. 8.5"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">SIP amount (optional)</span>
                <input
                  type="number" step="0.01" min="0"
                  value={form.sipAmount}
                  onInput={(e) => setForm({ ...form, sipAmount: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">SIP day (1–28)</span>
                <input
                  type="number" min="1" max="28"
                  value={form.sipDay}
                  onInput={(e) => setForm({ ...form, sipDay: (e.target as HTMLInputElement).value })}
                  disabled={!form.sipAmount}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5 disabled:bg-line/40"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Start date</span>
                <input
                  type="date" required
                  value={form.startDate}
                  onInput={(e) => setForm({ ...form, startDate: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Contributor</span>
                <input
                  required
                  value={form.paidBy}
                  onInput={(e) => setForm({ ...form, paidBy: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                />
              </label>
            </div>
            {error && <p class="text-sm text-brick">{error}</p>}
            <div class="flex justify-end gap-2 pt-2">
              <button
                type="button"
                class="rounded border border-line-strong px-4 py-2 text-sm hover:bg-butter-soft/60"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
              <button class="rounded bg-ink text-paper px-4 py-2 text-sm hover:bg-ink/85">
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
