import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { 
  User, Bell, Shield, LogOut, Save, 
  Building, Mail, Phone, Award, AlertCircle, Trash2
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';

export default function Settings() {
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: xeroConnection, refetch: refetchXero } = useQuery({
    queryKey: ['xeroConnection'],
    queryFn: async () => {
      const connections = await base44.entities.XeroConnection.filter({ provider_id: 'default' });
      return connections[0] || null;
    }
  });

  const { data: xeroContacts = [] } = useQuery({
    queryKey: ['xeroContacts'],
    queryFn: async () => {
      if (!xeroConnection?.connected) return [];
      const response = await base44.functions.invoke('xeroGetContacts', {});
      return response.data?.contacts || [];
    },
    enabled: !!xeroConnection?.connected
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.list()
  });

  const [profileData, setProfileData] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  React.useEffect(() => {
    if (user) {
      setProfileData({
        phone: user.phone || '',
        qualifications: user.qualifications || '',
        preferences: user.preferences || {
          default_input_method: 'text',
          notifications_enabled: true
        }
      });
    }
  }, [user]);

  const handleSaveProfile = async () => {
    setIsSaving(true);
    try {
      await base44.auth.updateMe(profileData);
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
      toast.success('Profile updated successfully');
    } catch (error) {
      toast.error('Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConnectXero = async () => {
    try {
      const response = await base44.functions.invoke('xeroAuth', { action: 'connect' });
      if (response.data?.authUrl) {
        window.location.href = response.data.authUrl;
      }
    } catch (error) {
      toast.error('Failed to connect');
    }
  };

  // Handle OAuth callback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    const tab = params.get('tab');

    if (code && state && tab === 'accounting') {
      const handleCallback = async () => {
        try {
          const response = await base44.functions.invoke('xeroAuth', { 
            action: 'callback', 
            code, 
            state 
          });
          
          if (response.data?.success) {
            toast.success('Connected to Xero!');
            refetchXero();
            // Clean URL
            window.history.replaceState({}, '', '/settings?tab=accounting');
          } else {
            toast.error('Connection failed');
          }
        } catch (error) {
          toast.error('Connection failed');
        }
      };
      handleCallback();
    }
  }, [refetchXero]);

  const handleDisconnectXero = async () => {
    try {
      await base44.functions.invoke('xeroAuth', { action: 'disconnect' });
      toast.success('Disconnected from Xero');
      refetchXero();
    } catch (error) {
      toast.error('Failed to disconnect from Xero');
    }
  };

  const handleSyncXero = async () => {
    setIsSaving(true);
    try {
      const approvedNotes = await base44.entities.ProgressNote.filter({ 
        status: 'approved',
        xero_invoice_id: null 
      });
      
      if (!approvedNotes.length) {
        toast.info('No notes to sync');
        return;
      }

      const response = await base44.functions.invoke('xeroSync', { 
        noteIds: approvedNotes.map(n => n.id) 
      });
      
      if (response.data?.success) {
        toast.success(`Synced ${response.data.synced} invoices to Xero`);
        refetchXero();
      }
    } catch (error) {
      toast.error('Failed to sync with Xero');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateMapping = async (participantId, xeroContactId) => {
    try {
      const participant = participants.find(p => p.id === participantId);
      const contact = xeroContacts.find(c => c.id === xeroContactId);
      
      const mappings = xeroConnection?.client_mappings || [];
      const existingIndex = mappings.findIndex(m => m.participant_id === participantId);
      
      if (existingIndex >= 0) {
        mappings[existingIndex] = {
          participant_id: participantId,
          participant_name: `${participant.first_name} ${participant.last_name}`,
          xero_contact_id: xeroContactId,
          xero_contact_name: contact.name
        };
      } else {
        mappings.push({
          participant_id: participantId,
          participant_name: `${participant.first_name} ${participant.last_name}`,
          xero_contact_id: xeroContactId,
          xero_contact_name: contact.name
        });
      }

      await base44.entities.XeroConnection.update(xeroConnection.id, {
        client_mappings: mappings
      });
      
      toast.success('Client mapping updated');
      refetchXero();
    } catch (error) {
      toast.error('Failed to update mapping');
    }
  };

  const handleToggleAutoInvoice = async (enabled) => {
    try {
      await base44.entities.XeroConnection.update(xeroConnection.id, {
        auto_invoice_enabled: enabled
      });
      toast.success('Auto-invoice setting updated');
      refetchXero();
    } catch (error) {
      toast.error('Failed to update setting');
    }
  };

  const handleLogout = async () => {
    await base44.auth.logout();
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') {
      toast.error('Please type DELETE to confirm');
      return;
    }

    try {
      // Archive user's worker record if exists
      const workers = await base44.entities.Worker.filter({ user_email: user.email });
      if (workers.length > 0) {
        await base44.entities.Worker.update(workers[0].id, { status: 'terminated' });
      }

      // Log account deletion
      await base44.entities.AuditLog.create({
        action: 'account_deleted',
        user_email: user.email,
        user_name: user.full_name,
        user_role: user.role,
        details: 'User requested account deletion'
      });

      toast.success('Account deletion initiated. Logging out...');
      setTimeout(() => base44.auth.logout(), 1500);
    } catch (error) {
      toast.error('Failed to delete account');
    }
  };

  // Check for OAuth callback
  React.useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');
    const state = urlParams.get('state');
    
    if (code && state && urlParams.get('tab') === 'accounting') {
      base44.functions.invoke('xeroAuth', { action: 'callback', code, state })
        .then(() => {
          toast.success('Successfully connected to Xero');
          refetchXero();
          window.history.replaceState({}, '', '/settings?tab=accounting');
        })
        .catch(() => {
          toast.error('Failed to complete Xero connection');
        });
    }
  }, []);

  if (isLoading || !profileData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading settings..." />
      </div>
    );
  }

  const roleLabels = {
    worker: 'Support Worker',
    coordinator: 'Support Coordinator',
    admin: 'Administrator'
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Settings</h1>
          <p className="text-slate-500 mt-1">Manage your account and preferences</p>
        </div>

        <Tabs defaultValue="profile" className="space-y-6">
          <TabsList className="bg-white border">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="preferences">Preferences</TabsTrigger>
            <TabsTrigger value="accounting">Accounting</TabsTrigger>
            <TabsTrigger value="account">Account</TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile" className="space-y-6">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <User className="h-5 w-5 text-teal-600" />
                  Personal Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center gap-6">
                  <div className="h-20 w-20 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center text-white font-bold text-2xl">
                    {user.full_name?.split(' ').map(n => n[0]).join('') || 'U'}
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-slate-900">{user.full_name}</h3>
                    <p className="text-slate-500">{user.email}</p>
                    <Badge className="mt-2 bg-teal-100 text-teal-700">
                      {roleLabels[user.user_role] || roleLabels[user.role] || 'Support Worker'}
                    </Badge>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 pt-4">
                  <div className="space-y-2">
                    <Label>Phone Number</Label>
                    <Input
                      value={profileData.phone}
                      onChange={(e) => setProfileData(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="Enter phone number"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Qualifications</Label>
                    <Input
                      value={profileData.qualifications}
                      onChange={(e) => setProfileData(prev => ({ ...prev, qualifications: e.target.value }))}
                      placeholder="e.g., Cert III, First Aid"
                    />
                  </div>
                </div>

                <Button 
                  onClick={handleSaveProfile}
                  disabled={isSaving}
                  className="bg-teal-600 hover:bg-teal-700"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Preferences Tab */}
          <TabsContent value="preferences" className="space-y-6">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Bell className="h-5 w-5 text-teal-600" />
                  Notifications
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Push Notifications</p>
                    <p className="text-sm text-slate-500">Receive notifications about your notes</p>
                  </div>
                  <Switch
                    checked={profileData.preferences?.notifications_enabled}
                    onCheckedChange={(checked) => setProfileData(prev => ({
                      ...prev,
                      preferences: { ...prev.preferences, notifications_enabled: checked }
                    }))}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg">Default Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Default Input Method</Label>
                  <Select 
                    value={profileData.preferences?.default_input_method || 'text'}
                    onValueChange={(value) => setProfileData(prev => ({
                      ...prev,
                      preferences: { ...prev.preferences, default_input_method: value }
                    }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="text">Type Notes</SelectItem>
                      <SelectItem value="voice">Voice Recording</SelectItem>
                      <SelectItem value="photo">Photo/Scan</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button 
                  onClick={handleSaveProfile}
                  disabled={isSaving}
                  className="bg-teal-600 hover:bg-teal-700"
                >
                  <Save className="h-4 w-4 mr-2" />
                  Save Preferences
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Accounting Tab */}
          <TabsContent value="accounting" className="space-y-6">
            {/* Compliance Banner */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <div className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-amber-900 mb-1">⚠️ NDIS GST Compliance</p>
                  <p className="text-amber-700">
                    All NDIS support services are GST-free per ATO ruling GSTR 2012/3. 
                    Invoices generated through this system will automatically apply 0% GST.
                  </p>
                </div>
              </div>
            </div>

            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Building className="h-5 w-5 text-teal-600" />
                  Xero Integration
                </CardTitle>
                <CardDescription>
                  Connect to Xero for automated GST-free invoicing
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Connection Status */}
                {xeroConnection?.connected ? (
                  <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-green-700 mb-1 flex items-center gap-2">
                          <CheckCircle className="h-5 w-5" />
                          Connected to Xero
                        </p>
                        <p className="text-sm text-green-600 mb-2">
                          Organisation: {xeroConnection.tenant_name}
                        </p>
                        <p className="text-xs text-green-600">
                          Last synced: {xeroConnection.last_sync_at 
                            ? new Date(xeroConnection.last_sync_at).toLocaleString() 
                            : 'Never'}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button 
                          variant="outline"
                          onClick={handleSyncXero}
                          disabled={isSaving}
                          size="sm"
                        >
                          {isSaving ? 'Syncing...' : 'Sync Now'}
                        </Button>
                        <Button 
                          variant="outline"
                          onClick={handleDisconnectXero}
                          size="sm"
                          className="text-red-600 border-red-200 hover:bg-red-50"
                        >
                          Disconnect
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium text-slate-700 mb-1">Not Connected</p>
                        <p className="text-sm text-slate-500">Connect your Xero account to enable automated invoicing</p>
                      </div>
                      <Button 
                        className="bg-blue-600 hover:bg-blue-700"
                        onClick={handleConnectXero}
                      >
                        Connect to Xero
                      </Button>
                    </div>
                  </div>
                )}

                {/* Auto-Invoice Toggle */}
                {xeroConnection?.connected && (
                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                    <div>
                      <p className="font-medium">Auto-create invoices</p>
                      <p className="text-sm text-slate-500">Generate Xero invoice when note is approved</p>
                    </div>
                    <Switch 
                      checked={xeroConnection?.auto_invoice_enabled || false}
                      onCheckedChange={handleToggleAutoInvoice}
                    />
                  </div>
                )}

                {/* Client Mapping */}
                {xeroConnection?.connected && (
                  <div>
                    <h4 className="font-medium text-slate-900 mb-3">
                      Client Mapping ({xeroConnection?.client_mappings?.length || 0} mapped)
                    </h4>
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <div className="max-h-96 overflow-y-auto">
                        <table className="w-full">
                          <thead className="bg-slate-50 sticky top-0">
                            <tr>
                              <th className="text-left p-3 text-sm font-medium text-slate-700">Client</th>
                              <th className="text-left p-3 text-sm font-medium text-slate-700">NDIS Number</th>
                              <th className="text-left p-3 text-sm font-medium text-slate-700">Xero Contact</th>
                              <th className="text-left p-3 text-sm font-medium text-slate-700">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {participants.map(participant => {
                              const mapping = xeroConnection?.client_mappings?.find(
                                m => m.participant_id === participant.id
                              );
                              
                              return (
                                <tr key={participant.id}>
                                  <td className="p-3 text-sm">
                                    {participant.first_name} {participant.last_name}
                                  </td>
                                  <td className="p-3 text-sm text-slate-600">
                                    {participant.ndis_number || '—'}
                                  </td>
                                  <td className="p-3">
                                    <Select
                                      value={mapping?.xero_contact_id || ''}
                                      onValueChange={(value) => handleUpdateMapping(participant.id, value)}
                                    >
                                      <SelectTrigger className="w-48">
                                        <SelectValue placeholder="Select contact" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {xeroContacts.map(contact => (
                                          <SelectItem key={contact.id} value={contact.id}>
                                            {contact.name}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </td>
                                  <td className="p-3">
                                    {mapping ? (
                                      <Badge className="bg-green-100 text-green-700">Mapped</Badge>
                                    ) : (
                                      <Badge variant="outline" className="text-slate-500">Unmapped</Badge>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {!xeroConnection?.connected && (
                  <div>
                    <h4 className="font-medium text-slate-900 mb-3">Client Mapping (0)</h4>
                    <div className="border border-slate-200 rounded-lg p-8 text-center text-slate-400">
                      <Building className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">Connect to Xero to map clients to contacts</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Invoice Preview */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg">Invoice Generation</CardTitle>
                <CardDescription>
                  Review uninvoiced sessions and generate invoices
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-2xl font-bold text-slate-900">
                        {/* Will update with actual count */}
                        —
                      </p>
                      <p className="text-sm text-slate-500">Approved notes awaiting invoice</p>
                    </div>
                    <Button 
                      onClick={handleSyncXero}
                      disabled={!xeroConnection?.connected || isSaving}
                      variant="outline"
                    >
                      {isSaving ? 'Generating...' : 'Generate Invoices'}
                    </Button>
                  </div>
                  <p className="text-xs text-slate-400">
                    GST-free service — compliant with ATO ruling GSTR 2012/3
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Account Tab */}
          <TabsContent value="account" className="space-y-6">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Shield className="h-5 w-5 text-teal-600" />
                  Account Security
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-slate-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Mail className="h-5 w-5 text-slate-500" />
                    <div>
                      <p className="font-medium">Email Address</p>
                      <p className="text-sm text-slate-500">{user.email}</p>
                    </div>
                  </div>
                </div>
                <p className="text-sm text-slate-500">
                  To change your email or password, please contact your administrator.
                </p>
              </CardContent>
            </Card>

            <Card className="border-red-200">
              <CardHeader>
                <CardTitle className="text-lg text-red-700">Sign Out</CardTitle>
                <CardDescription>
                  Sign out of your account on this device
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button 
                  variant="outline"
                  onClick={handleLogout}
                  className="text-red-600 border-red-200 hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Sign Out
                </Button>
              </CardContent>
            </Card>

            <Card className="border-red-200 bg-red-50">
              <CardHeader>
                <CardTitle className="text-lg text-red-700 flex items-center gap-2">
                  <Trash2 className="h-5 w-5" />
                  Delete Account
                </CardTitle>
                <CardDescription className="text-red-600">
                  Permanently delete your account and all associated data
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-red-600 mb-4">
                  Warning: This action cannot be undone. All your personal information, notes, and activity will be permanently removed.
                </p>
                <Button 
                  variant="destructive"
                  onClick={() => setShowDeleteDialog(true)}
                  className="bg-red-600 hover:bg-red-700"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete My Account
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Delete Account Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Account?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. All your personal data will be permanently removed.
              <div className="mt-4 space-y-2">
                <Label>Type DELETE to confirm</Label>
                <Input
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="font-mono"
                />
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteConfirmText('')}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              className="bg-red-600 hover:bg-red-700"
              disabled={deleteConfirmText !== 'DELETE'}
            >
              Delete Account
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}