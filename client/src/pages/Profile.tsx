import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { PageHead } from '../components/Layout';
import { Alert } from '../components/ui';
import type { User } from '../types';
 
type Msg = { kind: 'error' | 'success'; text: string } | null;
 
export default function Profile() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState<Msg>(null);
  const [pwMsg, setPwMsg] = useState<Msg>(null);
 
  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await api<{ user: User }>('/users/me', { method: 'PATCH', body: { name, phone } });
      setUser(res.user);
      setMsg({ kind: 'success', text: 'Profile saved' });
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message });
    }
  };
  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api('/users/me/password', { method: 'POST', body: pw });
      setPw({ currentPassword: '', newPassword: '' });
      setPwMsg({ kind: 'success', text: 'Password changed' });
    } catch (err) {
      setPwMsg({ kind: 'error', text: (err as Error).message });
    }
  };
 
  return (
    <>
      <PageHead title="Profile" subtitle={`${user?.email} · ${user?.role}`} />
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <form className="card stack" onSubmit={saveProfile}>
          <h3 style={{ fontSize: 15 }}>Your details</h3>
          <label className="field">
            <span>Name</span>
            <input className="input" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            <span>Phone</span>
            <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <button className="btn btn-primary" style={{ justifySelf: 'start' }}>
            Save
          </button>
        </form>
        <form className="card stack" onSubmit={changePassword}>
          <h3 style={{ fontSize: 15 }}>Change password</h3>
          <label className="field">
            <span>Current password</span>
            <input className="input" type="password" required autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          </label>
          <label className="field">
            <span>New password</span>
            <input className="input" type="password" required minLength={8} autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
          </label>
          {pwMsg && <Alert kind={pwMsg.kind}>{pwMsg.text}</Alert>}
          <button className="btn btn-ghost" style={{ justifySelf: 'start' }}>
            Update password
          </button>
        </form>
      </div>
    </>
  );
}