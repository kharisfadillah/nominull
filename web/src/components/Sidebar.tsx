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
import { NavTab, ThemeMode } from '../types';
import { TranslationKey, useI18n } from '../i18n';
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

type NavItem = { id: NavTab; labelKey: TranslationKey; shortKey: TranslationKey; icon: React.ReactNode };

const NAV_GROUPS: { labelKey: TranslationKey; items: NavItem[] }[] = [
  {
    labelKey: 'nav.group.daily',
    items: [
      { id: 'OVERVIEW', labelKey: 'nav.overview', shortKey: 'nav.overviewShort', icon: <LayoutGrid size={15} /> },
      { id: 'LEDGER', labelKey: 'nav.ledger', shortKey: 'nav.ledgerShort', icon: <ArrowLeftRight size={15} /> },
      { id: 'WALLETS', labelKey: 'nav.wallets', shortKey: 'nav.walletsShort', icon: <Wallet size={15} /> },
    ],
  },
  {
    labelKey: 'nav.group.planning',
    items: [
      { id: 'BUDGETS', labelKey: 'nav.budgets', shortKey: 'nav.budgetsShort', icon: <Target size={15} /> },
      { id: 'RECURRING', labelKey: 'nav.recurring', shortKey: 'nav.recurringShort', icon: <Repeat size={15} /> },
      { id: 'PLANNED', labelKey: 'nav.planned', shortKey: 'nav.plannedShort', icon: <CalendarClock size={15} /> },
    ],
  },
  {
    labelKey: 'nav.group.insight',
    items: [
      { id: 'REPORTS', labelKey: 'nav.reports', shortKey: 'nav.reportsShort', icon: <ChartColumn size={15} /> },
      { id: 'NOMI', labelKey: 'nav.nomi', shortKey: 'nav.nomiShort', icon: <Sparkles size={15} /> },
    ],
  },
  {
    labelKey: 'nav.group.setup',
    items: [
      { id: 'CATEGORIES', labelKey: 'nav.categories', shortKey: 'nav.categoriesShort', icon: <Tags size={15} /> },
      { id: 'FAMILY', labelKey: 'nav.family', shortKey: 'nav.familyShort', icon: <Users size={15} /> },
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
  const { locale, setLocale, t } = useI18n();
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
        <span>{t(item.shortKey)}</span>
      </button>
    );
  };
  return (
    <>
      <aside className="sticky top-0 h-screen bg-sidebar-bg backdrop-blur-[8px] border-r border-r-border flex flex-col justify-between py-5 px-4 z-20 overflow-y-auto mobile:hidden print:hidden!">
        <div>
          <div className="border border-border bg-surface pt-3.5 px-3.5 pb-3 relative before:content-[''] before:absolute before:w-1.5 before:h-1.5 before:border-volt before:border-solid after:content-[''] after:absolute after:w-1.5 after:h-1.5 after:border-volt after:border-solid before:-top-px before:-left-px before:[border-width:2px_0_0_2px] after:-bottom-px after:-right-px after:[border-width:0_2px_2px_0]">
            <div className="flex items-center justify-between">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <BrandMark size={30} />
                <span className="font-display text-[28px] font-extrabold leading-none tracking-[0.08em] text-ink" style={{ textTransform: 'none', letterSpacing: '0.02em' }}>
                  Nomi<span className="text-volt">Null</span>
                </span>
              </div>
              <span className="w-2 h-2 bg-volt inline-block" />
            </div>
          </div>

          <nav className="flex flex-col gap-2 mt-3">
            {NAV_GROUPS.map((group) => (
              <div key={group.labelKey} className="flex flex-col gap-0.5">
                <div className="font-mono text-[9px] tracking-[0.16em] text-ink-3 pt-0 px-2.5 pb-0.75 flex items-center gap-2 after:content-[''] after:flex-1 after:h-px after:bg-border mobile:[.more-group_&]:pt-0 mobile:[.more-group_&]:px-0 mobile:[.more-group_&]:pb-1.5">{t(group.labelKey)}</div>
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`flex items-center gap-2.5 bg-transparent border border-transparent text-ink-2 font-sans text-[13px] font-medium cursor-pointer text-left [transition:all_0.15s_ease] py-1.25 px-2.5 hover:bg-surface hover:border-border hover:text-ink [&.active]:bg-volt [&.active]:text-volt-ink [&.active]:border-volt [&.active]:font-bold nav-item ${activeTab === item.id ? 'active' : ''}`}
                    onClick={() => onSelectTab(item.id)}
                  >
                    {item.icon}
                    <span>{t(item.labelKey)}</span>
                  </button>
                ))}
              </div>
            ))}
          </nav>
        </div>

        <div className="border-t border-t-border pt-3.5 flex flex-col gap-2.5 mt-3">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="font-mono tabular-nums" style={{ fontSize: 10, color: 'var(--ink-3)', letterSpacing: '0.1em' }}>
              {t('nav.language')}
            </span>
          </div>
          <div className="grid grid-cols-[1fr_1fr] border border-border bg-surface">
            <button
              type="button"
              className={`py-1.75 px-0 font-mono text-[11px] font-semibold bg-transparent border-0 text-ink-2 cursor-pointer [transition:background_0.15s,color_0.15s] [&.active]:bg-surface-3 [&.active]:text-volt ${locale === 'EN' ? 'active' : ''}`}
              onClick={() => setLocale('EN')}
              aria-pressed={locale === 'EN'}
            >
              EN
            </button>
            <button
              type="button"
              className={`py-1.75 px-0 font-mono text-[11px] font-semibold bg-transparent border-0 text-ink-2 cursor-pointer [transition:background_0.15s,color_0.15s] [&.active]:bg-surface-3 [&.active]:text-volt ${locale === 'ID' ? 'active' : ''}`}
              onClick={() => setLocale('ID')}
              aria-pressed={locale === 'ID'}
            >
              ID
            </button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="font-mono tabular-nums" style={{ fontSize: 10, color: 'var(--ink-3)', letterSpacing: '0.1em' }}>
              {t('nav.theme')}
            </span>
            <span className="font-mono tabular-nums" style={{ fontSize: 10, color: 'var(--ink-3)' }}>
              {monthLabel(CURRENT_MONTH, locale)}
            </span>
          </div>
          <div className="grid grid-cols-[1fr_1fr] border border-border bg-surface">
            <button
              type="button"
              className={`py-1.75 px-0 font-mono text-[11px] font-semibold bg-transparent border-0 text-ink-2 cursor-pointer [transition:background_0.15s,color_0.15s] [&.active]:bg-surface-3 [&.active]:text-volt ${theme === 'DARK' ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
              onClick={() => onSelectTheme('DARK')}
            >
              <Moon size={11} /> {t('nav.dark')}
            </button>
            <button
              type="button"
              className={`py-1.75 px-0 font-mono text-[11px] font-semibold bg-transparent border-0 text-ink-2 cursor-pointer [transition:background_0.15s,color_0.15s] [&.active]:bg-surface-3 [&.active]:text-volt ${theme === 'LIGHT' ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
              onClick={() => onSelectTheme('LIGHT')}
            >
              <Sun size={11} /> {t('nav.light')}
            </button>
          </div>
          <div
            className="font-mono tabular-nums"
            style={{
              fontSize: 10,
              color: 'var(--ink-3)',
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <span>{members.filter((m) => !m.joint).map((m) => m.name).join(' + ')}</span>
            <span className="text-volt">{t('nav.live')}</span>
          </div>
        </div>
      </aside>

      {/* Mobile: 5 fixed slots, the rest lives in the More sheet */}
      {moreOpen && (
        <div className="hidden mobile:block mobile:fixed mobile:inset-0 mobile:z-39 mobile:bg-backdrop" onClick={() => setMoreOpen(false)}>
          <div className="mobile:absolute mobile:left-0 mobile:right-0 mobile:bottom-13 mobile:max-h-[calc(100vh_-_120px)] mobile:overflow-y-auto mobile:pt-3.5 mobile:px-3.5 mobile:pb-4.5 mobile:bg-surface mobile:border-t-2 mobile:border-t-volt mobile:flex mobile:flex-col mobile:gap-3.5" role="dialog" aria-label={t('nav.allModules')} onClick={(e) => e.stopPropagation()}>
            <div className="mobile:flex mobile:justify-between mobile:items-center mobile:text-[20px] mobile:font-extrabold mobile:tracking-[0.04em]">
              <span className="font-display uppercase tracking-[0.03em]">{t('nav.allModules')}</span>
              <button type="button" className="btn btn-ghost btn-sm" aria-label={t('common.close')} onClick={() => setMoreOpen(false)}>
                <X size={13} />
              </button>
            </div>
            {NAV_GROUPS.map((group) => (
              <div key={group.labelKey} className="more-group">
                <div className="font-mono text-[9px] tracking-[0.16em] text-ink-3 pt-0 px-2.5 pb-0.75 flex items-center gap-2 after:content-[''] after:flex-1 after:h-px after:bg-border mobile:[.more-group_&]:pt-0 mobile:[.more-group_&]:px-0 mobile:[.more-group_&]:pb-1.5">{t(group.labelKey)}</div>
                <div className="mobile:grid mobile:grid-cols-[1fr_1fr] mobile:gap-1.5">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`mobile:flex mobile:items-center mobile:gap-2 mobile:min-h-11 mobile:py-2 mobile:px-2.5 mobile:bg-surface-2 mobile:border mobile:border-border mobile:text-ink mobile:font-sans mobile:text-[12px] mobile:font-medium mobile:text-left mobile:cursor-pointer mobile:[&.active]:bg-volt mobile:[&.active]:border-volt mobile:[&.active]:text-volt-ink mobile:[&.active]:font-bold ${activeTab === item.id ? 'active' : ''}`}
                      onClick={() => go(item.id)}
                    >
                      {item.icon}
                      <span>{t(item.labelKey)}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className="pt-2 border-t border-t-border flex items-center justify-between gap-3">
              <span className="font-mono text-[10px] tracking-[0.12em] text-ink-3">{t('nav.language')}</span>
              <div className="grid grid-cols-[1fr_1fr] border border-border bg-surface-2 w-[120px]">
                <button
                  type="button"
                  className={`py-1.5 px-0 font-mono text-[11px] font-semibold bg-transparent border-0 text-ink-2 cursor-pointer [&.active]:bg-surface-3 [&.active]:text-volt ${locale === 'EN' ? 'active' : ''}`}
                  onClick={() => setLocale('EN')}
                  aria-pressed={locale === 'EN'}
                >
                  EN
                </button>
                <button
                  type="button"
                  className={`py-1.5 px-0 font-mono text-[11px] font-semibold bg-transparent border-0 text-ink-2 cursor-pointer [&.active]:bg-surface-3 [&.active]:text-volt ${locale === 'ID' ? 'active' : ''}`}
                  onClick={() => setLocale('ID')}
                  aria-pressed={locale === 'ID'}
                >
                  ID
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <nav className="hidden mobile:grid mobile:grid-cols-5 mobile:fixed mobile:bottom-0 mobile:left-0 mobile:right-0 mobile:bg-surface mobile:border-t mobile:border-t-border mobile:z-40 mobile:[&_button]:py-2.5 mobile:[&_button]:px-1 mobile:[&_button]:bg-transparent mobile:[&_button]:border-0 mobile:[&_button]:text-ink-2 mobile:[&_button]:font-mono mobile:[&_button]:text-[9px] mobile:[&_button]:flex mobile:[&_button]:flex-col mobile:[&_button]:items-center mobile:[&_button]:gap-1 mobile:[&_button]:cursor-pointer mobile:[&_button.active]:text-volt mobile:[&_button.active]:bg-surface-2 print:hidden! mobile:[&_button_span]:max-w-full mobile:[&_button_span]:overflow-hidden mobile:[&_button_span]:text-ellipsis mobile:[&_button_span]:whitespace-nowrap mobile:[&_.mobile-nav-add]:py-1.5 mobile:[&_.mobile-nav-add]:px-1 mobile:[&_.mobile-nav-add]:justify-center">
        {mobileBtn('OVERVIEW')}
        {mobileBtn('LEDGER')}
        <button
          type="button"
          className="mobile-nav-add"
          aria-label={t('nav.newEntryAria')}
          onClick={() => {
            setMoreOpen(false);
            onNewEntry();
          }}
        >
          <span className="mobile:grid mobile:place-items-center mobile:w-11 mobile:h-9 mobile:bg-volt mobile:text-volt-ink">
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
          <span>{inMore && !moreOpen ? t(mobileItem(activeTab).shortKey) : t('nav.more')}</span>
        </button>
      </nav>
    </>
  );
};
