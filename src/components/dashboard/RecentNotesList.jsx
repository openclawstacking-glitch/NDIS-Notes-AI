import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, Clock, User, ChevronRight, CheckCircle, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createPageUrl } from '@/utils';
import { format } from 'date-fns';

export default function RecentNotesList({ notes = [], showWorker = false }) {
  const statusConfig = {
    draft: { color: 'bg-slate-100 text-slate-700', icon: Clock },
    pending_review: { color: 'bg-amber-100 text-amber-700', icon: AlertCircle },
    approved: { color: 'bg-green-100 text-green-700', icon: CheckCircle },
    archived: { color: 'bg-slate-100 text-slate-500', icon: FileText }
  };

  if (notes.length === 0) {
    return (
      <Card className="border-slate-200">
        <CardContent className="py-12 text-center">
          <FileText className="h-12 w-12 mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500">No notes yet</p>
          <p className="text-sm text-slate-400 mt-1">Create your first progress note to get started</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-slate-200">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <FileText className="h-5 w-5 text-teal-600" />
          Recent Notes
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="divide-y divide-slate-100">
          {notes.map(note => {
            const status = statusConfig[note.status] || statusConfig.draft;
            const StatusIcon = status.icon;
            
            return (
              <Link 
                key={note.id}
                to={createPageUrl(`NoteDetail?id=${note.id}`)}
                className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className="h-10 w-10 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                    <FileText className="h-5 w-5 text-slate-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900 truncate">
                      {note.participant_name || 'Unknown Participant'}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="text-sm text-slate-500">
                        {note.support_date ? format(new Date(note.support_date), 'dd MMM yyyy') : 'No date'}
                      </span>
                      {note.support_category && (
                        <span className="text-xs text-slate-400">• {note.support_category}</span>
                      )}
                    </div>
                    {showWorker && note.worker_name && (
                      <div className="flex items-center gap-1 mt-1 text-xs text-slate-400">
                        <User className="h-3 w-3" />
                        {note.worker_name}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-3">
                  <Badge className={`${status.color} flex items-center gap-1`}>
                    <StatusIcon className="h-3 w-3" />
                    {note.status?.replace('_', ' ') || 'Draft'}
                  </Badge>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </div>
              </Link>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}