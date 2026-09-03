import { useEffect, useState } from "preact/hooks";
import { Plus, RefreshCw, Trash2 } from "lucide-preact";
import { formatMinor, formatRateBps, toMinor } from "../lib/money";
import Badge from "./ui/Badge";
import Button from "./ui/Button";
import Card from "./ui/Card";
import Figure from "./ui/Figure";
import Input from "./ui/Input";
import Modal from "./ui/Modal";
import Select from "./ui/Select";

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
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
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

  if (expenses === null) {
    return (
      <div class="space-y-5" aria-busy="true" aria-label="Loading expenses">
        <div class="h-28 rounded-2xl bg-card border border-line shadow-soft animate-pulse" />
        <div class="h-48 rounded-2xl bg-card border border-line shadow-soft animate-pulse" />
      </div>
    );
  }

  const rateStale = rate ? Date.now() / 1000 - Number(rate.updatedAt) > 7 * 86400 : false;
  const totalInrMinor = expenses.reduce(
    (sum, e) => sum + (e.currency === "INR" ? e.amountMinor : (e.amountInrMinor ?? 0)),
    0,
  );
  const filterActive = filter.month !== "" || filter.category !== "" || filter.paidBy !== "";

  return (
    <div class="space-y-5">
      <div class="flex items-center justify-between gap-4 flex-wrap">
        <h1 class="font-display text-2xl font-semibold tracking-tight">Expenses</h1>
        <Button variant="primary" onClick={() => setShowForm(true)}>
          <Plus size={14} aria-hidden="true" class="mr-1.5 inline -mt-0.5" />
          Add expense
        </Button>
      </div>

      <Figure
        label={filterActive ? "Spent (filtered)" : "Spent (shown)"}
        aside={
          <Badge tone="neutral">
            {expenses.length} {expenses.length === 1 ? "expense" : "expenses"}
          </Badge>
        }
      >
        {formatMinor(totalInrMinor, "INR")}
      </Figure>

      <Card pad={false} class="p-4 text-sm">
        <div class="flex items-center justify-between gap-4 flex-wrap">
          <div class="text-sm font-mono text-ink-soft">
            INR per USD: <span class="font-semibold text-ink">{rate ? formatRateBps(rate.rateBps) : "—"}</span>
            {rate && (
              <span class="ml-2 text-xs">
                {rate.source} · updated {new Date(Number(rate.updatedAt) * 1000).toLocaleString()}
              </span>
            )}
            {rateStale && (
              <span class="ml-2 align-middle">
                <Badge tone="butter">stale</Badge>
              </span>
            )}
          </div>
          <div class="flex items-center gap-2">
            <form onSubmit={setRateManual} class="flex items-center gap-1">
              <Input type="number" step="0.01" placeholder="83.00" class="w-24 py-1.5" aria-label="Set rate manually" />
              <Button>Set</Button>
            </form>
            <Button onClick={fetchRate}>
              <RefreshCw size={14} aria-hidden="true" class="mr-1.5 inline -mt-0.5" />
              Fetch
            </Button>
          </div>
        </div>
        {rateMsg && <div class="mt-2 text-xs text-ink-soft">{rateMsg}</div>}
      </Card>

      <div class="flex gap-2 flex-wrap items-center">
        <Input
          type="month"
          value={filter.month}
          onInput={(e) => setFilter({ ...filter, month: (e.target as HTMLInputElement).value })}
          aria-label="Filter by month"
        />
        <Select
          value={filter.category}
          onInput={(e) => setFilter({ ...filter, category: (e.target as HTMLSelectElement).value })}
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option value={c}>{c}</option>
          ))}
        </Select>
        <Select
          value={filter.paidBy}
          onInput={(e) => setFilter({ ...filter, paidBy: (e.target as HTMLSelectElement).value })}
          aria-label="Filter by contributor"
        >
          <option value="">All contributors</option>
          {contributors.map((c) => (
            <option value={c}>{c}</option>
          ))}
        </Select>
        <Button onClick={loadExpenses}>Apply</Button>
        <a
          class="inline-block rounded-full px-4 py-2 text-sm font-medium text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-butter"
          href={`/api/expenses/export.csv?${new URLSearchParams(
            Object.entries(filter).filter(([, v]) => v !== ""),
          )}`}
        >
          Export CSV
        </a>
      </div>

      {expenses.length === 0 ? (
        <Card class="border-dashed text-center py-12 space-y-2">
          <p class="font-display text-xl font-semibold">No expenses yet.</p>
          <p class="text-sm text-ink-soft">Add your first expense to start the ledger.</p>
        </Card>
      ) : (
        <Card pad={false} class="overflow-hidden">
          <table class="w-full text-sm">
            <thead>
              <tr class="text-left text-xs font-mono uppercase tracking-[0.14em] text-ink-soft border-b border-line">
                <th class="py-3 pl-5 pr-2 font-medium">Date</th>
                <th class="py-3 pr-2 font-medium">Category</th>
                <th class="py-3 pr-2 font-medium">Paid by</th>
                <th class="py-3 pr-2 text-right font-medium">Amount</th>
                <th class="py-3 pr-5 text-right font-medium">
                  <span class="sr-only">Delete</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr class="border-b border-line last:border-b-0">
                  <td class="py-2.5 pl-5 pr-2 whitespace-nowrap text-ink-soft">{e.date}</td>
                  <td class="py-2.5 pr-2 capitalize">{e.category.replace("_", " ")}</td>
                  <td class="py-2.5 pr-2">{e.paidBy}</td>
                  <td class="py-2.5 pr-2 text-right whitespace-nowrap font-mono tabular-nums">
                    {formatMinor(e.amountMinor, e.currency)}
                    {e.currency === "USD" && e.amountInrMinor != null && (
                      <span class="ml-2 text-xs text-ink-soft/60 font-sans">
                        ({formatMinor(e.amountInrMinor, "INR")} @ {formatRateBps(e.capturedRate!)})
                      </span>
                    )}
                  </td>
                  <td class="py-2.5 pr-5 text-right">
                    <button
                      class="text-ink-soft/60 hover:text-brick focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-butter"
                      onClick={() => deleteExpense(e.id)}
                      aria-label={`Delete expense on ${e.date}`}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {showForm && (
        <Modal title="Add Expense" onClose={() => setShowForm(false)}>
          <form onSubmit={submitExpense} class="space-y-3">
            <div class="grid grid-cols-2 gap-3">
              <label class="text-sm block">
                <span class="text-ink-soft">Amount</span>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.amount}
                  onInput={(e) => setForm({ ...form, amount: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Currency</span>
                <Select
                  value={form.currency}
                  onInput={(e) => setForm({ ...form, currency: (e.target as HTMLSelectElement).value })}
                  class="mt-1 w-full"
                >
                  <option value="INR">INR ₹</option>
                  <option value="USD">USD $</option>
                </Select>
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Category</span>
                <Select
                  value={form.category}
                  onInput={(e) => setForm({ ...form, category: (e.target as HTMLSelectElement).value })}
                  class="mt-1 w-full"
                >
                  {CATEGORIES.map((c) => (
                    <option value={c}>{c}</option>
                  ))}
                </Select>
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Date</span>
                <Input
                  type="date"
                  required
                  value={form.date}
                  onInput={(e) => setForm({ ...form, date: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full"
                />
              </label>
              <label class="text-sm block col-span-2">
                <span class="text-ink-soft">Contributor</span>
                <Input
                  list="contributor-options"
                  required
                  value={form.paidBy}
                  onInput={(e) => setForm({ ...form, paidBy: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full"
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
                <Input
                  type="text"
                  value={form.description}
                  onInput={(e) => setForm({ ...form, description: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full"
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
              <Button type="button" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" variant="primary">Save expense</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
