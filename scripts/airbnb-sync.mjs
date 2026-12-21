// Lê o calendário (iCal) do Airbnb e grava airbnb.json com as datas ocupadas.
// O link vem de segredos do GitHub: AIRBNB_ICS_SUMMER (e AIRBNB_ICS_SOLARE, quando o Solare for ao ar).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const FONTES = { summer: process.env.AIRBNB_ICS_SUMMER, solare: process.env.AIRBNB_ICS_SOLARE };
const iso = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
const hoje = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

function eventos(ics) {
  const txt = ics.replace(/\r?\n[ \t]/g, '');
  return txt.split('BEGIN:VEVENT').slice(1).map((b) => {
    const s = (b.match(/DTSTART[^:\r\n]*:(\d{8})/) || [])[1];
    const e = (b.match(/DTEND[^:\r\n]*:(\d{8})/) || [])[1];
    return s && e ? [iso(s), iso(e)] : null;
  }).filter(Boolean).filter(([, e]) => e >= hoje).sort();
}

const out = { updated: new Date().toISOString(), summer: [], solare: [] };
if (existsSync('airbnb.json')) {
  try { const antigo = JSON.parse(readFileSync('airbnb.json', 'utf8')); out.summer = antigo.summer || []; out.solare = antigo.solare || []; } catch {}
}
let falhou = false;
for (const [flat, url] of Object.entries(FONTES)) {
  if (!url) continue;
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; BeachClassSync)' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const t = await r.text();
    if (!t.includes('BEGIN:VCALENDAR')) throw new Error('resposta sem calendário');
    out[flat] = eventos(t);
  } catch (e) { console.error(`Falha em ${flat}: ${e.message}`); falhou = true; }
}
// Só reescreve se as datas mudaram (evita um commit a cada rodada).
let mudou = true;
if (existsSync('airbnb.json')) {
  try { const a = JSON.parse(readFileSync('airbnb.json', 'utf8')); mudou = JSON.stringify([a.summer, a.solare]) !== JSON.stringify([out.summer, out.solare]); } catch {}
}
if (mudou) { writeFileSync('airbnb.json', JSON.stringify(out, null, 1) + '\n'); console.log('airbnb.json atualizado'); }
else console.log('Sem mudanças');
process.exit(falhou ? 1 : 0);
