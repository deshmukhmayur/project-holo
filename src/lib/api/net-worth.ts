import { getDb } from "../../db";
import { investments, loans } from "../../db/schema";
import { convertMinor } from "../money";
import { getCurrentRateBps } from "./expenses";
import { listLoans } from "./loans";

function db() {
  return getDb();
}

export type NetWorthSnapshot = {
  netWorthMinor: number;
  assetsMinor: number;
  liabilitiesMinor: number;
  investmentsByType: Record<string, number>;
  loansByLender: Record<string, number>;
};

export async function getNetWorthSnapshot(): Promise<NetWorthSnapshot> {
  const rateBps = await getCurrentRateBps();
  const investmentRows = await db().select().from(investments);
  const loanRows = await listLoans(true);

  const investmentsByType: Record<string, number> = {};
  let assetsMinor = 0;
  for (const inv of investmentRows) {
    const inrMinor =
      inv.currency === "INR"
        ? inv.currentValueMinor
        : convertMinor(inv.currentValueMinor, rateBps);
    investmentsByType[inv.type] = (investmentsByType[inv.type] ?? 0) + inrMinor;
    assetsMinor += inrMinor;
  }

  const loansByLender: Record<string, number> = {};
  let liabilitiesMinor = 0;
  for (const loan of loanRows) {
    const inrMinor =
      loan.currency === "INR"
        ? loan.outstandingMinor
        : convertMinor(loan.outstandingMinor, rateBps);
    loansByLender[loan.paidBy] = (loansByLender[loan.paidBy] ?? 0) + inrMinor;
    liabilitiesMinor += inrMinor;
  }

  return {
    netWorthMinor: assetsMinor - liabilitiesMinor,
    assetsMinor,
    liabilitiesMinor,
    investmentsByType,
    loansByLender,
  };
}
