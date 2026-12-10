'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, Check, KeyRound, UserRound } from 'lucide-react';
import { apiRequest, authRequest } from '../lib/api-client';
import { uploadWorkspaceFile } from '../legacy/lib/imageLibrary.ts';
import ThemeSettings from '../legacy/components/ThemeSettings';

export type WorkspaceProfileAccount = {
  name?: string | null;
  email?: string | null;
  profilePhotoUrl?: string | null;
};

type Props = {
  account: WorkspaceProfileAccount;
  roleLabel: string;
  theme: string;
  onThemeChange: (theme: string) => void;
  onAccountChange: (updates: Partial<Pick<WorkspaceProfileAccount, 'name' | 'profilePhotoUrl'>>) => void;
};

export default function WorkspaceProfileSettings({ account, roleLabel, theme, onThemeChange, onAccountChange }: Props) {
  const [name, setName] = useState(account.name || '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileNotice, setProfileNotice] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordNotice, setPasswordNotice] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);
  const initials = (account.name || 'W').trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  const photoUrl = account.profilePhotoUrl || '';

  useEffect(() => setName(account.name || ''), [account.name]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextName = name.trim();
    if (!nextName) {
      setProfileError('Enter your display name.');
      return;
    }
    setProfileBusy(true);
    setProfileError('');
    setProfileNotice('');
    try {
      const result = await apiRequest<{ account: WorkspaceProfileAccount }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ name: nextName }),
      });
      setName(result.account.name || nextName);
      onAccountChange({ name: result.account.name || nextName });
      setProfileNotice('Your profile details have been saved.');
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Could not save your profile.');
    } finally {
      setProfileBusy(false);
    }
  }

  async function saveProfilePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setPhotoBusy(true);
    setProfileError('');
    setProfileNotice('');
    try {
      const uploaded = await uploadWorkspaceFile(file);
      const result = await apiRequest<{ account: WorkspaceProfileAccount }>('/api/profile/photo', {
        method: 'PUT',
        body: JSON.stringify({ profilePhotoUrl: uploaded.url }),
      });
      onAccountChange({ profilePhotoUrl: result.account.profilePhotoUrl || '' });
      setProfileNotice('Your profile photo has been updated.');
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Could not update your profile photo.');
    } finally {
      setPhotoBusy(false);
    }
  }

  async function removeProfilePhoto() {
    setPhotoBusy(true);
    setProfileError('');
    setProfileNotice('');
    try {
      const result = await apiRequest<{ account: WorkspaceProfileAccount }>('/api/profile/photo', {
        method: 'PUT',
        body: JSON.stringify({ profilePhotoUrl: '' }),
      });
      onAccountChange({ profilePhotoUrl: '' });
      setProfileNotice('Your profile photo has been removed.');
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Could not remove your profile photo.');
    } finally {
      setPhotoBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const currentPassword = String(values.get('currentPassword') || '');
    const newPassword = String(values.get('newPassword') || '');
    const confirmPassword = String(values.get('confirmPassword') || '');
    setPasswordError('');
    setPasswordNotice('');
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    setPasswordBusy(true);
    try {
      await authRequest('/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      form.reset();
      setPasswordNotice('Your password has been updated.');
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : 'Could not update your password.');
    } finally {
      setPasswordBusy(false);
    }
  }

  return (
    <div className="workspace-profile-settings">
      <header className="workspace-profile-intro">
        <span className="workspace-profile-intro-icon"><UserRound size={20} aria-hidden="true" /></span>
        <div>
          <span className="eyebrow">ACCOUNT SETTINGS</span>
          <h2>Profile and preferences</h2>
          <p>Manage the details and security for your webloxel workspace account.</p>
        </div>
      </header>

      <section className="workspace-profile-card" aria-labelledby="workspace-profile-heading">
        <div className="workspace-profile-card-heading">
          <div><span className="eyebrow">YOUR PROFILE</span><h3 id="workspace-profile-heading">Personal details</h3></div>
          <span className="workspace-profile-role">{roleLabel}</span>
        </div>
        <div className="workspace-profile-photo-row">
          <div className="workspace-profile-avatar" role="img" aria-label={photoUrl ? 'Current profile photo' : `Profile initials ${initials}`}>
            {photoUrl ? <img src={photoUrl} alt="" /> : initials}
          </div>
          <div className="workspace-profile-photo-copy">
            <strong>Profile photo</strong>
            <span>Use a clear square image. JPEG, PNG, WebP, or GIF, up to 5 MB.</span>
            <div className="workspace-profile-photo-actions">
              <button className="workspace-profile-action" type="button" disabled={photoBusy} onClick={() => photoInputRef.current?.click()}>
                <Camera size={15} aria-hidden="true" />{photoBusy ? 'Uploading…' : photoUrl ? 'Change photo' : 'Upload photo'}
              </button>
              {photoUrl && <button className="workspace-profile-action is-secondary" type="button" disabled={photoBusy} onClick={removeProfilePhoto}>Remove photo</button>}
              <input ref={photoInputRef} className="sr-only" type="file" aria-label="Choose a profile photo" accept="image/jpeg,image/png,image/webp,image/gif" disabled={photoBusy} onChange={saveProfilePhoto} />
            </div>
          </div>
        </div>

        <form className="workspace-profile-form" onSubmit={saveProfile}>
          <label>Display name<input name="name" value={name} onChange={(event) => { setName(event.currentTarget.value); setProfileError(''); setProfileNotice(''); }} maxLength={120} autoComplete="name" required /></label>
          <label>Sign-in email<input type="email" autoComplete="email" value={account.email || ''} readOnly aria-describedby="workspace-profile-email-help" /><small id="workspace-profile-email-help">Your email is used to sign in. Contact an administrator if it needs to change.</small></label>
          <button className="button workspace-profile-save" type="submit" disabled={profileBusy || name.trim() === (account.name || '').trim()}>
            <Check size={16} aria-hidden="true" />{profileBusy ? 'Saving…' : 'Save profile'}
          </button>
        </form>
        {profileError && <p className="workspace-profile-message is-error" role="alert">{profileError}</p>}
        {profileNotice && <p className="workspace-profile-message is-success" role="status">{profileNotice}</p>}
      </section>

      <div className="workspace-profile-settings-grid">
        <section className="workspace-profile-card" aria-labelledby="workspace-security-heading">
          <div className="workspace-profile-card-heading">
            <div><span className="eyebrow">SECURITY</span><h3 id="workspace-security-heading">Change password</h3></div>
            <span className="workspace-profile-card-icon"><KeyRound size={18} aria-hidden="true" /></span>
          </div>
          <p className="workspace-profile-help">Use your current password to choose a new one with at least 8 characters.</p>
          <form className="workspace-profile-form" onSubmit={changePassword}>
            <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required /></label>
            <label>New password<input name="newPassword" type="password" autoComplete="new-password" minLength={8} required /></label>
            <label>Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required /></label>
            <button className="button workspace-profile-save" type="submit" disabled={passwordBusy}>{passwordBusy ? 'Updating…' : 'Update password'}</button>
          </form>
          {passwordError && <p className="workspace-profile-message is-error" role="alert">{passwordError}</p>}
          {passwordNotice && <p className="workspace-profile-message is-success" role="status">{passwordNotice}</p>}
        </section>

        <section className="workspace-profile-card" aria-labelledby="workspace-appearance-heading">
          <div className="workspace-profile-card-heading">
            <div><span className="eyebrow">PREFERENCES</span><h3 id="workspace-appearance-heading">Appearance</h3></div>
          </div>
          <p className="workspace-profile-help">Choose the theme for your workspace. Your preference is saved on this device.</p>
          <ThemeSettings theme={theme} onChange={onThemeChange} />
        </section>
      </div>
    </div>
  );
}
