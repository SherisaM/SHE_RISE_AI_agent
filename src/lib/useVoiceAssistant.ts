import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language, VoiceState } from '../types';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read audio blob'));
    reader.readAsDataURL(blob);
  });
}

function pickPreferredVoice(language: Language): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  if (language === 'te') {
    const teVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('te'));
    if (teVoices.length > 0) {
      const female = teVoices.find((v) => /female|shruti|kalpana|google|te-in/i.test(v.name));
      return female || teVoices[0];
    }
  }
  const enInVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en-in'));
  if (enInVoices.length > 0) {
    const female = enInVoices.find((v) => /female|heera|veena|google/i.test(v.name));
    return female || enInVoices[0];
  }
  return voices.find((v) => v.lang.toLowerCase().startsWith('en')) || voices[0];
}

export function useVoiceAssistant(language: Language, lowDataMode: boolean) {
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [voiceError, setVoiceError] = useState<string>('');
  const [voiceNotice, setVoiceNotice] = useState<string>('');
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const abortSpeakRef = useRef<AbortController | null>(null);

  const stopSpeaking = useCallback(() => {
    if (abortSpeakRef.current) {
      abortSpeakRef.current.abort();
      abortSpeakRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingMessageId(null);
    setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  // Pre-warm device speech voices on mount so Telugu backup playback starts instantly
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
      const onVoices = () => {
        window.speechSynthesis.getVoices();
      };
      window.speechSynthesis.addEventListener?.('voiceschanged', onVoices);
      return () => {
        stopSpeaking();
        stopStream();
        window.speechSynthesis.removeEventListener?.('voiceschanged', onVoices);
      };
    }
    return () => {
      stopSpeaking();
      stopStream();
    };
  }, [stopSpeaking, stopStream]);

  const speakWithBrowserFallback = useCallback(
    (text: string, messageId?: string, notice?: string) => {
      if (notice) setVoiceNotice(notice);
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setVoiceState('idle');
        setPlayingMessageId(null);
        setVoiceError(
          language === 'en'
            ? 'Device voice is not available. You can read the reply above.'
            : 'ఈ ఫోన్‌లో వాయిస్ అందుబాటులో లేదు. పై సమాధానాన్ని చదవండి.'
        );
        return;
      }

      const cleanText = text.replace(/[*_`#[\]()]/g, '').replace(/\s+/g, ' ').trim();
      const utterance = new SpeechSynthesisUtterance(cleanText);
      const voice = pickPreferredVoice(language);
      if (voice) utterance.voice = voice;
      utterance.lang = language === 'te' ? 'te-IN' : 'en-IN';
      utterance.rate = 0.92;
      utterance.pitch = 1.02;

      setVoiceState('speaking');
      setPlayingMessageId(messageId || '__tts__');

      utterance.onend = () => {
        setPlayingMessageId(null);
        setVoiceState('idle');
      };
      utterance.onerror = () => {
        setPlayingMessageId(null);
        setVoiceState('idle');
      };

      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    },
    [language]
  );

  const speakText = useCallback(
    async (text: string, messageId?: string) => {
      setVoiceError('');
      setVoiceNotice('');
      stopSpeaking();

      const cacheKey = `${language}:${lowDataMode ? 'low' : 'std'}:${text}`;
      const controller = new AbortController();
      abortSpeakRef.current = controller;

      try {
        let dataUrl = audioCacheRef.current.get(cacheKey);
        if (!dataUrl) {
          if (!navigator.onLine) {
            speakWithBrowserFallback(
              text,
              messageId,
              language === 'en'
                ? 'Offline: using your device backup voice.'
                : 'ఇంటర్నెట్ లేదు: మీ ఫోన్ బ్యాకప్ వాయిస్ వాడుతున్నాము.'
            );
            return;
          }

          setVoiceState('thinking');
          const res = await fetch('/api/speak', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, language, lowData: lowDataMode }),
            signal: controller.signal,
          });
          const data = (await res.json()) as {
            audioBase64?: string;
            mimeType?: string;
            fallbackToBrowserSpeech?: boolean;
            rateLimited?: boolean;
            noticeTe?: string;
            noticeEn?: string;
            error?: boolean;
            messageTe?: string;
            messageEn?: string;
          };
          if (controller.signal.aborted) return;

          if (data.fallbackToBrowserSpeech || data.rateLimited) {
            speakWithBrowserFallback(
              text,
              messageId,
              language === 'en'
                ? data.noticeEn || 'Primary cloud voice daily limit reached. Using device backup voice.'
                : data.noticeTe || 'ప్రధాన తెలుగు వాయిస్ రోజువారీ పరిమితి ముగిసింది. ఫోన్ బ్యాకప్ వాయిస్ వాడుతున్నాము.'
            );
            return;
          }

          if (!res.ok || data.error || !data.audioBase64) {
            throw new Error(
              language === 'en'
                ? data.messageEn || 'Voice playback failed.'
                : data.messageTe || 'వాయిస్ ఇప్పుడు ప్లే కాలేదు.'
            );
          }
          dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
          // Cache up to 150 replies in session memory for instant zero-data replay
          if (audioCacheRef.current.size > 150) {
            const firstKey = audioCacheRef.current.keys().next().value;
            if (firstKey) audioCacheRef.current.delete(firstKey);
          }
          audioCacheRef.current.set(cacheKey, dataUrl);
        }

        if (controller.signal.aborted) return;

        const audio = new Audio(dataUrl);
        audioRef.current = audio;
        setVoiceState('speaking');
        setPlayingMessageId(messageId || '__tts__');

        audio.onended = () => {
          audioRef.current = null;
          setPlayingMessageId(null);
          setVoiceState('idle');
        };
        audio.onerror = () => {
          audioRef.current = null;
          speakWithBrowserFallback(text, messageId);
        };
        await audio.play();
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        speakWithBrowserFallback(
          text,
          messageId,
          language === 'en'
            ? 'Using device backup voice because the primary voice service is busy.'
            : 'ప్రధాన వాయిస్ సేవ ఇప్పుడు అందుబాటులో లేదు, అందుకే ఫోన్ బ్యాకప్ వాయిస్ వాడుతున్నాము.'
        );
      }
    },
    [language, lowDataMode, speakWithBrowserFallback, stopSpeaking]
  );

  const startListening = useCallback(async (): Promise<boolean> => {
    setVoiceError('');
    // Allow interrupting SHE RISE while she is speaking!
    stopSpeaking();

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceError(
        language === 'en'
          ? 'Microphone recording is not supported on this browser. Please type your question below.'
          : 'ఈ బ్రౌజర్‌లో మైక్ సపోర్ట్ లేదు. దయచేసి కింద టైప్ చేసి అడగండి.'
      );
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeOptions = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosenMime = mimeOptions.find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setVoiceState('listening');
      return true;
    } catch {
      stopStream();
      setVoiceState('idle');
      setVoiceError(
        language === 'en'
          ? 'Microphone permission is blocked. Allow mic access in browser settings or type below.'
          : 'మైక్రోఫోన్ అనుమతి ఆపివేయబడింది. బ్రౌజర్ సెట్టింగ్స్‌లో మైక్ అనుమతి ఇవ్వండి లేదా కింద టైప్ చేయండి.'
      );
      return false;
    }
  }, [language, stopSpeaking, stopStream]);

  const stopListeningAndTranscribe = useCallback(async (): Promise<string | null> => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      stopStream();
      setVoiceState('idle');
      return null;
    }

    const audioBlob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        resolve(new Blob(chunksRef.current, { type: mime }));
      };
      recorder.stop();
    });

    stopStream();
    mediaRecorderRef.current = null;

    if (audioBlob.size < 800) {
      setVoiceState('idle');
      setVoiceError(
        language === 'en'
          ? 'Recording was too short. Tap the mic, speak clearly, then tap stop.'
          : 'మీ మాట చాలా చిన్నదిగా ఉంది. మైక్ నొక్కి స్పష్టంగా మాట్లాడి, తర్వాత ఆపండి.'
      );
      return null;
    }

    setVoiceState('thinking');
    try {
      const audioBase64 = await blobToBase64(audioBlob);
      const res = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: audioBlob.type || 'audio/webm',
          language,
        }),
      });
      const data = (await res.json()) as {
        transcript?: string;
        error?: boolean;
        messageTe?: string;
        messageEn?: string;
      };
      if (!res.ok || data.error || !data.transcript?.trim()) {
        setVoiceState('idle');
        setVoiceError(
          language === 'en'
            ? data.messageEn || 'Could not understand the speech. Please try again or type below.'
            : data.messageTe || 'మీ మాట స్పష్టంగా వినిపించలేదు. మళ్లీ మాట్లాడండి లేదా కింద టైప్ చేయండి.'
        );
        return null;
      }
      return data.transcript.trim();
    } catch {
      setVoiceState('idle');
      setVoiceError(
        language === 'en'
          ? 'No internet or slow connection. Check your network and try again.'
          : 'ఇంటర్నెట్ లేదు లేదా చాలా నెమ్మదిగా ఉంది. దయచేసి కనెక్షన్ చూసి మళ్లీ ప్రయత్నించండి.'
      );
      return null;
    }
  }, [language, stopStream]);

  return {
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
  };
}
