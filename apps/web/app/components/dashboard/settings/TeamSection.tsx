'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Ban, CheckCircle2, Loader2, Mail, Plus, RefreshCw, Search, Shield, Trash2, User, X } from 'lucide-react';
import { Select } from '@/components/ui/Select';

type MemberRole = 'admin' | 'staff';
type MemberStatus = 'active' | 'invited' | 'suspended';

type TeamMemberRow = {
  id: string;
  auth_user_id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  role: 'admin' | 'staff' | 'client';
  status: MemberStatus;
  is_active: boolean;
  invited_at: string | null;
  created_at: string;
};

function getMemberName(member: TeamMemberRow) {
  const full = [member.first_name, member.last_name].filter(Boolean).join(' ').trim();
  if (full) return full;
  const local = member.email?.split('@')?.[0] ?? '';
  return local || member.email;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const a = parts[0]?.[0] ?? '?';
  const b = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? '' : '';
  return `${a}${b}`.toUpperCase();
}

function statusLabel(status: MemberStatus) {
  if (status === 'invited') return 'Invited';
  if (status === 'suspended') return 'Suspended';
  return 'Active';
}

function statusClasses(status: MemberStatus) {
  if (status === 'active') return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20';
  if (status === 'invited') return 'bg-blue-500/10 text-blue-600 border-blue-500/20';
  return 'bg-red-500/10 text-red-600 border-red-500/20';
}

