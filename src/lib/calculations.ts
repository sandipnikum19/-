import { FirmSummary, Member, MemberSummary, MonthlyChartPoint, Transaction } from '../types';
import { formatMonthShort, getMonthSequence, getTodayDate, monthsElapsed } from './format';

export function computeMemberSummaries(
  members: Member[],
  transactions: Transaction[],
  selectedMonth: string,
  defaultInterestRate = 0
): MemberSummary[] {
  const activeTx = transactions.filter((tx) => tx.status === 'completed');
  const today = getTodayDate();

  const txByMember = new Map<string, Transaction[]>();
  for (const tx of activeTx) {
    const list = txByMember.get(tx.memberId);
    if (list) list.push(tx);
    else txByMember.set(tx.memberId, [tx]);
  }

  return members
    .map((member) => {
      const list = (txByMember.get(member.id) ?? []).sort((a, b) => a.date.localeCompare(b.date));
      let totalSaved = 0;
      let totalWithdrawn = 0;
      let totalRepaid = 0;
      let totalInterest = 0;
      let totalDividends = 0;
      let selectedMonthSaved = 0;
      let selectedMonthWithdrawn = 0;
      let selectedMonthRepaid = 0;
      let weightedRateSum = 0;
      let weightedPrincipal = 0;
      let estimatedAccruedInterest = 0;
      let lastWithdrawalDate = '';
      let lastWithdrawalNote = '';
      let lastWithdrawalGuarantor = '';
      let nextDueDate = '';

      for (const tx of list) {
        if (tx.type === 'deposit') {
          totalSaved += tx.amount;
          if (tx.month === selectedMonth) selectedMonthSaved += tx.amount;
        } else if (tx.type === 'withdrawal') {
          totalWithdrawn += tx.amount;
          if (tx.month === selectedMonth) selectedMonthWithdrawn += tx.amount;
          const rate = typeof tx.interestRate === 'number' ? tx.interestRate : defaultInterestRate;
          if (rate > 0) {
            weightedRateSum += tx.amount * rate;
            weightedPrincipal += tx.amount;
            const elapsed = Math.max(1, monthsElapsed(tx.date, today));
            estimatedAccruedInterest += Math.round((tx.amount * rate * elapsed) / 100);
          }
          if (!lastWithdrawalDate || tx.date >= lastWithdrawalDate) {
            lastWithdrawalDate = tx.date;
            lastWithdrawalNote = tx.note || '';
            lastWithdrawalGuarantor = tx.guarantorName || '';
          }
          if (tx.dueDate && (!nextDueDate || tx.dueDate > nextDueDate)) {
            nextDueDate = tx.dueDate;
          }
        } else if (tx.type === 'repayment') {
          totalRepaid += tx.amount;
          if (tx.month === selectedMonth) selectedMonthRepaid += tx.amount;
        } else if (tx.type === 'interest') {
          totalInterest += tx.amount;
        } else if (tx.type === 'dividend') {
          totalDividends += tx.amount;
        }
      }

      const pendingDue = Math.max(0, totalWithdrawn - totalRepaid);
      const netBalance = totalSaved - pendingDue;

      const activeInterestRate =
        pendingDue > 0
          ? weightedPrincipal > 0
            ? Number((weightedRateSum / weightedPrincipal).toFixed(2))
            : defaultInterestRate
          : 0;

      // Reducing-balance monthly interest on current pending principal
      const monthlyInterestDue =
        pendingDue > 0 && activeInterestRate > 0
          ? Math.round((pendingDue * activeInterestRate) / 100)
          : 0;

      const estimatedInterestPending =
        pendingDue > 0 ? Math.max(0, estimatedAccruedInterest - totalInterest) : 0;

      const isOverdue = pendingDue > 0 && !!nextDueDate && nextDueDate < today;

      let selectedMonthStatus: 'paid' | 'partial' | 'pending' = 'pending';
      if (selectedMonthSaved >= member.monthlyCommitment) {
        selectedMonthStatus = 'paid';
      } else if (selectedMonthSaved > 0) {
        selectedMonthStatus = 'partial';
      }

      return {
        member,
        totalSaved,
        totalWithdrawn,
        totalRepaid,
        totalInterest,
        totalDividends,
        pendingDue,
        netBalance,
        selectedMonthSaved,
        selectedMonthWithdrawn,
        selectedMonthRepaid,
        selectedMonthStatus,
        selectedMonthShortfall: Math.max(0, member.monthlyCommitment - selectedMonthSaved),
        transactionCount: list.length,
        activeInterestRate,
        monthlyInterestDue,
        estimatedAccruedInterest,
        estimatedInterestPending,
        lastWithdrawalDate,
        lastWithdrawalNote,
        lastWithdrawalGuarantor,
        nextDueDate: pendingDue > 0 ? nextDueDate : '',
        isOverdue,
      };
    })
    .sort((a, b) => a.member.memberCode.localeCompare(b.member.memberCode, undefined, { numeric: true }));
}

