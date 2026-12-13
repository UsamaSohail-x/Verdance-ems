import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import Logo from './Logo';
import { NAV_SECTIONS } from './navigation';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { initials } from '../utils/format';

export default function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { unreadCount } = useApp();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const narrow = collapsed && !mobileOpen;

  const content = (
    <div className="flex h-full flex-col">
      <div className={`flex h-16 shrink-0 items-center border-b border-white/10 ${narrow ? 'justify-center px-2' : 'justify-between px-5'}`}>
        <Logo light compact={narrow} />
        <button type="button" className="icon-btn text-sage hover:bg-white/10 hover:text-white lg:hidden" onClick={onCloseMobile} aria-label="Close navigation">
          <X size={18} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="mb-5">
            {!narrow && <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-sage/70">{section.title}</p>}
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onCloseMobile}
                    title={narrow ? item.label : undefined}
                    className={({ isActive }) =>
                      `group relative flex h-10 items-center gap-3 rounded-lg text-[13.5px] font-medium transition-colors ${narrow ? 'justify-center px-0' : 'px-3'} ${
                        isActive ? 'bg-white text-forest shadow-sm' : 'text-sage-light/85 hover:bg-white/[0.08] hover:text-white'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon size={18} strokeWidth={isActive ? 2.2 : 1.8} className="shrink-0" />
                        {!narrow && <span className="truncate">{item.label}</span>}
                        {item.badge === 'alerts' && unreadCount > 0 && (
                          <span
                            className={`num rounded-full text-[10.5px] font-semibold ${narrow ? 'absolute right-1.5 top-1 h-4 min-w-4 px-1 leading-4' : 'ml-auto px-1.5 py-px'} ${
                              isActive ? 'bg-forest text-white' : 'bg-sage text-forest-deep'
                            }`}
                          >
                            {unreadCount}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="hidden border-t border-white/10 px-3 py-2 lg:block">
        <button
          type="button"
          onClick={onToggleCollapse}
          className={`flex h-9 w-full items-center gap-3 rounded-lg text-[12.5px] text-sage/80 hover:bg-white/[0.08] hover:text-white ${narrow ? 'justify-center' : 'px-3'}`}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          {!narrow && 'Collapse sidebar'}
        </button>
      </div>

      <div className={`border-t border-white/10 p-3 ${narrow ? 'flex flex-col items-center gap-2' : 'flex items-center gap-3'}`}>
        <NavLink to="/settings/profile" onClick={onCloseMobile} className={`flex min-w-0 flex-1 items-center gap-3 rounded-lg ${narrow ? 'justify-center' : 'p-1'} hover:bg-white/[0.06]`} title={narrow ? user?.name : undefined}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sage text-[13px] font-semibold text-forest-deep">{initials(user?.name)}</span>
          {!narrow && (
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-white">{user?.name}</span>
              <span className="block truncate text-[11.5px] text-sage/80">{user?.role}</span>
            </span>
          )}
        </NavLink>
        <button
          type="button"
          className="icon-btn shrink-0 text-sage/80 hover:bg-white/10 hover:text-white"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          aria-label="Sign out on all devices"
          title="Sign out on all devices"
        >
          <LogOut size={17} />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className={`fixed inset-y-0 left-0 z-40 hidden bg-forest transition-[width] duration-200 lg:block ${collapsed ? 'w-[76px]' : 'w-[264px]'}`}>{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-[1000] lg:hidden">
          <div className="animate-fade absolute inset-0 bg-forest-deep/50" onClick={onCloseMobile} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] bg-forest shadow-pop" style={{ animation: 'slide-in 180ms ease-out' }}>
            {content}
          </aside>
          <style>{'@keyframes slide-in{from{transform:translateX(-100%)}to{transform:none}}'}</style>
        </div>
      )}
    </>
  );
}
