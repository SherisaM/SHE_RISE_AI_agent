import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../lib/usePWAInstall';
import type { Language } from '../types';

interface PWAInstallButtonProps {
  language: Language;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ language, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const isTe = language === 'te';

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0E5A54] font-semibold text-white transition-colors hover:bg-[#0A4540] ${
          compact ? 'px-3.5 py-2 text-xs' : 'px-4 py-2.5 text-sm'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{isTe ? 'యాప్ ఇన్‌స్టాల్' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#C6DAD5] bg-white px-3.5 py-2 text-xs font-semibold text-[#0E5A54] transition-colors hover:bg-[#EBF4F2]"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isTe ? 'ఫోన్‌లో జత చేయండి' : 'Install'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-lg font-bold text-[#14231F]">
                  {isTe ? 'ఐఫోన్ / ఐప్యాడ్‌లో ఇన్‌స్టాల్ చేయండి' : 'Add to Home Screen'}
                </h3>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-[#4A5D57] hover:bg-[#F2F6F5]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[#384D47]">
                <li>
                  {isTe
                    ? '1. కింద ఉన్న Safari Share బటన్ నొక్కండి.'
                    : '1. Tap the Share button in Safari.'}
                </li>
                <li>
                  {isTe
                    ? '2. కిందికి స్క్రోల్ చేసి "Add to Home Screen" ఎంచుకోండి.'
                    : '2. Scroll down and tap "Add to Home Screen".'}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-[#0E5A54] py-2.5 text-sm font-semibold text-white hover:bg-[#0A4540]"
              >
                {isTe ? 'మూసివేయండి' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
