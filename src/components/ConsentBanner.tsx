import React from 'react';
import { Lock } from 'lucide-react';
import type { Language } from '../types';

interface ConsentBannerProps {
  language: Language;
  onAccept: () => void;
  onDecline: () => void;
}

export const ConsentBanner: React.FC<ConsentBannerProps> = ({ language, onAccept, onDecline }) => {
  const isTe = language === 'te';

  return (
    <div className="mx-auto mb-5 max-w-6xl rounded-2xl border border-[#C6DAD5] bg-[#EBF4F2] p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0E5A54] text-white">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#14231F]">
              {isTe
                ? 'మీ నేర్చుకునే ప్రగతిని ఈ ఫోన్‌లో సేవ్ చేయాలా?'
                : 'Save your learning progress on this phone?'}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[#384D47]">
              {isTe
                ? 'మీ అనుమతితోనే మీ కోర్సులు, పాఠాలు మరియు సేవ్ చేసిన లింక్‌లను భద్రపరుస్తాము (Encrypt చేసి). మీరు ఎప్పుడైనా చూడవచ్చు లేదా పూర్తిగా తొలగించవచ్చు. OTP లేదా బ్యాంక్ వివరాలు అడగము.'
                : 'Only with your permission do we save your courses, lessons, and saved links (encrypted on this device). You can view or delete everything anytime. We never ask for OTPs or bank details.'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={onAccept}
            className="min-h-[44px] whitespace-nowrap rounded-xl bg-[#0E5A54] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A4540]"
          >
            {isTe ? 'అవును, సేవ్ చేయండి' : 'Yes, save progress'}
          </button>
          <button
            type="button"
            onClick={onDecline}
            className="min-h-[44px] whitespace-nowrap rounded-xl border border-[#B5C9C3] bg-white px-4 py-2.5 text-sm font-semibold text-[#14231F] transition-colors hover:bg-[#F2F6F5]"
          >
            {isTe ? 'ఇప్పుడు వద్దు' : 'Not now'}
          </button>
        </div>
      </div>
    </div>
  );
};
