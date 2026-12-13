import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, ChevronRight, LogOut, Menu, Search, Settings, UserRound, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useClickOutside } from '../utils/hooks';
import { initials } from '../utils/format';
import { pageForPath } from './navigation';
import GlobalSearch from './GlobalSearch';
import DateRangePicker from './DateRangePicker';
import AlertItem from './AlertItem';

function NotificationsMenu() {
  const { alerts, unreadCount, markAllRead } = useApp();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickOutside(close, open);
  const recent = [...alerts].sort((a, b) => b.time - a.time).slice(0, 5);

  return (
    <div ref={ref} className="relative">
      <button type="button" className="icon-btn relative border border-line-strong bg-white" onClick={() => setOpen((o) => !o)} aria-label={`Notifications, ${unreadCount} unread`} aria-expanded={open}>
        <Bell size={17} />
        {unreadCount > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-critical ring-2 ring-white" />}
      </button>
      {open && (
        <div className="animate-pop fixed inset-x-3 top-16 z-[900] rounded-lg border border-line bg-white shadow-pop sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-1.5 sm:w-[380px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <p className="font-display text-[14px] font-semibold">Notifications</p>
              <p className="text-[12px] text-ink-muted">{unreadCount ? `${unreadCount} unread` : 'All caught up'}</p>
            </div>
            <button type="button" className="text-[12.5px] font-medium text-forest hover:underline disabled:text-ink-muted disabled:no-underline" disabled={!unreadCount} onClick={() => markAllRead()}>
              Mark all as read
            </button>
          </div>
          <ul className="max-h-[360px] divide-y divide-line overflow-auto">
            {recent.map((a) => (
              <AlertItem key={a.id} alert={a} compact />
            ))}
          </ul>
          <Link to="/alerts" onClick={close} className="block border-t border-line px-4 py-2.5 text-center text-[13px] font-medium text-forest hover:bg-sage-mist">
            View all alerts
          </Link>
        </div>
      )}
    </div>
  );
}

function ProfileMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickOutside(close, open);
  const item = 'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] text-ink-soft hover:bg-sage-mist hover:text-ink';

  return (
    <div ref={ref} className="relative">
      <button type="button" className="flex items-center gap-2 rounded-lg p-1 pr-1.5 hover:bg-sage-mist" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Open profile menu">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-forest text-[12px] font-semibold text-white">{initials(user?.name)}</span>
        <span className="hidden text-left leading-tight xl:block">
          <span className="block text-[13px] font-semibold text-ink">{user?.name}</span>
          <span className="block text-[11.5px] text-ink-muted">{user?.role}</span>
        </span>
        <ChevronDown size={15} className="hidden text-ink-muted sm:block" />
      </button>
      {open && (
        <div role="menu" className="animate-pop absolute right-0 z-[900] mt-1.5 w-60 rounded-lg border border-line bg-white p-1 shadow-pop">
          <div className="border-b border-line px-2.5 pb-2.5 pt-1.5">
            <p className="truncate text-[13px] font-semibold">{user?.name}</p>
            <p className="truncate text-[12px] text-ink-muted">{user?.email}</p>
          </div>
          <div className="py-1">
            <Link role="menuitem" to="/settings/profile" className={item} onClick={close}>
              <UserRound size={15} /> My profile
            </Link>
            <Link role="menuitem" to="/settings/notifications" className={item} onClick={close}>
              <Bell size={15} /> Notification preferences
            </Link>
            <Link role="menuitem" to="/settings" className={item} onClick={close}>
              <Settings size={15} /> Settings
            </Link>
          </div>
          <div className="border-t border-line pt-1">
            <button
              role="menuitem"
              type="button"
              className={`${item} hover:!text-critical`}
              onClick={() => {
                logout();
                navigate('/login');
              }}
            >
              <LogOut size={15} /> Sign out on all devices
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Topbar({ onOpenMobile }) {
  const { pathname } = useLocation();
  const page = pageForPath(pathname);
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <button type="button" className="icon-btn -ml-1 lg:hidden" onClick={onOpenMobile} aria-label="Open navigation">
          <Menu size={20} />
        </button>
        <div className="min-w-0 flex-1 md:flex-none">
          <nav aria-label="Breadcrumb" className="hidden items-center gap-1 text-[12px] text-ink-muted sm:flex">
            <Link to="/" className="hover:text-forest">Verdance</Link>
            <ChevronRight size={12} />
            <span>{page?.section ?? 'Workspace'}</span>
          </nav>
          <p className="truncate font-display text-[15.5px] font-semibold text-ink">{page?.label ?? 'Page not found'}</p>
        </div>
        <div className="ml-auto hidden max-w-md flex-1 md:block">
          <GlobalSearch />
        </div>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <button type="button" className="icon-btn md:hidden" onClick={() => setSearchOpen(true)} aria-label="Search">
            <Search size={18} />
          </button>
          <div className="hidden sm:block">
            <DateRangePicker compact />
          </div>
          <NotificationsMenu />
          <ProfileMenu />
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-line px-4 py-2 sm:hidden">
        <DateRangePicker align="left" />
      </div>
      {searchOpen && (
        <div className="fixed inset-0 z-[1000] bg-white p-4 md:hidden">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-display text-[15px] font-semibold">Search</p>
            <button type="button" className="icon-btn" onClick={() => setSearchOpen(false)} aria-label="Close search">
              <X size={18} />
            </button>
          </div>
          <GlobalSearch mobile onDone={() => setSearchOpen(false)} />
        </div>
      )}
    </header>
  );
}
