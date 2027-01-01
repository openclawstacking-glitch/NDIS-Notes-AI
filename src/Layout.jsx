import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  Home, FileText, Users, Plus, BarChart3, Settings,
  Menu, X, ChevronRight, LogOut, Shield, Bell, Calendar, AlertTriangle,
  DollarSign, Sparkles, UserCircle, BookOpen, Target, Award, Moon, Sun
} from 'lucide-react';
import OfflineIndicator from '@/components/OfflineIndicator';
import BottomNav from '@/components/BottomNav';
import RouteTransition from '@/components/RouteTransition';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function Layout({ children, currentPageName }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const location = useLocation();

  // Initialize dark mode from system preference
  useEffect(() => {
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const savedMode = localStorage.getItem('darkMode');
    
    if (savedMode !== null) {
      setDarkMode(savedMode === 'true');
    } else {
      setDarkMode(isDark);
    }
  }, []);

  // Apply dark mode to document
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('darkMode', darkMode.toString());
  }, [darkMode]);

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: pendingNotes = [] } = useQuery({
    queryKey: ['pendingNotesCount'],
    queryFn: async () => {
      const notes = await base44.entities.ProgressNote.filter({ status: 'pending_review' });
      return notes;
    }
  });

  const isAdmin = user?.role === 'admin' || user?.user_role === 'admin' || user?.user_role === 'coordinator';

  // Core navigation - all users
  const navigation = [
    { name: 'Dashboard', href: createPageUrl('Dashboard'), icon: Home, page: 'Dashboard' },
    { name: 'Shifts', href: createPageUrl('Shifts'), icon: Calendar, page: 'Shifts' },
    { name: 'Notes', href: createPageUrl('Notes'), icon: FileText, page: 'Notes', badge: pendingNotes.length },
    { name: 'Participants', href: createPageUrl('Participants'), icon: Users, page: 'Participants' },
  ];

  // Quality & Safety section
  const qualitySafety = [
    { name: 'Incidents', href: createPageUrl('Incidents'), icon: AlertTriangle, page: 'Incidents' },
    { name: 'Incident Guide', href: createPageUrl('IncidentWorkflow'), icon: BookOpen, page: 'IncidentWorkflow' },
    { name: 'Compliance', href: createPageUrl('ComplianceDashboard'), icon: Shield, page: 'ComplianceDashboard' },
    { name: 'Timeline', href: createPageUrl('EvidenceTimeline'), icon: Calendar, page: 'EvidenceTimeline' },
  ];
  navigation.push(...qualitySafety);

  // Outcomes & Goals section
  navigation.push({ 
    name: 'Goal Tracking', 
    href: createPageUrl('GoalTracking'), 
    icon: Target, 
    page: 'GoalTracking' 
  });

  // Admin-only sections
  if (isAdmin) {
    // Financial Management
    navigation.push({ 
      name: 'Claims', 
      href: createPageUrl('ClaimsManagement'), 
      icon: FileText, 
      page: 'ClaimsManagement' 
    });
    navigation.push({ 
      name: 'Budget Alerts', 
      href: createPageUrl('BudgetAlerts'), 
      icon: Bell, 
      page: 'BudgetAlerts' 
    });
    navigation.push({ 
      name: 'Budgets', 
      href: createPageUrl('BudgetManagement'), 
      icon: DollarSign, 
      page: 'BudgetManagement' 
    });
    navigation.push({ 
      name: 'Payroll', 
      href: createPageUrl('Payroll'), 
      icon: DollarSign, 
      page: 'Payroll' 
    });

    // Operations & Management
    navigation.push({ 
      name: 'Smart Scheduler', 
      href: createPageUrl('SmartScheduler'), 
      icon: Sparkles, 
      page: 'SmartScheduler' 
    });
    navigation.push({ 
      name: 'Workers', 
      href: createPageUrl('Workers'), 
      icon: Users, 
      page: 'Workers' 
    });
    navigation.push({ 
      name: 'Training', 
      href: createPageUrl('TrainingManagement'), 
      icon: BookOpen, 
      page: 'TrainingManagement' 
    });
    navigation.push({ 
      name: 'Skills Database', 
      href: createPageUrl('SkillsDatabase'), 
      icon: Award, 
      page: 'SkillsDatabase' 
    });

    // Reporting & Analytics
    navigation.push({ 
      name: 'Reports', 
      href: createPageUrl('Reports'), 
      icon: BarChart3, 
      page: 'Reports' 
    });
    navigation.push({ 
      name: 'Analytics', 
      href: createPageUrl('AnalyticsDashboard'), 
      icon: BarChart3, 
      page: 'AnalyticsDashboard' 
    });
    navigation.push({ 
      name: 'Audit Export', 
      href: createPageUrl('AuditExport'), 
      icon: Shield, 
      page: 'AuditExport' 
    });
    navigation.push({ 
      name: 'Admin', 
      href: createPageUrl('AdminDashboard'), 
      icon: Shield, 
      page: 'AdminDashboard' 
    });
  }

  // Add Worker Training for all workers
  navigation.push({ 
    name: 'My Training', 
    href: createPageUrl('WorkerTraining'), 
    icon: BookOpen, 
    page: 'WorkerTraining' 
  });

  // Settings for all users
  navigation.push({ 
    name: 'Settings', 
    href: createPageUrl('Settings'), 
    icon: Settings, 
    page: 'Settings' 
  });

  const handleLogout = async () => {
    await base44.auth.logout();
  };

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-safe">
      <style>{`
        :root {
          --teal-50: #f0fdfa;
          --teal-100: #ccfbf1;
          --teal-500: #14b8a6;
          --teal-600: #0d9488;
          --teal-700: #0f766e;
        }

        @supports (padding: env(safe-area-inset-top)) {
          .safe-area-top {
            padding-top: env(safe-area-inset-top);
          }
          .safe-area-bottom {
            padding-bottom: env(safe-area-inset-bottom);
          }
          .pb-safe {
            padding-bottom: calc(env(safe-area-inset-bottom) + 4rem);
          }
        }

        @media (min-width: 768px) {
          .pb-safe {
            padding-bottom: 0;
          }
        }
      `}</style>

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-50 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 shadow-sm safe-area-top">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to={createPageUrl('Dashboard')} className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-teal-500 to-teal-600 flex items-center justify-center">
                <FileText className="h-5 w-5 text-white" />
              </div>
              <div className="hidden sm:block">
                <span className="font-bold text-slate-900">SupportSync</span>
              </div>
            </Link>

            {/* Desktop Navigation - Dropdown */}
            <nav className="hidden md:flex items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="flex items-center gap-2">
                    <Menu className="h-4 w-4" />
                    <span>Menu</span>
                    {pendingNotes.length > 0 && (
                      <Badge className="h-5 min-w-[20px] bg-amber-500 text-white text-xs ml-1">
                        {pendingNotes.length}
                      </Badge>
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" className="w-56">
                  {navigation.map((item) => {
                    const isActive = currentPageName === item.page;
                    return (
                      <Link key={item.name} to={item.href}>
                        <DropdownMenuItem className={`flex items-center justify-between cursor-pointer ${
                          isActive ? 'bg-teal-50 text-teal-700' : ''
                        }`}>
                          <div className="flex items-center gap-2">
                            <item.icon className="h-4 w-4" />
                            <span>{item.name}</span>
                          </div>
                          {item.badge > 0 && (
                            <Badge className="h-5 min-w-[20px] bg-amber-500 text-white text-xs">
                              {item.badge}
                            </Badge>
                          )}
                        </DropdownMenuItem>
                      </Link>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            </nav>

            {/* User Menu */}
            <div className="flex items-center gap-3">
              {/* Dark Mode Toggle */}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setDarkMode(!darkMode)}
                className="hidden sm:flex"
              >
                {darkMode ? (
                  <Sun className="h-5 w-5 text-slate-400" />
                ) : (
                  <Moon className="h-5 w-5 text-slate-400" />
                )}
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                    <div className="h-8 w-8 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center text-white font-medium text-sm">
                      {user?.full_name?.split(' ').map(n => n[0]).join('') || 'U'}
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 dark:text-slate-500 hidden sm:block" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="px-3 py-2">
                    <p className="font-medium text-slate-900 dark:text-slate-100">{user?.full_name || 'User'}</p>
                    <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setDarkMode(!darkMode)} className="sm:hidden">
                    {darkMode ? <Sun className="h-4 w-4 mr-2" /> : <Moon className="h-4 w-4 mr-2" />}
                    {darkMode ? 'Light Mode' : 'Dark Mode'}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="sm:hidden" />
                  <Link to={createPageUrl('Settings')}>
                    <DropdownMenuItem>
                      <Settings className="h-4 w-4 mr-2" />
                      Settings
                    </DropdownMenuItem>
                  </Link>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-red-600 dark:text-red-400">
                    <LogOut className="h-4 w-4 mr-2" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Mobile Menu Button */}
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              >
                {isMobileMenuOpen ? (
                  <X className="h-6 w-6" />
                ) : (
                  <Menu className="h-6 w-6" />
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white">
            <nav className="px-4 py-3 space-y-1">
              {navigation.map((item) => {
                const isActive = currentPageName === item.page;
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={`flex items-center justify-between px-4 py-3 rounded-lg text-base font-medium transition-colors ${
                      item.highlight
                        ? 'bg-teal-600 text-white'
                        : isActive
                          ? 'bg-teal-50 text-teal-700'
                          : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <item.icon className="h-5 w-5" />
                      <span>{item.name}</span>
                    </div>
                    {item.badge > 0 && (
                      <Badge className="bg-amber-500 text-white">{item.badge}</Badge>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <RouteTransition>
          {children}
        </RouteTransition>
      </main>

      {/* Bottom Navigation - Mobile Only */}
      <BottomNav />

      {/* Offline Indicator */}
      <OfflineIndicator />

      {/* Footer */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 py-6 mt-auto hidden md:block">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <FileText className="h-4 w-4" />
              <span>SupportSync</span>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline">NDIS Management Platform</span>
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-500 text-center">
              AI-generated content requires human review before use. Not a substitute for professional judgement.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}