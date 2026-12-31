import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, Send, Share2, X } from 'lucide-react';
import { Member } from '../types';
import {
  buildWhatsAppSendUrl,
  buildWhatsAppShareUrl,
  normalizeIndianPhone,
} from '../lib/whatsapp';

interface WhatsAppBroadcastModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  message: string;
  members: Member[];
  highlightMemberId?: string;
  groupUrl?: string;
}

export function WhatsAppBroadcastModal({
  open,
  onClose,
  title,
  subtitle,
  message,
  members,
  highlightMemberId,
  groupUrl,
}: WhatsAppBroadcastModalProps) {
  const [copied, setCopied] = useState(false);
  const [sentIds, setSentIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setSentIds(new Set());
  }, [message]);

  const sortedMembers = useMemo(() => {
    const active = members.filter((m) => m.status === 'active' || m.id === highlightMemberId);
    return [...active].sort((a, b) => {
      if (a.id === highlightMemberId) return -1;
      if (b.id === highlightMemberId) return 1;
      const aHas = Boolean(normalizeIndianPhone(a.phone));
      const bHas = Boolean(normalizeIndianPhone(b.phone));
      if (aHas !== bHas) return aHas ? -1 : 1;
      return a.memberCode.localeCompare(b.memberCode);
    });
  }, [members, highlightMemberId]);

  const reachableCount = useMemo(
    () => sortedMembers.filter((m) => Boolean(normalizeIndianPhone(m.phone))).length,
    [sortedMembers]
  );

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const markSent = (id: string) => {
    setSentIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px] no-print">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-xl bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="truncate">{title}</span>
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Message Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700">WhatsApp मेसेज तयार आहे</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'कॉपी झाले!' : 'Copy Message'}
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4 max-h-52 overflow-y-auto">
              {message}
            </pre>
          </div>

          {/* Primary Group / Picker Broadcast Action */}
          <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
            <a
              href={buildWhatsAppShareUrl(message)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Share2 className="w-4 h-4" />
              WhatsApp Group वर सर्वांना पाठवा
            </a>
            {groupUrl && (
              <a
                href={groupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Group
              </a>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied!' : 'Copy Text'}
            </button>
          </div>

          {/* Individual Member Direct Send List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-800">
                प्रत्येक सदस्याच्या नंबरवर वेगळा मेसेज पाठवा
              </p>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {reachableCount}/{sortedMembers.length} numbers · {sentIds.size} sent
              </span>
            </div>

            {sortedMembers.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No members added yet.</p>
            ) : (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {sortedMembers.map((member) => {
                  const normalized = normalizeIndianPhone(member.phone);
                  const isSent = sentIds.has(member.id);
                  const isHighlighted = member.id === highlightMemberId;
                  return (
                    <div
                      key={member.id}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                        isHighlighted ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 truncate">
                          {member.name}
                          <span className="font-mono text-slate-400 ml-1.5">{member.memberCode}</span>
                          {isHighlighted && (
                            <span className="text-[11px] font-medium text-red-700 ml-1.5">
                              · पैसे काढणारे सदस्य
                            </span>
                          )}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {normalized ? `+${normalized}` : 'मोबाईल नंबर जोडलेला नाही (Members मध्ये जोडा)'}
                        </p>
                      </div>

                      {normalized ? (
                        <a
                          href={buildWhatsAppSendUrl(member.phone, message)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => markSent(member.id)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                            isSent
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-50'
                          }`}
                        >
                          {isSent ? <Check className="w-3 h-3" /> : <Send className="w-3 h-3" />}
                          {isSent ? 'पाठवले' : 'Send'}
                        </a>
                      ) : (
                        <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                          No number
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <p className="text-[11px] text-slate-500 leading-relaxed">
              टिप: सगळ्या १५ सदस्यांना एकाच वेळी माहिती देण्यासाठी तुमच्या फर्मच्या WhatsApp Group मध्ये शेअर करा, किंवा वरच्या लिस्ट मधून प्रत्येक नंबरवर एक-एक क्लिक करून पाठवा.
            </p>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            बंद करा / Close
          </button>
        </div>
      </div>
    </div>
  );
}
