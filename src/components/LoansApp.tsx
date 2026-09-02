import { useEffect, useState } from "preact/hooks";
import { ArrowLeft, Trash2 } from "lucide-preact";
import { formatMinor, formatRateBps, ratioToBps, toMinor } from "../lib/money";

const CURRENCIES = ["INR", "USD"] as const;

type AmortRow = {
  month: number;
  emiMinor: number;
  interestMinor: number;
  principalMinor: number;
  outstandingMinor: number;
};

type LoanListItem = {
  id: number;
  name: string;
  principalMinor: number;
  currency: "INR" | "USD";
  annualRateBps: number;
  tenureMonths: number;
  startDate: string;
  paidBy: string;
  emiMinor: number;
  outstandingMinor: number;
  paidOff: boolean;
};

type Prepayment = {
  id: number;
  amountMinor: number;
  date: string;
};

type LoanDetail = {
  loan: LoanListItem;
  emiMinor: number;
  schedule: AmortRow[];
  outstandingMinor: number;
  paidOff: boolean;
  totalInterestMinor: number;
  interestSavedMinor: number;
  prepayments: Prepayment[];
};

export default function LoansApp() {
  const [loans, setLoans] = useState<LoanListItem[]>([]);
  const [detail, setDetail] = useState<LoanDetail | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    principal: "",
    currency: "INR",
    annualRate: "",
    tenureMonths: "",
    startDate: new Date().toISOString().slice(0, 10),
    paidBy: "",
  });

  const loadLoans = async () => {
    setLoans(await fetch("/api/loans?includePaidOff=1").then((r) => r.json()));
  };

  useEffect(() => {
    void loadLoans();
  }, []);

  const openDetail = async (id: number) => {
    setDetail(await fetch(`/api/loans/${id}`).then((r) => r.json()));
  };

  const submitLoan = async (e: Event) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/loans", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        principalMinor: toMinor(parseFloat(form.principal)),
        currency: form.currency,
        annualRateBps: ratioToBps(parseFloat(form.annualRate) / 100),
        tenureMonths: parseInt(form.tenureMonths, 10),
        startDate: form.startDate,
        paidBy: form.paidBy,
      }),
    });
    if (!res.ok) {
      const err = await res.json();
      setError(err.details?.[0]?.message ?? err.error);
      return;
    }
    setShowForm(false);
    setForm({ ...form, name: "", principal: "", annualRate: "", tenureMonths: "" });
    await loadLoans();
  };

  const deleteLoan = async (id: number) => {
    await fetch(`/api/loans/${id}`, { method: "DELETE" });
    if (detail?.loan.id === id) setDetail(null);
    await loadLoans();
  };

  const addPrepayment = async (e: Event) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const res = await fetch(`/api/loans/${detail!.loan.id}/prepayments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        amountMinor: toMinor(parseFloat(String(fd.get("amount")))),
        date: String(fd.get("date")),
      }),
    });
    if (res.ok) {
      (e.target as HTMLFormElement).reset();
      await openDetail(detail!.loan.id);
      await loadLoans();
    }
  };

  const deletePrepayment = async (pid: number) => {
    await fetch(`/api/loans/${detail!.loan.id}/prepayments/${pid}`, { method: "DELETE" });
    await openDetail(detail!.loan.id);
    await loadLoans();
  };

  const cur = (m: number) => formatMinor(m, detail?.loan.currency ?? "INR");

  if (detail) {
    return (
      <div class="space-y-4">
        <div class="flex items-center justify-between gap-4">
          <button
            class="text-sm text-ink-soft hover:text-ink"
            onClick={() => setDetail(null)}
          >
            <ArrowLeft size={14} aria-hidden="true" class="inline -mt-0.5 mr-1" />
            All loans
          </button>
          <button
            class="text-sm text-ink-soft/60 hover:text-brick"
            onClick={() => deleteLoan(detail.loan.id)}
          >
            Delete loan
          </button>
        </div>
        <h1 class="text-2xl font-semibold">{detail.loan.name}</h1>

        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            ["EMI", cur(detail.emiMinor)],
            ["Outstanding", cur(detail.outstandingMinor)],
            ["Total interest", cur(detail.totalInterestMinor)],
            ["Interest saved", cur(detail.interestSavedMinor)],
          ].map(([label, value]) => (
            <div class="rounded border border-line bg-card p-3">
              <div class="text-xs text-ink-soft">{label}</div>
              <div class="font-semibold">{value}</div>
            </div>
          ))}
        </div>
        {detail.paidOff && (
          <div class="rounded bg-moss-soft border border-moss text-moss px-3 py-2 text-sm">
            This loan is fully paid off.
          </div>
        )}

        <div class="rounded border border-line bg-card p-4 space-y-2">
          <h2 class="font-medium text-sm">Prepayments</h2>
          {detail.prepayments.length === 0 && (
            <p class="text-sm text-ink-soft/60">None recorded.</p>
          )}
          {detail.prepayments.map((p) => (
            <div class="flex items-center justify-between text-sm border-b border-line py-1">
              <span>{p.date}</span>
              <span class="font-medium">{cur(p.amountMinor)}</span>
              <button
                class="text-ink-soft/60 hover:text-brick"
                onClick={() => deletePrepayment(p.id)}
                aria-label="Delete prepayment"
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
          {!detail.paidOff && (
            <form onSubmit={addPrepayment} class="flex gap-2 pt-2">
              <input
                name="amount"
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="Amount"
                class="rounded border border-line-strong px-2 py-1.5 text-sm w-32"
              />
              <input
                name="date"
                type="date"
                required
                class="rounded border border-line-strong px-2 py-1.5 text-sm"
              />
              <button class="rounded bg-ink text-paper px-3 py-1.5 text-sm hover:bg-ink/85">
                Record
              </button>
            </form>
          )}
        </div>

        <h2 class="font-medium text-sm">
          Amortization schedule (remaining {detail.schedule.length} months)
        </h2>
        <div class="max-h-96 overflow-y-auto rounded border border-line bg-card">
          <table class="w-full text-sm">
            <thead class="sticky top-0 bg-card">
              <tr class="text-left text-ink-soft border-b border-line">
                <th class="py-2 px-2 font-medium">Month</th>
                <th class="py-2 px-2 text-right font-medium">EMI</th>
                <th class="py-2 px-2 text-right font-medium">Interest</th>
                <th class="py-2 px-2 text-right font-medium">Principal</th>
                <th class="py-2 px-2 text-right font-medium">Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {detail.schedule.map((row) => (
                <tr class="border-b border-line">
                  <td class="py-1.5 px-2">{row.month}</td>
                  <td class="py-1.5 px-2 text-right">{cur(row.emiMinor)}</td>
                  <td class="py-1.5 px-2 text-right text-ink-soft">{cur(row.interestMinor)}</td>
                  <td class="py-1.5 px-2 text-right">{cur(row.principalMinor)}</td>
                  <td class="py-1.5 px-2 text-right">{cur(row.outstandingMinor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-4 flex-wrap">
        <h1 class="text-2xl font-semibold">Loans</h1>
        <button
          class="rounded bg-ink text-paper px-4 py-2 text-sm hover:bg-ink/85"
          onClick={() => setShowForm(true)}
        >
          + Add Loan
        </button>
      </div>

      {loans.length === 0 ? (
        <div class="rounded border border-dashed border-line-strong p-10 text-center text-ink-soft">
          No loans yet. Add a loan to see its derived EMI and amortization schedule.
        </div>
      ) : (
        <div class="space-y-2">
          {loans.map((loan) => (
            <div class="rounded border border-line bg-card p-4 flex items-center justify-between gap-4 flex-wrap">
              <button class="text-left" onClick={() => openDetail(loan.id)}>
                <div class="font-medium">{loan.name}</div>
                <div class="text-sm text-ink-soft">
                  {formatMinor(loan.principalMinor, loan.currency)} @{" "}
                  {formatRateBps(loan.annualRateBps)} · {loan.tenureMonths} mo · {loan.paidBy}
                </div>
              </button>
              <div class="text-right">
                <div class="text-xs text-ink-soft">
                  {loan.paidOff ? "Paid off" : "Outstanding"}
                </div>
                <div class="font-semibold">
                  {loan.paidOff ? "—" : formatMinor(loan.outstandingMinor, loan.currency)}
                </div>
                <div class="text-xs text-ink-soft/60">EMI {formatMinor(loan.emiMinor, loan.currency)}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div
          class="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50"
          onClick={(e) => e.target === e.currentTarget && setShowForm(false)}
        >
          <form
            class="bg-card rounded-2xl shadow-lg p-6 w-full max-w-md space-y-3"
            onSubmit={submitLoan}
          >
            <h2 class="text-lg font-semibold">Add Loan</h2>
            <div class="grid grid-cols-2 gap-3">
              <label class="text-sm block col-span-2">
                <span class="text-ink-soft">Name</span>
                <input
                  required
                  value={form.name}
                  onInput={(e) => setForm({ ...form, name: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Principal</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.principal}
                  onInput={(e) => setForm({ ...form, principal: (e.target as HTMLInputElement).value })}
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
                  {CURRENCIES.map((c) => (
                    <option value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Annual rate (%)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.annualRate}
                  onInput={(e) => setForm({ ...form, annualRate: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Tenure (months)</span>
                <input
                  type="number"
                  min="1"
                  required
                  value={form.tenureMonths}
                  onInput={(e) => setForm({ ...form, tenureMonths: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full rounded border border-line-strong px-2 py-1.5"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Start date</span>
                <input
                  type="date"
                  required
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
