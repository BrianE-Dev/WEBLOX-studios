'use client';

import { useRef } from 'react';
import { Bell, ChevronRight, LogOut, Settings2 } from 'lucide-react';

type WorkspaceAccount = {
  name?: string | null;
  email?: string | null;
  profilePhotoUrl?: string | null;
};

type Props = {
  account: WorkspaceAccount;
  roleLabel: string;
  onOpenProfileSettings: () => void;
  onSignOut: () => void;
};

/** Compact account menu; profile editing lives in the workspace settings page. */
export default function WorkspaceAccountMenu({ account, roleLabel, onOpenProfileSettings, onSignOut }: Props) {
  const menuRef = useRef<HTMLDetailsElement>(null);
  const initials = (account.name || 'webloxel')
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  function openProfileSettings() {
    menuRef.current?.removeAttribute('open');
    onOpenProfileSettings();
  }

  return (
    <details className="workspace-account-menu" ref={menuRef}>
      <summary aria-label={`Open account menu for ${account.name || 'workspace account'}`}>
        <span className="workspace-account-avatar">
          {account.profilePhotoUrl ? <img src={account.profilePhotoUrl} alt="" /> : initials}
        </span>
        <span className="workspace-account-label"><b>{account.name || 'Workspace account'}</b><small>{roleLabel}</small></span>
      </summary>
      <div className="workspace-account-popover">
        <div className="workspace-account-identity">
          <b>{account.name || 'Workspace account'}</b>
          <span>{roleLabel}</span>
          {account.email && <small>{account.email}</small>}
        </div>
        <button type="button" className="workspace-account-profile-link" onClick={openProfileSettings}>
          <span><Settings2 size={16} aria-hidden="true" />Profile settings</span><ChevronRight size={16} aria-hidden="true" />
        </button>
        <button type="button" className="workspace-account-signout" onClick={onSignOut}><LogOut size={15} aria-hidden="true" />Sign out</button>
      </div>
    </details>
  );
}

export function WorkspaceNotificationButton({ unreadCount = 0, onClick, label = 'Notifications' }: { unreadCount?: number; onClick: () => void; label?: string }) {
  const count = Math.max(0, Number(unreadCount) || 0);

  return (
    <button className="workspace-notifications-button" type="button" onClick={onClick} aria-label={count ? `${label}, ${count} unread` : label} title={label}>
      <Bell size={19} aria-hidden="true" />
      {count > 0 && <span className="workspace-notifications-count" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
    </button>
  );
}
