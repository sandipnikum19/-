import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ImagePlus, Trash2, X } from 'lucide-react';
import {
  Firm,
  Language,
  MemberSummary,
  PaymentMode,
  SCHEMA_LIMITS,
  Transaction,
  TransactionType,
} from '../types';
import { getPaymentModeLabel, getRoleLabel, getTypeLabel, TRANSLATIONS } from '../lib/i18n';
import { addTransaction } from '../lib/firestoreService';
import { amountToWordsINR, formatINR, getTodayDate } from '../lib/format';
import { compressProofImage } from '../lib/imageUtils';

interface EntryModalProps {
  open: boolean;
  onClose: () => void;
  firm: Firm;
  ownerId: string;
  recordedBy: string;
  defaultHandledBy?: string;
  memberSummaries: MemberSummary[];
  availableBalance: number;
  selectedMonth: string;
  language: Language;
  initialMemberId?: string;
  initialType?: TransactionType;
  initialAmount?: number;
  onSaved: (message: string, savedTx?: Transaction) => void;
}

const ENTRY_TYPES: TransactionType[] = ['deposit', 'withdrawal', 'repayment', 'dividend'];
const PAYMENT_MODES: PaymentMode[] = ['UPI', 'Cash', 'Bank Transfer'];
const QUICK_CHIPS = [500, 1000, 2000, 5000];

