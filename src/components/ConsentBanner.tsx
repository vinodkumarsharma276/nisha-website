import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CONSENT_OPEN_EVENT, analyticsConfigured, getConsent, isAdminPath, isOptedOut, setConsent } from '../lib/analytics';

/** Asks once whether Google Analytics may run; reopened from the footer's "Cookie settings". */
const ConsentBanner = () => {
  const { pathname } = useLocation();
  const [forcedOpen, setForcedOpen] = useState(false);
  const [, setAnswered] = useState(0);

  useEffect(() => {
    const open = () => setForcedOpen(true);
    window.addEventListener(CONSENT_OPEN_EVENT, open);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, open);
  }, []);

  if (!analyticsConfigured() || isAdminPath(pathname)) return null;
  if (!forcedOpen && (getConsent() !== null || isOptedOut())) return null;

  const answer = (consent: 'granted' | 'denied') => {
    setConsent(consent);
    setForcedOpen(false);
    setAnswered((n) => n + 1);
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie preferences"
      className="fixed z-[60] bottom-4 left-4 right-4 sm:right-auto sm:max-w-md rounded-2xl border border-line bg-white/95 backdrop-blur p-5 shadow-[0_24px_60px_-24px_rgba(11,31,51,0.45)]"
    >
      <p className="text-sm text-ink leading-relaxed">
        May I use Google Analytics cookies to see which pages are helpful? It's anonymous visit statistics only. No ads, and your data isn't sold.
      </p>
      <div className="mt-4 flex gap-3 justify-end">
        <button onClick={() => answer('denied')} className="btn-ghost py-2 px-4 text-sm">
          Decline
        </button>
        <button onClick={() => answer('granted')} className="btn-primary py-2 px-4 text-sm">
          Accept
        </button>
      </div>
    </div>
  );
};

export default ConsentBanner;
