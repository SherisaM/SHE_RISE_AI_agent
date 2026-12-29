import React, { useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ExternalLink,
  Eye,
  Lock,
  LogOut,
  ShieldCheck,
  Target,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { SKILLS_CATALOG } from '../data/skills';
import type { UserProfile } from '../types';

interface DashboardPrivacyViewProps {
  profile: UserProfile;
  onToggleLowData: () => void;
  onChangeDailyGoal: (minutes: number) => void;
  onRemoveSavedResource: (id: string) => void;
  onClearChat: () => void;
  onDeleteAllData: () => void;
  onLockLogout: () => void;
  onOpenSkill: (skillId: string) => void;
}

export const DashboardPrivacyView: React.FC<DashboardPrivacyViewProps> = ({
  profile,
  onToggleLowData,
  onChangeDailyGoal,
  onRemoveSavedResource,
  onClearChat,
  onDeleteAllData,
  onLockLogout,
  onOpenSkill,
}) => {
  const isTe = profile.language === 'te';
  const [showDataModal, setShowDataModal] = useState(false);

  const totalLessons = SKILLS_CATALOG.reduce((sum, s) => sum + s.lessons.length, 0);
  const completedCount = profile.completedLessonIds.length;
  const progressPct = totalLessons > 0 ? Math.min(100, Math.round((completedCount / totalLessons) * 100)) : 0;

  const currentSkill =
    SKILLS_CATALOG.find((s) => s.id === profile.currentSkillId) || SKILLS_CATALOG[0];

  const recommended = SKILLS_CATALOG.filter((s) => profile.interests.includes(s.id)).slice(0, 3);
  const displayRecommended = recommended.length > 0 ? recommended : SKILLS_CATALOG.slice(0, 3);

  const dailyPct = Math.min(
    100,
    Math.round((profile.todayMinutesDone / Math.max(5, profile.dailyGoalMinutes)) * 100)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#14231F] sm:text-3xl">
            {isTe ? 'నా డాష్‌బోర్డ్ & గోప్యత' : 'My Dashboard & Privacy'}
          </h1>
          <p className="mt-1 text-sm text-[#4A5D57]">
            {isTe
              ? 'మీ ప్రగతి, సేవ్ చేసిన కోర్సులు మరియు ఫోన్ భద్రతా సెట్టింగ్స్.'
              : 'Your learning progress, saved resources, and shared-phone privacy controls.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onLockLogout}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C6DAD5] bg-white px-4 text-sm font-semibold text-[#14231F] hover:bg-[#EBF4F2]"
          >
            <LogOut className="h-4 w-4" />
            <span>{isTe ? 'లాగ్ అవుట్ / లాక్' : 'Logout / Lock'}</span>
          </button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-[#DDE5E2] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#4A5D57]">
              {isTe ? 'పూర్తయిన పాఠాలు' : 'Completed Lessons'}
            </span>
            <BookOpen className="h-5 w-5 text-[#0E5A54]" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-bold text-[#14231F] tabular-nums">
            {completedCount} <span className="text-base font-medium text-[#4A5D57]">/ {totalLessons}</span>
          </p>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#EBF4F2]">
            <div className="h-full rounded-full bg-[#0E5A54]" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className="rounded-3xl border border-[#DDE5E2] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#4A5D57]">
              {isTe ? 'నేటి లక్ష్యం' : 'Daily Goal'}
            </span>
            <Target className="h-5 w-5 text-[#C87D16]" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-bold text-[#14231F] tabular-nums">
            {profile.todayMinutesDone} <span className="text-base font-medium text-[#4A5D57]">/ {profile.dailyGoalMinutes} min</span>
          </p>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#FDF5E6]">
            <div className="h-full rounded-full bg-[#C87D16]" style={{ width: `${dailyPct}%` }} />
          </div>
          <div className="mt-3 flex gap-2">
            {[10, 15, 30].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChangeDailyGoal(m)}
                className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold tabular-nums ${
                  profile.dailyGoalMinutes === m
                    ? 'bg-[#0E5A54] text-white'
                    : 'bg-[#F7F9F8] text-[#384D47] hover:bg-[#EBF4F2]'
                }`}
              >
                {m} min
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-[#DDE5E2] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#4A5D57]">
              {isTe ? 'సేవ్ చేసిన వనరులు' : 'Saved Resources'}
            </span>
            <Bookmark className="h-5 w-5 text-[#0E5A54]" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-bold text-[#14231F] tabular-nums">
            {profile.savedResources.length}
          </p>
          <p className="mt-2 text-sm text-[#4A5D57]">
            {isTe
              ? `${profile.pdfDocs.length} PDF పత్రాలు విశ్లేషించారు`
              : `${profile.pdfDocs.length} PDF documents saved`}
          </p>
        </div>
      </div>

      {/* Current course & Recommended skills */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-[#DDE5E2] bg-white p-6">
          <h2 className="text-lg font-bold text-[#14231F]">
            {isTe ? 'ప్రస్తుత కోర్సు & సూచించిన నైపుణ్యాలు' : 'Current & Recommended Skills'}
          </h2>
          <div className="mt-4 rounded-2xl bg-[#EBF4F2] p-4">
            <p className="text-xs font-semibold text-[#0E5A54]">
              {isTe ? 'ప్రస్తుతం నేర్చుకుంటున్నది:' : 'Continue where you stopped:'}
            </p>
            <h3 className="mt-1 text-lg font-bold text-[#14231F]">
              {isTe ? currentSkill.titleTe : currentSkill.titleEn}
            </h3>
            <button
              type="button"
              onClick={() => onOpenSkill(currentSkill.id)}
              className="mt-3 min-h-[44px] rounded-xl bg-[#0E5A54] px-5 text-sm font-semibold text-white hover:bg-[#0A4540]"
            >
              {isTe ? 'పాఠం కొనసాగించండి' : 'Resume lesson'}
            </button>
          </div>
          <div className="mt-4 space-y-2">
            {displayRecommended.map((skill) => (
              <button
                key={skill.id}
                type="button"
                onClick={() => onOpenSkill(skill.id)}
                className="flex min-h-[52px] w-full items-center justify-between rounded-xl border border-[#DDE5E2] bg-[#F7F9F8] px-4 py-2.5 text-left hover:border-[#0E5A54]"
              >
                <span className="text-sm font-semibold text-[#14231F]">
                  {isTe ? skill.titleTe : skill.titleEn}
                </span>
                <span className="text-xs font-semibold text-[#0E5A54]">
                  {isTe ? 'తెరవండి' : 'Open'}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Saved Resources & Nearby opportunities */}
        <section className="rounded-3xl border border-[#DDE5E2] bg-white p-6">
          <h2 className="text-lg font-bold text-[#14231F]">
            {isTe ? 'సేవ్ చేసిన కోర్సులు, పథకాలు & కేంద్రాలు' : 'Saved Courses, Schemes & Places'}
          </h2>
          {profile.savedResources.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-[#F7F9F8] p-4 text-sm text-[#4A5D57]">
              {isTe
                ? '"వెతకండి" విభాగంలో నచ్చిన కోర్సులు లేదా సమీప కేంద్రాలను సేవ్ చేయండి. అవి ఇక్కడ కనిపిస్తాయి.'
                : 'Bookmark any verified course, scheme, or local centre in the Find tab to see it here.'}
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {profile.savedResources.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#DDE5E2] bg-[#F7F9F8] p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0E5A54] hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{r.title}</span>
                    </a>
                    <p className="mt-0.5 text-xs text-[#4A5D57] tabular-nums">
                      {r.source} · {r.lastChecked}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove saved resource"
                    onClick={() => onRemoveSavedResource(r.id)}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-[#4A5D57] hover:bg-white hover:text-[#B42318]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Low-Data Mode + Privacy Controls */}
      <section className="rounded-3xl border border-[#DDE5E2] bg-white p-6">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-[#0E5A54]" />
          <h2 className="text-lg font-bold text-[#14231F]">
            {isTe ? 'డేటా ఆదా & గోప్యతా నియంత్రణలు' : 'Low-Data Mode & Privacy Controls'}
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={onToggleLowData}
            className={`flex min-h-[68px] items-center justify-between rounded-2xl border p-4 text-left transition-colors ${
              profile.lowDataMode
                ? 'border-[#0E5A54] bg-[#EBF4F2]'
                : 'border-[#DDE5E2] bg-[#F7F9F8]'
            }`}
          >
            <div className="flex items-center gap-3">
              <WifiOff className="h-5 w-5 text-[#0E5A54]" />
              <div>
                <p className="text-sm font-bold text-[#14231F]">
                  {isTe ? 'లో-డేటా మోడ్ (నెమ్మది ఇంటర్నెట్ కోసం)' : 'Low-Data Mode'}
                </p>
                <p className="text-xs text-[#4A5D57]">
                  {isTe
                    ? 'టెక్స్ట్ ముందు, ఫోటోలు ఆఫ్, కావాలంటేనే ఆడియో ప్లే'
                    : 'Text first, hides large photos, audio plays only on tap'}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-[#0E5A54]">
              {profile.lowDataMode ? (isTe ? 'ఆన్' : 'ON') : isTe ? 'ఆఫ్' : 'OFF'}
            </span>
          </button>

          <div className="flex min-h-[68px] items-center gap-3 rounded-2xl border border-[#DDE5E2] bg-[#F7F9F8] p-4">
            <Lock className="h-5 w-5 shrink-0 text-[#0E5A54]" />
            <div className="text-xs leading-relaxed text-[#384D47]">
              <strong>{isTe ? 'ఎన్‌క్రిప్ట్ చేసిన నిల్వ: ' : 'Encrypted local storage: '}</strong>
              {profile.consentGranted
                ? isTe
                  ? 'మీ అనుమతితో ఈ ఫోన్‌లో సురక్షితంగా (AES-GCM) సేవ్ అవుతోంది. AI API కీలు సర్వర్‌లో మాత్రమే ఉంటాయి.'
                  : 'Saved encrypted (AES-GCM) on this phone with your consent. API keys stay strictly on the server.'
                : isTe
                  ? 'మీరు ఇంకా సేవ్ అనుమతి ఇవ్వలేదు — సెషన్ మూసేస్తే డేటా తొలగిపోతుంది.'
                  : 'Storage consent not granted — progress stays only for this session.'}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3 border-t border-[#DDE5E2] pt-5">
          <button
            type="button"
            onClick={() => setShowDataModal(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C6DAD5] bg-white px-4 text-sm font-semibold text-[#14231F] hover:bg-[#EBF4F2]"
          >
            <Eye className="h-4 w-4" />
            <span>{isTe ? 'నా డేటాను చూడండి' : 'View my data'}</span>
          </button>
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DDE5E2] bg-white px-4 text-sm font-semibold text-[#384D47] hover:border-[#C87D16]"
          >
            <Trash2 className="h-4 w-4" />
            <span>{isTe ? 'చాట్ చరిత్ర తొలగించండి' : 'Clear chat history'}</span>
          </button>
          <button
            type="button"
            onClick={onDeleteAllData}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] px-4 text-sm font-semibold text-[#B42318] hover:bg-[#FDE2E1]"
          >
            <Trash2 className="h-4 w-4" />
            <span>{isTe ? 'నా మొత్తం డేటా & ఫైళ్లను తొలగించండి' : 'Delete all my data'}</span>
          </button>
        </div>
      </section>

      {/* View My Data Modal */}
      {showDataModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-[#DDE5E2] pb-3">
              <h3 className="text-lg font-bold text-[#14231F]">
                {isTe ? 'ఈ ఫోన్‌లో సేవ్ అయిన మీ డేటా' : 'Data stored on this device'}
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowDataModal(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#4A5D57] hover:bg-[#F2F6F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <pre className="mt-4 flex-1 overflow-auto rounded-2xl bg-[#F7F9F8] p-4 text-xs text-[#14231F]">
              {JSON.stringify(
                {
                  language: profile.language,
                  lowDataMode: profile.lowDataMode,
                  interests: profile.interests,
                  currentSkillId: profile.currentSkillId,
                  completedLessonIds: profile.completedLessonIds,
                  dailyGoalMinutes: profile.dailyGoalMinutes,
                  location: profile.location,
                  savedResourcesCount: profile.savedResources.length,
                  pdfDocsCount: profile.pdfDocs.length,
                  chatMessagesCount: profile.chatMessages.length,
                  resume: profile.resume,
                },
                null,
                2
              )}
            </pre>
            <button
              type="button"
              onClick={() => setShowDataModal(false)}
              className="mt-4 min-h-[44px] w-full rounded-xl bg-[#0E5A54] text-sm font-semibold text-white hover:bg-[#0A4540]"
            >
              {isTe ? 'మూసివేయండి' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
