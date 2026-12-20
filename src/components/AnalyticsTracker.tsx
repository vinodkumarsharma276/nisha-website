import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { describeClick, trackEvent, trackPageView } from '../lib/analytics';

/** Sends a page view per route change, tracks key clicks, and resets scroll on new pages. */
const AnalyticsTracker = () => {
  const { pathname, search, hash } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType !== 'POP' && !hash) window.scrollTo(0, 0);
  }, [pathname, navigationType, hash]);

  useEffect(() => {
    // Short delay so the new page has set its <title> first.
    const timer = window.setTimeout(() => trackPageView(pathname + search), 300);
    return () => window.clearTimeout(timer);
  }, [pathname, search]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const event = describeClick(e.target);
      if (event) trackEvent(event.name, event.params);
    };
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, []);

  return null;
};

export default AnalyticsTracker;
