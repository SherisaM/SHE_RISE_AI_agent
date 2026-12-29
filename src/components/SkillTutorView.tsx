import React, { useState } from 'react';
import {
  BookOpen,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { SKILLS_CATALOG } from '../data/skills';
import type { ResumeData, SkillItem, SkillLesson, UserProfile } from '../types';

interface SkillTutorViewProps {
  profile: UserProfile;
  onSelectSkill: (skillId: string) => void;
  onToggleInterest: (skillId: string) => void;
  onMarkLessonDone: (lessonId: string, minutes: number) => void;
  onUpdateResume: (resume: ResumeData) => void;
  onSpeakText: (text: string) => Promise<void>;
}

interface TutorResponse {
  explanation: string;
  example: string;
  exerciseQuestion: string;
  assignment: string;
  feedback?: string;
  isCorrect?: boolean;
}

export const SkillTutorView: React.FC<SkillTutorViewProps> = ({
  profile,
  onSelectSkill,
  onToggleInterest,
  onMarkLessonDone,
  onUpdateResume,
  onSpeakText,
}) => {
  const isTe = profile.language === 'te';
  const [subView, setSubView] = useState<'skills' | 'career'>('skills');
  const [categoryFilter, setCategoryFilter] = useState<'all' | SkillItem['category']>('all');
  const [activeLesson, setActiveLesson] = useState<SkillLesson | null>(null);
  const [tutorData, setTutorData] = useState<TutorResponse | null>(null);
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorError, setTutorError] = useState('');
  const [learnerAnswer, setLearnerAnswer] = useState('');
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [resumeSavedToast, setResumeSavedToast] = useState(false);

  const selectedSkill =
    SKILLS_CATALOG.find((s) => s.id === profile.currentSkillId) || SKILLS_CATALOG[0];

  const filteredSkills =
    categoryFilter === 'all'
      ? SKILLS_CATALOG
      : SKILLS_CATALOG.filter((s) => s.category === categoryFilter);

  const openLesson = async (lesson: SkillLesson, loadAiTutor = false) => {
    setActiveLesson(lesson);
    setTutorData(null);
    setTutorError('');
    setLearnerAnswer('');
    if (loadAiTutor) {
      await fetchTutorLesson(lesson);
    }
  };

  const fetchTutorLesson = async (lesson: SkillLesson, answer?: string) => {
    setTutorLoading(true);
    setTutorError('');
    try {
      const res = await fetch('/api/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skillTitle: isTe ? selectedSkill.titleTe : selectedSkill.titleEn,
          topicTitle: isTe ? lesson.titleTe : lesson.titleEn,
          level: profile.currentLevel,
          language: profile.language,
          learnerAnswer: answer,
        }),
      });
      const data = (await res.json()) as TutorResponse & {
        error?: boolean;
        messageTe?: string;
        messageEn?: string;
      };
      if (!res.ok || data.error) {
        throw new Error(isTe ? data.messageTe || 'పాఠం లోడ్ కాలేదు.' : data.messageEn || 'Could not load lesson.');
      }
      setTutorData(data);
    } catch (err) {
      setTutorError(
        err instanceof Error
          ? err.message
          : isTe
            ? 'ఇంటర్నెట్ లేదు. ఆఫ్‌లైన్ పాఠాన్ని చదవండి.'
            : 'No internet right now. You can still study the offline lesson.'
      );
    } finally {
      setTutorLoading(false);
    }
  };

  const handleResumeChange = (field: keyof ResumeData, value: string) => {
    onUpdateResume({ ...profile.resume, [field]: value });
    setResumeSavedToast(true);
    setTimeout(() => setResumeSavedToast(false), 1800);
  };

  const downloadResumeText = () => {
    const r = profile.resume;
    const lines = [
      `NAME: ${r.fullName || '-'}`,
      `LOCATION: ${r.villageOrDistrict || '-'}`,
      `EDUCATION: ${r.education || '-'}`,
      `SKILLS: ${r.skills || '-'}`,
      `EXPERIENCE / WORK: ${r.experience || '-'}`,
      `CAREER GOAL: ${r.goal || '-'}`,
      '',
      'Note: Do not put Aadhaar, PAN, bank account, or passwords on a public resume.',
    ].join('\n');
    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-resume-she-rise.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#14231F] sm:text-3xl">
            {isTe ? 'నైపుణ్యాల ట్యూటర్ & కెరీర్ మార్గదర్శి' : 'Skill Tutor & Career Guide'}
          </h1>
          <p className="mt-1 text-sm text-[#4A5D57]">
            {isTe
              ? '13 నైపుణ్యాలు · ఆఫ్‌లైన్ పాఠాలు అందుబాటులో ఉన్నాయి'
              : '13 practical skill tracks · Offline starter lessons ready'}
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-[#DDE5E2] bg-white p-1">
          <button
            type="button"
            onClick={() => setSubView('skills')}
            className={`min-h-[42px] whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors ${
              subView === 'skills' ? 'bg-[#0E5A54] text-white' : 'text-[#4A5D57] hover:text-[#14231F]'
            }`}
          >
            {isTe ? 'నైపుణ్యాలు' : 'Skills'}
          </button>
          <button
            type="button"
            onClick={() => setSubView('career')}
            className={`min-h-[42px] whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors ${
              subView === 'career' ? 'bg-[#0E5A54] text-white' : 'text-[#4A5D57] hover:text-[#14231F]'
            }`}
          >
            {isTe ? 'కెరీర్ & రెజ్యూమ్' : 'Career & Resume'}
          </button>
        </div>
      </div>

      {subView === 'skills' ? (
        <>
          {/* Category Filter */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['all', isTe ? 'అన్నీ (13)' : 'All (13)'],
                ['livelihood', isTe ? 'జీవనోపాధి' : 'Livelihood'],
                ['digital', isTe ? 'డిజిటల్' : 'Digital'],
                ['business', isTe ? 'వ్యాపారం' : 'Business'],
                ['life', isTe ? 'ఆర్థికం & భాష' : 'Finance & Language'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategoryFilter(key)}
                className={`min-h-[42px] whitespace-nowrap rounded-xl border px-4 text-sm font-medium transition-colors ${
                  categoryFilter === key
                    ? 'border-[#0E5A54] bg-[#0E5A54] text-white'
                    : 'border-[#DDE5E2] bg-white text-[#384D47] hover:border-[#0E5A54]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Skill catalog list */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              {filteredSkills.map((skill) => {
                const isSelected = skill.id === selectedSkill.id;
                const isInterest = profile.interests.includes(skill.id);
                const doneCount = skill.lessons.filter((l) =>
                  profile.completedLessonIds.includes(l.id)
                ).length;

                return (
                  <div
                    key={skill.id}
                    className={`flex flex-col overflow-hidden rounded-2xl border bg-white transition-colors ${
                      isSelected ? 'border-[#0E5A54] ring-1 ring-[#0E5A54]' : 'border-[#DDE5E2]'
                    }`}
                  >
                    {!profile.lowDataMode && skill.imageUrl && !imgErrors[skill.id] && (
                      <img
                        src={skill.imageUrl}
                        alt={skill.titleEn}
                        referrerPolicy="no-referrer"
                        onError={() => setImgErrors((p) => ({ ...p, [skill.id]: true }))}
                        className="h-36 w-full object-cover"
                      />
                    )}
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <p className="text-xs font-medium text-[#4A5D57] tabular-nums">
                          {isTe
                            ? `${doneCount}/${skill.lessons.length} పాఠాలు · రోజుకు ${skill.dailyMinutes} ని.`
                            : `${doneCount}/${skill.lessons.length} lessons · ${skill.dailyMinutes} min/day`}
                        </p>
                        <h2 className="mt-1 text-base font-bold text-[#14231F]">
                          {isTe ? skill.titleTe : skill.titleEn}
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#4A5D57]">
                          {isTe ? skill.descriptionTe : skill.descriptionEn}
                        </p>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSkill(skill.id);
                            setActiveLesson(skill.lessons[0]);
                            setTutorData(null);
                          }}
                          className="min-h-[42px] flex-1 whitespace-nowrap rounded-xl bg-[#0E5A54] px-3 py-2 text-sm font-semibold text-white hover:bg-[#0A4540]"
                        >
                          {isSelected
                            ? isTe
                              ? 'కొనసాగించండి'
                              : 'Resume'
                            : isTe
                              ? 'నేర్చుకోండి'
                              : 'Start'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleInterest(skill.id)}
                          className={`min-h-[42px] whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-semibold ${
                            isInterest
                              ? 'border-[#C87D16] bg-[#FDF5E6] text-[#8A540C]'
                              : 'border-[#DDE5E2] bg-white text-[#4A5D57] hover:border-[#0E5A54]'
                          }`}
                        >
                          {isInterest
                            ? isTe
                              ? 'ఆసక్తిలో ఉంది'
                              : 'Saved'
                            : isTe
                              ? 'ఆసక్తి జత'
                              : 'Add interest'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Step-by-step Tutor Panel */}
            <aside className="lg:col-span-5">
              <div className="sticky top-20 rounded-3xl border border-[#DDE5E2] bg-white p-5 sm:p-6">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#0E5A54]">
                      {isTe ? 'ప్రస్తుత కోర్సు (Step-by-step Tutor)' : 'Active Course'}
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-[#14231F]">
                      {isTe ? selectedSkill.titleTe : selectedSkill.titleEn}
                    </h2>
                  </div>
                  <BookOpen className="h-6 w-6 shrink-0 text-[#0E5A54]" aria-hidden="true" />
                </div>

                {/* Official portal reference */}
                <a
                  href={selectedSkill.officialLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[#0E5A54] underline underline-offset-2"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isTe
                      ? `అధికారిక పోర్టల్: ${selectedSkill.officialPortalName}`
                      : `Official portal: ${selectedSkill.officialPortalName}`}
                  </span>
                </a>

                {/* Lesson list */}
                <div className="mt-4 space-y-2">
                  {selectedSkill.lessons.map((lesson, idx) => {
                    const isDone = profile.completedLessonIds.includes(lesson.id);
                    const isOpen = (activeLesson?.id || selectedSkill.lessons[0]?.id) === lesson.id;
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => void openLesson(lesson, false)}
                        className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                          isOpen
                            ? 'border-[#0E5A54] bg-[#EBF4F2]'
                            : 'border-[#DDE5E2] bg-[#F7F9F8] hover:border-[#0E5A54]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm font-bold text-[#0E5A54] tabular-nums">{idx + 1}.</span>
                          <span className="text-sm font-semibold text-[#14231F]">
                            {isTe ? lesson.titleTe : lesson.titleEn}
                          </span>
                        </div>
                        {isDone && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#0E5A54]" aria-label="Completed" />}
                      </button>
                    );
                  })}
                </div>

                {/* Current Lesson Card */}
                {(() => {
                  const lesson = activeLesson || selectedSkill.lessons[0];
                  if (!lesson) return null;
                  const isDone = profile.completedLessonIds.includes(lesson.id);

                  return (
                    <div className="mt-5 space-y-4 border-t border-[#DDE5E2] pt-5">
                      <div>
                        <h3 className="text-base font-bold text-[#14231F]">
                          {isTe ? lesson.titleTe : lesson.titleEn}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#384D47]">
                          {isTe ? lesson.summaryTe : lesson.summaryEn}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#F7F9F8] p-3.5 text-sm leading-relaxed text-[#384D47]">
                        <p className="font-semibold text-[#14231F]">
                          {isTe ? 'ఉదాహరణ:' : 'Example:'}
                        </p>
                        <p className="mt-1">{isTe ? lesson.exampleTe : lesson.exampleEn}</p>
                        <p className="mt-2 font-semibold text-[#14231F]">
                          {isTe ? 'చిన్న అభ్యాసం (10 ని.):' : 'Small practice:'}
                        </p>
                        <p className="mt-1">{isTe ? lesson.practiceTe : lesson.practiceEn}</p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void onSpeakText(
                              `${isTe ? lesson.titleTe : lesson.titleEn}. ${isTe ? lesson.summaryTe : lesson.summaryEn} ${isTe ? lesson.exampleTe : lesson.exampleEn}`
                            )
                          }
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C6DAD5] bg-white px-4 py-2 text-sm font-semibold text-[#0E5A54] hover:bg-[#EBF4F2]"
                        >
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                          <span>{isTe ? 'వినండి' : 'Listen'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={tutorLoading}
                          onClick={() => void fetchTutorLesson(lesson)}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C87D16] bg-[#FDF5E6] px-4 py-2 text-sm font-semibold text-[#8A540C] hover:bg-[#FCEACA] disabled:opacity-60"
                        >
                          {tutorLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Sparkles className="h-4 w-4" aria-hidden="true" />
                          )}
                          <span>{isTe ? 'AI ట్యూటర్‌తో సాధన' : 'AI Tutor Exercise'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onMarkLessonDone(lesson.id, selectedSkill.dailyMinutes)}
                          className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition-colors ${
                            isDone ? 'bg-[#3A6B66]' : 'bg-[#0E5A54] hover:bg-[#0A4540]'
                          }`}
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {isDone
                              ? isTe
                                ? 'పూర్తయింది'
                                : 'Completed'
                              : isTe
                                ? 'పూర్తయిందని గుర్తించు'
                                : 'Mark done'}
                          </span>
                        </button>
                      </div>

                      {tutorError && (
                        <p role="alert" className="text-sm font-medium text-[#B42318]">
                          {tutorError}
                        </p>
                      )}

                      {tutorData && (
                        <div className="space-y-3 rounded-2xl border border-[#C6DAD5] bg-[#EBF4F2] p-4 text-sm text-[#14231F]">
                          <p className="leading-relaxed">{tutorData.explanation}</p>
                          <p className="text-[#384D47]">
                            <strong>{isTe ? 'ఉదాహరణ: ' : 'Example: '}</strong>
                            {tutorData.example}
                          </p>
                          <p className="font-semibold text-[#0E5A54]">
                            {isTe ? 'మీ ప్రశ్న: ' : 'Check understanding: '}
                            {tutorData.exerciseQuestion}
                          </p>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={learnerAnswer}
                              onChange={(e) => setLearnerAnswer(e.target.value)}
                              placeholder={isTe ? 'మీ సమాధానం రాయండి...' : 'Write your short answer...'}
                              className="min-h-[44px] flex-1 rounded-xl border border-[#B5C9C3] bg-white px-3 py-2 text-sm"
                            />
                            <button
                              type="button"
                              disabled={!learnerAnswer.trim() || tutorLoading}
                              onClick={() => void fetchTutorLesson(lesson, learnerAnswer)}
                              className="min-h-[44px] rounded-xl bg-[#0E5A54] px-4 text-sm font-semibold text-white disabled:opacity-50"
                            >
                              {isTe ? 'చెక్' : 'Check'}
                            </button>
                          </div>
                          {tutorData.feedback && (
                            <p className="rounded-xl bg-white p-3 font-medium text-[#14231F]">
                              {tutorData.feedback}
                            </p>
                          )}
                          <p className="text-xs text-[#384D47]">
                            <strong>{isTe ? 'ఇంటి పని: ' : 'Home task: '}</strong>
                            {tutorData.assignment}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </aside>
          </div>
        </>
      ) : (
        /* Career Guidance & Simple Resume Builder (Feature G) */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-[#DDE5E2] bg-white p-6">
            <div className="flex items-center gap-2.5">
              <Briefcase className="h-5 w-5 text-[#0E5A54]" aria-hidden="true" />
              <h2 className="text-xl font-bold text-[#14231F]">
                {isTe ? 'చదువు తర్వాత అవకాశాలు & ఇంటర్వ్యూ సలహాలు' : 'Education Paths & Interview Tips'}
              </h2>
            </div>
            <div className="mt-4 space-y-4 text-sm leading-relaxed text-[#384D47]">
              <div className="rounded-2xl bg-[#F7F9F8] p-4">
                <h3 className="font-bold text-[#14231F]">
                  {isTe ? '10వ తరగతి / ఇంటర్ తర్వాత:' : 'After 10th / Intermediate:'}
                </h3>
                <p className="mt-1">
                  {isTe
                    ? 'ITI, పాలిటెక్నిక్, ఓపెన్ స్కూల్ (APOSS / TOSS), నర్సింగ్/ANM, లేదా Skill India స్వల్పకాలిక ఉచిత నైపుణ్య కోర్సులు (టైలరింగ్, కంప్యూటర్, బ్యూటీ) పరిశీలించవచ్చు.'
                    : 'Consider ITI, Polytechnic, Open Schooling (APOSS/TOSS), ANM/nursing, or short-term Skill India courses in tailoring, computers, or wellness.'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F7F9F8] p-4">
                <h3 className="font-bold text-[#14231F]">
                  {isTe ? 'ఇంటర్వ్యూ కోసం 3 సులభ చిట్కాలు:' : '3 Simple Interview Tips:'}
                </h3>
                <ul className="mt-1.5 list-disc space-y-1 pl-5">
                  <li>{isTe ? 'సమయానికి ముందే వెళ్లి, చిరునవ్వుతో నమస్కారం చెప్పండి.' : 'Arrive a little early and greet politely with a calm smile.'}</li>
                  <li>{isTe ? 'మీకు నిజంగా వచ్చిన పనిని మరియు నేర్చుకోవాలన్న ఆసక్తిని స్పష్టంగా చెప్పండి.' : 'Share honestly what you know and your willingness to learn.'}</li>
                  <li>{isTe ? 'ఉద్యోగం కోసం ఎప్పుడూ ముందుగా డబ్బు కట్టకండి.' : 'Never pay advance fees to anyone promising a job.'}</li>
                </ul>
              </div>
              <p className="text-xs text-[#4A5D57]">
                {isTe
                  ? 'గమనిక: SHE RISE AI ఉద్యోగం లేదా ఆదాయానికి హామీ ఇవ్వదు. అధికారిక పోర్టళ్ల ద్వారా మాత్రమే దరఖాస్తు చేయండి.'
                  : 'Note: SHE RISE AI does not guarantee jobs or income. Always apply through verified official portals.'}
              </p>
            </div>
          </section>

          <section className="rounded-3xl border border-[#DDE5E2] bg-white p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <FileText className="h-5 w-5 text-[#0E5A54]" aria-hidden="true" />
                <h2 className="text-xl font-bold text-[#14231F]">
                  {isTe ? 'సులభమైన రెజ్యూమ్ (బయోడేటా)' : 'Simple Resume Builder'}
                </h2>
              </div>
              {resumeSavedToast && (
                <span className="text-xs font-semibold text-[#0E5A54]">
                  {isTe ? 'సేవ్ అయింది' : 'Saved'}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs text-[#4A5D57]">
              {isTe
                ? 'ఆధార్ నంబర్, పాన్ కార్డ్ లేదా బ్యాంక్ వివరాలు ఇందులో రాయకండి.'
                : 'Never include Aadhaar, PAN, passwords, or bank numbers here.'}
            </p>
            <div className="mt-4 space-y-3">
              {(
                [
                  ['fullName', isTe ? 'మీ పేరు' : 'Your full name'],
                  ['villageOrDistrict', isTe ? 'గ్రామం / జిల్లా' : 'Village / District'],
                  ['education', isTe ? 'చదువు (ఉదా: 10వ తరగతి / ఇంటర్ / డిగ్రీ)' : 'Education (e.g., 10th / Inter)'],
                  ['skills', isTe ? 'మీ నైపుణ్యాలు (ఉదా: టైలరింగ్, కంప్యూటర్)' : 'Skills (e.g., Tailoring, Computers)'],
                  ['experience', isTe ? 'గత పని అనుభవం (లేకుంటే ఖాళీగా ఉంచండి)' : 'Experience (optional)'],
                  ['goal', isTe ? 'మీ లక్ష్యం' : 'Your goal'],
                ] as const
              ).map(([field, placeholder]) => (
                <label key={field} className="block">
                  <span className="text-xs font-semibold text-[#384D47]">{placeholder}</span>
                  <input
                    type="text"
                    value={profile.resume[field]}
                    onChange={(e) => handleResumeChange(field, e.target.value)}
                    placeholder={placeholder}
                    className="mt-1 min-h-[46px] w-full rounded-xl border border-[#C6DAD5] bg-[#F7F9F8] px-3.5 py-2.5 text-sm text-[#14231F] focus:border-[#0E5A54] focus:bg-white focus:outline-none"
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={downloadResumeText}
                className="mt-2 min-h-[48px] w-full rounded-xl bg-[#0E5A54] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0A4540]"
              >
                {isTe ? 'రెజ్యూమ్ ఫైల్ డౌన్‌లోడ్ చేయండి (.txt)' : 'Download Simple Resume (.txt)'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
