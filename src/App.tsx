import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  FileText,
  Globe,
  LayoutDashboard,
  Lock,
  Mic,
  WifiOff,
} from 'lucide-react';
import { ConsentBanner } from './components/ConsentBanner';
import { DashboardPrivacyView } from './components/DashboardPrivacyView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PdfAssistantView } from './components/PdfAssistantView';
import { ResourcesFinderView } from './components/ResourcesFinderView';
import { SkillTutorView } from './components/SkillTutorView';
import { VoiceChatView } from './components/VoiceChatView';
import {
  clearAllStoredData,
  createDefaultProfile,
  getTodayIso,
  loadProfile,
  saveProfile,
} from './lib/storage';
import { useOnlineStatus } from './lib/usePWAInstall';
import { useVoiceAssistant } from './lib/useVoiceAssistant';
import type {
  AppTab,
  ChatMessage,
  PdfAnalysis,
  ResumeData,
  SafetyAlert,
  SavedResource,
  UserProfile,
} from './types';

export default function App() {
  const [profile, setProfile] = useState<UserProfile>(() => createDefaultProfile());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('voice');
  const [isLocked, setIsLocked] = useState(false);
  const isOnline = useOnlineStatus();

  const {
    voiceState,
    setVoiceState,
    voiceError,
    setVoiceError,
    voiceNotice,
    playingMessageId,
    startListening,
    stopListeningAndTranscribe,
    speakText,
    stopSpeaking,
  } = useVoiceAssistant(profile.language, profile.lowDataMode);

  // Load encrypted saved progress from device on boot
  useEffect(() => {
    let mounted = true;
    void loadProfile().then((loaded) => {
      if (mounted) {
        setProfile(loaded);
        setHydrated(true);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist changes whenever user has granted consent
  useEffect(() => {
    if (!hydrated) return;
    if (profile.consentGranted) {
      void saveProfile(profile);
    }
  }, [profile, hydrated]);

  const isTe = profile.language === 'te';

  const handleToggleLanguage = () => {
    stopSpeaking();
    setProfile((prev) => ({ ...prev, language: prev.language === 'te' ? 'en' : 'te' }));
  };

  const handleAcceptConsent = () => {
    setProfile((prev) => ({ ...prev, consentAsked: true, consentGranted: true }));
  };

  const handleDeclineConsent = () => {
    setProfile((prev) => ({ ...prev, consentAsked: true, consentGranted: false }));
  };

  const handlePlayTutorial = useCallback(() => {
    const tutorialTe =
      'నమస్కారం అక్కా! SHE RISE AIకి స్వాగతం. మధ్యలో ఉన్న పెద్ద మైక్ బటన్ నొక్కి మీ ప్రశ్న తెలుగులో అడగండి, తర్వాత మళ్లీ నొక్కి ఆపండి. నేను మాట్లాడేటప్పుడు మీకు ఇంకో ప్రశ్న ఉంటే మళ్లీ మైక్ నొక్కి నన్ను ఆపవచ్చు. OTP లేదా బ్యాంక్ వివరాలు ఎవరికీ చెప్పకండి.';
    const tutorialEn =
      'Welcome to SHE RISE AI! Tap the large microphone button to speak in Telugu, English, or Tenglish, then tap again to stop. You can tap the mic anytime while I am speaking to interrupt and ask a follow-up question. Never share OTPs, PINs, or bank details with anyone.';
    setProfile((prev) => ({ ...prev, tutorialSeen: true }));
    void speakText(isTe ? tutorialTe : tutorialEn, '__tutorial__');
  }, [isTe, speakText]);

  const handleSendMessage = useCallback(
    async (text: string, fromVoice = false) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      setVoiceError('');
      stopSpeaking();

      const now = Date.now();
      const userMsg: ChatMessage = {
        id: `u_${now}`,
        role: 'user',
        text: cleaned,
        timestamp: new Date().toISOString(),
      };

      const historySnapshot = [...profile.chatMessages].slice(-24).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      if (!navigator.onLine) {
        const offlineMsg: ChatMessage = {
          id: `a_${now + 1}`,
          role: 'assistant',
          text: isTe
            ? 'ఇంటర్నెట్ కనెక్షన్ లేదు. మీరు "నేర్చుకో" విభాగంలో ఉన్న ఆఫ్‌లైన్ పాఠాలను ఇంటర్నెట్ లేకుండానే చదవవచ్చు.'
            : 'You appear to be offline. You can still read your cached lessons in the Learn tab.',
          timestamp: new Date().toISOString(),
        };
        setProfile((prev) => ({ ...prev, chatMessages: [...prev.chatMessages, userMsg, offlineMsg] }));
        setVoiceState('idle');
        return;
      }

      const assistantId = `a_${now + 1}`;
      const placeholderMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        text: '',
        timestamp: new Date().toISOString(),
      };

      setProfile((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, userMsg, placeholderMsg],
      }));

      setVoiceState('thinking');
      let streamedText = '';
      let finalSources: Array<{ url: string; title: string }> = [];
      let finalLastChecked: string | undefined;
      let finalSafetyAlert: SafetyAlert | null = null;

      const patchAssistant = (patch: Partial<ChatMessage>) => {
        setProfile((prev) => ({
          ...prev,
          chatMessages: prev.chatMessages.map((m) =>
            m.id === assistantId ? { ...m, ...patch } : m
          ),
        }));
      };

      try {
        const res = await fetch('/api/chat/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: cleaned,
            history: historySnapshot,
            language: profile.language,
            userProfile: {
              interests: profile.interests,
              currentLevel: profile.currentLevel,
              dailyMinutes: profile.dailyGoalMinutes,
              location: [profile.location.village, profile.location.mandal, profile.location.district]
                .filter(Boolean)
                .join(', '),
            },
          }),
        });

        if (!res.ok || !res.body) {
          const errJson = (await res.json().catch(() => ({}))) as {
            messageTe?: string;
            messageEn?: string;
          };
          throw new Error(
            isTe
              ? errJson.messageTe || 'ఇంటర్నెట్ లేదా సర్వర్ సమస్య వల్ల సమాధానం రాలేదు.'
              : errJson.messageEn || 'Could not reach SHE RISE right now.'
          );
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() || '';

          for (const block of blocks) {
            const eventLine = block.split('\n').find((l) => l.startsWith('event: '));
            const dataLine = block.split('\n').find((l) => l.startsWith('data: '));
            if (!eventLine || !dataLine) continue;

            const eventName = eventLine.slice(7).trim();
            const payload = JSON.parse(dataLine.slice(6)) as {
              text?: string;
              safetyAlert?: SafetyAlert | null;
              sources?: Array<{ url: string; title: string }>;
              lastChecked?: string;
              messageTe?: string;
              messageEn?: string;
            };

            if (eventName === 'meta') {
              if (payload.safetyAlert) {
                finalSafetyAlert = payload.safetyAlert;
                patchAssistant({ safetyAlert: payload.safetyAlert });
              }
              if (payload.lastChecked) finalLastChecked = payload.lastChecked;
            } else if (eventName === 'delta' && payload.text) {
              streamedText += payload.text;
              patchAssistant({ text: streamedText });
            } else if (eventName === 'done') {
              finalSources = payload.sources || [];
              if (payload.lastChecked) finalLastChecked = payload.lastChecked;
              patchAssistant({
                text: streamedText,
                sources: finalSources,
                lastChecked: finalLastChecked,
                safetyAlert: finalSafetyAlert,
              });
            } else if (eventName === 'error') {
              throw new Error(
                isTe
                  ? payload.messageTe || 'సమాధానం మధ్యలో ఆగిపోయింది.'
                  : payload.messageEn || 'Reply was interrupted.'
              );
            }
          }
        }

        if (streamedText.trim() && (!profile.lowDataMode || fromVoice)) {
          await speakText(streamedText, assistantId);
        } else {
          setVoiceState('idle');
        }
      } catch (err) {
        const errText =
          err instanceof Error
            ? err.message
            : isTe
              ? 'ఇంటర్నెట్ లేదా సర్వర్ సమస్య ఉంది. దయచేసి మళ్లీ ప్రయత్నించండి.'
              : 'Network or server issue. Please try again.';
        if (!streamedText) {
          setProfile((prev) => ({
            ...prev,
            chatMessages: prev.chatMessages.filter((m) => m.id !== assistantId),
          }));
        }
        setVoiceError(errText);
        setVoiceState('idle');
      }
    },
    [isTe, profile, setVoiceError, setVoiceState, speakText, stopSpeaking]
  );

  const handleClearChat = () => {
    stopSpeaking();
    setProfile((prev) => ({ ...prev, chatMessages: [] }));
  };

  const handleDeleteAllData = () => {
    stopSpeaking();
    clearAllStoredData();
    setProfile({ ...createDefaultProfile(), consentAsked: true, consentGranted: false });
  };

  const handleLockLogout = () => {
    stopSpeaking();
    setIsLocked(true);
  };

  const handleMarkLessonDone = (lessonId: string, minutes: number) => {
    setProfile((prev) => {
      const alreadyDone = prev.completedLessonIds.includes(lessonId);
      const today = getTodayIso();
      const baseMinutes = prev.lastActiveDate === today ? prev.todayMinutesDone : 0;
      return {
        ...prev,
        completedLessonIds: alreadyDone
          ? prev.completedLessonIds
          : [...prev.completedLessonIds, lessonId],
        todayMinutesDone: alreadyDone ? baseMinutes : baseMinutes + Math.min(minutes, 30),
        lastActiveDate: today,
      };
    });
  };

  const handleToggleInterest = (skillId: string) => {
    setProfile((prev) => ({
      ...prev,
      interests: prev.interests.includes(skillId)
        ? prev.interests.filter((id) => id !== skillId)
        : [...prev.interests, skillId],
    }));
  };

  const handleSaveResource = (resource: SavedResource) => {
    setProfile((prev) => {
      const exists = prev.savedResources.some((r) => r.url === resource.url);
      return {
        ...prev,
        savedResources: exists
          ? prev.savedResources.filter((r) => r.url !== resource.url)
          : [resource, ...prev.savedResources],
      };
    });
  };

  const handleUpdateResume = (resume: ResumeData) => {
    setProfile((prev) => ({ ...prev, resume }));
  };

  const handleAddPdf = (doc: PdfAnalysis) => {
    setProfile((prev) => ({ ...prev, pdfDocs: [doc, ...prev.pdfDocs] }));
  };

  const handleDeletePdf = (id: string) => {
    setProfile((prev) => ({ ...prev, pdfDocs: prev.pdfDocs.filter((d) => d.id !== id) }));
  };

  if (isLocked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F9F8] p-6 text-center">
        <div className="w-full max-w-md rounded-3xl border border-[#DDE5E2] bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EBF4F2] text-[#0E5A54]">
            <Lock className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#14231F]">
            {isTe ? 'సెషన్ లాక్ చేయబడింది' : 'Session locked'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4A5D57]">
            {isTe
              ? 'ఇతరులతో ఫోన్ పంచుకున్నప్పుడు మీ గోప్యత కోసం ఇది సురక్షితం. మళ్లీ కొనసాగించడానికి తెరవండి లేదా డేటాను తొలగించండి.'
              : 'Your session is locked for privacy on a shared phone. Resume anytime or wipe saved data.'}
          </p>
          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => setIsLocked(false)}
              className="min-h-[50px] w-full rounded-xl bg-[#0E5A54] text-base font-semibold text-white hover:bg-[#0A4540]"
            >
              {isTe ? 'మళ్లీ తెరవండి' : 'Resume learning'}
            </button>
            <button
              type="button"
              onClick={() => {
                handleDeleteAllData();
                setIsLocked(false);
              }}
              className="min-h-[46px] w-full rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] text-sm font-semibold text-[#B42318]"
            >
              {isTe ? 'డేటా తొలగించి బయటకు వెళ్లండి' : 'Delete data & reset'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AppTab; labelTe: string; labelEn: string; icon: typeof Mic }> = [
    { id: 'voice', labelTe: 'మాట్లాడు', labelEn: 'Voice', icon: Mic },
    { id: 'learn', labelTe: 'నేర్చుకో', labelEn: 'Learn', icon: BookOpen },
    { id: 'find', labelTe: 'వెతకండి', labelEn: 'Find', icon: Compass },
    { id: 'pdf', labelTe: 'PDF', labelEn: 'PDF', icon: FileText },
    { id: 'dashboard', labelTe: 'ప్రగతి', labelEn: 'Progress', icon: LayoutDashboard },
  ];

  return (
    <div className="min-h-screen bg-[#F7F9F8] pb-20 text-[#14231F] md:pb-10">
      {/* Top Bar Contract: [Brand wordmark] — [5 single-line nav links] — [1 primary action] */}
      <header className="sticky top-0 z-30 border-b border-[#DDE5E2] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 md:h-16">
          <button
            type="button"
            onClick={() => setActiveTab('voice')}
            className="font-display shrink-0 whitespace-nowrap text-lg font-bold tracking-tight text-[#0E5A54]"
          >
            SHE RISE AI
          </button>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`shrink-0 whitespace-nowrap border-b-2 py-1 text-sm font-semibold transition-colors ${
                    active
                      ? 'border-[#0E5A54] text-[#0E5A54]'
                      : 'border-transparent text-[#4A5D57] hover:text-[#14231F]'
                  }`}
                >
                  {isTe ? item.labelTe : item.labelEn}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleToggleLanguage}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#C6DAD5] bg-[#EBF4F2] px-3.5 text-sm font-semibold text-[#0E5A54] transition-colors hover:bg-[#DDECE8]"
            >
              <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isTe ? 'EN' : 'తెలుగు'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
        {/* Offline notice */}
        {!isOnline && (
          <div className="mb-4 flex items-center gap-2.5 rounded-2xl border border-[#E5C083] bg-[#FDF5E6] px-4 py-3 text-sm font-semibold text-[#8A540C]">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isTe
                ? 'ఇంటర్నెట్ లేదు — సేవ్ చేసిన ఆఫ్‌లైన్ పాఠాలు పనిచేస్తాయి.'
                : 'Offline mode — Cached lessons remain available.'}
            </span>
          </div>
        )}

        {/* Privacy consent prompt before persisting personal data */}
        {hydrated && !profile.consentAsked && (
          <ConsentBanner
            language={profile.language}
            onAccept={handleAcceptConsent}
            onDecline={handleDeclineConsent}
          />
        )}

        {/* Active View */}
        {activeTab === 'voice' && (
          <VoiceChatView
            profile={profile}
            messages={profile.chatMessages}
            voiceState={voiceState}
            voiceError={voiceError}
            voiceNotice={voiceNotice}
            playingMessageId={playingMessageId}
            onStartListening={startListening}
            onStopListeningAndTranscribe={stopListeningAndTranscribe}
            onSpeakText={speakText}
            onStopSpeaking={stopSpeaking}
            onSendMessage={handleSendMessage}
            onClearHistory={handleClearChat}
            onPlayTutorial={handlePlayTutorial}
          />
        )}

        {activeTab === 'learn' && (
          <SkillTutorView
            profile={profile}
            onSelectSkill={(skillId) => setProfile((prev) => ({ ...prev, currentSkillId: skillId }))}
            onToggleInterest={handleToggleInterest}
            onMarkLessonDone={handleMarkLessonDone}
            onUpdateResume={handleUpdateResume}
            onSpeakText={speakText}
          />
        )}

        {activeTab === 'find' && (
          <ResourcesFinderView
            profile={profile}
            onSaveResource={handleSaveResource}
            onUpdateLocation={(location) => setProfile((prev) => ({ ...prev, location }))}
            onSpeakText={speakText}
          />
        )}

        {activeTab === 'pdf' && (
          <PdfAssistantView
            profile={profile}
            voiceState={voiceState}
            onAddPdf={handleAddPdf}
            onDeletePdf={handleDeletePdf}
            onStartListening={startListening}
            onStopListeningAndTranscribe={stopListeningAndTranscribe}
            onSpeakText={speakText}
          />
        )}

        {activeTab === 'dashboard' && (
          <DashboardPrivacyView
            profile={profile}
            onToggleLowData={() => setProfile((prev) => ({ ...prev, lowDataMode: !prev.lowDataMode }))}
            onChangeDailyGoal={(dailyGoalMinutes) => setProfile((prev) => ({ ...prev, dailyGoalMinutes }))}
            onRemoveSavedResource={(id) =>
              setProfile((prev) => ({
                ...prev,
                savedResources: prev.savedResources.filter((r) => r.id !== id),
              }))
            }
            onClearChat={handleClearChat}
            onDeleteAllData={handleDeleteAllData}
            onLockLogout={handleLockLogout}
            onOpenSkill={(skillId) => {
              setProfile((prev) => ({ ...prev, currentSkillId: skillId }));
              setActiveTab('learn');
            }}
          />
        )}

        {/* Quiet footer with install prompt and emergency helplines */}
        <footer className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[#DDE5E2] pt-5 text-xs text-[#4A5D57] sm:flex-row sm:items-center">
          <p className="tabular-nums">
            {isTe
              ? 'సహాయక నంబర్లు: 1930 (సైబర్ మోసం) · 181 (మహిళా హెల్ప్‌లైన్) · 112 (అత్యవసరం)'
              : 'Helplines: 1930 (Cyber Fraud) · 181 (Women Helpline) · 112 (Emergency)'}
          </p>
          <PWAInstallButton language={profile.language} compact />
        </footer>
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation Bar (compact 60px + safe inset) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DDE5E2] bg-white/95 pb-safe backdrop-blur-md md:hidden"
      >
        <div className="grid h-[60px] grid-cols-5 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  active ? 'text-[#0E5A54]' : 'text-[#5A6D67]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="max-w-full truncate px-0.5">
                  {isTe ? item.labelTe : item.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
