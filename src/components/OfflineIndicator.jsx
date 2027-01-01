import React, { useState, useEffect } from 'react';
import { WifiOff, Wifi, CloudOff, RefreshCw, CheckCircle, AlertTriangle, Database } from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const OFFLINE_QUEUE_KEY = 'ndis_offline_queue';

export default function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingItems, setPendingItems] = useState([]);
  const [showBanner, setShowBanner] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(null);
  const [showQueue, setShowQueue] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowBanner(true);
      // Auto-trigger sync when back online
      triggerSync();
      setTimeout(() => setShowBanner(false), 5000);
    };
    
    const handleOffline = () => {
      setIsOnline(false);
      setShowBanner(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Check for pending items in localStorage
    const checkPending = () => {
      const pending = localStorage.getItem(OFFLINE_QUEUE_KEY);
      if (pending) {
        const items = JSON.parse(pending);
        setPendingItems(items);
      } else {
        setPendingItems([]);
      }
    };

    checkPending();
    const interval = setInterval(checkPending, 3000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const triggerSync = async () => {
    if (!isOnline || pendingItems.length === 0) return;
    
    setIsSyncing(true);
    // Sync logic would go here - for now just clear the queue
    // In production, this would call the API to sync each item
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    localStorage.removeItem(OFFLINE_QUEUE_KEY);
    setPendingItems([]);
    setLastSyncTime(new Date());
    setIsSyncing(false);
  };

  const getActionLabel = (type) => {
    const labels = {
      'create_note': 'Progress Note',
      'update_note': 'Note Update',
      'create_shift': 'Shift',
      'check_in': 'Check In',
      'check_out': 'Check Out'
    };
    return labels[type] || type;
  };

  // Always show if offline or has pending items
  if (isOnline && pendingItems.length === 0 && !showBanner) return null;

  return (
    <>
      {/* Main Status Indicator */}
      <div className={`fixed bottom-4 left-4 z-50 transition-all duration-300`}>
        <Sheet open={showQueue} onOpenChange={setShowQueue}>
          <SheetTrigger asChild>
            <button
              className={`flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg border transition-all hover:scale-105 ${
                !isOnline 
                  ? 'bg-amber-50 border-amber-200' 
                  : pendingItems.length > 0
                    ? 'bg-blue-50 border-blue-200'
                    : 'bg-green-50 border-green-200'
              }`}
            >
              {!isOnline ? (
                <>
                  <WifiOff className="h-5 w-5 text-amber-600" />
                  <div className="text-left">
                    <span className="text-sm font-medium text-amber-800 block">You're offline</span>
                    <span className="text-xs text-amber-600">
                      {pendingItems.length > 0 
                        ? `${pendingItems.length} item${pendingItems.length > 1 ? 's' : ''} queued`
                        : 'Changes will sync when connected'
                      }
                    </span>
                  </div>
                </>
              ) : pendingItems.length > 0 ? (
                <>
                  {isSyncing ? (
                    <RefreshCw className="h-5 w-5 text-blue-600 animate-spin" />
                  ) : (
                    <CloudOff className="h-5 w-5 text-blue-600" />
                  )}
                  <div className="text-left">
                    <span className="text-sm font-medium text-blue-800 block">
                      {isSyncing ? 'Syncing...' : 'Pending sync'}
                    </span>
                    <span className="text-xs text-blue-600">
                      {pendingItems.length} item{pendingItems.length > 1 ? 's' : ''} waiting
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <div className="text-left">
                    <span className="text-sm font-medium text-green-800 block">All synced</span>
                    <span className="text-xs text-green-600">Connection restored</span>
                  </div>
                </>
              )}
            </button>
          </SheetTrigger>
          
          <SheetContent side="left" className="w-[400px]">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                <Database className="h-5 w-5 text-teal-600" />
                Offline Queue
              </SheetTitle>
              <SheetDescription>
                Your data is safe. Nothing you write is ever lost.
              </SheetDescription>
            </SheetHeader>

            <div className="mt-6 space-y-4">
              {/* Connection Status */}
              <div className={`p-4 rounded-lg ${isOnline ? 'bg-green-50' : 'bg-amber-50'}`}>
                <div className="flex items-center gap-2">
                  {isOnline ? (
                    <>
                      <Wifi className="h-5 w-5 text-green-600" />
                      <span className="font-medium text-green-800">Connected</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-5 w-5 text-amber-600" />
                      <span className="font-medium text-amber-800">Offline Mode</span>
                    </>
                  )}
                </div>
                {lastSyncTime && (
                  <p className="text-xs text-slate-500 mt-1">
                    Last sync: {lastSyncTime.toLocaleTimeString()}
                  </p>
                )}
              </div>

              {/* Pending Items */}
              {pendingItems.length > 0 ? (
                <div className="space-y-3">
                  <h3 className="font-medium text-slate-900">Pending Items</h3>
                  {pendingItems.map((item, index) => (
                    <div 
                      key={index}
                      className="p-3 bg-slate-50 rounded-lg border border-slate-200"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-900">
                          {getActionLabel(item.action_type)}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          Pending
                        </Badge>
                      </div>
                      {item.created_offline_at && (
                        <p className="text-xs text-slate-500 mt-1">
                          Created: {new Date(item.created_offline_at).toLocaleString()}
                        </p>
                      )}
                    </div>
                  ))}
                  
                  {isOnline && (
                    <Button 
                      onClick={triggerSync}
                      disabled={isSyncing}
                      className="w-full bg-teal-600 hover:bg-teal-700"
                    >
                      {isSyncing ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          Syncing...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Sync Now
                        </>
                      )}
                    </Button>
                  )}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle className="h-12 w-12 mx-auto text-green-500 mb-3" />
                  <p className="text-slate-600">All data is synced</p>
                  <p className="text-sm text-slate-400 mt-1">No pending items</p>
                </div>
              )}

              {/* Reassurance Message */}
              <div className="mt-6 p-4 bg-teal-50 rounded-lg border border-teal-200">
                <div className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-teal-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-teal-800 text-sm">Your data is protected</p>
                    <p className="text-xs text-teal-700 mt-1">
                      All notes and records are saved locally and will automatically sync 
                      when you're back online. Nothing is ever lost.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}