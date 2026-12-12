import { useEffect, useRef, useState } from 'react';

export function useClickOutside(onOutside, active = true) {
  const ref = useRef(null);
  useEffect(() => {
    if (!active) return undefined;
    const handle = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onOutside();
    };
    const key = (e) => e.key === 'Escape' && onOutside();
    document.addEventListener('mousedown', handle);
    document.addEventListener('touchstart', handle);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', handle);
      document.removeEventListener('touchstart', handle);
      document.removeEventListener('keydown', key);
    };
  }, [onOutside, active]);
  return ref;
}

export function useMediaQuery(query) {
  const get = () => (typeof window !== 'undefined' ? window.matchMedia(query).matches : false);
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const fn = () => setMatches(mq.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, [query]);
  return matches;
}

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Verdance` : 'Verdance · Environmental Monitoring System';
  }, [title]);
}
