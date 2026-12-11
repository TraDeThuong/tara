import type { CategoryNavItem } from '~/components/ui/CategoryNav.vue';

export interface AdminNavItem {
  label: string;
  /** Short label for the mobile bottom bar. */
  shortLabel?: string;
  to?: string;
  /** Planned step for modules that are not built yet. */
  badge?: string;
  /** Live numeric counter (e.g., unread inbox messages). */
  count?: number;
  active?: boolean;
  /** Shown in the mobile bottom bar. */
  mobile?: boolean;
  icon: string;
}

/** Shared CMS category quick-links used across all admin workspace pages. */
export function useAdminCategories(): CategoryNavItem[] {
  return [
    {
      label: 'Portfolio Insights',
      to: '/admin/insights',
      icon: 'i-lucide-radar',
      code: 'INS',
      description: 'Readiness & skill proof',
    },
    {
      label: 'Manage Skills',
      to: '/admin/skills',
      icon: 'i-lucide-cpu',
      code: 'SKL',
      description: 'Stack & proficiency',
    },
    {
      label: 'Work Experiences',
      to: '/admin/experiences',
      icon: 'i-lucide-briefcase',
      code: 'EXP',
      description: 'Career timeline',
    },
    {
      label: 'Projects',
      to: '/admin/projects',
      icon: 'i-lucide-layers',
      code: 'PRJ',
      description: 'Case studies & demos',
    },
    {
      label: 'Journal & Blog',
      to: '/admin/journal',
      icon: 'i-lucide-book-open-text',
      code: 'JRN',
      description: 'Story, horizon & posts',
    },
    {
      label: 'Education',
      to: '/admin/education',
      icon: 'i-lucide-graduation-cap',
      code: 'EDU',
      description: 'Academic degrees',
    },
    {
      label: 'Certifications',
      to: '/admin/certifications',
      icon: 'i-lucide-award',
      code: 'CRT',
      description: 'Verified credentials',
    },
    {
      label: 'Career AI',
      to: '/admin/career-ai',
      icon: 'i-lucide-sparkles',
      code: 'AI',
      description: 'JD match & tailored CVs',
    },
    {
      label: 'Audit Revisions',
      to: '/admin/revisions',
      icon: 'i-lucide-history',
      code: 'REV',
      description: 'Immutable change log',
    },
  ];
}

/** Single source of admin navigation for the desktop Sidebar and the mobile bottom bar. */
export function useAdminNav() {
  const route = useRoute();
  const { unreadCount } = useContact();

  return computed<AdminNavItem[]>(() => [
    {
      label: 'Overview & Profile',
      shortLabel: 'Overview',
      to: '/admin',
      active: route.path === '/admin',
      mobile: true,
      icon: 'M4 5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5Zm10 0a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V5ZM4 15a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4Zm10-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-7Z',
    },
    {
      label: 'Portfolio Insights',
      shortLabel: 'Insights',
      to: '/admin/insights',
      active: route.path.startsWith('/admin/insights'),
      icon: 'M3 3v18h18M7 14l4-4 4 3 5-7',
    },
    {
      label: 'Skills',
      to: '/admin/skills',
      active: route.path.startsWith('/admin/skills'),
      mobile: true,
      icon: 'M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48 2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48 2.83-2.83M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
    },
    {
      label: 'Experiences',
      to: '/admin/experiences',
      active: route.path.startsWith('/admin/experiences'),
      icon: 'M20 7h-4V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2ZM10 5h4v2h-4V5Z',
    },
    {
      label: 'Projects',
      to: '/admin/projects',
      active: route.path.startsWith('/admin/projects'),
      mobile: true,
      icon: 'M12 2 2 7l10 5 10-5-10-5ZM2 17l10 5 10-5M2 12l10 5 10-5',
    },
    {
      label: 'Journal',
      to: '/admin/journal',
      active: route.path.startsWith('/admin/journal'),
      icon: 'M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20',
    },
    {
      label: 'Education',
      to: '/admin/education',
      active: route.path.startsWith('/admin/education'),
      icon: 'M22 10v6M2 10l10-5 10 5-10 5z M6 12v5c3 3 9 3 12 0v-5',
    },
    {
      label: 'Certifications',
      to: '/admin/certifications',
      active: route.path.startsWith('/admin/certifications'),
      icon: 'M12 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 0v6l-3-2-3 2v-6',
    },
    {
      label: 'Revisions',
      to: '/admin/revisions',
      active: route.path.startsWith('/admin/revisions'),
      icon: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8m0-5v5h5m4-1v5l3 2',
    },
    {
      label: 'Inbox',
      shortLabel: 'Inbox',
      to: '/admin/inbox',
      active: route.path.startsWith('/admin/inbox'),
      count: unreadCount.value,
      mobile: true,
      icon: 'M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z',
    },
    {
      label: 'Career AI',
      to: '/admin/career-ai',
      active: route.path.startsWith('/admin/career-ai'),
      icon: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z',
    },
  ]);
}
