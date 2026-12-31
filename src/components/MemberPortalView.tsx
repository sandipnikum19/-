import { useMemo, useState } from 'react';
import {
  Eye,
  FileText,
  Image as ImageIcon,
  LogOut,
  MessageCircle,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { Firm, Language, Member, Transaction, TransactionType } from '../types';
import { getPaymentModeLabel, getTypeLabel } from '../lib/i18n';
import { formatDateDisplay, formatINR, formatMonthLabel } from '../lib/format';
import { buildWhatsAppShareUrl } from '../lib/whatsapp';
import { PWAInstallButton } from './PWAInstallButton';

interface MemberPortalViewProps {
  firm: Firm;
  ownMember: Member | null;
  transactions: Transaction[];
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onSignOut: () => void;
  onViewReceipt: (tx: Transaction) => void;
  userPhone?: string | null;
}

interface MemberLedgerRow {
  memberId: string;
  memberName: string;
  memberCode: string;
  deposited: number;
  withdrawn: number;
  repaid: number;
  dividend: number;
  pendingDue: number;
  lastWithdrawalDate: string;
  entryCount: number;
}

export function MemberPortalView({
  firm,
  ownMember,
  transactions,
  language,
  onLanguageChange,
  onSignOut,
  onViewReceipt,
  userPhone,
}: MemberPortalViewProps) {
  const isMr = language === 'mr';
  const [activeTab, setActiveTab] = useState<'my' | 'transparency'>('my');

  // Permission request state (WhatsApp message composer)
  const [reqAmount, setReqAmount] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [reqDueDate, setReqDueDate] = useState('');

  // Transparency ledger filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');

  const completedTx = useMemo(
    () => transactions.filter((tx) => tx.status === 'completed'),
    [transactions]
  );

  // Own personal transactions
  const myTransactions = useMemo(() => {
    if (!ownMember) return [];
    return transactions.filter((tx) => tx.memberId === ownMember.id);
  }, [transactions, ownMember]);

  const myStats = useMemo(() => {
    let deposited = 0;
    let withdrawn = 0;
    let repaid = 0;
    let dividend = 0;
    for (const tx of myTransactions) {
      if (tx.status !== 'completed') continue;
      if (tx.type === 'deposit') deposited += tx.amount;
      else if (tx.type === 'withdrawal') withdrawn += tx.amount;
      else if (tx.type === 'repayment') repaid += tx.amount;
      else if (tx.type === 'dividend') dividend += tx.amount;
    }
    const pendingDue = Math.max(0, withdrawn - repaid);
    const netBalance = deposited - dividend - pendingDue;
    return { deposited, withdrawn, repaid, dividend, pendingDue, netBalance };
  }, [myTransactions]);

  // Overall firm transparency stats (computed strictly from firm transactions, zero phone numbers)
  const firmStats = useMemo(() => {
    let totalDeposited = 0;
    let totalWithdrawn = 0;
    let totalRepaid = 0;
    let totalDividend = 0;
    let totalInterest = 0;
    for (const tx of completedTx) {
      if (tx.type === 'deposit') totalDeposited += tx.amount;
      else if (tx.type === 'withdrawal') totalWithdrawn += tx.amount;
      else if (tx.type === 'repayment') totalRepaid += tx.amount;
      else if (tx.type === 'dividend') totalDividend += tx.amount;
      else if (tx.type === 'interest') totalInterest += tx.amount;
    }
    const totalPending = Math.max(0, totalWithdrawn - totalRepaid);
    const availablePool = totalDeposited + totalInterest + totalRepaid - totalWithdrawn - totalDividend;
    return { totalDeposited, totalWithdrawn, totalRepaid, totalDividend, totalPending, availablePool };
  }, [completedTx]);

  // Member-wise withdrawal summary (no phone numbers exposed!)
  const memberBreakdown = useMemo<MemberLedgerRow[]>(() => {
    const map = new Map<string, MemberLedgerRow>();
    for (const tx of completedTx) {
      let row = map.get(tx.memberId);
      if (!row) {
        row = {
          memberId: tx.memberId,
          memberName: tx.memberName || 'Member',
          memberCode: tx.memberCode || '',
          deposited: 0,
          withdrawn: 0,
          repaid: 0,
          dividend: 0,
          pendingDue: 0,
          lastWithdrawalDate: '',
          entryCount: 0,
        };
        map.set(tx.memberId, row);
      }
      row.entryCount += 1;
      if (tx.type === 'deposit') row.deposited += tx.amount;
      else if (tx.type === 'withdrawal') {
        row.withdrawn += tx.amount;
        if (tx.date > row.lastWithdrawalDate) row.lastWithdrawalDate = tx.date;
      } else if (tx.type === 'repayment') row.repaid += tx.amount;
      else if (tx.type === 'dividend') row.dividend += tx.amount;
    }
    const rows = Array.from(map.values()).map((r) => ({
      ...r,
      pendingDue: Math.max(0, r.withdrawn - r.repaid),
    }));
    return rows.sort((a, b) => {
      if (b.pendingDue !== a.pendingDue) return b.pendingDue - a.pendingDue;
      if (b.withdrawn !== a.withdrawn) return b.withdrawn - a.withdrawn;
      return a.memberName.localeCompare(b.memberName);
    });
  }, [completedTx]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      if (tx.month) set.add(tx.month);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const filteredFirmLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (monthFilter !== 'all' && tx.month !== monthFilter) return false;
      if (!q) return true;
      return (
        tx.memberName.toLowerCase().includes(q) ||
        (tx.memberCode || '').toLowerCase().includes(q) ||
        (tx.receiptNo || '').toLowerCase().includes(q) ||
        (tx.approvedBy || '').toLowerCase().includes(q) ||
        (tx.guarantorName || '').toLowerCase().includes(q) ||
        (tx.note || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, typeFilter, monthFilter, searchQuery]);

  // WhatsApp permission request message
  const parsedReqAmount = Number(reqAmount);
  const canRequest = Number.isFinite(parsedReqAmount) && parsedReqAmount > 0;
  const permissionMessage = useMemo(() => {
    const who = ownMember
      ? `${ownMember.name} (${ownMember.memberCode})`
      : userPhone || 'Member';
    const amtText = canRequest ? formatINR(parsedReqAmount) : '₹____';
    const lines = [
      `*${firm.name}*`,
      `*पैसे काढण्यासाठी परवानगी विनंती (Withdrawal Permission Request)*`,
      `----------------------------`,
      `नमस्कार अध्यक्ष / खजिनदार / सचिव,`,
      `मी *${who}* आपल्या सहायता निधीमधून *${amtText}* काढण्यासाठी परवानगी मागत आहे.`,
    ];
    if (reqReason.trim()) lines.push(`कारण: ${reqReason.trim()}`);
    if (reqDueDate) lines.push(`परत करण्याची अंदाजे तारीख: ${formatDateDisplay(reqDueDate)}`);
    if (ownMember) {
      lines.push(`माझी एकूण जमा: ${formatINR(myStats.deposited)}`);
      lines.push(`माझी सध्याची बाकी: ${formatINR(myStats.pendingDue)}`);
    }
    lines.push(`उपलब्ध फर्म निधी: ${formatINR(firmStats.availablePool)}`);
    lines.push(`----------------------------`);
    lines.push(`कृपया आपली मंजुरी (Approval) द्यावी.`);
    return lines.join('\n');
  }, [firm.name, ownMember, userPhone, canRequest, parsedReqAmount, reqReason, reqDueDate, myStats, firmStats.availablePool]);

  const roleLabels: Record<string, string> = {
    President: isMr ? 'अध्यक्ष' : 'President',
    Treasurer: isMr ? 'खजिनदार' : 'Treasurer',
    Secretary: isMr ? 'सचिव' : 'Secretary',
    Member: isMr ? 'सदस्य' : 'Member',
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
              {firm.name}
            </h1>
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate">
              <Eye className="w-3 h-3 text-teal-700 shrink-0" />
              <span>
                {isMr ? 'सदस्य मोड · फक्त पाहण्यासाठी' : 'Member View · Read Only'}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton language={language} variant="compact" />
            </div>

            <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => onLanguageChange('en')}
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors ${
                  language === 'en' ? 'bg-white text-slate-900' : 'text-slate-600'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('mr')}
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors ${
                  language === 'mr' ? 'bg-white text-slate-900' : 'text-slate-600'
                }`}
              >
                मराठी
              </button>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:text-red-700 rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isMr ? 'बाहेर पडा' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-1 border-t border-slate-100 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('my')}
            className={`px-4 py-3 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'my'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Wallet className="w-4 h-4" />
            <span>{isMr ? 'माझे खाते' : 'My Account'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('transparency')}
            className={`px-4 py-3 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'transparency'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>{isMr ? 'फर्मचा पारदर्शक अहवाल' : 'Firm Transparency Report'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 print-full">
        {/* Print-only Official Header */}
        <div className="hidden print:block text-center border-b border-slate-300 pb-4 mb-4">
          <h1 className="font-display text-2xl font-bold text-slate-900">{firm.name}</h1>
          <p className="text-sm text-slate-600 mt-1">
            {isMr ? 'संपूर्ण पारदर्शक व्यवहार अहवाल' : 'Firm Transparency Report'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {isMr ? 'उपलब्ध शिल्लक रक्कम' : 'Available Balance'}: {formatINR(firmStats.availablePool)} ·{' '}
            {isMr ? 'एकूण बाकी येणे' : 'Total Pending Due'}: {formatINR(firmStats.totalPending)}
          </p>
        </div>

        {/* Mobile install button */}
        <div className="sm:hidden no-print">
          <PWAInstallButton language={language} variant="sidebar" />
        </div>

        {activeTab === 'my' && (
          <div className="space-y-6">
            {/* Personal Profile Banner */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-slate-500">
                  {isMr ? 'नोंदणीकृत सदस्य माहिती' : 'Registered Member'}
                </p>
                <h2 className="text-lg font-bold text-slate-900">
                  {ownMember ? ownMember.name : userPhone || (isMr ? 'सदस्य' : 'Member')}
                  {ownMember?.memberCode && (
                    <span className="ml-2 font-mono text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                      {ownMember.memberCode}
                    </span>
                  )}
                </h2>
                {ownMember && (
                  <p className="text-xs text-slate-500">
                    {roleLabels[ownMember.role] || ownMember.role} ·{' '}
                    {isMr ? 'सामील तारीख' : 'Joined'}: {formatDateDisplay(ownMember.joinedDate)}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('transparency')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg no-print"
              >
                <FileText className="w-3.5 h-3.5" />
                {isMr ? 'कोणी किती काढले ते पहा' : 'See Everyone’s Withdrawals'}
              </button>
            </div>

            {!ownMember && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900">
                {isMr
                  ? 'तुमचा मोबाईल नंबर फर्ममध्ये अद्याप जोडलेला नाही किंवा अपडेट करणे बाकी आहे. कृपया अध्यक्ष / खजिनदारांना तुमचे सदस्य कार्ड एकदा सेव्ह करण्यास सांगा.'
                  : 'Your member card could not be matched to this mobile number yet. Please ask your President or Treasurer to open and re-save your member record once.'}
              </div>
            )}

            {/* Personal KPI Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500">
                  {isMr ? 'माझी एकूण जमा (Deposit)' : 'My Total Deposited'}
                </p>
                <p className="font-mono text-xl font-bold text-emerald-700 tabular-nums mt-1.5">
                  {formatINR(myStats.deposited)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500">
                  {isMr ? 'मी काढलेली रक्कम (Withdraw)' : 'My Total Withdrawn'}
                </p>
                <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1.5">
                  {formatINR(myStats.withdrawn)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500">
                  {isMr ? 'माझी येणे बाकी (Pending)' : 'My Pending Due'}
                </p>
                <p className={`font-mono text-xl font-bold tabular-nums mt-1.5 ${myStats.pendingDue > 0 ? 'text-red-700' : 'text-slate-600'}`}>
                  {formatINR(myStats.pendingDue)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500">
                  {isMr ? 'माझी निव्वळ शिल्लक' : 'My Net Balance'}
                </p>
                <p className="font-mono text-xl font-bold text-teal-800 tabular-nums mt-1.5">
                  {formatINR(myStats.netBalance)}
                </p>
              </div>
            </div>

            {/* Withdrawal Permission Request Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-teal-700" />
                    {isMr
                      ? 'अध्यक्ष / खजिनदाराकडे पैसे काढण्याची परवानगी मागा'
                      : 'Request Withdrawal Permission from Committee'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isMr
                      ? `सध्याची उपलब्ध शिल्लक: ${formatINR(firmStats.availablePool)}. रक्कम व कारण टाकून WhatsApp वर परवानगी मागू शकता.`
                      : `Current available balance: ${formatINR(firmStats.availablePool)}. Send a structured approval request on WhatsApp.`}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {isMr ? 'हवी असलेली रक्कम (₹)' : 'Amount Needed (₹)'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={reqAmount}
                    onChange={(e) => setReqAmount(e.target.value)}
                    placeholder="e.g. 5000"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {isMr ? 'परत करण्याची अंदाजे तारीख' : 'Expected Return Date'}
                  </label>
                  <input
                    type="date"
                    value={reqDueDate}
                    onChange={(e) => setReqDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {isMr ? 'कारण / गरज' : 'Reason / Purpose'}
                  </label>
                  <input
                    type="text"
                    value={reqReason}
                    onChange={(e) => setReqReason(e.target.value)}
                    placeholder={isMr ? 'उदा. घरखर्च, वैद्यकीय...' : 'e.g. Medical, home need'}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={buildWhatsAppShareUrl(permissionMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                >
                  <Send className="w-3.5 h-3.5" />
                  {isMr ? 'WhatsApp वर परवानगी विनंती पाठवा' : 'Send Request on WhatsApp'}
                </a>
                {firm.whatsappGroupUrl && (
                  <a
                    href={firm.whatsappGroupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    {isMr ? 'फर्म WhatsApp ग्रुप उघडा' : 'Open Firm WhatsApp Group'}
                  </a>
                )}
              </div>
            </div>

            {/* Personal Entries Table */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  {isMr ? 'माझ्या सर्व नोंदी (Passbook)' : 'My Ledger Entries'}
                </h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {myTransactions.length} {isMr ? 'नोंदी' : 'entries'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">{isMr ? 'तारीख / पावती' : 'Date / Receipt'}</th>
                      <th className="py-2.5 px-4 font-semibold">{isMr ? 'प्रकार' : 'Type'}</th>
                      <th className="py-2.5 px-4 font-semibold">{isMr ? 'माध्यम' : 'Mode'}</th>
                      <th className="py-2.5 px-4 font-semibold">{isMr ? 'मंजुरी / साक्षीदार' : 'Approved / Witness'}</th>
                      <th className="py-2.5 px-4 font-semibold text-right">{isMr ? 'रक्कम' : 'Amount'}</th>
                      <th className="py-2.5 px-4 font-semibold text-right no-print">{isMr ? 'पावती' : 'Slip'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          {isMr ? 'अद्याप कोणत्याही नोंदी उपलब्ध नाहीत.' : 'No entries recorded for your account yet.'}
                        </td>
                      </tr>
                    ) : (
                      myTransactions.map((tx) => {
                        const isOut = tx.type === 'withdrawal' || tx.type === 'dividend';
                        const isVoid = tx.status === 'voided';
                        return (
                          <tr key={tx.id} className={isVoid ? 'opacity-50' : 'hover:bg-slate-50'}>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-medium text-slate-900">{formatDateDisplay(tx.date)}</div>
                              <div className="font-mono text-[11px] text-slate-500">
                                {tx.receiptNo || tx.id.slice(0, 8)}
                                {isVoid ? ' · VOIDED' : ''}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">
                              {getTypeLabel(tx.type, language)}
                            </td>
                            <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                              {getPaymentModeLabel(tx.paymentMode, language)}
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              <div className="space-y-0.5">
                                {tx.approvedBy && (
                                  <div className="text-[11px] text-teal-800">
                                    {isMr ? 'मंजुरी: ' : 'Approved: '}
                                    {tx.approvedBy}
                                  </div>
                                )}
                                {tx.guarantorName && (
                                  <div className="text-[11px] text-slate-500">
                                    {isMr ? 'साक्षीदार: ' : 'Witness: '}
                                    {tx.guarantorName}
                                  </div>
                                )}
                                {tx.note && <div className="text-[11px] text-slate-500">{tx.note}</div>}
                                {!tx.approvedBy && !tx.guarantorName && !tx.note && '—'}
                              </div>
                            </td>
                            <td className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${isVoid ? 'line-through text-slate-400' : isOut ? 'text-red-700' : 'text-emerald-700'}`}>
                              {isOut ? '-' : '+'}{formatINR(tx.amount)}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                              <button
                                type="button"
                                onClick={() => onViewReceipt(tx)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-md"
                              >
                                {tx.proofImage ? (
                                  <ImageIcon className="w-3 h-3" />
                                ) : (
                                  <FileText className="w-3 h-3" />
                                )}
                                {isMr ? (tx.proofImage ? 'पावती/फोटो' : 'पावती') : tx.proofImage ? 'Proof' : 'Slip'}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'transparency' && (
          <div className="space-y-6">
            {/* Firm Pool Header + Print */}
            <div className="flex flex-wrap items-center justify-between gap-3 no-print">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {isMr ? 'फर्मचा संपूर्ण पारदर्शक अहवाल' : 'Firm Transparency Report'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isMr
                    ? 'कोणी किती पैसे जमा केले, कोणी किती काढले व कोणाकडे किती बाकी आहे — सर्वांसाठी स्पष्ट माहिती (खाजगी मोबाईल नंबर लपवलेले आहेत).'
                    : 'Clear breakdown of deposits, withdrawals, approvals, and pending dues across the entire firm. Private mobile numbers are hidden.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                <Printer className="w-3.5 h-3.5" />
                {isMr ? 'अहवाल प्रिंट / PDF' : 'Print / PDF'}
              </button>
            </div>

            {/* Firm-wide KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500">
                  {isMr ? 'उपलब्ध शिल्लक रक्कम' : 'Available Balance'}
                </p>
                <p className="font-mono text-xl font-bold text-teal-800 tabular-nums mt-1.5">
                  {formatINR(firmStats.availablePool)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500">
                  {isMr ? 'एकूण जमा (Total Deposit)' : 'Total Deposited'}
                </p>
                <p className="font-mono text-xl font-bold text-emerald-700 tabular-nums mt-1.5">
                  {formatINR(firmStats.totalDeposited)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500">
                  {isMr ? 'एकूण काढलेले (Withdrawn)' : 'Total Withdrawn'}
                </p>
                <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1.5">
                  {formatINR(firmStats.totalWithdrawn)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500">
                  {isMr ? 'एकूण येणे बाकी (Pending)' : 'Total Pending Due'}
                </p>
                <p className={`font-mono text-xl font-bold tabular-nums mt-1.5 ${firmStats.totalPending > 0 ? 'text-red-700' : 'text-slate-600'}`}>
                  {formatINR(firmStats.totalPending)}
                </p>
              </div>
            </div>

            {/* Member-wise Summary Table (No private phone numbers!) */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  {isMr ? 'सदस्यनिहाय पारदर्शक सारांश (कोणी किती काढले व बाकी)' : 'Member-wise Summary (Withdrawals & Pending Due)'}
                </h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {memberBreakdown.length} {isMr ? 'सदस्य' : 'members'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">{isMr ? 'नोंदणीकृत नाव' : 'Registered Name'}</th>
                      <th className="py-2.5 px-4 font-semibold text-right">{isMr ? 'जमा' : 'Deposited'}</th>
                      <th className="py-2.5 px-4 font-semibold text-right">{isMr ? 'काढले' : 'Withdrawn'}</th>
                      <th className="py-2.5 px-4 font-semibold text-right">{isMr ? 'परत जमा' : 'Returned'}</th>
                      <th className="py-2.5 px-4 font-semibold text-right">{isMr ? 'येणे बाकी' : 'Pending Due'}</th>
                      <th className="py-2.5 px-4 font-semibold text-right">{isMr ? 'शेवटची काढलेली तारीख' : 'Last Withdrawn'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {memberBreakdown.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          {isMr ? 'अद्याप कोणतेही व्यवहार नाहीत.' : 'No transactions recorded yet.'}
                        </td>
                      </tr>
                    ) : (
                      memberBreakdown.map((row) => {
                        const isMe = ownMember && row.memberId === ownMember.id;
                        return (
                          <tr
                            key={row.memberId}
                            className={isMe ? 'bg-teal-50/50' : 'hover:bg-slate-50'}
                          >
                            <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                              {row.memberName}
                              {row.memberCode && (
                                <span className="font-mono text-[11px] text-slate-400 ml-1.5">
                                  ({row.memberCode})
                                </span>
                              )}
                              {isMe && (
                                <span className="ml-2 text-[10px] font-semibold text-teal-800 bg-teal-100 px-1.5 py-0.5 rounded">
                                  {isMr ? 'तुम्ही' : 'You'}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-emerald-700 tabular-nums whitespace-nowrap">
                              {formatINR(row.deposited)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                              {formatINR(row.withdrawn)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                              {formatINR(row.repaid)}
                            </td>
                            <td className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${row.pendingDue > 0 ? 'text-red-700' : 'text-slate-400'}`}>
                              {row.pendingDue > 0 ? formatINR(row.pendingDue) : '—'}
                            </td>
                            <td className="py-3 px-4 text-right text-slate-500 whitespace-nowrap">
                              {row.lastWithdrawalDate ? formatDateDisplay(row.lastWithdrawalDate) : '—'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Complete Firm Ledger */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  {isMr ? 'फर्मच्या सर्व व्यवहारांची यादी' : 'Complete Firm Ledger'}
                </h3>

                <div className="flex flex-wrap items-center gap-2 no-print">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={isMr ? 'नाव, पावती, मंजुरी शोधा...' : 'Search name, approval...'}
                      className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 w-48"
                    />
                  </div>
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-700"
                  >
                    <option value="all">{isMr ? 'सर्व प्रकार' : 'All Types'}</option>
                    <option value="deposit">{isMr ? 'जमा (Deposit)' : 'Deposit'}</option>
                    <option value="withdrawal">{isMr ? 'काढले (Withdraw)' : 'Withdraw'}</option>
                    <option value="repayment">{isMr ? 'परत जमा (Return)' : 'Return'}</option>
                    <option value="dividend">{isMr ? 'वाटप (Payout)' : 'Payout'}</option>
                  </select>
                  <select
                    value={monthFilter}
                    onChange={(e) => setMonthFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-700"
                  >
                    <option value="all">{isMr ? 'सर्व महिने' : 'All Months'}</option>
                    {availableMonths.map((m) => (
                      <option key={m} value={m}>
                        {formatMonthLabel(m, true)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">{isMr ? 'तारीख / पावती' : 'Date / Receipt'}</th>
                      <th className="py-2.5 px-4 font-semibold">{isMr ? 'सदस्याचे नाव' : 'Registered Name'}</th>
                      <th className="py-2.5 px-4 font-semibold">{isMr ? 'प्रकार' : 'Type'}</th>
                      <th className="py-2.5 px-4 font-semibold">{isMr ? 'मंजुरी / साक्षीदार' : 'Approved / Witness'}</th>
                      <th className="py-2.5 px-4 font-semibold text-right">{isMr ? 'रक्कम' : 'Amount'}</th>
                      <th className="py-2.5 px-4 font-semibold text-right no-print">{isMr ? 'पावती' : 'Slip'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredFirmLedger.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          {isMr ? 'निवडलेल्या फिल्टरसाठी कोणतीही नोंद सापडली नाही.' : 'No entries match your filters.'}
                        </td>
                      </tr>
                    ) : (
                      filteredFirmLedger.map((tx) => {
                        const isOut = tx.type === 'withdrawal' || tx.type === 'dividend';
                        const isVoid = tx.status === 'voided';
                        return (
                          <tr key={tx.id} className={isVoid ? 'opacity-50' : 'hover:bg-slate-50'}>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-medium text-slate-900">{formatDateDisplay(tx.date)}</div>
                              <div className="font-mono text-[11px] text-slate-500">
                                {tx.receiptNo || tx.id.slice(0, 8)}
                                {isVoid ? ' · VOIDED' : ''}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                              {tx.memberName}
                              {tx.memberCode && (
                                <span className="font-mono text-[11px] text-slate-400 ml-1.5">
                                  ({tx.memberCode})
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                              <div>{getTypeLabel(tx.type, language)}</div>
                              <div className="text-[11px] text-slate-400">
                                {getPaymentModeLabel(tx.paymentMode, language)}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              <div className="space-y-0.5">
                                {tx.approvedBy && (
                                  <div className="text-[11px] text-teal-800">
                                    {isMr ? 'मंजुरी: ' : 'Approved: '}
                                    {tx.approvedBy}
                                  </div>
                                )}
                                {tx.guarantorName && (
                                  <div className="text-[11px] text-slate-500">
                                    {isMr ? 'साक्षीदार: ' : 'Witness: '}
                                    {tx.guarantorName}
                                  </div>
                                )}
                                {tx.note && <div className="text-[11px] text-slate-500">{tx.note}</div>}
                                {!tx.approvedBy && !tx.guarantorName && !tx.note && '—'}
                              </div>
                            </td>
                            <td className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${isVoid ? 'line-through text-slate-400' : isOut ? 'text-red-700' : 'text-emerald-700'}`}>
                              {isOut ? '-' : '+'}{formatINR(tx.amount)}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                              <button
                                type="button"
                                onClick={() => onViewReceipt(tx)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-md"
                              >
                                {tx.proofImage ? (
                                  <ImageIcon className="w-3 h-3" />
                                ) : (
                                  <FileText className="w-3 h-3" />
                                )}
                                {isMr ? (tx.proofImage ? 'पावती/फोटो' : 'पावती') : tx.proofImage ? 'Proof' : 'Slip'}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Print-only 3-Officer Signature Footer */}
            <div className="hidden print:grid grid-cols-3 gap-8 pt-12 text-center text-xs text-slate-700">
              <div className="border-t border-slate-400 pt-2">
                {isMr ? 'अध्यक्ष (President)' : 'President'}
              </div>
              <div className="border-t border-slate-400 pt-2">
                {isMr ? 'सचिव (Secretary)' : 'Secretary'}
              </div>
              <div className="border-t border-slate-400 pt-2">
                {isMr ? 'खजिनदार (Treasurer)' : 'Treasurer'}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
