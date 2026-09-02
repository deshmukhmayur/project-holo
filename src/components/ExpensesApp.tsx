import { useEffect, useState } from "preact/hooks";
import { Trash2 } from "lucide-preact";
import { formatMinor, formatRateBps, toMinor } from "../lib/money";

const CATEGORIES = [
  "groceries", "dining", "utilities", "rent", "travel",
  "shopping", "health", "education", "household", "other",
] as const;

type Expense = {
  id: number;
  amountMinor: number;
  currency: "INR" | "USD";
  capturedRate: number | null;
  amountInrMinor: number | null;
  category: string;
  paidBy: string;
  date: string;
  description: string | null;
};

type Rate = { id: number; rateBps: number; source: string; updatedAt: string };

const emptyForm = {
  amount: "",
  currency: "INR",
  category: "groceries",
  paidBy: "",
  date: new Date().toISOString().slice(0, 10),
  description: "",
};

export default function ExpensesApp() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [contributors, setContributors] = useState<string[]>([]);
  const [rate, setRate] = useState<Rate | null>(null);
  const [filter, setFilter] = useState({ month: "", category: "", paidBy: "" });
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [rateMsg, setRateMsg] = useState<string | null>(null);

  useEffect(() => {
    void loadExpenses();
    void fetch("/api/contributors").then((r) => r.json()).then(setContributors);
    void fetch("/api/exchange-rates").then((r) => r.json()).then(setRate);
  }, []);

  const loadExpenses = async () => {
    const params = new URLSearchParams(
      Object.entries(filter).filter(([, v]) => v !== ""),
    );
    const res = await fetch(`/api/expenses?${params}`);
    setExpenses(await res.json());
  };

  const submitExpense = async (e: Event) => {
    e.preventDefault();
    setError(null);
    const amountMinor = toMinor(parseFloat(form.amount));
    const body: Record<string, unknown> = {
      amountMinor,
      currency: form.currency,
      category: form.category,
      paidBy: form.paidBy,
      date: form.date,
      description: form.description || null,
    };
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = await res.json();
      setError(err.details?.[0]?.message ?? err.error);
      return;
    }
    setForm(emptyForm);
    setShowForm(false);
    await loadExpenses();
    const contributors = await fetch("/api/contributors").then((r) => r.json());
    setContributors(contributors);
  };

  const deleteExpense = async (id: number) => {
    await fetch(`/api/expenses/${id}`, { method: "DELETE" });
    await loadExpenses();
  };

  const setRateManual = async (e: Event) => {
    e.preventDefault();
    const input = (e.target as HTMLFormElement).querySelector("input")!;
    const major = parseFloat(input.value);
    if (!major) return;
    const res = await fetch("/api/exchange-rates", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ rateBps: Math.round(major * 10_000) }),
    });
    const updated = await res.json();
    setRate(updated);
    setRateMsg("Rate set manually.");
  };

  const fetchRate = async () => {
    const res = await fetch("/api/exchange-rates", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    const result = await res.json();
    setRate({ id: 1, rateBps: result.rateBps, source: result.source, updatedAt: result.updatedAt });
    setRateMsg(result.fellBack ? "Fetch failed — using last known rate." : "Rate fetched from Frankfurter.");
  };

  const rateStale = rate ? Date.now() / 1000 - Number(rate.updatedAt) > 7 * 86400 : false;
  const totalInrMinor = expenses.reduce(
    (sum, e) => sum + (e.currency === "INR" ? e.amountMinor : (e.amountInrMinor ?? 0)),
    0,
  );

  return (
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-4 flex-wrap">
        <h1 class="text-2xl font-semibold">Expenses</h1>
        <button
          class="rounded bg-ink text-paper px-4 py-2 text-sm hover:bg-ink/85"
          onClick={() => setShowForm(true)}
        >
          + Add Expense
        </button>
      </div>

      <div class="rounded border border-line bg-card p-3 text-sm">
        <div class="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <span class="text-ink-soft">INR per USD: </span>
            <span class="font-medium">{rate ? formatRateBps(rate.rateBps) : "—"}</span>
            <span class="ml-2 text-xs text-ink-soft/60">
              {rate ? `${rate.source} · updated ${new Date(Number(rate.updatedAt) * 1000).toLocaleString()}` : ""}
            </span>
            {rateStale && (
              <span class="ml-2 rounded bg-butter-soft text-ink px-1.5 py-0.5 text-xs">stale</span>
            )}
          </div>
          <div class="flex items-center gap-2">
            <form onSubmit={setRateManual} class="flex items-center gap-1">
              <input
                type="number"
                step="0.01"
                placeholder="83.00"
                class="w-24 rounded border border-line-strong px-2 py-1"
              />
              <button class="rounded border border-line-strong px-2 py-1 hover:bg-butter-soft/60">Set</button>
            </form>
            <button
              class="rounded border border-line-strong px-2 py-1 hover:bg-butter-soft/60"
              onClick={fetchRate}
            >
              Fetch
            </button>
          </div>
        </div>
        {rateMsg && <div class="mt-2 text-xs text-ink-soft">{rateMsg}</div>}
      </div>

      <div class="flex gap-2 flex-wrap">
        <input
          type="month"
          value={filter.month}
          onInput={(e) => setFilter({ ...filter, month: (e.target as HTMLInputElement).value })}
          class="rounded border border-line-strong px-2 py-1.5 text-sm"
        />
        <select
          value={filter.category}
          onInput={(e) => setFilter({ ...filter, category: (e.target as HTMLSelectElement).value })}
          class="rounded border border-line-strong px-2 py-1.5 text-sm"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option value={c}>{c}</option>
          ))}
        </select>
        <select
          value={filter.paidBy}
          onInput={(e) => setFilter({ ...filter, paidBy: (e.target as HTMLSelectElement).value })}
          class="rounded border border-line-strong px-2 py-1.5 text-sm"
        >
          <option value="">All contributors</option>
          {contributors.map((c) => (
            <option value={c}>{c}</option>
          ))}
        </select>
        <button
          class="rounded border border-line-strong px-3 py-1.5 text-sm hover:bg-butter-soft/60"
          onClick={loadExpenses}
        >
          Apply
        </button>
        <div class="ml-auto self-center text-sm text-ink-soft">
          Total: <span class="font-medium">{formatMinor(totalInrMinor, "INR")}</span>
        </div>
      </div>

      <div class="text-right">
        <a
          class="inline-block rounded border border-line-strong px-3 py-1.5 text-sm hover:bg-butter-soft/60"
          href={`/api/expenses/export.csv?${new URLSearchParams(
            Object.entries(filter).filter(([, v]) => v !== ""),
          )}`}
        >
          Export CSV
        </a>
      </div>

      {expenses.length === 0 ? (
        <div class="rounded border border-dashed border-line-strong p-10 text-center text-ink-soft">
          No expenses yet. Add your first expense to get started.
        </div>
      ) : (
        <table class="w-full text-sm">
          <thead>
            <tr class="text-left text-ink-soft border-b border-line">
              <th class="py-2 pr-2 font-medium">Date</th>
              <th class="py-2 pr-2 font-medium">Category</th>
              <th class="py-2 pr-2 font-medium">Paid by</th>
              <th class="py-2 pr-2 text-right font-medium">Amount</th>
              <th class="py-2 text-right font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((e) => (
              <tr class="border-b border-line">
                <td class="py-2 pr-2 whitespace-nowrap">{e.date}</td>
                <td class="py-2 pr-2">{e.category}</td>
                <td class="py-2 pr-2">{e.paidBy}</td>
                <td class="py-2 text-right whitespace-nowrap">
                  {formatMinor(e.amountMinor, e.currency)}
                  {e.currency === "USD" && e.amountInrMinor != null && (
                    <span class="ml-2 text-xs text-ink-soft/60">
                      ({formatMinor(e.amountInrMinor, "INR")} @ {formatRateBps(e.capturedRate!)})
                    </span>
                  )}
                </td>
                <td class="py-2 text-right">
                  <button
                    class="text-ink-soft/60 hover:text-brick"
                    onClick={() => deleteExpense(e.id)}
                    aria-label="Delete"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {showForm && (
        <div
          class="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50"
          onClick={(e) => e.target === e.currentTarget && setShowForm(false)}
        >
          <form
            class="bg-card rounded-2xl shadow-lg p-6 w-full max-w-md space-y-3"
            onSubmit={submitExpense}
          >
            <h2 class="text-lg font-semibold">Add Expense</h2>
            <div class="grid grid-cols-2 gap-3">
              <label class="text-sm block">
                <span class="text-ink-soft">Amount</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.amount}
                  onInput={(e) => setForm({ ...form, amount: (e.target as HTMLInputElement).value })}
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
                <span class="text-ink-soft">Category</span>
                <select
                  value={form.category}
                  onInput={(e) => setForm({ ...form, category: (e.target as HTMLSelectElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                >
                  {CATEGORIES.map((c) => (
                    <option value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Date</span>
                <input
                  type="date"
                  required
                  value={form.date}
                  onInput={(e) => setForm({ ...form, date: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                />
              </label>
              <label class="text-sm block col-span-2">
                <span class="text-ink-soft">Contributor</span>
                <input
                  list="contributor-options"
                  required
                  value={form.paidBy}
                  onInput={(e) => setForm({ ...form, paidBy: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                  placeholder="Who paid?"
                />
                <datalist id="contributor-options">
                  {contributors.map((c) => (
                    <option value={c} />
                  ))}
                </datalist>
              </label>
              <label class="text-sm block col-span-2">
                <span class="text-ink-soft">Description (optional)</span>
                <input
                  type="text"
                  value={form.description}
                  onInput={(e) => setForm({ ...form, description: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                />
              </label>
            </div>
            {form.currency === "USD" && rate && (
              <p class="text-xs text-ink-soft">
                Will capture the current rate: {formatRateBps(rate.rateBps)} INR/USD
              </p>
            )}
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
