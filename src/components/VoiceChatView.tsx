import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  HelpCircle,
  Loader2,
  Mic,
  Send,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DEFAULT_QUICK_PROMPTS, HERO_IMAGE } from '../data/skills';
import type { ChatMessage, Language, SafetyAlert, UserProfile, VoiceState } from '../types';
import { SafetyAlertCard } from './SafetyAlertCard';

interface VoiceChatViewProps {
  profile: UserProfile;
  messages: ChatMessage[];
  voiceState: VoiceState;
  voiceError: string;
  voiceNotice?: string;
  playingMessageId: string | null;
  onStartListening: () => Promise<boolean>;
  onStopListeningAndTranscribe: () => Promise<string | null>;
  onSpeakText: (text: string, messageId?: string) => Promise<void>;
  onStopSpeaking: () => void;
  onSendMessage: (text: string, fromVoice?: boolean) => Promise<void>;
  onClearHistory: () => void;
  onPlayTutorial: () => void;
}

function safeHref(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export const VoiceChatView: React.FC<VoiceChatViewProps> = ({
  profile,
  messages,
  voiceState,
  voiceError,
  voiceNotice,
  playingMessageId,
  onStartListening,
  onStopListeningAndTranscribe,
  onSpeakText,
  onStopSpeaking,
  onSendMessage,
  onClearHistory,
  onPlayTutorial,
}) => {
  const [textInput, setTextInput] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const isTe = profile.language === 'te';

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, voiceState]);

  const handleMicPress = async () => {
    if (voiceState === 'speaking') {
      // Interrupt immediately and start listening for follow-up question
      await onStartListening();
      return;
    }
    if (voiceState === 'listening') {
      const transcript = await onStopListeningAndTranscribe();
      if (transcript) {
        await onSendMessage(transcript, true);
      }
      return;
    }
    if (voiceState === 'idle') {
      await onStartListening();
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = textInput.trim();
    if (!cleaned || voiceState === 'thinking') return;
    setTextInput('');
    await onSendMessage(cleaned, false);
  };

  const stateLabel = (() => {
    if (voiceState === 'listening') {
      return isTe ? 'వింటున్నాను... మాట్లాడండి (ఆపడానికి మళ్లీ నొక్కండి)' : 'Listening... speak now (tap to stop)';
    }
    if (voiceState === 'thinking') {
      return isTe ? 'ఆలోచిస్తున్నాను...' : 'Thinking...';
    }
    if (voiceState === 'speaking') {
      return isTe ? 'మాట్లాడుతున్నాను... మధ్యలో ఆపి అడగడానికి మైక్ నొక్కండి' : 'Speaking... tap mic to interrupt and ask';
    }
    return isTe ? 'తెలుగు, ఇంగ్లీష్ లేదా టెంగ్లిష్‌లో మాట్లాడటానికి మైక్ నొక్కండి' : 'Tap the mic to speak Telugu, English, or Tenglish';
  })();

  const quickPrompts = DEFAULT_QUICK_PROMPTS[profile.language];

  return (
    <div className="space-y-6">
      {/* Compact editorial hero + primary Voice Stage */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-3xl border border-[#DDE5E2] bg-white p-6 sm:p-8 lg:col-span-7">
          <div>
            <p className="text-sm font-medium text-[#0E5A54]">
              {isTe ? 'మీ గొంతు · మీ నైపుణ్యాలు · మీ భవిష్యత్తు' : 'Your Voice · Your Skills · Your Future'}
            </p>
            <h1 className="mt-2 text-2xl font-bold leading-tight text-[#14231F] sm:text-4xl">
              {isTe ? 'నమస్కారం అక్కా! ఈరోజు నేను మీకు ఎలా సహాయం చేయగలను?' : 'Namaskaram! How can I guide you today?'}
            </h1>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-[#4A5D57]">
              {isTe
                ? 'తెలుగులో సులభంగా మాట్లాడండి. కొత్త నైపుణ్యాలు నేర్చుకోండి, ప్రభుత్వ పథకాలు తెలుసుకోండి, లేదా PDF కాగితాలను చదివి అర్థం చేసుకోండి.'
                : 'Speak naturally in Telugu, English, or Tenglish. Learn practical skills, check verified schemes, or understand any PDF document.'}
            </p>
          </div>

          {/* Giant Accessible Microphone Button */}
          <div className="mt-7 flex flex-col items-center rounded-2xl border border-[#DDE5E2] bg-[#F7F9F8] px-5 py-6 text-center">
            <div className="relative flex items-center justify-center">
              <button
                type="button"
                onClick={() => void handleMicPress()}
                disabled={voiceState === 'thinking'}
                aria-label={
                  voiceState === 'listening'
                    ? 'Stop recording'
                    : voiceState === 'speaking'
                      ? 'Interrupt and speak'
                      : 'Start speaking'
                }
                className={`flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg transition-transform duration-150 active:scale-95 disabled:opacity-60 sm:h-28 sm:w-28 ${
                  voiceState === 'listening'
                    ? 'bg-[#B42318] hover:bg-[#911B13]'
                    : voiceState === 'speaking'
                      ? 'bg-[#C87D16] hover:bg-[#A66510]'
                      : 'bg-[#0E5A54] hover:bg-[#0A4540]'
                }`}
              >
                {voiceState === 'listening' ? (
                  <Square className="h-9 w-9 fill-current" aria-hidden="true" />
                ) : voiceState === 'thinking' ? (
                  <Loader2 className="h-10 w-10 animate-spin" aria-hidden="true" />
                ) : (
                  <Mic className="h-11 w-11" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Live sound bars ONLY when listening or speaking */}
            {(voiceState === 'listening' || voiceState === 'speaking') && (
              <div className="mt-4 flex h-6 items-center gap-1.5" aria-hidden="true">
                <span className={`h-5 w-1.5 rounded-full animate-wave-1 ${voiceState === 'listening' ? 'bg-[#B42318]' : 'bg-[#C87D16]'}`} />
                <span className={`h-6 w-1.5 rounded-full animate-wave-2 ${voiceState === 'listening' ? 'bg-[#B42318]' : 'bg-[#C87D16]'}`} />
                <span className={`h-4 w-1.5 rounded-full animate-wave-3 ${voiceState === 'listening' ? 'bg-[#B42318]' : 'bg-[#C87D16]'}`} />
                <span className={`h-6 w-1.5 rounded-full animate-wave-4 ${voiceState === 'listening' ? 'bg-[#B42318]' : 'bg-[#C87D16]'}`} />
              </div>
            )}

            <p className="mt-3 text-base font-semibold text-[#14231F]">{stateLabel}</p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              {voiceState === 'speaking' && (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C87D16] bg-white px-4 py-2 text-sm font-semibold text-[#8A540C] hover:bg-[#FDF5E6]"
                >
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                  <span>{isTe ? 'వాయిస్ ఆపండి' : 'Stop voice'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onPlayTutorial}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C6DAD5] bg-white px-4 py-2 text-sm font-semibold text-[#0E5A54] hover:bg-[#EBF4F2]"
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                <span>{isTe ? 'ఎలా వాడాలో వినండి' : 'Listen to guide'}</span>
              </button>
            </div>

            {voiceNotice && !voiceError && (
              <p role="status" className="mt-3 max-w-md rounded-xl border border-[#E5C083] bg-[#FDF5E6] px-3 py-2 text-xs font-medium text-[#8A540C]">
                {voiceNotice}
              </p>
            )}
            {voiceError && (
              <p role="alert" className="mt-3 max-w-md text-sm font-medium text-[#B42318]">
                {voiceError}
              </p>
            )}
          </div>
        </div>

        {/* Right Photo Panel (hidden in Low-Data Mode to save bandwidth!) */}
        <div className="flex flex-col overflow-hidden rounded-3xl border border-[#DDE5E2] bg-white lg:col-span-5">
          {!profile.lowDataMode && !imgFailed ? (
            <div className="relative flex-1 min-h-[240px]">
              <img
                src={HERO_IMAGE}
                alt="Confident South Indian woman smiling gently while using her smartphone"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover object-top"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D1E1A]/85 via-[#0D1E1A]/40 to-transparent p-5 text-white">
                <p className="text-sm font-semibold">
                  {isTe ? 'సురక్షితం · ఉచితం · గౌరవప్రదం' : 'Private · Respectful · Bilingual'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-white/90">
                  {isTe
                    ? 'సైబర్ మోసాలకు 1930 · మహిళా సహాయం 181 · అత్యవసరం 112'
                    : 'Cyber Fraud 1930 · Women Helpline 181 · Emergency 112'}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-between bg-[#EBF4F2] p-6">
              <div>
                <h2 className="text-lg font-bold text-[#14231F]">
                  {isTe ? 'లో-డేటా మోడ్ ఆన్‌లో ఉంది' : 'Low-Data Mode is active'}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#384D47]">
                  {isTe
                    ? 'ఇంటర్నెట్ డేటా ఆదా చేయడానికి ఫోటోలు మరియు ఆటో-వాయిస్ ఆపివేయబడ్డాయి. సమాధానం చదివిన తర్వాత కావాలంటే "వినండి" నొక్కండి.'
                    : 'Photos and auto-playing audio are paused to save data. Tap Listen on any reply whenever you want audio.'}
                </p>
              </div>
              <div className="mt-5 text-sm font-semibold text-[#0E5A54] tabular-nums">
                {isTe
                  ? '1930 సైబర్ మోసం · 181 మహిళా సహాయం · 112 అత్యవసరం'
                  : '1930 Cyber Fraud · 181 Women Helpline · 112 Emergency'}
              </div>
            </div>
          )}

          {/* Quick prompts */}
          <div className="border-t border-[#DDE5E2] bg-white p-5">
            <p className="text-sm font-semibold text-[#14231F]">
              {isTe ? 'ఇలా అడిగి చూడండి:' : 'Try asking:'}
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={voiceState === 'thinking'}
                  onClick={() => void onSendMessage(prompt, false)}
                  className="min-h-[44px] rounded-xl border border-[#DDE5E2] bg-[#F7F9F8] px-4 py-2.5 text-left text-sm font-medium text-[#14231F] transition-colors hover:border-[#0E5A54] hover:bg-[#EBF4F2] disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Conversation History + Text Chat */}
      <section className="rounded-3xl border border-[#DDE5E2] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDE5E2] pb-4">
          <h2 className="text-lg font-bold text-[#14231F]">
            {isTe ? 'సంభాషణ (టెక్స్ట్ & వాయిస్)' : 'Conversation'}
          </h2>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DDE5E2] px-3 py-1.5 text-xs font-semibold text-[#4A5D57] hover:border-[#B42318] hover:text-[#B42318]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isTe ? 'చరిత్రను తొలగించండి' : 'Clear history'}</span>
            </button>
          )}
        </div>

        <div className="mt-4 max-h-[620px] space-y-4 overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <div className="rounded-2xl bg-[#F7F9F8] p-5 text-sm leading-relaxed text-[#4A5D57]">
              {isTe
                ? 'మైక్ నొక్కి మాట్లాడండి లేదా కింద మీ ప్రశ్న టైప్ చేయండి. SHE RISE మీకు ప్రతి సమాధానాన్ని తెలుగులో చూపించి, చదివి వినిపిస్తుంది.'
                : 'Tap the microphone to speak or type below. Every reply is shown as text with a Listen button.'}
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isPlaying = playingMessageId === msg.id;
              return (
                <div key={msg.id} className={`flex flex-col gap-2 ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[92%] rounded-2xl px-4 py-3 text-base leading-relaxed sm:max-w-[80%] ${
                      isUser
                        ? 'bg-[#0E5A54] text-white'
                        : 'border border-[#DDE5E2] bg-[#F7F9F8] text-[#14231F]'
                    }`}
                  >
                    {msg.text ? (
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                    ) : (
                      <p className="text-sm font-medium text-[#4A5D57]">
                        {isTe ? 'సమాధానం సిద్ధం చేస్తున్నాను...' : 'Preparing reply...'}
                      </p>
                    )}

                    {!isUser && msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 border-t border-[#DDE5E2] pt-2.5">
                        <p className="text-xs font-semibold text-[#0E5A54]">
                          {isTe
                            ? `పరిశీలించిన అధికారిక లింక్‌లు (${msg.lastChecked || 'నేడు'}):`
                            : `Verified sources (checked ${msg.lastChecked || 'today'}):`}
                        </p>
                        <ul className="mt-1.5 space-y-1.5">
                          {msg.sources.map((src) => {
                            const href = safeHref(src.url);
                            if (!href) return null;
                            return (
                              <li key={href}>
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0E5A54] underline underline-offset-2 hover:text-[#0A4540]"
                                >
                                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span className="truncate max-w-[260px] sm:max-w-md">{src.title}</span>
                                </a>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}

                    {!isUser && (
                      <div className="mt-2.5 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            isPlaying ? onStopSpeaking() : void onSpeakText(msg.text, msg.id)
                          }
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C6DAD5] bg-white px-3 py-1 text-xs font-semibold text-[#0E5A54] hover:bg-[#EBF4F2]"
                        >
                          {isPlaying ? (
                            <>
                              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isTe ? 'ఆపండి' : 'Stop'}</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isTe ? 'మళ్లీ వినండి' : 'Replay'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {msg.safetyAlert && (
                    <div className="w-full max-w-[92%] sm:max-w-[85%]">
                      <SafetyAlertCard alert={msg.safetyAlert as SafetyAlert} language={profile.language} />
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Accessible Text Chat Fallback */}
        <form onSubmit={(e) => void handleFormSubmit(e)} className="mt-4 flex items-center gap-2 border-t border-[#DDE5E2] pt-4">
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={
              isTe ? 'ఇక్కడ తెలుగు లేదా ఇంగ్లీష్‌లో టైప్ చేయండి...' : 'Type in Telugu, English, or Tenglish...'
            }
            className="min-h-[50px] flex-1 rounded-xl border border-[#C6DAD5] bg-[#F7F9F8] px-4 py-3 text-base text-[#14231F] placeholder:text-[#667872] focus:border-[#0E5A54] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={!textInput.trim() || voiceState === 'thinking'}
            aria-label="Send message"
            className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0E5A54] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0A4540] disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{isTe ? 'పంపండి' : 'Send'}</span>
          </button>
        </form>
      </section>
    </div>
  );
};
