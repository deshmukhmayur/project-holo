import { useEffect, useState } from "preact/hooks";
import { ArrowLeft, Plus, Trash2 } from "lucide-preact";
import { convertMinor, formatMinor, formatRateBps, ratioToBps, toMinor } from "../lib/money";
import Badge from "./ui/Badge";
import Button from "./ui/Button";
import Card from "./ui/Card";
import Figure from "./ui/Figure";
import Input from "./ui/Input";
import Modal from "./ui/Modal";
import Select from "./ui/Select";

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
  const [loans, setLoans] = useState<LoanListItem[] | null>(null);
  const [rateBps, setRateBps] = useState<number | null>(null);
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
    void fetch("/api/exchange-rates")
      .then((r) => r.json())
      .then((rate) => setRateBps(rate.rateBps));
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

  if (loans === null) {
    return (
      <div class="space-y-5" aria-busy="true" aria-label="Loading loans">
        <div class="h-28 rounded-2xl bg-card border border-line shadow-soft animate-pulse" />
        <div class="h-32 rounded-2xl bg-card border border-line shadow-soft animate-pulse" />
      </div>
    );
  }

  if (detail) {
    return (
      <div class="space-y-5">
        <div class="flex items-center justify-between gap-4">
          <Button onClick={() => setDetail(null)}>
            <ArrowLeft size={14} aria-hidden="true" class="mr-1.5 inline -mt-0.5" />
            All loans
          </Button>
          <Button variant="destructive" onClick={() => deleteLoan(detail.loan.id)}>
            <Trash2 size={14} aria-hidden="true" class="mr-1.5 inline -mt-0.5" />
            Delete loan
          </Button>
        </div>

        <h1 class="font-display text-2xl font-semibold tracking-tight">{detail.loan.name}</h1>

        <Figure
          label="Outstanding"
          eyebrowClass="text-brick"
          aside={
            <Badge tone={detail.paidOff ? "moss" : "neutral"}>
              {detail.paidOff ? "paid off" : `${detail.schedule.length} months left`}
            </Badge>
          }
        >
          {formatMinor(detail.outstandingMinor, detail.loan.currency)}
        </Figure>

        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            ["EMI", formatMinor(detail.emiMinor, detail.loan.currency)],
            ["Total interest", formatMinor(detail.totalInterestMinor, detail.loan.currency)],
            ["Interest saved", formatMinor(detail.interestSavedMinor, detail.loan.currency)],
            ["Principal", formatMinor(detail.loan.principalMinor, detail.loan.currency)],
          ].map(([label, value]) => (
            <Card key={label} class="p-4">
              <div class="text-xs font-mono uppercase tracking-[0.14em] text-ink-soft">{label}</div>
              <div class="mt-1 font-mono tabular-nums font-semibold">{value}</div>
            </Card>
          ))}
        </div>
        {detail.paidOff && (
          <div class="rounded-2xl bg-moss-soft border border-moss text-moss px-4 py-3 text-sm">
            This loan is fully paid off.
          </div>
        )}

        <Card class="space-y-2">
          <h2 class="text-xs font-mono uppercase tracking-[0.18em] text-ink-soft">Prepayments</h2>
          {detail.prepayments.length === 0 && (
            <p class="text-sm text-ink-soft/60">None recorded.</p>
          )}
          {detail.prepayments.map((p) => (
            <div class="flex items-center justify-between text-sm border-b border-line py-1.5">
              <span class="text-ink-soft">{p.date}</span>
              <span class="font-mono tabular-nums">{cur(p.amountMinor)}</span>
              <button
                class="text-ink-soft/60 hover:text-brick focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-butter"
                onClick={() => deletePrepayment(p.id)}
                aria-label={`Delete prepayment on ${p.date}`}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
          {!detail.paidOff && (
            <form onSubmit={addPrepayment} class="flex gap-2 pt-2">
              <Input name="amount" type="number" step="0.01" min="0" required placeholder="Amount" class="w-32" />
              <Input name="date" type="date" required />
              <Button type="submit" variant="primary">Record</Button>
            </form>
          )}
        </Card>

        <h2 class="text-xs font-mono uppercase tracking-[0.18em] text-ink-soft">
          Amortization schedule · remaining {detail.schedule.length} months
        </h2>
        <Card pad={false} class="overflow-hidden">
          <div class="max-h-96 overflow-y-auto">
            <table class="w-full text-sm">
              <thead class="sticky top-0 bg-card">
                <tr class="text-left text-xs font-mono uppercase tracking-[0.14em] text-ink-soft border-b border-line">
                  <th class="py-3 px-4 font-medium">Month</th>
                  <th class="py-3 px-2 text-right font-medium">EMI</th>
                  <th class="py-3 px-2 text-right font-medium">Interest</th>
                  <th class="py-3 px-2 text-right font-medium">Principal</th>
                  <th class="py-3 px-4 text-right font-medium">Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {detail.schedule.map((row) => (
                  <tr class="border-b border-line last:border-b-0">
                    <td class="py-1.5 px-4 text-ink-soft">{row.month}</td>
                    <td class="py-1.5 px-2 text-right font-mono tabular-nums">{cur(row.emiMinor)}</td>
                    <td class="py-1.5 px-2 text-right font-mono tabular-nums text-ink-soft">{cur(row.interestMinor)}</td>
                    <td class="py-1.5 px-2 text-right font-mono tabular-nums">{cur(row.principalMinor)}</td>
                    <td class="py-1.5 px-4 text-right font-mono tabular-nums">{cur(row.outstandingMinor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    );
  }

  const active = loans.filter((l) => !l.paidOff);
  const totalOutstanding = active.reduce(
    (sum, l) => sum + (l.currency === "INR" ? l.outstandingMinor : convertMinor(l.outstandingMinor, rateBps ?? 830_000)),
    0,
  );

  return (
    <div class="space-y-5">
      <div class="flex items-center justify-between gap-4 flex-wrap">
        <h1 class="font-display text-2xl font-semibold tracking-tight">Loans</h1>
        <Button variant="primary" onClick={() => setShowForm(true)}>
          <Plus size={14} aria-hidden="true" class="mr-1.5 inline -mt-0.5" />
          Add loan
        </Button>
      </div>

      <Figure
        label="Total outstanding"
        eyebrowClass={totalOutstanding > 0 ? "text-brick" : undefined}
        aside={
          <Badge tone="neutral">
            {active.length} {active.length === 1 ? "loan" : "loans"} active
          </Badge>
        }
      >
        {formatMinor(totalOutstanding, "INR")}
      </Figure>

      {loans.length === 0 ? (
        <Card class="border-dashed text-center py-12 space-y-2">
          <p class="font-display text-xl font-semibold">No loans yet.</p>
          <p class="text-sm text-ink-soft">Add a loan to see its EMI and amortization schedule.</p>
        </Card>
      ) : (
        <div class="space-y-3">
          {loans.map((loan) => (
            <Card key={loan.id} class="flex items-center justify-between gap-4 flex-wrap">
              <button
                class="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-butter rounded-lg"
                onClick={() => openDetail(loan.id)}
              >
                <div class="font-medium">{loan.name}</div>
                <div class="text-sm text-ink-soft">
                  {formatMinor(loan.principalMinor, loan.currency)} @{" "}
                  {formatRateBps(loan.annualRateBps)} · {loan.tenureMonths} mo · {loan.paidBy}
                </div>
              </button>
              <div class="text-right">
                <div class="text-xs font-mono uppercase tracking-[0.14em] text-ink-soft">
                  {loan.paidOff ? "Paid off" : "Outstanding"}
                </div>
                <div class="font-mono tabular-nums font-semibold">
                  {loan.paidOff ? "—" : formatMinor(loan.outstandingMinor, loan.currency)}
                </div>
                <div class="text-xs text-ink-soft/60 font-mono">EMI {formatMinor(loan.emiMinor, loan.currency)}</div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {showForm && (
        <Modal title="Add Loan" onClose={() => setShowForm(false)}>
          <form onSubmit={submitLoan} class="space-y-3">
            <div class="grid grid-cols-2 gap-3">
              <label class="text-sm block col-span-2">
                <span class="text-ink-soft">Name</span>
                <Input
                  required
                  value={form.name}
                  onInput={(e) => setForm({ ...form, name: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Principal</span>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.principal}
                  onInput={(e) => setForm({ ...form, principal: (e.target as HTMLInputElement).value })}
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
                <span class="text-ink-soft">Annual rate (%)</span>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.annualRate}
                  onInput={(e) => setForm({ ...form, annualRate: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Tenure (months)</span>
                <Input
                  type="number"
                  min="1"
                  required
                  value={form.tenureMonths}
                  onInput={(e) => setForm({ ...form, tenureMonths: (e.target as HTMLInputElement).value })}
                  class="mt-1 w-full"
                />
              </label>
              <label class="text-sm block">
                <span class="text-ink-soft">Start date</span>
                <Input
                  type="date"
                  required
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
              <Button type="submit" variant="primary">Save loan</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
