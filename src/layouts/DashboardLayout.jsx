import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Topbar from '../components/Topbar';
import { Toasts } from '../components/Feedback';
import ErrorBoundary from '../components/ErrorBoundary';
import { useApp } from '../context/AppContext';
import { DATA_NOTICE } from '../data/environmentalData';

export default function DashboardLayout() {
  const { settings, updateSettings, historyMessage, retryHistory, readingMessage } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const collapsed = settings.compactSidebar;

  useEffect(() => {
    window.scrollTo(0, 0);
    setMobileOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-screen bg-canvas">
      <a href="#main" className="sr-only z-[2000] rounded bg-white px-3 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => updateSettings({ compactSidebar: !collapsed })}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className={`transition-[padding] duration-200 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-[264px]'}`}>
        <Topbar onOpenMobile={() => setMobileOpen(true)} />
        <main id="main" className="isolate mx-auto max-w-[1480px] px-4 py-5 sm:px-6 sm:py-6">
          {readingMessage && <p role="status" className="mb-3 rounded-lg bg-sage-light px-4 py-2 text-sm text-forest">{readingMessage}</p>}
          {historyMessage && <p role="status" className="mb-3 rounded-lg bg-sage-light px-4 py-2 text-sm text-forest">
            {historyMessage} {retryHistory && <button className="underline" onClick={retryHistory}>Retry</button>}
          </p>}
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
          <footer className="no-print mt-8 flex flex-col gap-1 border-t border-line pt-4 text-[12px] text-ink-muted sm:flex-row sm:justify-between">
            <span>Verdance EMS · university project · {DATA_NOTICE}</span>
            <span>Map data © OpenStreetMap contributors · Photos from Unsplash</span>
          </footer>
        </main>
      </div>
      <Toasts />
    </div>
  );
}
