'use client';

import React, { useState } from 'react';
import styles from './AdminTabs.module.css';

export interface AdminTabItem {
  id: string;
  label: string;
  badge?: number | string;
  content: React.ReactNode;
}

interface AdminTabsProps {
  tabs: AdminTabItem[];
  initialTab?: string;
}

export default function AdminTabs({ tabs, initialTab }: AdminTabsProps) {
  const validInitial =
    initialTab && tabs.some((t) => t.id === initialTab) ? initialTab : tabs[0]?.id || '';
  const [activeTab, setActiveTab] = useState<string>(validInitial);

  const handleSelectTab = (tabId: string) => {
    setActiveTab(tabId);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (tabId === tabs[0]?.id) {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', tabId);
      }
      window.history.replaceState(null, '', `${url.pathname}${url.search}`);
    }
  };

  return (
    <div>
      <div className={styles.tabsBar} role="tablist">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectTab(tab.id)}
              className={`${styles.tabBtn} ${isActive ? styles.tabBtnActive : ''}`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && <span className={styles.badge}>{tab.badge}</span>}
            </button>
          );
        })}
      </div>

      <div>
        {tabs.map((tab) => (
          <div
            key={tab.id}
            role="tabpanel"
            style={{ display: tab.id === activeTab ? 'block' : 'none' }}
          >
            {tab.content}
          </div>
        ))}
      </div>
    </div>
  );
}
