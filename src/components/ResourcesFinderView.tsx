import React, { useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Search,
  Volume2,
} from 'lucide-react';
import { OFFICIAL_PORTALS } from '../data/skills';
import type { CitedSource, SavedResource, UserProfile } from '../types';

interface ResourcesFinderViewProps {
  profile: UserProfile;
  onSaveResource: (res: SavedResource) => void;
  onUpdateLocation: (loc: { village: string; mandal: string; district: string }) => void;
  onSpeakText: (text: string) => Promise<void>;
}

function safeHref(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export const ResourcesFinderView: React.FC<ResourcesFinderViewProps> = ({
  profile,
  onSaveResource,
  onUpdateLocation,
  onSpeakText,
}) => {
  const isTe = profile.language === 'te';
  const [mode, setMode] = useState<'courses' | 'schemes' | 'youtube' | 'local'>('courses');
  const [query, setQuery] = useState('');
  const [stateChoice, setStateChoice] = useState('Andhra Pradesh and Telangana');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [resultText, setResultText] = useState('');
  const [sources, setSources] = useState<CitedSource[]>([]);
  const [places, setPlaces] = useState<Array<{ name: string; url: string; snippet?: string }>>([]);
  const [lastChecked, setLastChecked] = useState('');
  const [disclaimer, setDisclaimer] = useState('');
  const [locBusy, setLocBusy] = useState(false);

  const runSearch = async (overrideCoords?: { latitude: number; longitude: number }) => {
    setError('');
    setLoading(true);
    setResultText('');
    setSources([]);
    setPlaces([]);
    setDisclaimer('');

    try {
      if (mode === 'local') {
        const res = await fetch('/api/local/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            village: profile.location.village,
            mandal: profile.location.mandal,
            district: profile.location.district,
            interest: query || 'women skill training centre, tailoring institute, SHG, KVK',
            latitude: overrideCoords?.latitude,
            longitude: overrideCoords?.longitude,
            language: profile.language,
          }),
        });
        const data = (await res.json()) as {
          summary?: string;
          places?: Array<{ name: string; url: string; snippet?: string }>;
          lastChecked?: string;
          error?: boolean;
          messageTe?: string;
          messageEn?: string;
        };
        if (!res.ok || data.error) {
          throw new Error(isTe ? data.messageTe || 'శోధన విఫలమైంది.' : data.messageEn || 'Local search failed.');
        }
        setResultText(data.summary || '');
        setPlaces(data.places || []);
        setLastChecked(data.lastChecked || '');
      } else {
        const q =
          query.trim() ||
          (mode === 'schemes'
            ? 'women entrepreneurship skill development scholarship schemes'
            : mode === 'youtube'
              ? 'free tailoring tutorial Telugu'
              : 'free tailoring computer basics courses');
        const res = await fetch('/api/resources/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: q,
            category: mode,
            state: stateChoice,
            language: profile.language,
          }),
        });
        const data = (await res.json()) as {
          summary?: string;
          sources?: CitedSource[];
          lastChecked?: string;
          disclaimerTe?: string;
          disclaimerEn?: string;
          error?: boolean;
          messageTe?: string;
          messageEn?: string;
        };
        if (!res.ok || data.error) {
          throw new Error(isTe ? data.messageTe || 'శోధన విఫలమైంది.' : data.messageEn || 'Search failed.');
        }
        setResultText(data.summary || '');
        setSources(data.sources || []);
        setLastChecked(data.lastChecked || '');
        setDisclaimer(isTe ? data.disclaimerTe || '' : data.disclaimerEn || '');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isTe
            ? 'ఇంటర్నెట్ లేదు లేదా శోధన కుదరలేదు.'
            : 'Could not search right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const askGpsLocation = () => {
    setError('');
    if (!navigator.geolocation) {
      setError(
        isTe
          ? 'మీ ఫోన్‌లో లోకేషన్ సపోర్ట్ లేదు. కింద జిల్లా పేరు రాయండి.'
          : 'Geolocation is not supported. Please type your district below.'
      );
      return;
    }
    setLocBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocBusy(false);
        void runSearch({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      },
      () => {
        setLocBusy(false);
        setError(
          isTe
            ? 'లోకేషన్ అనుమతి నిరాకరించబడింది. పర్వాలేదు — మీ గ్రామం, మండలం లేదా జిల్లా పేరు టైప్ చేయండి.'
            : 'Location permission declined. No problem — simply type your village, mandal, or district.'
        );
      },
      { timeout: 10000 }
    );
  };

  const isSaved = (url: string) => profile.savedResources.some((r) => r.url === url);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14231F] sm:text-3xl">
          {isTe ? 'పరిశీలించిన కోర్సులు, పథకాలు & స్థానిక అవకాశాలు' : 'Verified Courses, Schemes & Local Centres'}
        </h1>
        <p className="mt-1 text-sm text-[#4A5D57]">
          {isTe
            ? 'అధికారిక ప్రభుత్వ పోర్టళ్లను ముందుగా పరిశీలిస్తాము. లింక్ లేకుండా ఏ కోర్సు లేదా పథకం చూపించము.'
            : 'We check official portals first. Missing details are marked "Not verified". Zero invented links.'}
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['courses', isTe ? 'కోర్సులు' : 'Courses'],
            ['schemes', isTe ? 'ప్రభుత్వ పథకాలు' : 'Govt Schemes'],
            ['youtube', isTe ? 'తెలుగు వీడియోలు' : 'Telugu Tutorials'],
            ['local', isTe ? 'నా దగ్గర అవకాశాలు' : 'Nearby Centres'],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              setError('');
              setResultText('');
              setSources([]);
              setPlaces([]);
            }}
            className={`min-h-[44px] whitespace-nowrap rounded-xl border px-4 text-sm font-semibold transition-colors ${
              mode === m
                ? 'border-[#0E5A54] bg-[#0E5A54] text-white'
                : 'border-[#DDE5E2] bg-white text-[#384D47] hover:border-[#0E5A54]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Search Box */}
      <section className="rounded-3xl border border-[#DDE5E2] bg-white p-5 sm:p-6">
        {mode === 'local' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={profile.location.village}
                onChange={(e) =>
                  onUpdateLocation({ ...profile.location, village: e.target.value })
                }
                placeholder={isTe ? 'గ్రామం (ఐచ్ఛికం)' : 'Village (optional)'}
                className="min-h-[48px] rounded-xl border border-[#C6DAD5] bg-[#F7F9F8] px-4 text-sm text-[#14231F]"
              />
              <input
                type="text"
                value={profile.location.mandal}
                onChange={(e) =>
                  onUpdateLocation({ ...profile.location, mandal: e.target.value })
                }
                placeholder={isTe ? 'మండలం (ఐచ్ఛికం)' : 'Mandal (optional)'}
                className="min-h-[48px] rounded-xl border border-[#C6DAD5] bg-[#F7F9F8] px-4 text-sm text-[#14231F]"
              />
              <input
                type="text"
                value={profile.location.district}
                onChange={(e) =>
                  onUpdateLocation({ ...profile.location, district: e.target.value })
                }
                placeholder={isTe ? 'జిల్లా (ఉదా: గుంటూరు / వరంగల్)' : 'District (e.g., Guntur / Warangal)'}
                className="min-h-[48px] rounded-xl border border-[#C6DAD5] bg-[#F7F9F8] px-4 text-sm text-[#14231F]"
              />
            </div>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isTe
                  ? 'ఏ శిక్షణ లేదా సహాయం కావాలి? (ఉదా: టైలరింగ్ సెంటర్, SHG, KVK)'
                  : 'What are you looking for? (e.g., tailoring training, SHG, KVK)'
              }
              className="min-h-[48px] w-full rounded-xl border border-[#C6DAD5] bg-[#F7F9F8] px-4 text-sm text-[#14231F]"
            />
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => void runSearch()}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0E5A54] px-6 text-sm font-semibold text-white hover:bg-[#0A4540] disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
                <span>{isTe ? 'సమీప కేంద్రాలు వెతకండి' : 'Search nearby'}</span>
              </button>
              <button
                type="button"
                disabled={locBusy || loading}
                onClick={askGpsLocation}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#C6DAD5] bg-white px-5 text-sm font-semibold text-[#0E5A54] hover:bg-[#EBF4F2]"
              >
                {locBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
                <span>{isTe ? 'నా ప్రస్తుత లోకేషన్ వాడండి' : 'Use current location'}</span>
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch();
            }}
            className="space-y-3"
          >
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  mode === 'schemes'
                    ? isTe
                      ? 'ఉదా: మహిళా స్వయం ఉపాధి, స్కాలర్‌షిప్, డ్వాక్రా రుణాలు'
                      : 'e.g., women entrepreneurship, SHG loan, scholarship'
                    : mode === 'youtube'
                      ? isTe
                        ? 'ఉదా: బ్లౌజ్ కటింగ్ తెలుగు ట్యుటోరియల్'
                        : 'e.g., blouse cutting tutorial Telugu'
                      : isTe
                        ? 'ఉదా: ఉచిత టైలరింగ్ కోర్సు, బ్యూటీ పార్లర్, కంప్యూటర్'
                        : 'e.g., free tailoring course, computer basics, beauty wellness'
                }
                className="min-h-[50px] flex-1 rounded-xl border border-[#C6DAD5] bg-[#F7F9F8] px-4 text-base text-[#14231F] focus:border-[#0E5A54] focus:bg-white focus:outline-none"
              />
              <select
                value={stateChoice}
                onChange={(e) => setStateChoice(e.target.value)}
                aria-label="Select State"
                className="min-h-[50px] rounded-xl border border-[#C6DAD5] bg-[#F7F9F8] px-3 text-sm text-[#14231F]"
              >
                <option value="Andhra Pradesh and Telangana">AP &amp; Telangana</option>
                <option value="Andhra Pradesh">Andhra Pradesh</option>
                <option value="Telangana">Telangana</option>
                <option value="All India">All India</option>
              </select>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0E5A54] px-6 text-sm font-semibold text-white hover:bg-[#0A4540] disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                <span>{isTe ? 'వెతకండి' : 'Search'}</span>
              </button>
            </div>
          </form>
        )}

        {error && (
          <p role="alert" className="mt-4 text-sm font-medium text-[#B42318]">
            {error}
          </p>
        )}

        {/* Grounded Results */}
        {resultText && (
          <div className="mt-6 space-y-4 border-t border-[#DDE5E2] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#0E5A54] tabular-nums">
                {isTe
                  ? `పరిశీలించిన తేదీ: ${lastChecked || 'నేడు'}`
                  : `Last checked: ${lastChecked || 'today'}`}
              </p>
              <button
                type="button"
                onClick={() => void onSpeakText(resultText)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#C6DAD5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0E5A54] hover:bg-[#EBF4F2]"
              >
                <Volume2 className="h-4 w-4" />
                <span>{isTe ? 'సారాంశం వినండి' : 'Listen to summary'}</span>
              </button>
            </div>

            <div className="whitespace-pre-wrap rounded-2xl bg-[#F7F9F8] p-4 text-sm leading-relaxed text-[#14231F]">
              {resultText}
            </div>

            {/* Verified source links (only real citations returned by Search/Maps!) */}
            {sources.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-[#14231F]">
                  {isTe ? 'అధికారిక / ధృవీకరించిన లింక్‌లు:' : 'Verified source links:'}
                </h3>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {sources.map((src) => {
                    const href = safeHref(src.url);
                    if (!href) return null;
                    const saved = isSaved(href);
                    return (
                      <div
                        key={href}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#DDE5E2] bg-white p-3"
                      >
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold text-[#0E5A54] hover:underline"
                        >
                          <ExternalLink className="h-4 w-4 shrink-0" />
                          <span className="truncate">{src.title}</span>
                        </a>
                        <button
                          type="button"
                          aria-label="Save resource"
                          onClick={() =>
                            onSaveResource({
                              id: href,
                              title: src.title,
                              url: href,
                              source: new URL(href).hostname,
                              category:
                                mode === 'schemes' ? 'scheme' : mode === 'youtube' ? 'youtube' : 'course',
                              lastChecked: lastChecked || new Date().toISOString().slice(0, 10),
                            })
                          }
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DDE5E2] text-[#0E5A54] hover:bg-[#EBF4F2]"
                        >
                          {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {places.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-[#14231F]">
                  {isTe ? 'Google Maps లో ధృవీకరించిన కేంద్రాలు:' : 'Verified places from Google Maps:'}
                </h3>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {places.map((p) => {
                    const href = safeHref(p.url);
                    if (!href) return null;
                    const saved = isSaved(href);
                    return (
                      <div
                        key={href}
                        className="flex items-start justify-between gap-2 rounded-xl border border-[#DDE5E2] bg-white p-3.5"
                      >
                        <div className="min-w-0 flex-1">
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0E5A54] hover:underline"
                          >
                            <MapPin className="h-4 w-4 shrink-0" />
                            <span>{p.name}</span>
                          </a>
                          {p.snippet && (
                            <p className="mt-1 text-xs text-[#4A5D57]">{p.snippet}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          aria-label="Save place"
                          onClick={() =>
                            onSaveResource({
                              id: href,
                              title: p.name,
                              url: href,
                              source: 'Google Maps',
                              category: 'local',
                              lastChecked: lastChecked || new Date().toISOString().slice(0, 10),
                            })
                          }
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DDE5E2] text-[#0E5A54] hover:bg-[#EBF4F2]"
                        >
                          {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {disclaimer && (
              <p className="text-xs leading-relaxed text-[#4A5D57]">{disclaimer}</p>
            )}
          </div>
        )}
      </section>

      {/* Always-available Official Government Portals Directory */}
      <section className="rounded-3xl border border-[#DDE5E2] bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-[#14231F]">
          {isTe ? 'అధికారిక ప్రభుత్వ పోర్టళ్లు (ఎప్పుడైనా సురక్షితం)' : 'Official Government Portals'}
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {OFFICIAL_PORTALS.map((portal) => (
            <a
              key={portal.id}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[96px] flex-col justify-between rounded-2xl border border-[#DDE5E2] bg-[#F7F9F8] p-4 transition-colors hover:border-[#0E5A54] hover:bg-[#EBF4F2]"
            >
              <div>
                <p className="text-xs font-medium text-[#4A5D57]">{portal.type}</p>
                <h3 className="mt-1 text-base font-bold text-[#14231F]">
                  {isTe ? portal.nameTe : portal.nameEn}
                </h3>
                <p className="mt-1 text-sm text-[#4A5D57]">
                  {isTe ? portal.descTe : portal.descEn}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0E5A54]">
                <ExternalLink className="h-3.5 w-3.5" />
                {isTe ? 'వెబ్‌సైట్ తెరవండి' : 'Visit official site'}
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
};
