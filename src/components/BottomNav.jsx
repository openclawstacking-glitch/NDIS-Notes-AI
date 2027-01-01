import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Home, Calendar, FileText, Users } from 'lucide-react';

export default function BottomNav() {
  const location = useLocation();

  const tabs = [
    { name: 'Dashboard', icon: Home, page: 'Dashboard' },
    { name: 'Shifts', icon: Calendar, page: 'Shifts' },
    { name: 'Notes', icon: FileText, page: 'Notes' },
    { name: 'Participants', icon: Users, page: 'Participants' }
  ];

  const currentPage = tabs.find(t => location.pathname.includes(t.page));

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 z-50 safe-area-bottom">
      <div className="flex items-center justify-around h-16 pb-safe">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentPage?.page === tab.page;

          return (
            <Link
              key={tab.name}
              to={createPageUrl(tab.page)}
              className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
                isActive 
                  ? 'text-teal-600 dark:text-teal-400' 
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className={`h-6 w-6 mb-1 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
              <span className="text-xs font-medium">{tab.name}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}