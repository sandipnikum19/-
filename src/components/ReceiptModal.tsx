import { Check, Copy, MessageCircle, Printer, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Firm, Language, Member, MemberSummary, Transaction } from '../types';
import { getPaymentModeLabel, getTypeLabel, TRANSLATIONS } from '../lib/i18n';
import {
  amountToWordsINR,
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
} from '../lib/format';
import {
  buildTransactionAlertMessage,
  buildWhatsAppSendUrl,
  normalizeIndianPhone,
} from '../lib/whatsapp';
import { WhatsAppBroadcastModal } from './WhatsAppBroadcastModal';

interface ReceiptModalProps {
  transaction: Transaction | null;
  firm: Firm;
  members?: Member[];
  memberSummary?: MemberSummary;
  availableBalance?: number;
  language: Language;
  onClose: () => void;
}

export function ReceiptModal({
  transaction,
  firm,
  members = [],
  memberSummary,
  availableBalance,
  language,
  onClose,
}: ReceiptModalProps) {
  const [copied, setCopied] = useState(false);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [proofOpen, setProofOpen] = useState(false);

  const alertMessage = useMemo(() => {
    if (!transaction) return '';
    return buildTransactionAlertMessage({
      transaction,
      firm,
      memberSummary,
      availableBalance,
    });
  }, [transaction, firm, memberSummary, availableBalance]);

  if (!transaction) return null;
  const t = TRANSLATIONS[language];
  const isOut = transaction.type === 'withdrawal' || transaction.type === 'dividend';
  const isWithdrawal = transaction.type === 'withdrawal';
  const isVoid = transaction.status === 'voided';
  const memberPhone = normalizeIndianPhone(memberSummary?.member.phone);

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(alertMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
        <div
          role="dialog"
          aria-modal="true"
          className="w-full max-w-lg bg-white border border-slate-200 rounded-xl overflow-hidden print-full"
        >
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between no-print">
            <h2 className="text-sm font-semibold text-slate-900">
              {language === 'mr' ? 'अधिकृत पावती / व्हाउचर' : 'Official Receipt / Voucher'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              aria-label={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            {/* Voucher Header */}
            <div className="text-center border-b border-slate-200 pb-4">
              <p className="font-display text-xl font-bold text-slate-900">{firm.name}</p>
              <p className="text-xs text-slate-500 mt-1">
                {getTypeLabel(transaction.type, language)} Voucher
                {isVoid ? ' · VOIDED' : ''}
              </p>
              <p className="font-mono text-xs text-slate-600 mt-1">
                {transaction.receiptNo || transaction.id.slice(0, 12)} · {formatDateDisplay(transaction.date)}
              </p>
            </div>

            {/* Withdrawal Alert Prompt (non-print) */}
            {isWithdrawal && !isVoid && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3 no-print">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-emerald-950">
                    सर्व सदस्यांना WhatsApp सूचना पाठवा
                  </p>
                  <p className="text-[11px] text-emerald-800 mt-0.5">
                    {transaction.memberName} यांनी {formatINR(transaction.amount)} काढले आहेत — ग्रुप किंवा सर्व सदस्यांना कळवा.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBroadcastOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Send Alert
                </button>
              </div>
            )}

            {/* Primary Amount Block */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">Registered Member Name</p>
                <p className="text-base font-semibold text-slate-900 mt-0.5">
                  {transaction.memberName}
                  {transaction.memberCode && (
                    <span className="font-mono text-xs font-normal text-slate-500 ml-2">
                      ({transaction.memberCode})
                    </span>
                  )}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">{getTypeLabel(transaction.type, language)}</p>
                <p className={`font-mono text-xl font-bold tabular-nums mt-0.5 ${isVoid ? 'line-through text-slate-400' : isOut ? 'text-red-700' : 'text-emerald-700'}`}>
                  {isOut ? '-' : '+'}{formatINR(transaction.amount)}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 italic px-1">
              {amountToWordsINR(transaction.amount)}
            </p>

            {/* Detail Rows */}
            <div className="divide-y divide-slate-100 border-t border-b border-slate-200 text-xs">
              <div className="py-2.5 flex justify-between gap-4">
                <span className="text-slate-500">Accounting Month</span>
                <span className="font-medium text-slate-900">{formatMonthLabel(transaction.month, true)}</span>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <span className="text-slate-500">Payment Mode</span>
                <span className="font-medium text-slate-900">
                  {getPaymentModeLabel(transaction.paymentMode, language)}
                  {transaction.referenceNo ? ` · ${transaction.referenceNo}` : ''}
                </span>
              </div>
              {transaction.dueDate && (
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-slate-500">Return Due Date</span>
                  <span className="font-mono font-medium text-slate-900">{formatDateDisplay(transaction.dueDate)}</span>
                </div>
              )}
              {transaction.guarantorName && (
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-slate-500">Guarantor / Witness</span>
                  <span className="font-medium text-slate-900">{transaction.guarantorName}</span>
                </div>
              )}
              {transaction.approvedBy && (
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-slate-500">
                    {language === 'mr' ? 'मंजुरी (Approved By)' : 'Approved By'}
                  </span>
                  <span className="font-medium text-slate-900">{transaction.approvedBy}</span>
                </div>
              )}
              {transaction.handledBy && (
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-slate-500">
                    {language === 'mr' ? 'नोंद घेणार / दिले कोणी' : 'Disbursed / Collected By'}
                  </span>
                  <span className="font-medium text-slate-900">{transaction.handledBy}</span>
                </div>
              )}
              {transaction.note && (
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-slate-500">
                    {language === 'mr' ? 'कारण / नोंद' : 'Purpose / Note'}
                  </span>
                  <span className="font-medium text-slate-900 text-right">{transaction.note}</span>
                </div>
              )}
            </div>

            {transaction.proofImage && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-slate-600">
                  {language === 'mr' ? 'जोडलेला पुरावा फोटो (Proof)' : 'Attached Proof Photo'}
                </p>
                <button
                  type="button"
                  onClick={() => setProofOpen(true)}
                  className="block rounded-lg overflow-hidden border border-slate-200 hover:border-teal-600 transition-colors"
                >
                  <img
                    src={transaction.proofImage}
                    alt="Transaction proof"
                    className="max-h-40 w-auto object-contain bg-slate-50"
                  />
                </button>
              </div>
            )}

            {memberSummary && (
              <div className="grid grid-cols-3 gap-3 text-center pt-1">
                <div className="bg-slate-50 rounded-lg py-2.5 px-2">
                  <p className="text-[11px] text-slate-500">{t.totalSaved}</p>
                  <p className="font-mono text-xs font-semibold text-emerald-700 tabular-nums mt-0.5">
                    {formatINR(memberSummary.totalSaved)}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-lg py-2.5 px-2">
                  <p className="text-[11px] text-slate-500">{t.pendingDue}</p>
                  <p className={`font-mono text-xs font-semibold tabular-nums mt-0.5 ${memberSummary.pendingDue > 0 ? 'text-red-700' : 'text-slate-600'}`}>
                    {formatINR(memberSummary.pendingDue)}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-lg py-2.5 px-2">
                  <p className="text-[11px] text-slate-500">{t.netBalance}</p>
                  <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums mt-0.5">
                    {formatINR(memberSummary.netBalance)}
                  </p>
                </div>
              </div>
            )}

            {/* Print Signatures */}
            <div className="hidden print:flex justify-between pt-8 text-xs text-slate-600">
              <span className="border-t border-slate-400 pt-1 px-6">Member Signature</span>
              <span className="border-t border-slate-400 pt-1 px-6">Treasurer Signature</span>
            </div>
          </div>

          {/* Actions */}
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-end gap-2 no-print">
            {memberPhone && !isVoid && (
              <a
                href={buildWhatsAppSendUrl(memberPhone, alertMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Send to {transaction.memberName.split(' ')[0]}
              </a>
            )}
            <button
              type="button"
              onClick={() => setBroadcastOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {isWithdrawal ? 'सर्वांना WhatsApp पाठवा' : 'WhatsApp Share'}
            </button>
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>
        </div>
      </div>

      <WhatsAppBroadcastModal
        open={broadcastOpen}
        onClose={() => setBroadcastOpen(false)}
        title={isWithdrawal ? 'पैसे काढल्याची WhatsApp सूचना' : 'WhatsApp पावती पाठवा'}
        subtitle={`${transaction.memberName} (${transaction.memberCode || ''}) · ${formatINR(transaction.amount)}`}
        message={alertMessage}
        members={members}
        highlightMemberId={transaction.memberId}
        groupUrl={firm.whatsappGroupUrl}
      />

      {proofOpen && transaction.proofImage && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/75 no-print"
          onClick={() => setProofOpen(false)}
        >
          <div className="relative max-w-2xl w-full bg-white rounded-xl overflow-hidden border border-slate-200" onClick={(e) => e.stopPropagation()}>
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">
                {transaction.receiptNo || transaction.memberName} — Proof Photo
              </span>
              <button
                type="button"
                onClick={() => setProofOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-slate-50 flex justify-center">
              <img
                src={transaction.proofImage}
                alt="Full transaction proof"
                className="max-h-[75vh] w-auto object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
