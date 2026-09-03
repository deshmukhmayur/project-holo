import { useEffect, useState } from "preact/hooks";
import { Plus, Trash2 } from "lucide-preact";
import { convertMinor, formatBps, formatMinor, ratioToBps, toMinor } from "../lib/money";
import Badge from "./ui/Badge";
import Button from "./ui/Button";
import Card from "./ui/Card";
import Figure from "./ui/Figure";
import Input from "./ui/Input";
import Modal from "./ui/Modal";
import Select from "./ui/Select";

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
  const [investments, setInvestments] = useState<Investment[] | null>(null);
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

  if (investments === null) {
    return (
      <div class="space-y-5" aria-busy="true" aria-label="Loading investments">
        <div class="h-28 rounded-2xl bg-card border border-line shadow-soft animate-pulse" />
        <div class="h-32 rounded-2xl bg-card border border-line shadow-soft animate-pulse" />
      </div>
    );
  }

  const totalInr = investments.reduce(
    (sum, i) => sum + (i.currency === "INR" ? i.currentValueMinor : convertMinor(i.currentValueMinor, rateBps ?? 830_000)),
    0,
  );
  const sipTotal = investments.reduce(
    (sum, i) => sum + (i.sipAmountMinor != null
      ? (i.currency === "INR" ? i.sipAmountMinor : convertMinor(i.sipAmountMinor, rateBps ?? 830_000))
      : 0),
    0,
  );

  return (
    <div class="space-y-5">
      <div class="flex items-center justify-between gap-4 flex-wrap">
        <h1 class="font-display text-2xl font-semibold tracking-tight">Investments</h1>
        <Button variant="primary" onClick={openCreate}>
          <Plus size={14} aria-hidden="true" class="mr-1.5 inline -mt-0.5" />
          Add investment
        </Button>
      </div>

      <Figure
        label="Total value (INR approx.)"
        eyebrowClass="text-moss"
        aside={
          <Badge tone="neutral">
            {investments.length} {investments.length === 1 ? "investment" : "investments"}
          </Badge>
        }
      >
        {formatMinor(totalInr, "INR")}
      </Figure>
      {sipTotal > 0 && (
        <p class="-mt-2 text-sm font-mono text-ink-soft">
          SIPs add {formatMinor(sipTotal, "INR")} per month
        </p>
      )}

      {investments.length === 0 ? (
        <Card class="border-dashed text-center py-12 space-y-2">
          <p class="font-display text-xl font-semibold">Nothing invested yet.</p>
          <p class="text-sm text-ink-soft">
            Add everything value-holding: stocks, mutual funds, FDs, PPF, EPF, cash.
          </p>
        </Card>
      ) : (
        <div class="space-y-3">
          {investments.map((inv) => (
            <Card key={inv.id} class="flex items-center justify-between gap-4 flex-wrap">
              <button
                class="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-butter rounded-lg"
                onClick={() => openEdit(inv)}
              >
                <div class="font-medium">{inv.name ?? <span class="capitalize">{inv.type.replace("_", " ")}</span>}</div>
                <div class="text-sm text-ink-soft">
                  {inv.type.replace("_", " ")} · {inv.paidBy}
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
                  <div class="font-mono tabular-nums font-semibold">{formatMinor(inv.currentValueMinor, inv.currency)}</div>
                  <div class="text-xs text-ink-soft/60">updated {inv.startDate}</div>
                </div>
                <button
                  class="text-ink-soft/60 hover:text-brick focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-butter"
                  onClick={() => remove(inv.id)}
                  aria-label={inv.name ? `Delete ${inv.name}` : "Delete investment"}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {showForm && (
        <Modal title={editing ? "Update Investment" : "Add Investment"} onClose={() => setShowForm(false)}>
          <form onSubmit={submit} class="space-y-3">
            <div class="grid grid-cols-2 gap-3">
              <label class="text-sm block col-span-2">
                <span class="text-ink-soft">Name (optional)</span>
                <Input
                  value={form.name}
                  onInput={(e) => setForm({ ...form, name: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Current value</span>
                <Input
                  type="number" step="0.01" min="0" required
                  value={form.currentValue}
                  onInput={(e) => setForm({ ...form, currentValue: (e.target as HTMLInputElement).value })}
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
                <span class="text-ink-soft">Type</span>
                <Select
                  value={form.type}
                  onInput={(e) => setForm({ ...form, type: (e.target as HTMLSelectElement).value })}
                  class="mt-1 w-full"
                >
                  {TYPES.map((t) => (
                    <option value={t}>{t.replace("_", " ")}</option>
                  ))}
                </Select>
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Expected return %/yr</span>
                <Input
                  type="number" step="0.01" min="0"
                  value={form.expectedReturn}
                  onInput={(e) => setForm({ ...form, expectedReturn: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full"
                  placeholder="e.g. 8.5"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">SIP amount (optional)</span>
                <Input
                  type="number" step="0.01" min="0"
                  value={form.sipAmount}
                  onInput={(e) => setForm({ ...form, sipAmount: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">SIP day (1–28)</span>
                <Input
                  type="number" min="1" max="28"
                  value={form.sipDay}
                  onInput={(e) => setForm({ ...form, sipDay: (e.target as HTMLInputElement).value })}
                  disabled={!form.sipAmount}
                  class="mt-1 w-full disabled:bg-line/40 disabled:opacity-60"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Start date</span>
                <Input
                  type="date" required
                  value={form.startDate}
                  onInput={(e) => setForm({ ...form, startDate: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Contributor</span>
                <Input
                  required
                  value={form.paidBy}
                  onInput={(e) => setForm({ ...form, paidBy: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full"
                />
              </label>
            </div>
            {error && <p class="text-sm text-brick">{error}</p>}
            <div class="flex justify-end gap-2 pt-2">
              <Button type="button" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" variant="primary">
                {editing ? "Update investment" : "Save investment"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
