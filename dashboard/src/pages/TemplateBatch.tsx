import { useState } from 'react';
import { messageApi, type MessageTemplate } from '../services/api';

const placeholders = /\{\{\s*([\w.-]+)\s*\}\}|\{(\w+)\}/g;

function phoneNumber(value: string) {
  const clean = value.trim().replace(/[\s().-]/g, '');
  return /^\+?[1-9]\d{6,14}$/.test(clean) ? clean.replace(/^\+/, '') : null;
}

export function TemplateBatch({ sessionId, templates }: { sessionId: string; templates: MessageTemplate[] }) {
  const [templateId, setTemplateId] = useState('');
  const [input, setInput] = useState('');
  const [numbers, setNumbers] = useState<Record<string, boolean>>({});
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [delay, setDelay] = useState(10);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [batchId, setBatchId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const entries = Object.entries(numbers);
  const selected = entries.filter(([, checked]) => checked).map(([number]) => number);
  const template = templates.find(item => item.id === templateId);
  const source = template ? [template.header, template.body, template.footer].filter(Boolean).join('\n\n') : '';
  const keys = [...new Set(Array.from(source.matchAll(placeholders), match => match[1] ?? match[2]))];

  function add(values: string[]) {
    const parsed = values.filter(value => value.trim()).map(phoneNumber);
    setNumbers(current => ({ ...Object.fromEntries(parsed.filter(number => number !== null).map(number => [number, false])), ...current }));
    setNotice(`${parsed.filter(Boolean).length} valid phone entries found. Duplicates appear once.`);
    setError(parsed.includes(null) ? 'Some rows were skipped. Use international numbers with country codes.' : '');
    setConsent(false);
  }

  async function importFile(file: File) {
    setBusy(true);
    setError('');
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('Choose a spreadsheet smaller than 2 MB.');
      if (file.name.toLowerCase().endsWith('.xlsx')) {
        const { readSheet } = await import('read-excel-file/browser');
        const rows = await readSheet(file, 1);
        add(rows.map(row => String(row[0] ?? '')));
      } else {
        const { default: Papa } = await import('papaparse');
        const result = Papa.parse<string[]>(await file.text(), { skipEmptyLines: 'greedy' });
        if (result.errors.some(item => item.type === 'Quotes')) throw new Error('The CSV has invalid quoting.');
        add(result.data.map(row => row[0] ?? ''));
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not import contacts.');
    } finally {
      setBusy(false);
    }
  }

  const text = source.replace(placeholders, (_match, canonical, legacy) => variables[canonical ?? legacy] ?? '');
  const valid = !!template && selected.length > 0 && selected.length <= 100 && consent &&
    keys.every(key => variables[key]?.trim()) && text.length <= 4096 &&
    Number.isInteger(delay) && delay >= 1 && delay <= 60;

  async function send() {
    if (!valid || busy || !window.confirm(`Send this template to ${selected.length} selected recipients?`)) return;
    setBusy(true);
    setError('');
    try {
      const result = await messageApi.sendBulk(sessionId, selected, text, delay * 1000);
      setBatchId(result.batchId);
      setNotice(`Batch ${result.batchId} accepted. Check its status for delivery progress.`);
      setConsent(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not submit batch.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="template-batch">
      <summary>Send a template to contacts</summary>
      <fieldset disabled={busy}>
        <label>Saved template
          <select value={templateId} onChange={event => {
            setTemplateId(event.target.value);
            setVariables({});
            setConsent(false);
          }}>
            <option value="">Choose template</option>
            {templates.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        {keys.map(key => <label key={key}>{key}
          <input value={variables[key] ?? ''} onChange={event => setVariables(current => ({ ...current, [key]: event.target.value }))} />
        </label>)}
        {template && <pre>{text}</pre>}
        <label>Phone numbers with country code
          <textarea value={input} onChange={event => setInput(event.target.value)} placeholder="+491234567890" />
        </label>
        <button type="button" disabled={!input.trim()} onClick={() => {
          add(input.split(/[,;\n]+/));
          setInput('');
        }}>Add numbers</button>
        <label>Import Excel (.xlsx) or CSV. Put phone numbers in the first column and format them as text.
          <input type="file" accept=".xlsx,.csv" onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void importFile(file);
          }} />
        </label>
        {entries.length > 0 && <>
          <p>{selected.length} selected. Maximum 100 per batch.</p>
          <button type="button" onClick={() => {
            setNumbers(Object.fromEntries(entries.map(([number]) => [number, false])));
            setConsent(false);
          }}>Clear selection</button>
          <div className="template-batch-recipients">
            {entries.map(([number, checked]) => <label key={number}>
              <input type="checkbox" checked={checked} onChange={event => {
                setNumbers(current => ({ ...current, [number]: event.target.checked }));
                setConsent(false);
              }} /> +{number}
            </label>)}
          </div>
        </>}
        <label>Seconds between messages
          <input type="number" min="1" max="60" step="1" value={delay} onChange={event => setDelay(event.target.valueAsNumber || 0)} />
        </label>
        <label><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />
          I have permission to message every selected recipient.
        </label>
        <button type="button" disabled={!valid} onClick={() => void send()}>Send now</button>
        {batchId && <button type="button" onClick={async () => {
          setBusy(true);
          try {
            const result = await messageApi.getBatch(sessionId, batchId);
            setNotice(`Batch ${result.batchId}: ${result.status}`);
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not check batch status.');
          } finally {
            setBusy(false);
          }
        }}>Check batch status</button>}
      </fieldset>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
