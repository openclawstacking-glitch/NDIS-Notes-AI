import React from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Shield, AlertTriangle, Lock } from 'lucide-react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createPageUrl } from '@/utils';
import { useNavigate } from 'react-router-dom';

/**
 * ROLE GUARD COMPONENT
 * 
 * CRITICAL SECURITY: This component enforces role-based access control.
 * Unauthorized access attempts are logged to the audit trail.
 * 
 * Usage:
 * <RoleGuard allowedRoles={['admin', 'coordinator']}>
 *   <AdminContent />
 * </RoleGuard>
 */

// Role hierarchy for permission checking
const ROLE_HIERARCHY = {
  'provider_admin': 4,
  'admin': 3,
  'coordinator': 2,
  'team_leader': 1,
  'support_worker': 0,
  'user': 0
};

const ROLE_LABELS = {
  'provider_admin': 'Provider Admin',
  'admin': 'Administrator',
  'coordinator': 'Coordinator',
  'team_leader': 'Team Leader',
  'support_worker': 'Support Worker',
  'user': 'User'
};

export function useRoleCheck() {
  const { data: user, isLoading } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const getUserRole = () => {
    if (!user) return 'user';
    // Check both role field and user_role for flexibility
    return user.user_role || user.role || 'user';
  };

  const hasRole = (requiredRoles) => {
    if (!user) return false;
    const userRole = getUserRole();
    return requiredRoles.includes(userRole);
  };

  const hasMinimumRole = (minimumRole) => {
    if (!user) return false;
    const userRole = getUserRole();
    const userLevel = ROLE_HIERARCHY[userRole] || 0;
    const requiredLevel = ROLE_HIERARCHY[minimumRole] || 0;
    return userLevel >= requiredLevel;
  };

  const isAdmin = () => hasMinimumRole('admin');
  const isCoordinator = () => hasMinimumRole('coordinator');
  const isWorker = () => hasMinimumRole('support_worker');

  return {
    user,
    isLoading,
    getUserRole,
    hasRole,
    hasMinimumRole,
    isAdmin,
    isCoordinator,
    isWorker
  };
}

export default function RoleGuard({ 
  children, 
  allowedRoles = [], 
  minimumRole = null,
  fallback = null,
  logAccess = true 
}) {
  const navigate = useNavigate();
  const { user, isLoading, hasRole, hasMinimumRole, getUserRole } = useRoleCheck();

  // Log permission denied attempts
  const logDeniedMutation = useMutation({
    mutationFn: (details) => base44.entities.AuditLog.create({
      action: 'permission_denied',
      user_email: user?.email || 'unknown',
      user_name: user?.full_name || 'Unknown',
      user_role: getUserRole(),
      details: details,
      device_info: navigator.userAgent
    })
  });

  if (isLoading) {
    return (
      <div className="min-h-[200px] flex items-center justify-center">
        <div className="animate-pulse text-slate-400">Checking permissions...</div>
      </div>
    );
  }

  // Check access
  let hasAccess = false;
  if (allowedRoles.length > 0) {
    hasAccess = hasRole(allowedRoles);
  } else if (minimumRole) {
    hasAccess = hasMinimumRole(minimumRole);
  } else {
    hasAccess = true; // No restrictions specified
  }

  if (!hasAccess) {
    // Log the denied access attempt
    if (logAccess && user) {
      logDeniedMutation.mutate(
        `User ${user.email} (role: ${getUserRole()}) attempted to access restricted content. Required: ${allowedRoles.join(', ') || minimumRole}`
      );
    }

    if (fallback) return fallback;

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <Card className="max-w-md w-full border-red-200">
          <CardContent className="pt-6 text-center">
            <div className="h-16 w-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <Lock className="h-8 w-8 text-red-600" />
            </div>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">Access Restricted</h2>
            <p className="text-slate-500 mb-6">
              You don't have permission to access this area. 
              This action has been logged for security purposes.
            </p>
            <div className="p-3 bg-slate-50 rounded-lg mb-6">
              <p className="text-sm text-slate-600">
                <span className="font-medium">Your role:</span> {ROLE_LABELS[getUserRole()] || getUserRole()}
              </p>
              <p className="text-sm text-slate-600">
                <span className="font-medium">Required:</span> {
                  allowedRoles.length > 0 
                    ? allowedRoles.map(r => ROLE_LABELS[r] || r).join(' or ')
                    : ROLE_LABELS[minimumRole] || minimumRole
                }
              </p>
            </div>
            <Button 
              onClick={() => navigate(createPageUrl('Dashboard'))}
              className="bg-teal-600 hover:bg-teal-700"
            >
              Return to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return children;
}

// Higher-order component for page-level protection
export function withRoleGuard(WrappedComponent, options = {}) {
  return function ProtectedComponent(props) {
    return (
      <RoleGuard {...options}>
        <WrappedComponent {...props} />
      </RoleGuard>
    );
  };
}