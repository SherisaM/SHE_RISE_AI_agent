# SHE RISE AI – Setup & Deployment Guide

**Your Voice, Your Skills, Your Future** is a bilingual Telugu-first installable PWA built with React 19, Vite, Tailwind CSS v4, `vite-plugin-pwa`, and a secure Express server (`server.ts`) that keeps all AI API keys strictly on the server.

## 1. Speech Services Chosen, Cost & How to Replace
All speech calls run through the single modular adapter in `/server/speech.ts`:
- **STT (Telugu, English & Tenglish):** `gemini-3.5-transcribe` (`audioAi`, `v1beta`)
- **TTS (Natural Female Telugu Voice):** `gemini-3.8-flash-lite-tts` (`audioAi`, `v1beta`, voice `Kore`, 24kHz WAV)
- **Estimated Cost:** Runs on your Gemini API key (free tier for light testing; fractions of a cent per short 2–4 sentence spoken reply at scale). Low-data mode skips automatic TTS downloads until the user taps **Replay / Listen**.
- **How to Replace Speech Providers:** Edit only `transcribeAudio()` and `synthesizeSpeech()` inside `/server/speech.ts` (zero frontend edits needed):
  - **Sarvam AI (Saarika STT / Bulbul TTS):** Best India-native Telugu alternative (~₹30/hr STT, ~₹15/10k chars TTS).
  - **Bhashini (Govt. of India):** Free public-good Indic ASR/TTS APIs via ULCA pipeline.
  - **Google Cloud Chirp / Neural2 (`te-IN`):** ~$16 per 1M characters after free tier.
  - **Azure AI Speech (`te-IN-ShrutiNeural`):** High-clarity female Telugu voice.

## 2. Database & Persistence Design
- **Default Built-In (Zero Setup):** AES-GCM Web Crypto encrypted `localStorage` in `/src/lib/storage.ts`, gated by explicit user consent (`ConsentBanner`), with **View my data**, **Clear history**, **Delete all data**, and **Logout / Lock** controls for shared phones.
- **Optional Cloud Sync (Firebase Firestore):** When you want cross-device sync, enable Firebase and replace `/src/lib/storage.ts` with Firestore subcollections under `/users/{uid}` (`skillProgress`, `chatMessages`, `savedResources`, `pdfSummaries`, `resumes`).

## 3. Beginner Setup Steps
1. Ensure Node.js 20+ is installed.
2. Add your `GEMINI_API_KEY` in **Settings > Secrets** (or a local `.env` file matching `.env.example` — never commit `.env`).
3. Run `npm install`.
4. Start locally with `npm run dev` (starts Express + Vite on `http://localhost:3000`).
5. Production build: run `npm run build`, then `NODE_ENV=production npm start`.

## 4. Sample / Reference Data Disclosure
- Official portal links in `/src/data/skills.ts` (`skillindiadigital.gov.in`, `swayam.gov.in`, `myscheme.gov.in`, `ncs.gov.in`, `scholarships.gov.in`, `apssdc.in`, `task.telangana.gov.in`) are verified public Indian government portals.
- The 13 starter skill lessons in `/src/data/skills.ts` are **offline-cached learning guides** written for low-data/no-internet use. Live courses, schemes, and nearby centres are fetched dynamically through Google Search and Google Maps grounding only when requested.

## 5. Acceptance Verification Checklist
- Ask for tailoring courses in Telugu -> receives grounded Telugu reply + verified links + female Telugu audio.
- Tap the mic while speaking -> interrupts immediately and listens for a follow-up question.
- Ask a question missing from an uploaded PDF -> replies *"ఈ పత్రంలో ఆ సమాచారం లేదు (The document does not say)"*.
- Ask something involving an OTP -> triggers high-contrast safety alert with `1930` / `112` helplines.
- Complete a lesson, refresh next day -> encrypted progress persists on device (when consent is granted).
