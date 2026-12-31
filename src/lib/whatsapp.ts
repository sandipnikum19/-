import { Firm, MemberSummary, Transaction } from '../types';
import {
  amountToWordsINR,
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
} from './format';

/**
 * Normalizes an Indian mobile number into WhatsApp digits format (91XXXXXXXXXX).
 * Returns null if fewer than 10 valid digits are present.
 */
export function normalizeIndianPhone(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length > 12) return digits.slice(-12);
  return null;
}

export function buildWhatsAppSendUrl(phone: string, text: string): string {
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) return buildWhatsAppShareUrl(text);
  return `https://api.whatsapp.com/send?phone=${normalized}&text=${encodeURIComponent(text)}`;
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
}

export function buildTransactionAlertMessage(params: {
  transaction: Transaction;
  firm: Firm;
  memberSummary?: MemberSummary;
  availableBalance?: number;
}): string {
  const { transaction, firm, memberSummary, availableBalance } = params;
  const isVoid = transaction.status === 'voided';
  const memberTag = transaction.memberCode
    ? `${transaction.memberName} (${transaction.memberCode})`
    : transaction.memberName;

  if (transaction.type === 'withdrawal') {
    const lines = [
      `*${firm.name}*`,
      `*पैसे काढल्याची सूचना (Withdraw Alert)*${isVoid ? ' [VOIDED]' : ''}`,
      `----------------------------`,
      `सदस्य *${memberTag}* यांनी आपल्या *${firm.name}* मधून *${formatINR(transaction.amount)}* काढले आहेत.`,
      ``,
      `रक्कम शब्दात: ${amountToWordsINR(transaction.amount)}`,
      `तारीख: ${formatDateDisplay(transaction.date)} (${formatMonthLabel(transaction.month)})`,
      `पावती क्र.: ${transaction.receiptNo || transaction.id.slice(0, 10)}`,
      `माध्यम: ${transaction.paymentMode}${transaction.referenceNo ? ` (Ref: ${transaction.referenceNo})` : ''}`,
    ];
    if (transaction.dueDate) {
      lines.push(`परतफेड तारीख: ${formatDateDisplay(transaction.dueDate)}`);
    }
    if (transaction.guarantorName) {
      lines.push(`साक्षीदार (Witness): ${transaction.guarantorName}`);
    }
    if (transaction.approvedBy) {
      lines.push(`मंजुरी (Approved By): ${transaction.approvedBy}`);
    }
    if (transaction.handledBy) {
      lines.push(`दिले कोणी: ${transaction.handledBy}`);
    }
    if (transaction.note) {
      lines.push(`कारण / नोंद: ${transaction.note}`);
    }
    lines.push(`----------------------------`);
    if (memberSummary) {
      lines.push(`${transaction.memberName} एकूण जमा: ${formatINR(memberSummary.totalSaved)}`);
      lines.push(`${transaction.memberName} एकूण बाकी: ${formatINR(memberSummary.pendingDue)}`);
    }
    if (typeof availableBalance === 'number') {
      lines.push(`उपलब्ध शिल्लक निधी: ${formatINR(availableBalance)}`);
    }
    lines.push(``);
    lines.push(`कृपया सर्व सदस्यांनी नोंद घ्यावी.`);
    return lines.join('\n');
  }

  const titleMap: Record<Transaction['type'], string> = {
    deposit: 'जमा पावती (Deposit)',
    withdrawal: 'पैसे काढल्याची सूचना (Withdraw)',
    repayment: 'परत जमा पावती (Return)',
    interest: 'इतर नोंद',
    dividend: 'वाटप पावती (Payout)',
  };

  const actionLineMap: Record<Transaction['type'], string> = {
    deposit: `सदस्य *${memberTag}* यांनी *${formatINR(transaction.amount)}* जमा (Deposit) केले आहेत.`,
    withdrawal: `सदस्य *${memberTag}* यांनी *${formatINR(transaction.amount)}* काढले (Withdraw) आहेत.`,
    repayment: `सदस्य *${memberTag}* यांनी काढलेले *${formatINR(transaction.amount)}* परत जमा केले आहेत.`,
    interest: `सदस्य *${memberTag}* नोंद: *${formatINR(transaction.amount)}*.`,
    dividend: `सदस्य *${memberTag}* यांना *${formatINR(transaction.amount)}* वाटप केले आहेत.`,
  };

  const lines = [
    `*${firm.name}*`,
    `*${titleMap[transaction.type]}*${isVoid ? ' [VOIDED]' : ''}`,
    `----------------------------`,
    actionLineMap[transaction.type],
    ``,
    `तारीख: ${formatDateDisplay(transaction.date)} (${formatMonthLabel(transaction.month)})`,
    `पावती क्र.: ${transaction.receiptNo || transaction.id.slice(0, 10)}`,
    `रक्कम: ${formatINR(transaction.amount)} (${amountToWordsINR(transaction.amount)})`,
    `माध्यम: ${transaction.paymentMode}${transaction.referenceNo ? ` (Ref: ${transaction.referenceNo})` : ''}`,
  ];
  if (transaction.handledBy) {
    lines.push(`नोंद घेणार: ${transaction.handledBy}`);
  }
  if (transaction.note) {
    lines.push(`नोंद: ${transaction.note}`);
  }
  if (memberSummary || typeof availableBalance === 'number') {
    lines.push(`----------------------------`);
    if (memberSummary) {
      lines.push(`एकूण जमा: ${formatINR(memberSummary.totalSaved)}`);
      lines.push(`काढलेली बाकी: ${formatINR(memberSummary.pendingDue)}`);
    }
    if (typeof availableBalance === 'number') {
      lines.push(`उपलब्ध शिल्लक निधी: ${formatINR(availableBalance)}`);
    }
  }
  return lines.join('\n');
}

