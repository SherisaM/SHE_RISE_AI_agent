export type Language = 'te' | 'en';

export type AppTab = 'voice' | 'learn' | 'find' | 'pdf' | 'dashboard';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface SafetyAlert {
  type: 'otp_scam' | 'violence_emergency' | 'job_fee_scam';
  titleTe: string;
  titleEn: string;
  messageTe: string;
  messageEn: string;
  helplines: Array<{ number: string; labelTe: string; labelEn: string }>;
}

export interface CitedSource {
  url: string;
  title: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  safetyAlert?: SafetyAlert | null;
  sources?: CitedSource[];
  lastChecked?: string;
}

export interface SkillLesson {
  id: string;
  titleTe: string;
  titleEn: string;
  summaryTe: string;
  summaryEn: string;
  exampleTe: string;
  exampleEn: string;
  practiceTe: string;
  practiceEn: string;
}

export interface SkillItem {
  id: string;
  category: 'digital' | 'livelihood' | 'business' | 'life';
  titleTe: string;
  titleEn: string;
  descriptionTe: string;
  descriptionEn: string;
  dailyMinutes: number;
  imageUrl?: string;
  officialLink: string;
  officialPortalName: string;
  lessons: SkillLesson[];
}

export interface SavedResource {
  id: string;
  title: string;
  url: string;
  source: string;
  category: 'course' | 'scheme' | 'local' | 'youtube';
  language?: string;
  duration?: string;
  eligibility?: string;
  fees?: string;
  lastChecked: string;
}

export interface PdfAnalysis {
  id: string;
  fileName: string;
  title: string;
  summary: string;
  eligibility: string;
  fees: string;
  deadlines: string;
  documentsRequired: string[];
  steps: string[];
  glossary: Array<{ term: string; simpleMeaning: string }>;
  extractedTextExcerpt: string;
  analyzedAt: string;
}

export interface PdfQaItem {
  id: string;
  question: string;
  answer: string;
  sources?: CitedSource[];
  safetyAlert?: SafetyAlert | null;
  timestamp: string;
}

export interface ResumeData {
  fullName: string;
  villageOrDistrict: string;
  education: string;
  skills: string;
  experience: string;
  goal: string;
}

export interface UserProfile {
  consentAsked: boolean;
  consentGranted: boolean;
  language: Language;
  lowDataMode: boolean;
  interests: string[];
  currentLevel: 'beginner' | 'basic' | 'intermediate';
  dailyGoalMinutes: number;
  todayMinutesDone: number;
  lastActiveDate: string;
  location: {
    village: string;
    mandal: string;
    district: string;
  };
  currentSkillId: string;
  completedLessonIds: string[];
  tutorialSeen: boolean;
  savedResources: SavedResource[];
  resume: ResumeData;
  pdfDocs: PdfAnalysis[];
  chatMessages: ChatMessage[];
}
