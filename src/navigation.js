import { TrendingUp, PiggyBank, FileText, CheckSquare, Mic, Users, Settings, History } from 'lucide-react';

export const ADMINS = ['keerthivasan.220722@gmail.com', 'a.keerthivasan7676@gmail.com'];

// Shared by the app's menu and the website's sidebar, so both list the same pages under the same names
export const NAV_GROUPS = [
  { title: 'Money', items: [
    { id: 'profit', label: 'Profit', hint: 'What you earn each day', icon: TrendingUp },
    { id: 'budgets', label: 'Budgets and savings', icon: PiggyBank },
    { id: 'reports', label: 'Reports', icon: FileText }
  ] },
  { title: 'Every day', items: [
    { id: 'ai-agent', label: 'Speak or type expenses', hint: 'AI fills in the details', icon: Mic },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare },
    { id: 'sharing', label: 'Family sharing', icon: Users }
  ] },
  { title: 'App', items: [
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'audit-log', label: 'Activity log', hint: 'Every change made to your records', icon: History }
  ] }
];
