import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Language } from '../types';

interface PWAInstallButtonProps {
  language: Language;
  variant?: 'sidebar' | 'compact' | 'settings';
}

export function PWAInstallButton({ language, variant = 'sidebar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const label = language === 'mr' ? 'फोनवर अ‍ॅप इन्स्टॉल करा' : 'Install Mobile App';
  const shortLabel = language === 'mr' ? 'अ‍ॅप इन्स्टॉल' : 'Install App';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'compact'
            ? 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg whitespace-nowrap'
            : variant === 'settings'
            ? 'inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg'
            : 'w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{variant === 'compact' ? shortLabel : label}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={
          variant === 'compact'
            ? 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap'
            : variant === 'settings'
            ? 'inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg'
            : 'w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg'
        }
      >
        <Smartphone className="w-3.5 h-3.5 shrink-0" />
        <span>{variant === 'compact' ? shortLabel : label}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px] no-print">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                {language === 'mr' ? 'मोबाईल होम स्क्रीनवर अ‍ॅप जोडा' : 'Install on Your Phone'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-700 leading-relaxed">
              {isIOS ? (
                <>
                  <p className="font-semibold text-slate-900">iPhone / iPad (Safari):</p>
                  <p>1. खालील <strong>Share</strong> बटणावर टॅप करा.</p>
                  <p>2. खाली स्क्रोल करून <strong>Add to Home Screen</strong> निवडा.</p>
                  <p>3. वरच्या उजव्या कोपऱ्यातील <strong>Add</strong> वर क्लिक करा.</p>
                </>
              ) : (
                <>
                  <p className="font-semibold text-slate-900">Android (Chrome):</p>
                  <p>1. ब्राउझरच्या वरच्या उजव्या कोपऱ्यातील <strong>⋮ (तीन टिंबे)</strong> मेनू उघडा.</p>
                  <p>2. <strong>Install app</strong> किंवा <strong>Add to Home screen</strong> वर टॅप करा.</p>
                  <p>3. आता हे अ‍ॅप फोनवर आयकॉन सारखे थेट उघडेल.</p>
                </>
              )}
            </div>
            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                {language === 'mr' ? 'समजले' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
