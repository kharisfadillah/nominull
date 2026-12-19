import React, { useState } from 'react';
import {
  LayoutGrid,
  ArrowLeftRight,
  Repeat,
  CalendarClock,
  Users,
  Wallet,
  Tags,
  Target,
  ChartColumn,
  Sparkles,
  Moon,
  Plus,
  Ellipsis,
  X,
  Sun,
} from 'lucide-react';
import { CurrencyCode, NavTab, ThemeMode } from '../types';
import { BrandMark } from './BrandMark';
import { CURRENT_MONTH, monthLabel } from '../utils/finance';
import { useSession } from '../session';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  theme: ThemeMode;
  onSelectTheme: (t: ThemeMode) => void;
  onNewEntry: () => void;
}

type NavItem = { id: NavTab; label: string; short: string; icon: React.ReactNode };

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'DAILY',
    items: [
      { id: 'OVERVIEW', label: 'Overview & Runway', short: 'HOME', icon: <LayoutGrid size={15} /> },
      { id: 'LEDGER', label: 'Transactions Ledger', short: 'LEDGER', icon: <ArrowLeftRight size={15} /> },
      { id: 'WALLETS', label: 'Wallets', short: 'WALLETS', icon: <Wallet size={15} /> },
    ],
  },
  {
    label: 'PLANNING',
    items: [
      { id: 'BUDGETS', label: 'Budgets', short: 'BUDGETS', icon: <Target size={15} /> },
      { id: 'RECURRING', label: 'Recurring Cashflow', short: 'RECURRING', icon: <Repeat size={15} /> },
      { id: 'PLANNED', label: 'Planned Expenses', short: 'PLANNED', icon: <CalendarClock size={15} /> },
    ],
  },
  {
    label: 'INSIGHT',
    items: [
      { id: 'REPORTS', label: 'Reports', short: 'REPORTS', icon: <ChartColumn size={15} /> },
      { id: 'NOMI', label: 'Nomimin', short: 'NOMIMIN', icon: <Sparkles size={15} /> },
    ],
  },
  {
    label: 'SETUP',
    items: [
      { id: 'CATEGORIES', label: 'Categories', short: 'CATEGORIES', icon: <Tags size={15} /> },
      { id: 'FAMILY', label: 'Family Split & Vaults', short: 'FAMILY', icon: <Users size={15} /> },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);
const MOBILE_PRIMARY: NavTab[] = ['OVERVIEW', 'LEDGER', 'BUDGETS'];
const mobileItem = (id: NavTab) => ALL_ITEMS.find((i) => i.id === id)!;

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  theme,
  onSelectTheme,
  onNewEntry,
}) => {
  const { members } = useSession();
  const [moreOpen, setMoreOpen] = useState(false);
  const inMore = !MOBILE_PRIMARY.includes(activeTab);
  const go = (id: NavTab) => {
    onSelectTab(id);
    setMoreOpen(false);
  };
  const mobileBtn = (id: NavTab) => {
    const item = mobileItem(id);
    return (
      <button
        key={id}
        type="button"
        className={activeTab === id && !moreOpen ? 'active' : ''}
        onClick={() => go(id)}
      >
        {item.icon}
        <span>{item.short}</span>
      </button>
    );
  };
  return (
    <>
      <aside className="sidebar">
        <div>
          <div className="brand-block">
            <div className="brand-top">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <BrandMark size={30} />
                <span className="brand-title" style={{ textTransform: 'none', letterSpacing: '0.02em' }}>
                  Nomi<span className="t-volt">Null</span>
                </span>
              </div>
              <span className="brand-dot" />
            </div>
          </div>

          <nav className="nav-list">
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="nav-group">
                <div className="nav-group-label">{group.label}</div>
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                    onClick={() => onSelectTab(item.id)}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="font-mono" style={{ fontSize: 10, color: 'var(--ink-3)', letterSpacing: '0.1em' }}>
              THEME
            </span>
            <span className="font-mono" style={{ fontSize: 10, color: 'var(--ink-3)' }}>
              {monthLabel(CURRENT_MONTH)}
            </span>
          </div>
          <div className="currency-switch">
            <button
              type="button"
              className={`currency-btn ${theme === 'DARK' ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
              onClick={() => onSelectTheme('DARK')}
            >
              <Moon size={11} /> DARK
            </button>
            <button
              type="button"
              className={`currency-btn ${theme === 'LIGHT' ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
              onClick={() => onSelectTheme('LIGHT')}
            >
              <Sun size={11} /> LIGHT
            </button>
          </div>
          <div
            className="font-mono"
            style={{
              fontSize: 10,
              color: 'var(--ink-3)',
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <span>{members.filter((m) => !m.joint).map((m) => m.name).join(' + ')}</span>
            <span className="t-volt">LIVE</span>
          </div>
        </div>
      </aside>

      {/* Mobile: 5 fixed slots, the rest lives in the More sheet */}
      {moreOpen && (
        <div className="more-backdrop" onClick={() => setMoreOpen(false)}>
          <div className="more-sheet" role="dialog" aria-label="All modules" onClick={(e) => e.stopPropagation()}>
            <div className="more-sheet-head">
              <span className="font-display">ALL MODULES</span>
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Close" onClick={() => setMoreOpen(false)}>
                <X size={13} />
              </button>
            </div>
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="more-group">
                <div className="nav-group-label">{group.label}</div>
                <div className="more-grid">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`more-item ${activeTab === item.id ? 'active' : ''}`}
                      onClick={() => go(item.id)}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <nav className="mobile-nav">
        {mobileBtn('OVERVIEW')}
        {mobileBtn('LEDGER')}
        <button
          type="button"
          className="mobile-nav-add"
          aria-label="New entry"
          onClick={() => {
            setMoreOpen(false);
            onNewEntry();
          }}
        >
          <span className="mobile-nav-add-box">
            <Plus size={18} />
          </span>
        </button>
        {mobileBtn('BUDGETS')}
        <button
          type="button"
          className={moreOpen || inMore ? 'active' : ''}
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((v) => !v)}
        >
          <Ellipsis size={15} />
          <span>{inMore && !moreOpen ? mobileItem(activeTab).short : 'MORE'}</span>
        </button>
      </nav>
    </>
  );
};
