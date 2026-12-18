import { useEffect, useState } from 'react';
import Papa from 'papaparse';
import { contactApi, sessionApi, type ManagedContact, type Session } from '../services/api';
import { useRole } from '../hooks/useRole';

export function Contacts() {
  const { canWrite } = useRole();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [session, setSession] = useState('');
  const [contacts, setContacts] = useState<ManagedContact[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { void sessionApi.list().then(rows => { setSessions(rows); setSession(rows[0]?.id ?? ''); }).catch(e => setError(String(e))); }, []);
  useEffect(() => { if (session) void contactApi.listManaged(session).then(setContacts).catch(e => setError(String(e))); }, [session]);
  const refresh = async () => setContacts(await contactApi.listManaged(session));
  const run = async (action: () => Promise<unknown>) => { try { setError(''); await action(); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } };
  const upload = async (file: File) => {
    const parsed = Papa.parse<Record<string, string>>(await file.text(), { header: true, skipEmptyLines: 'greedy' });
    const rows = parsed.data.flatMap(row => {
      const entries = Object.entries(row);
      const name = entries.find(([key]) => /^(name|display name)$/i.test(key.trim()))?.[1] || [row['First Name'], row['Last Name']].filter(Boolean).join(' ');
      const values = entries.filter(([key]) => /phone.*(value|number)|^(mobile phone|business phone|home phone)$/i.test(key.trim())).map(([, value]) => value);
      return values.map(value => ({ phone: (value || '').replace(/[\s().-]/g, ''), name: name || '' })).filter(row => /^\+?[1-9]\d{6,14}$/.test(row.phone));
    });
    for (let i = 0; i < rows.length; i += 1000) await contactApi.importManaged(session, rows.slice(i, i + 1000));
    if (!rows.length) throw new Error('No valid international phone numbers found in the CSV.');
  };
  const filtered = contacts.filter(c => [c.name, c.phone, ...c.tags, ...c.groups].join(' ').toLowerCase().includes(query.toLowerCase()));
  return <section style={{ padding: '1rem' }}><h1>Contacts</h1>
    <select value={session} onChange={e => setSession(e.target.value)}>{sessions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
    <input placeholder="Search name, phone, tag or group" value={query} onChange={e => setQuery(e.target.value)} />
    {canWrite && session && <><button onClick={() => void run(() => contactApi.importWhatsapp(session))}>Import WhatsApp</button>
      <label>Import Google or Outlook CSV <input type="file" accept=".csv" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void run(() => upload(f)); }} /></label></>}
    {error && <p role="alert">{error}</p>}<p>{filtered.length} contacts</p>
    {filtered.map(c => <div key={c.id} style={{ padding: '0.5rem', borderBottom: '1px solid #777' }}><strong>{c.name || c.phone}</strong> {c.phone}<div>Tags: {c.tags.join(', ')} | Groups: {c.groups.join(', ')}</div>
      {canWrite && <><button onClick={() => { const name = window.prompt('Name', c.name); if (name === null) return; const tags = window.prompt('Tags, comma separated', c.tags.join(', ')); if (tags === null) return; const groups = window.prompt('Groups, comma separated', c.groups.join(', ')); if (groups === null) return; void run(() => contactApi.updateManaged(session, c.id, { phone: c.phone, name, tags: tags.split(',').map(x => x.trim()).filter(Boolean), groups: groups.split(',').map(x => x.trim()).filter(Boolean) })); }}>Edit</button>
      <button onClick={() => { if (window.confirm(`Delete ${c.name || c.phone}?`)) void run(() => contactApi.deleteManaged(session, c.id)); }}>Delete</button></>}</div>)}
  </section>;
}