export function EntryModal({
  open,
  onClose,
  firm,
  ownerId,
  recordedBy,
  defaultHandledBy = '',
  memberSummaries,
  availableBalance,
  selectedMonth,
  language,
  initialMemberId,
  initialType,
  initialAmount,
  onSaved,
}: EntryModalProps) {
  const t = TRANSLATIONS[language];
  const [type, setType] = useState<TransactionType>(initialType === 'interest' ? 'repayment' : initialType ?? 'deposit');
  const [memberId, setMemberId] = useState<string>(initialMemberId ?? '');
  const [amount, setAmount] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>('');
  const [guarantorName, setGuarantorName] = useState<string>('');
  const [handledBy, setHandledBy] = useState<string>(defaultHandledBy);
  const [approvedRoles, setApprovedRoles] = useState<string[]>([]);
  const [approvedByCustom, setApprovedByCustom] = useState<string>('');
  const [proofImage, setProofImage] = useState<string>('');
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [date, setDate] = useState<string>(getTodayDate());
  const [month, setMonth] = useState<string>(selectedMonth);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [referenceNo, setReferenceNo] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeMembers = useMemo(
    () => memberSummaries.filter((ms) => ms.member.status === 'active' || ms.member.id === initialMemberId),
    [memberSummaries, initialMemberId]
  );

  useEffect(() => {
    if (!open) return;
    const nextType: TransactionType = initialType === 'interest' ? 'repayment' : initialType ?? 'deposit';
    const nextMemberId = initialMemberId ?? activeMembers[0]?.member.id ?? '';
    setType(nextType);
    setMemberId(nextMemberId);
    setDate(getTodayDate());
    setMonth(selectedMonth);
    setPaymentMode('UPI');
    setDueDate('');
    setGuarantorName('');
    setHandledBy(defaultHandledBy);
    setApprovedRoles([]);
    setApprovedByCustom('');
    setProofImage('');
    setReferenceNo('');
    setNote('');
    setError(null);

    if (initialAmount && initialAmount > 0) {
      setAmount(String(initialAmount));
    } else if (nextType === 'repayment') {
      const target = memberSummaries.find((m) => m.member.id === nextMemberId);
      setAmount(target && target.pendingDue > 0 ? String(target.pendingDue) : '');
    } else {
      // Flexible deposit/withdraw: let user type any amount or tap ₹500/₹1,000/₹2,000/₹5,000
      setAmount('');
    }
  }, [open, initialMemberId, initialType, initialAmount, selectedMonth, activeMembers, memberSummaries, defaultHandledBy]);

  if (!open) return null;

  const selectedSummary = memberSummaries.find((ms) => ms.member.id === memberId);
  const numericAmount = Math.round(Number(amount) || 0);

  const isOutflow = type === 'withdrawal' || type === 'dividend';
  const projectedBalance = isOutflow ? availableBalance - numericAmount : availableBalance + numericAmount;
  const exceedsPool = isOutflow && numericAmount > availableBalance;
  const maxLimit = firm.maxWithdrawLimit ?? 0;
  const maxPct = firm.maxWithdrawPoolPercent ?? 0;
  const maxPctAmount = maxPct > 0 && availableBalance > 0 ? Math.floor((availableBalance * maxPct) / 100) : 0;
  const exceedsFixedLimit = type === 'withdrawal' && maxLimit > 0 && numericAmount > maxLimit;
  const exceedsPctLimit = type === 'withdrawal' && maxPctAmount > 0 && numericAmount > maxPctAmount;

  const quickButtons = Array.from(new Set([...QUICK_CHIPS, ...firm.savingsTiers]))
    .filter((n) => n > 0)
    .sort((a, b) => a - b)
    .slice(0, 5);

  const toggleApprovedRole = (roleLabel: string) => {
    setApprovedRoles((prev) =>
      prev.includes(roleLabel) ? prev.filter((r) => r !== roleLabel) : [...prev, roleLabel]
    );
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setCompressingPhoto(true);
    try {
      const compressed = await compressProofImage(file);
      setProofImage(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load photo.');
    } finally {
      setCompressingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleMemberChange = (nextId: string) => {
    setMemberId(nextId);
    if (type === 'repayment') {
      const ms = memberSummaries.find((m) => m.member.id === nextId);
      if (ms && ms.pendingDue > 0) setAmount(String(ms.pendingDue));
    }
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    if (nextType === 'repayment' && selectedSummary && selectedSummary.pendingDue > 0) {
      setAmount(String(selectedSummary.pendingDue));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedSummary) {
      setError('Please select a registered member.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > SCHEMA_LIMITS.MAX_AMOUNT) {
      setError('Enter a valid amount greater than ₹0.');
      return;
    }
    const combinedApproval = [...approvedRoles, approvedByCustom.trim()]
      .filter(Boolean)
      .join(', ')
      .slice(0, SCHEMA_LIMITS.APPROVED_BY_MAX);

    setSubmitting(true);
    try {
      const savedTx = await addTransaction({
        firmId: firm.id,
        ownerId,
        memberId: selectedSummary.member.id,
        memberCode: selectedSummary.member.memberCode,
        memberName: selectedSummary.member.name,
        type,
        amount: numericAmount,
        interestRate: 0,
        dueDate: type === 'withdrawal' ? dueDate : '',
        handledBy,
        guarantorName: type === 'withdrawal' ? guarantorName : '',
        approvedBy: type === 'withdrawal' ? combinedApproval : '',
        proofImage,
        month,
        date,
        paymentMode,
        referenceNo,
        note,
        recordedBy,
      });
      onSaved(
        `${getTypeLabel(type, language)} of ${formatINR(numericAmount)} saved for ${selectedSummary.member.name} (${savedTx.receiptNo}).`,
        savedTx
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save entry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="entry-modal-title"
        className="w-full max-w-xl bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="entry-modal-title" className="text-base font-semibold text-slate-900">
            {t.newEntry} · {firm.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md transition-colors"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[84vh] overflow-y-auto">
          {/* Segmented Entry Type Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Entry Type</label>
            <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
              {ENTRY_TYPES.map((entryType) => (
                <button
                  key={entryType}
                  type="button"
                  onClick={() => handleTypeChange(entryType)}
                  className={`flex-1 min-w-[85px] px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    type === entryType
                      ? entryType === 'withdrawal' || entryType === 'dividend'
                        ? 'bg-red-700 text-white'
                        : 'bg-white text-slate-900'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {getTypeLabel(entryType, language)}
                </button>
              ))}
            </div>
          </div>

          {/* Registered Member Select */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              {language === 'mr' ? 'नोंदणीकृत सदस्याचे नाव (Registered Name)' : 'Registered Member Name'}
            </label>
            <select
              value={memberId}
              onChange={(e) => handleMemberChange(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-700"
            >
              <option value="" disabled>Select registered member...</option>
              {activeMembers.map((ms) => (
                <option key={ms.member.id} value={ms.member.id}>
                  {ms.member.memberCode} · {ms.member.name}
                </option>
              ))}
            </select>
            {selectedSummary && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 pt-0.5">
                <span>
                  Total Deposited:{' '}
                  <strong className="font-mono text-emerald-700 tabular-nums">
                    {formatINR(selectedSummary.totalSaved)}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Pending Withdraw:{' '}
                  <strong className={`font-mono tabular-nums ${selectedSummary.pendingDue > 0 ? 'text-red-700' : 'text-slate-700'}`}>
                    {formatINR(selectedSummary.pendingDue)}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  This Month:{' '}
                  <strong className="font-mono text-slate-800 tabular-nums">
                    {formatINR(selectedSummary.selectedMonthSaved)}
                  </strong>
                </span>
              </div>
            )}
          </div>

          {/* Flexible Amount Input + Quick Chips */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium text-slate-700">
                {language === 'mr' ? 'रक्कम (कितीही रुपये टाका)' : 'Amount (INR — any amount)'}
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {quickButtons.map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setAmount(String(tier))}
                    className="px-2 py-0.5 text-xs font-mono tabular-nums border border-slate-200 rounded hover:border-teal-600 hover:text-teal-800 transition-colors"
                  >
                    {formatINR(tier)}
                  </button>
                ))}
                {type === 'repayment' && selectedSummary && selectedSummary.pendingDue > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmount(String(selectedSummary.pendingDue))}
                    className="px-2 py-0.5 text-xs font-medium border border-teal-200 bg-teal-50 text-teal-800 rounded hover:bg-teal-100"
                  >
                    Full Due
                  </button>
                )}
              </div>
            </div>
            <input
              type="number"
              min="1"
              max={SCHEMA_LIMITS.MAX_AMOUNT}
              step="1"
              required
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g., 500, 1000, 2000..."
              className="w-full px-3.5 py-2.5 text-base font-mono font-semibold tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-700"
            />
            {selectedSummary && numericAmount > 0 && (
              <p className="text-[11px] text-slate-600">
                {selectedSummary.member.name} ({selectedSummary.member.memberCode}){' '}
                {type === 'deposit'
                  ? 'deposited'
                  : type === 'withdrawal'
                  ? 'withdrew'
                  : type === 'repayment'
                  ? 'returned'
                  : 'received'}{' '}
                <strong className={`font-mono ${isOutflow ? 'text-red-700' : 'text-emerald-700'}`}>
                  {formatINR(numericAmount)}
                </strong>{' '}
                · <span className="italic text-slate-500">{amountToWordsINR(numericAmount)}</span>
              </p>
            )}
          </div>

          {/* Withdrawal-Specific Details: Return Date, Witness & Committee Approval */}
          {type === 'withdrawal' && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {language === 'mr' ? 'परतफेड तारीख (ऐच्छिक)' : 'Return Date (optional)'}
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {language === 'mr' ? 'साक्षीदार नाव (ऐच्छिक)' : 'Guarantor / Witness (optional)'}
                  </label>
                  <input
                    type="text"
                    value={guarantorName}
                    onChange={(e) => setGuarantorName(e.target.value)}
                    maxLength={SCHEMA_LIMITS.GUARANTOR_MAX}
                    placeholder={language === 'mr' ? 'साक्षीदाराचे नाव' : 'Witness name'}
                    className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-1.5 pt-1 border-t border-slate-200">
                <label className="block text-[11px] font-medium text-slate-600">
                  {language === 'mr' ? 'मंजुरी (Approved By — ऐच्छिक)' : 'Committee Approval (optional)'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(['President', 'Treasurer', 'Secretary'] as const).map((roleKey) => {
                    const roleText = getRoleLabel(roleKey, language);
                    const checked = approvedRoles.includes(roleText);
                    return (
                      <button
                        key={roleKey}
                        type="button"
                        onClick={() => toggleApprovedRole(roleText)}
                        className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                          checked
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:border-teal-600'
                        }`}
                      >
                        {checked ? '✓ ' : ''}{roleText}
                      </button>
                    );
                  })}
                  <input
                    type="text"
                    value={approvedByCustom}
                    onChange={(e) => setApprovedByCustom(e.target.value)}
                    maxLength={60}
                    placeholder={language === 'mr' ? 'किंवा नाव लिहा...' : 'Or approver name...'}
                    className="flex-1 min-w-[130px] px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Date, Month, Payment Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Accounting Month</label>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mode</label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {getPaymentModeLabel(m, language)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Handled By, Reference, Note */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {isOutflow ? 'Given By' : 'Received By'}
              </label>
              <input
                type="text"
                value={handledBy}
                onChange={(e) => setHandledBy(e.target.value)}
                maxLength={SCHEMA_LIMITS.HANDLED_BY_MAX}
                placeholder="Treasurer name"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">UTR / Ref No.</label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                maxLength={SCHEMA_LIMITS.REFERENCE_MAX}
                placeholder="UPI-41298"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Purpose / Note</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={SCHEMA_LIMITS.NOTE_MAX}
                placeholder={type === 'withdrawal' ? 'Reason for withdraw' : 'Optional note'}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          {/* Optional Proof Photo Upload */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border border-dashed border-slate-300 rounded-lg bg-slate-50/50">
            <div className="flex items-center gap-3 min-w-0">
              {proofImage ? (
                <img
                  src={proofImage}
                  alt="Proof preview"
                  className="w-12 h-12 rounded-md object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-md bg-white border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                  <ImagePlus className="w-4 h-4" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-700">
                  {language === 'mr' ? 'UPI स्क्रीनशॉट / पावती फोटो (ऐच्छिक)' : 'UPI Screenshot / Slip Photo (optional)'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {compressingPhoto
                    ? (language === 'mr' ? 'फोटो कॉम्प्रेस होत आहे...' : 'Compressing image...')
                    : proofImage
                    ? (language === 'mr' ? 'फोटो जोडला आहे' : 'Photo attached & compressed')
                    : (language === 'mr' ? 'पुरावा म्हणून सुरक्षित जतन होईल' : 'Auto-compressed & saved with entry')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={compressingPhoto}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
              >
                {proofImage
                  ? (language === 'mr' ? 'बदला' : 'Change')
                  : (language === 'mr' ? 'फोटो निवडा' : 'Attach Photo')}
              </button>
              {proofImage && (
                <button
                  type="button"
                  onClick={() => setProofImage('')}
                  className="p-1.5 text-slate-400 hover:text-red-700 rounded-md"
                  aria-label="Remove photo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Live Pool Balance Preview & Withdraw Limit Warnings */}
          <div className={`px-4 py-3 rounded-lg border text-xs space-y-1.5 ${exceedsPool || exceedsFixedLimit || exceedsPctLimit ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {(exceedsPool || exceedsFixedLimit || exceedsPctLimit) && (
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
                )}
                <span>
                  {language === 'mr' ? 'या नोंदीनंतर उपलब्ध शिल्लक' : 'Available Balance after entry'}
                </span>
              </div>
              <span className="font-mono font-semibold tabular-nums whitespace-nowrap">
                {formatINR(availableBalance)} → {formatINR(projectedBalance)}
              </span>
            </div>
            {exceedsPool && (
              <p className="text-[11px] font-medium text-red-700">
                {language === 'mr'
                  ? 'इशारा: ही रक्कम उपलब्ध शिल्लक रकमेपेक्षा जास्त आहे.'
                  : 'Warning: amount exceeds available balance.'}
              </p>
            )}
            {exceedsFixedLimit && (
              <p className="text-[11px] font-medium text-amber-800">
                {language === 'mr'
                  ? `इशारा: ही रक्कम सेट केलेल्या मर्यादेपेक्षा (${formatINR(maxLimit)}) जास्त आहे.`
                  : `Limit alert: exceeds configured max withdrawal limit (${formatINR(maxLimit)}).`}
              </p>
            )}
            {exceedsPctLimit && (
              <p className="text-[11px] font-medium text-amber-800">
                {language === 'mr'
                  ? `इशारा: ही रक्कम उपलब्ध शिल्लक रकमेच्या ${maxPct}% मर्यादेपेक्षा (${formatINR(maxPctAmount)}) जास्त आहे.`
                  : `Limit alert: exceeds ${maxPct}% of available balance (${formatINR(maxPctAmount)}).`}
              </p>
            )}
          </div>

          {error && <p className="text-xs text-red-700 font-medium">{error}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting || !selectedSummary}
              className={`px-5 py-2 text-xs font-semibold text-white rounded-lg transition-colors disabled:opacity-60 ${
                isOutflow ? 'bg-red-700 hover:bg-red-800' : 'bg-teal-700 hover:bg-teal-800'
              }`}
            >
              {submitting ? 'Saving...' : `${t.save} ${getTypeLabel(type, language)}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