export default function TeamSection() {
  // Mock auth state
  const user = { id: 'mock-auth-user-id', email: 'admin@demo-salon.com' };
  const tenant = { id: 'mock-tenant-id' };
  const tenantUser = { tenant_id: 'mock-tenant-id' };
  const isAdmin = true;
  const tenantId = tenant?.id ?? tenantUser?.tenant_id ?? null;

  const [members, setMembers] = useState<TeamMemberRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteFirstName, setInviteFirstName] = useState('');
  const [inviteLastName, setInviteLastName] = useState('');
  const [inviteRole, setInviteRole] = useState<MemberRole>('staff');
  const [isInviting, setIsInviting] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);

  const roleOptions = useMemo(
    () => [
      { value: 'admin', label: 'Admin' },
      { value: 'staff', label: 'Staff' },
    ],
    []
  );

  const load = async () => {
    if (!tenantId) return;
    setIsLoading(true);
    setError(null);
    try {
      await new Promise(r => setTimeout(r, 600)); // Mock load
      setMembers([
          { id: '1', auth_user_id: 'mock-auth-user-id', email: 'admin@demo-salon.com', first_name: 'Admin', last_name: 'User', role: 'admin', status: 'active', is_active: true, invited_at: null, created_at: new Date().toISOString() },
          { id: '2', auth_user_id: 'mock-staff-id', email: 'sarah@demo-salon.com', first_name: 'Sarah', last_name: 'Johnson', role: 'staff', status: 'active', is_active: true, invited_at: null, created_at: new Date().toISOString() },
      ]);
    } catch (e: any) {
      setError(e?.message || 'Failed to load team members');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!tenantId) {
      setIsLoading(false);
      return;
    }
    void load();
  }, [tenantId]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => {
      const name = getMemberName(m).toLowerCase();
      const email = (m.email || '').toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [members, searchQuery]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      setError('Only admins can invite team members.');
      return;
    }

    setIsInviting(true);
    setError(null);
    try {
      await new Promise(r => setTimeout(r, 800)); // Mock invite
      setMembers(prev => [...prev, {
          id: Date.now().toString(),
          auth_user_id: `invited-${Date.now()}`,
          email: inviteEmail,
          first_name: inviteFirstName,
          last_name: inviteLastName,
          role: inviteRole,
          status: 'invited',
          is_active: true,
          invited_at: new Date().toISOString(),
          created_at: new Date().toISOString()
      }]);

      setIsInviteModalOpen(false);
      setInviteEmail('');
      setInviteFirstName('');
      setInviteLastName('');
      setInviteRole('staff');
    } catch (e: any) {
      setError(e?.message || 'Invite failed');
    } finally {
      setIsInviting(false);
    }
  };

  const updateRole = async (memberId: string, role: MemberRole) => {
    if (!isAdmin) {
      setError('Only admins can change roles.');
      return;
    }
    setBusyMemberId(memberId);
    setError(null);
    try {
      await new Promise(r => setTimeout(r, 500)); // Mock update
      setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, role } : m)));
    } catch (e: any) {
      setError(e?.message || 'Failed to update role');
    } finally {
      setBusyMemberId(null);
    }
  };

  const setMemberState = async (memberId: string, next: { status: MemberStatus; is_active: boolean }) => {
    if (!isAdmin) {
      setError('Only admins can manage team members.');
      return;
    }
    setBusyMemberId(memberId);
    setError(null);
    try {
      await new Promise(r => setTimeout(r, 500)); // Mock update
      setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, ...next } : m)));
    } catch (e: any) {
      setError(e?.message || 'Failed to update member');
    } finally {
      setBusyMemberId(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 bg-gradient-to-r from-blue-600 to-cyan-500 dark:from-blue-900 dark:to-cyan-900 rounded-2xl text-white shadow-lg relative overflow-hidden transition-colors duration-300">
        <div className="relative z-10">
          <h3 className="text-xl font-bold mb-1">Team Management</h3>
          <p className="text-blue-100 text-sm">Invite colleagues and manage access permissions.</p>
        </div>
        <div className="absolute right-0 top-0 bottom-0 w-64 bg-white/10 skew-x-12"></div>
        <button
          onClick={() => setIsInviteModalOpen(true)}
          disabled={!isAdmin}
          className="relative z-10 flex items-center gap-2 px-4 py-2.5 bg-white text-blue-600 dark:text-blue-900 rounded-xl text-sm font-bold shadow-lg transition-transform active:scale-95 hover:bg-blue-50 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <Plus size={18} /> Invite Member
        </button>
      </div>

      {error ? (
        <div className="px-4 py-3 rounded-xl border border-red-500/20 bg-red-500/10 text-red-600 text-sm font-medium">
          {error}
        </div>
      ) : null}

      <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search team members..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-card border border-border rounded-xl text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-all"
          />
        </div>

        <button
          onClick={() => void load()}
          className="w-full md:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-muted/40 hover:bg-muted border border-border text-sm font-bold transition-colors"
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="p-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Member</th>
                <th className="p-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Role</th>
                <th className="p-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Status</th>
                <th className="p-4 text-xs font-bold text-muted-foreground uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-muted-foreground">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 size={18} className="animate-spin" />
                      Loading team…
                    </div>
                  </td>
                </tr>
              ) : (
                filteredMembers.map((member) => {
                  const name = getMemberName(member);
                  const isSelf = !!user?.id && member.auth_user_id === user.id;
                  const isBusy = busyMemberId === member.id;
                  const isSuspended = member.status === 'suspended' || !member.is_active;

                  return (
                    <tr key={member.id} className="border-b border-border hover:bg-muted/20 transition-colors group">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-500 to-cyan-500 flex items-center justify-center text-white font-bold text-sm shadow-md overflow-hidden">
                            {initials(name)}
                          </div>
                          <div>
                            <p className="font-bold text-foreground text-sm flex items-center gap-2">
                              {name}
                              {isSelf ? (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">
                                  You
                                </span>
                              ) : null}
                            </p>
                            <p className="text-xs text-muted-foreground">{member.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <Select
                          value={member.role}
                          onChange={(val) => void updateRole(member.id, val as MemberRole)}
                          options={roleOptions}
                          triggerClassName="py-2 bg-muted/30"
                          disabled={!isAdmin || isBusy}
                        />
                      </td>
                      <td className="p-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold border ${statusClasses(member.status)}`}>
                          {statusLabel(member.status)}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end items-center gap-2">
                          <button
                            onClick={() =>
                              void setMemberState(member.id, {
                                status: isSuspended ? 'active' : 'suspended',
                                is_active: isSuspended,
                              })
                            }
                            disabled={!isAdmin || isBusy || isSelf}
                            className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                            title={isSuspended ? 'Activate' : 'Suspend'}
                          >
                            {isSuspended ? <CheckCircle2 size={16} /> : <Ban size={16} />}
                          </button>
                          <button
                            onClick={() =>
                              void setMemberState(member.id, {
                                status: 'suspended',
                                is_active: false,
                              })
                            }
                            disabled={!isAdmin || isBusy || isSelf}
                            className="p-2 rounded-lg hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                            title="Remove"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {!isLoading && filteredMembers.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No members found matching your search.</div>
          ) : null}
        </div>
      </div>

      {isInviteModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsInviteModalOpen(false);
          }}
        >
          <div className="bg-card border border-border rounded-3xl w-full max-w-md shadow-2xl animate-slide-up overflow-hidden">
            <div className="p-6 border-b border-border flex justify-between items-center bg-muted/10">
              <h3 className="font-bold text-foreground text-lg">Invite New Member</h3>
              <button
                onClick={() => setIsInviteModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleInvite} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">First Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Jane"
                      value={inviteFirstName}
                      onChange={(e) => setInviteFirstName(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-muted/30 border border-border focus:bg-background focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Last Name</label>
                  <input
                    type="text"
                    placeholder="Doe"
                    value={inviteLastName}
                    onChange={(e) => setInviteLastName(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-muted/30 border border-border focus:bg-background focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground" />
                  <input
                    type="email"
                    required
                    placeholder="jane@company.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-muted/30 border border-border focus:bg-background focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Role</label>
                <div className="relative">
                  <Shield className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground z-10" />
                  <Select
                    value={inviteRole}
                    onChange={(val) => setInviteRole(val as MemberRole)}
                    options={roleOptions}
                    triggerClassName="pl-10 py-3 bg-muted/30"
                    disabled={!isAdmin || isInviting}
                  />
                </div>
                <p className="text-[10px] text-muted-foreground mt-1 px-1">
                  {inviteRole === 'admin'
                    ? 'Full access to all settings and billing.'
                    : 'Can manage bookings and view schedule.'}
                </p>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={!isAdmin || isInviting}
                  className="w-full py-3.5 bg-primary-600 hover:bg-primary-500 text-white font-bold rounded-xl shadow-lg shadow-primary-500/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isInviting ? <Loader2 size={18} className="animate-spin" /> : <Mail size={18} />}
                  Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}