export function computeFirmSummary(
  memberSummaries: MemberSummary[],
  transactions: Transaction[],
  selectedMonth: string
): FirmSummary {
  const activeTx = transactions.filter((tx) => tx.status === 'completed');

  let totalSavings = 0;
  let totalWithdrawn = 0;
  let totalRepaid = 0;
  let totalInterest = 0;
  let totalDividends = 0;
  let selectedMonthCollected = 0;
  let selectedMonthWithdrawn = 0;
  let selectedMonthRepaid = 0;
  let selectedMonthInterest = 0;

  for (const tx of activeTx) {
    switch (tx.type) {
      case 'deposit':
        totalSavings += tx.amount;
        if (tx.month === selectedMonth) selectedMonthCollected += tx.amount;
        break;
      case 'withdrawal':
        totalWithdrawn += tx.amount;
        if (tx.month === selectedMonth) selectedMonthWithdrawn += tx.amount;
        break;
      case 'repayment':
        totalRepaid += tx.amount;
        if (tx.month === selectedMonth) selectedMonthRepaid += tx.amount;
        break;
      case 'interest':
        totalInterest += tx.amount;
        if (tx.month === selectedMonth) selectedMonthInterest += tx.amount;
        break;
      case 'dividend':
        totalDividends += tx.amount;
        break;
    }
  }

  const outstandingDue = Math.max(0, totalWithdrawn - totalRepaid);
  const availableBalance = totalSavings + totalRepaid + totalInterest - totalWithdrawn - totalDividends;

  const activeMembers = memberSummaries.filter((m) => m.member.status === 'active');
  const totalMonthlyTarget = activeMembers.reduce((sum, m) => sum + m.member.monthlyCommitment, 0);

  let selectedMonthPaidCount = 0;
  let selectedMonthPartialCount = 0;
  let selectedMonthPendingCount = 0;

  for (const ms of activeMembers) {
    if (ms.selectedMonthStatus === 'paid') selectedMonthPaidCount++;
    else if (ms.selectedMonthStatus === 'partial') selectedMonthPartialCount++;
    else selectedMonthPendingCount++;
  }

  const borrowers = memberSummaries.filter((ms) => ms.pendingDue > 0);
  const monthlyInterestExpected = borrowers.reduce((sum, ms) => sum + ms.monthlyInterestDue, 0);

  return {
    totalSavings,
    totalWithdrawn,
    totalRepaid,
    totalInterest,
    totalDividends,
    outstandingDue,
    availableBalance,
    activeMemberCount: activeMembers.length,
    totalMonthlyTarget,
    selectedMonthCollected,
    selectedMonthWithdrawn,
    selectedMonthRepaid,
    selectedMonthInterest,
    selectedMonthPaidCount,
    selectedMonthPartialCount,
    selectedMonthPendingCount,
    activeBorrowerCount: borrowers.length,
    monthlyInterestExpected,
  };
}

export function computeMonthlySeries(
  transactions: Transaction[],
  endMonth: string,
  monthsCount = 6
): MonthlyChartPoint[] {
  const activeTx = transactions.filter((tx) => tx.status === 'completed');
  const months = getMonthSequence(endMonth, monthsCount);
  const firstMonth = months[0];

  let priorBalance = 0;
  const bucketMap = new Map<string, { deposits: number; withdrawals: number; repayments: number; interest: number; dividends: number }>();

  for (const m of months) {
    bucketMap.set(m, { deposits: 0, withdrawals: 0, repayments: 0, interest: 0, dividends: 0 });
  }

  for (const tx of activeTx) {
    if (tx.month < firstMonth) {
      if (tx.type === 'deposit' || tx.type === 'repayment' || tx.type === 'interest') priorBalance += tx.amount;
      else priorBalance -= tx.amount;
      continue;
    }
    const bucket = bucketMap.get(tx.month);
    if (!bucket) continue;
    if (tx.type === 'deposit') bucket.deposits += tx.amount;
    else if (tx.type === 'withdrawal') bucket.withdrawals += tx.amount;
    else if (tx.type === 'repayment') bucket.repayments += tx.amount;
    else if (tx.type === 'interest') bucket.interest += tx.amount;
    else if (tx.type === 'dividend') bucket.dividends += tx.amount;
  }

  let runningBalance = priorBalance;
  return months.map((m) => {
    const b = bucketMap.get(m)!;
    const netCashflow = b.deposits + b.repayments + b.interest - b.withdrawals - b.dividends;
    runningBalance += netCashflow;
    return {
      month: m,
      label: formatMonthShort(m),
      deposits: b.deposits,
      withdrawals: b.withdrawals,
      repayments: b.repayments,
      interest: b.interest,
      netCashflow,
      runningBalance,
    };
  });
}

export function buildMemberMonthMatrix(
  transactions: Transaction[],
  months: string[]
): Map<string, Map<string, { saved: number; withdrawn: number; repaid: number }>> {
  const matrix = new Map<string, Map<string, { saved: number; withdrawn: number; repaid: number }>>();
  const monthSet = new Set(months);

  for (const tx of transactions) {
    if (tx.status !== 'completed' || !monthSet.has(tx.month)) continue;
    let row = matrix.get(tx.memberId);
    if (!row) {
      row = new Map();
      matrix.set(tx.memberId, row);
    }
    let cell = row.get(tx.month);
    if (!cell) {
      cell = { saved: 0, withdrawn: 0, repaid: 0 };
      row.set(tx.month, cell);
    }
    if (tx.type === 'deposit') cell.saved += tx.amount;
    else if (tx.type === 'withdrawal') cell.withdrawn += tx.amount;
    else if (tx.type === 'repayment') cell.repaid += tx.amount;
  }

  return matrix;
}
