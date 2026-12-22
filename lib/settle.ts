// ===== settlement algorithm: who owes whom, with minimum transfers =====
import type { Member, Expense } from './types';

export interface Balance {
  memberId: string;
  name: string;
  paid: number;
  share: number;
  net: number; // >0 → باید دریافت کند، <0 → باید بدهد
}

export interface Transfer {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
}

export function computeBalances(members: Member[], expenses: Expense[]): Balance[] {
  const balances: Record<string, { paid: number; share: number }> = {};
  for (const m of members) balances[m.id] = { paid: 0, share: 0 };

  for (const e of expenses) {
    if (balances[e.payerId]) balances[e.payerId].paid += e.amount;

    if (e.shares && Object.keys(e.shares).length > 0) {
      // تقسیم نامساوی: سهم دقیق هر عضو از قبل تعیین شده
      for (const p of e.participantIds) {
        const s = e.shares[p];
        if (typeof s === 'number' && balances[p]) balances[p].share += s;
      }
    } else {
      // تقسیم برابر
      const count = e.participantIds.length || 1;
      const per = e.amount / count;
      for (const p of e.participantIds) {
        if (balances[p]) balances[p].share += per;
      }
    }
  }

  return members.map((m) => {
    const b = balances[m.id] || { paid: 0, share: 0 };
    return {
      memberId: m.id,
      name: m.name,
      paid: Math.round(b.paid),
      share: Math.round(b.share),
      net: Math.round(b.paid - b.share),
    };
  });
}

export function computeTransfers(balances: Balance[]): Transfer[] {
  // greedy: largest debtor pays largest creditor
  const creditors = balances
    .filter((b) => b.net > 0.5)
    .map((b) => ({ id: b.memberId, name: b.name, amt: b.net }))
    .sort((a, b) => b.amt - a.amt);
  const debtors = balances
    .filter((b) => b.net < -0.5)
    .map((b) => ({ id: b.memberId, name: b.name, amt: -b.net }))
    .sort((a, b) => b.amt - a.amt);

  const transfers: Transfer[] = [];
  let i = 0,
    j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amt, creditors[j].amt);
    if (pay > 0.5) {
      transfers.push({
        fromId: debtors[i].id,
        fromName: debtors[i].name,
        toId: creditors[j].id,
        toName: creditors[j].name,
        amount: Math.round(pay),
      });
    }
    debtors[i].amt -= pay;
    creditors[j].amt -= pay;
    if (debtors[i].amt <= 0.5) i++;
    if (creditors[j].amt <= 0.5) j++;
  }
  return transfers;
}
