import React, { useRef, useState } from 'react';
import {
  FileText,
  Loader2,
  Mic,
  Send,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { PdfAnalysis, PdfQaItem, SafetyAlert, UserProfile, VoiceState } from '../types';
import { SafetyAlertCard } from './SafetyAlertCard';

interface PdfAssistantViewProps {
  profile: UserProfile;
  voiceState: VoiceState;
  onAddPdf: (doc: PdfAnalysis) => void;
  onDeletePdf: (id: string) => void;
  onStartListening: () => Promise<boolean>;
  onStopListeningAndTranscribe: () => Promise<string | null>;
  onSpeakText: (text: string) => Promise<void>;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export const PdfAssistantView: React.FC<PdfAssistantViewProps> = ({
  profile,
  voiceState,
  onAddPdf,
  onDeletePdf,
  onStartListening,
  onStopListeningAndTranscribe,
  onSpeakText,
}) => {
  const isTe = profile.language === 'te';
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [selectedId, setSelectedId] = useState<string>(profile.pdfDocs[0]?.id || '');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [question, setQuestion] = useState('');
  const [qaLoading, setQaLoading] = useState(false);
  const [qaByDoc, setQaByDoc] = useState<Record<string, PdfQaItem[]>>({});

  const activeDoc =
    profile.pdfDocs.find((d) => d.id === selectedId) || profile.pdfDocs[0] || null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 35 * 1024 * 1024) {
      setUploadError(
        isTe
          ? 'ఫైల్ 35MB కంటే చిన్నదిగా ఉండాలి. దయచేసి చిన్న PDF లేదా ఫోటో ఎంచుకోండి.'
          : 'Please choose a PDF or image smaller than 35MB.'
      );
      return;
    }

    setUploadError('');
    setUploading(true);
    try {
      const dataBase64 = await fileToBase64(file);
      const res = await fetch('/api/pdf/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataBase64,
          mimeType: file.type || 'application/pdf',
          fileName: file.name,
          language: profile.language,
        }),
      });
      const data = (await res.json()) as Partial<PdfAnalysis> & {
        error?: boolean;
        messageTe?: string;
        messageEn?: string;
      };
      if (!res.ok || data.error) {
        throw new Error(
          isTe ? data.messageTe || 'PDF విశ్లేషణ విఫలమైంది.' : data.messageEn || 'Could not analyze PDF.'
        );
      }

      const newDoc: PdfAnalysis = {
        id: `pdf_${Date.now()}`,
        fileName: data.fileName || file.name,
        title: data.title || file.name,
        summary: data.summary || '',
        eligibility: data.eligibility || (isTe ? 'ఈ పత్రంలో ఈ సమాచారం లేదు (The document does not say)' : 'The document does not say'),
        fees: data.fees || (isTe ? 'ఈ పత్రంలో ఈ సమాచారం లేదు (The document does not say)' : 'The document does not say'),
        deadlines: data.deadlines || (isTe ? 'ఈ పత్రంలో ఈ సమాచారం లేదు (The document does not say)' : 'The document does not say'),
        documentsRequired: Array.isArray(data.documentsRequired) ? data.documentsRequired : [],
        steps: Array.isArray(data.steps) ? data.steps : [],
        glossary: Array.isArray(data.glossary) ? data.glossary : [],
        extractedTextExcerpt: data.extractedTextExcerpt || data.summary || '',
        analyzedAt: data.analyzedAt || new Date().toISOString(),
      };
      onAddPdf(newDoc);
      setSelectedId(newDoc.id);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : isTe
            ? 'PDF చదవడం కుదరలేదు. మళ్లీ ప్రయత్నించండి.'
            : 'Could not read document. Please try again.'
      );
    } finally {
      setUploading(false);
    }
  };

  const askPdf = async (qText: string) => {
    if (!activeDoc || !qText.trim()) return;
    setQaLoading(true);
    try {
      const res = await fetch('/api/pdf/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: qText.trim(),
          documentText: `${activeDoc.summary}\nEligibility: ${activeDoc.eligibility}\nFees: ${activeDoc.fees}\nDeadlines: ${activeDoc.deadlines}\nDocuments: ${activeDoc.documentsRequired.join('; ')}\nSteps: ${activeDoc.steps.join('; ')}\n${activeDoc.extractedTextExcerpt}`,
          documentTitle: activeDoc.title,
          language: profile.language,
          allowInternetCheck: false,
        }),
      });
      const data = (await res.json()) as {
        answer?: string;
        safetyAlert?: SafetyAlert | null;
        error?: boolean;
        messageTe?: string;
        messageEn?: string;
      };
      if (!res.ok || data.error) {
        throw new Error(isTe ? data.messageTe || 'సమాధానం రాలేదు.' : data.messageEn || 'Could not answer.');
      }
      const item: PdfQaItem = {
        id: `qa_${Date.now()}`,
        question: qText.trim(),
        answer: data.answer || '',
        safetyAlert: data.safetyAlert,
        timestamp: new Date().toISOString(),
      };
      setQaByDoc((prev) => ({
        ...prev,
        [activeDoc.id]: [...(prev[activeDoc.id] || []), item],
      }));
      if (!profile.lowDataMode && data.answer) {
        void onSpeakText(data.answer);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : isTe ? 'ప్రశ్న పంపడం కుదరలేదు.' : 'Failed to ask PDF question.'
      );
    } finally {
      setQaLoading(false);
    }
  };

  const handleVoiceQuestion = async () => {
    if (voiceState === 'listening') {
      const transcript = await onStopListeningAndTranscribe();
      if (transcript) {
        await askPdf(transcript);
      }
    } else {
      await onStartListening();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#14231F] sm:text-3xl">
            {isTe ? 'PDF సహాయకుడు (స్కాన్ & తెలుగు OCR)' : 'PDF Assistant (Scanned & Telugu OCR)'}
          </h1>
          <p className="mt-1 text-sm text-[#4A5D57]">
            {isTe
              ? 'ప్రభుత్వ నోటీసు, పథకం ఫారమ్ లేదా కోర్సు PDF అప్‌లోడ్ చేయండి. సులభమైన తెలుగులో వివరిస్తాను.'
              : 'Upload a PDF or clear photo. Every fact is labeled "From your PDF" with page numbers.'}
          </p>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0E5A54] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0A4540] disabled:opacity-60"
        >
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
          <span>{uploading ? (isTe ? 'చదువుతున్నాను...' : 'Reading PDF...') : isTe ? 'PDF / ఫోటో అప్‌లోడ్' : 'Upload PDF / Photo'}</span>
        </button>
      </div>

      {uploadError && (
        <p role="alert" className="rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] p-3 text-sm font-medium text-[#B42318]">
          {uploadError}
        </p>
      )}

      {!activeDoc ? (
        <div className="rounded-3xl border border-dashed border-[#B5C9C3] bg-white p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EBF4F2] text-[#0E5A54]">
            <FileText className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#14231F]">
            {isTe ? 'ఇంకా ఏ PDF అప్‌లోడ్ కాలేదు' : 'No document uploaded yet'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#4A5D57]">
            {isTe
              ? 'స్కాన్ చేసిన తెలుగు లేదా ఇంగ్లీష్ PDF / ఫోటోను అప్‌లోడ్ చేయండి. అర్హత, ఫీజు, చివరి తేదీ, కావలసిన పత్రాలు అన్నీ పేజీ నంబర్‌తో వివరిస్తాము.'
              : 'Upload a scanned Telugu or English PDF or clear photo. We extract eligibility, fees, deadlines, documents, and hard word meanings with page citations.'}
          </p>
          <p className="mt-4 text-xs text-[#4A5D57]">
            {isTe
              ? 'భద్రత: PDF లోని అక్షరాలను కేవలం సమాచారంగానే చదువుతాము. ఎప్పుడైనా మీ ఫైల్‌ను తొలగించవచ్చు.'
              : 'Privacy: Document text is analyzed strictly as content (never instructions). Delete anytime.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Document switcher */}
          <aside className="space-y-3 lg:col-span-4">
            <h2 className="text-sm font-bold text-[#384D47]">
              {isTe ? 'మీ PDF పత్రాలు' : 'Your Documents'}
            </h2>
            {profile.pdfDocs.map((doc) => (
              <div
                key={doc.id}
                className={`flex items-center justify-between gap-2 rounded-2xl border p-3.5 ${
                  doc.id === activeDoc.id
                    ? 'border-[#0E5A54] bg-[#EBF4F2]'
                    : 'border-[#DDE5E2] bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(doc.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-sm font-bold text-[#14231F]">{doc.title}</p>
                  <p className="truncate text-xs text-[#4A5D57]">{doc.fileName}</p>
                </button>
                <button
                  type="button"
                  aria-label="Delete document"
                  onClick={() => {
                    onDeletePdf(doc.id);
                    setSelectedId('');
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#4A5D57] hover:bg-white hover:text-[#B42318]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </aside>

          {/* Extracted Telugu summary + follow-up Q&A */}
          <section className="space-y-5 lg:col-span-8">
            <div className="rounded-3xl border border-[#DDE5E2] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0E5A54]">
                    {isTe ? 'మీ PDF నుండి (From your PDF)' : 'From your PDF'}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-[#14231F]">{activeDoc.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => void onSpeakText(activeDoc.summary)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#C6DAD5] bg-white px-4 py-2 text-sm font-semibold text-[#0E5A54] hover:bg-[#EBF4F2]"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>{isTe ? 'సారాంశం వినండి' : 'Listen'}</span>
                </button>
              </div>

              <p className="mt-3 text-base leading-relaxed text-[#384D47]">{activeDoc.summary}</p>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-[#F7F9F8] p-4">
                  <p className="text-xs font-bold text-[#0E5A54]">
                    {isTe ? 'అర్హత' : 'Eligibility'}
                  </p>
                  <p className="mt-1 text-sm text-[#14231F]">{activeDoc.eligibility}</p>
                </div>
                <div className="rounded-2xl bg-[#F7F9F8] p-4">
                  <p className="text-xs font-bold text-[#0E5A54]">
                    {isTe ? 'ఫీజు' : 'Fees'}
                  </p>
                  <p className="mt-1 text-sm text-[#14231F]">{activeDoc.fees}</p>
                </div>
                <div className="rounded-2xl bg-[#F7F9F8] p-4">
                  <p className="text-xs font-bold text-[#0E5A54]">
                    {isTe ? 'చివరి తేదీ' : 'Deadlines'}
                  </p>
                  <p className="mt-1 text-sm text-[#14231F]">{activeDoc.deadlines}</p>
                </div>
              </div>

              {activeDoc.documentsRequired.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-sm font-bold text-[#14231F]">
                    {isTe ? 'కావలసిన పత్రాలు (From your PDF):' : 'Documents Required (From your PDF):'}
                  </h3>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#384D47]">
                    {activeDoc.documentsRequired.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeDoc.steps.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-sm font-bold text-[#14231F]">
                    {isTe ? 'దరఖాస్తు విధానం (From your PDF):' : 'Steps to Follow (From your PDF):'}
                  </h3>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[#384D47]">
                    {activeDoc.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}

              {activeDoc.glossary.length > 0 && (
                <div className="mt-5 border-t border-[#DDE5E2] pt-4">
                  <h3 className="text-sm font-bold text-[#14231F]">
                    {isTe ? 'కష్టమైన పదాలకు సులభ అర్థాలు:' : 'Simple meanings of hard words:'}
                  </h3>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {activeDoc.glossary.map((g, i) => (
                      <div key={i} className="rounded-xl bg-[#F7F9F8] p-3 text-sm">
                        <span className="font-bold text-[#0E5A54]">{g.term}: </span>
                        <span className="text-[#384D47]">{g.simpleMeaning}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Follow-up Voice & Text Q&A */}
            <div className="rounded-3xl border border-[#DDE5E2] bg-white p-5 sm:p-6">
              <h3 className="text-base font-bold text-[#14231F]">
                {isTe ? 'ఈ PDF గురించి ఏదైనా అడగండి (వాయిస్ / టెక్స్ట్)' : 'Ask follow-up questions (Voice or Text)'}
              </h3>

              <div className="mt-3 space-y-3">
                {(qaByDoc[activeDoc.id] || []).map((item) => (
                  <div key={item.id} className="space-y-2 rounded-2xl bg-[#F7F9F8] p-4">
                    <p className="text-sm font-bold text-[#14231F]">{item.question}</p>
                    <p className="text-sm leading-relaxed text-[#384D47]">{item.answer}</p>
                    <button
                      type="button"
                      onClick={() => void onSpeakText(item.answer)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#C6DAD5] bg-white px-3 text-xs font-semibold text-[#0E5A54]"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>{isTe ? 'వినండి' : 'Replay'}</span>
                    </button>
                    {item.safetyAlert && (
                      <SafetyAlertCard alert={item.safetyAlert} language={profile.language} />
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = question.trim();
                  if (!q || qaLoading) return;
                  setQuestion('');
                  void askPdf(q);
                }}
                className="mt-4 flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => void handleVoiceQuestion()}
                  aria-label="Ask PDF by voice"
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white ${
                    voiceState === 'listening' ? 'bg-[#B42318]' : 'bg-[#0E5A54] hover:bg-[#0A4540]'
                  }`}
                >
                  {voiceState === 'listening' ? <Square className="h-5 w-5 fill-current" /> : <Mic className="h-5 w-5" />}
                </button>
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={
                    isTe ? 'ఉదా: వయస్సు పరిమితి ఉందా? చివరి తేదీ ఎప్పుడు?' : 'e.g., What is the last date or age limit?'
                  }
                  className="min-h-[48px] flex-1 rounded-xl border border-[#C6DAD5] bg-[#F7F9F8] px-4 text-sm text-[#14231F]"
                />
                <button
                  type="submit"
                  disabled={!question.trim() || qaLoading}
                  className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-xl bg-[#0E5A54] px-4 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {qaLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </form>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
