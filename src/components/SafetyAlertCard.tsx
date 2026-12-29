import React from 'react';
import { Phone, ShieldAlert } from 'lucide-react';
import type { Language, SafetyAlert } from '../types';

interface SafetyAlertCardProps {
  alert: SafetyAlert;
  language: Language;
}

export const SafetyAlertCard: React.FC<SafetyAlertCardProps> = ({ alert, language }) => {
  const isTe = language === 'te';

  return (
    <div
      role="alert"
      className="rounded-2xl border border-[#F5C2C0] bg-[#FEF2F2] p-4 text-[#7A1811]"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#B42318] text-white">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold text-[#7A1811]">
            {isTe ? alert.titleTe : alert.titleEn}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-[#7A1811]/90">
            {isTe ? alert.messageTe : alert.messageEn}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {alert.helplines.map((h) => (
              <a
                key={h.number}
                href={`tel:${h.number}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#B42318] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#911B13]"
              >
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">{h.number}</span>
                <span>· {isTe ? h.labelTe : h.labelEn}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
