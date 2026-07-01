// Sidebar.tsx
'use client';
import { useState } from 'react';
import styles from './Sidebar.module.css';
import {
  HomeIcon,
  DiaryIcon,
  AssistIcon,
  RecordsIcon,
  SupportIcon,
  MoreIcon,
  CollapseIcon,
  SettingsIcon,
  LogoutIcon,
  CustomersIcon,
  LeadsIcon,
  ProjectsIcon,
  VisitsIcon,
  TasksIcon,
  AdminTasksIcon,
  QuotesIcon,
  InvoicesIcon,
  MaterialsIcon,
} from './Icons';

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(true);

  const primary = [
    { label: 'Home', Icon: HomeIcon },
    { label: 'Diary', Icon: DiaryIcon },
    { label: 'Pelican Assist', Icon: AssistIcon },
    {
      label: 'Records',
      Icon: RecordsIcon,
      submenu: [
        { label: 'Customers', Icon: CustomersIcon },
        { label: 'Leads', Icon: LeadsIcon },
        { label: 'Projects', Icon: ProjectsIcon },
        { label: 'Visits', Icon: VisitsIcon },
        { label: 'Tasks', Icon: TasksIcon },
        { label: 'Admin Tasks', Icon: AdminTasksIcon },
        { label: 'Quotes', Icon: QuotesIcon },
        { label: 'Invoices', Icon: InvoicesIcon },
        { label: 'Materials', Icon: MaterialsIcon },
      ],
    },
    { label: 'Support', Icon: SupportIcon },
    { label: 'More', Icon: MoreIcon },
  ];

  const bottom = [
    {
      label: 'Collapse',
      Icon: CollapseIcon,
      action: () => setCollapsed(!collapsed),
    },
    { label: 'Settings', Icon: SettingsIcon },
    { label: 'Logout', Icon: LogoutIcon },
  ];

  return (
    <nav className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''}`}>
      <ul className={styles.menuList}>
        {primary.map((item) => (
          <li
            key={item.label}
            className={`${styles.menuItem} ${
              collapsed ? styles.collapsedItem : ''
            }`}
          >
            <item.Icon />
            {!collapsed && <span className={styles.label}>{item.label}</span>}

            {collapsed && !item.submenu && (
              <span className={styles.tooltip}>{item.label}</span>
            )}

            {item.submenu && (
              <ul className={styles.submenu}>
                {item.submenu.map((s) => (
                  <li key={s.label} className={styles.submenuItem}>
                    <s.Icon />
                    <span className={styles.label}>{s.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      <ul className={styles.bottomMenu}>
        {bottom.map((b) => (
          <li
            key={b.label}
            onClick={b.action}
            className={`${styles.bottomItem} ${
              collapsed ? styles.collapsedItem : ''
            }`}
          >
            <b.Icon />
            {!collapsed && <span className={styles.label}>{b.label}</span>}
            {collapsed && (
              <span className={styles.tooltip}>{b.label}</span>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
