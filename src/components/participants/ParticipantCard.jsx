import React from 'react';
import { Link } from 'react-router-dom';
import { User, Target, Calendar, ChevronRight, FileText } from 'lucide-react';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createPageUrl } from '@/utils';

export default function ParticipantCard({ participant, noteCount = 0 }) {
  const activeGoals = participant.goals?.filter(g => g.status === 'active' || g.status === 'in_progress').length || 0;

  return (
    <Link to={createPageUrl(`ParticipantDetail?id=${participant.id}`)}>
      <Card className="hover:shadow-md transition-all duration-200 hover:border-teal-200 cursor-pointer">
        <CardContent className="p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center text-white font-semibold text-lg">
                {participant.first_name?.[0]}{participant.last_name?.[0]}
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-lg">
                  {participant.first_name} {participant.last_name}
                </h3>
                {participant.ndis_number && (
                  <p className="text-sm text-slate-500 mt-0.5">
                    NDIS: {participant.ndis_number}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3 mt-3">
                  <div className="flex items-center gap-1.5 text-sm text-slate-600">
                    <Target className="h-4 w-4 text-teal-600" />
                    <span>{activeGoals} active goals</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-sm text-slate-600">
                    <FileText className="h-4 w-4 text-slate-400" />
                    <span>{noteCount} notes</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={participant.status === 'active' ? 'default' : 'secondary'} 
                className={participant.status === 'active' ? 'bg-teal-100 text-teal-700 hover:bg-teal-100' : ''}>
                {participant.status || 'Active'}
              </Badge>
              <ChevronRight className="h-5 w-5 text-slate-400" />
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}