export function buildMonthlyWithdrawalsMessage(params: {
  firm: Firm;
  month: string;
  transactions: Transaction[];
  availableBalance: number;
}): string {
  const { firm, month, transactions, availableBalance } = params;
  const completedInMonth = transactions.filter(
    (tx) => tx.status === 'completed' && tx.month === month
  );
  const withdrawals = completedInMonth
    .filter((tx) => tx.type === 'withdrawal')
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalWithdrawn = withdrawals.reduce((s, tx) => s + tx.amount, 0);
  const totalDeposited = completedInMonth
    .filter((tx) => tx.type === 'deposit')
    .reduce((s, tx) => s + tx.amount, 0);
  const totalReturned = completedInMonth
    .filter((tx) => tx.type === 'repayment')
    .reduce((s, tx) => s + tx.amount, 0);

  const lines = [
    `*${firm.name}*`,
    `*${formatMonthLabel(month, true)} — मासिक काढलेल्या पैशांचा तपशील*`,
    `----------------------------`,
  ];

  if (withdrawals.length === 0) {
    lines.push(`या महिन्यात कोणत्याही सदस्याने पैसे काढलेले नाहीत.`);
  } else {
    lines.push(`या महिन्यात खालील सदस्यांनी पैसे काढले आहेत:`);
    lines.push(``);
    withdrawals.forEach((tx, idx) => {
      const codePart = tx.memberCode ? ` (${tx.memberCode})` : '';
      const notePart = tx.note ? ` · ${tx.note}` : '';
      lines.push(
        `${idx + 1}. *${tx.memberName}${codePart}* — *${formatINR(tx.amount)}* (${formatDateDisplay(tx.date)})${notePart}`
      );
    });
  }

  lines.push(``);
  lines.push(`----------------------------`);
  lines.push(`*या महिन्यात एकूण काढले (Withdraw):* ${formatINR(totalWithdrawn)}`);
  lines.push(`*या महिन्यात एकूण जमा (Deposit):* ${formatINR(totalDeposited)}`);
  if (totalReturned > 0) {
    lines.push(`*या महिन्यात परत जमा (Return):* ${formatINR(totalReturned)}`);
  }
  lines.push(`*उपलब्ध शिल्लक निधी:* ${formatINR(availableBalance)}`);
  lines.push(``);
  lines.push(`कृपया सर्व सदस्यांनी या माहितीची नोंद घ्यावी.`);

  return lines.join('\n');
}

export function buildWithdrawalReminderMessage(params: {
  firm: Firm;
  memberSummary: MemberSummary;
}): string {
  const { firm, memberSummary } = params;
  const { member } = memberSummary;
  const lines = [
    `*${firm.name}*`,
    `*परतफेड स्मरणपत्र (Return Reminder)*`,
    `----------------------------`,
    `नमस्कार *${member.name}* (${member.memberCode}),`,
    ``,
    `आपण आपल्या सहायता निधीमधून घेतलेल्या रकमेपैकी *${formatINR(memberSummary.pendingDue)}* येणे बाकी आहे.`,
  ];
  if (memberSummary.nextDueDate) {
    lines.push(
      memberSummary.isOverdue
        ? `परतफेडीची तारीख: *${formatDateDisplay(memberSummary.nextDueDate)}* (मुदत संपली आहे)`
        : `परतफेडीची तारीख: *${formatDateDisplay(memberSummary.nextDueDate)}*`
    );
  }
  lines.push(`एकूण जमा (Deposit): ${formatINR(memberSummary.totalSaved)}`);
  lines.push(`----------------------------`);
  lines.push(`कृपया आपल्या सोयीनुसार ही रक्कम परत जमा करावी. धन्यवाद!`);
  return lines.join('\n');
}
