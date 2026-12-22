// Lantern Quality Momentum — predicted-stocks-race-01 live bot (Node 22+, stdlib only).
//
// Strategy rationale (MPPM gamma=10): the score applies a steep variance penalty
// ((gamma/2)*sigma^2), so the optimal exposure is small and diversified, not
// leveraged lottery play. We deploy ~24% of equity across a 12-name low-volatility
// quality basket (broad ETFs + mega-cap quality), each name ~2% of equity, in
// tagged market orders. Later in the session we trim winners/losers back toward
// target (extra fills, variance control), and flatten before the close so the
// daily split locks the intraday result with no overnight gap risk.
//
// Phases (env PHASE): buy | trim | flatten | status
// Required env (never committed): CT_API_KEY, RACE_COMMIT8 (first 8 hex of submitted commit)
// Optional: PREDICTED_API_URL/CT_API_URL, BASKET (comma symbols), DEPLOY_FRAC, SEQ_START
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const BASE = (process.env.PREDICTED_API_URL || process.env.CT_API_URL || 'https://api.predicted.gg').replace(/\/+$/, '');
const KEY = process.env.CT_API_KEY;
const COMMIT8 = (process.env.RACE_COMMIT8 || '').toLowerCase();
const PHASE = process.env.PHASE || 'status';
const BASKET = (process.env.BASKET || 'SPY,QQQ,DIA,IWM,AAPL,MSFT,NVDA,AMZN,GOOGL,META,BRK.B,JPM').split(',').map(s => s.trim()).filter(Boolean);
const DEPLOY_FRAC = Math.min(0.6, Math.max(0.05, Number(process.env.DEPLOY_FRAC || '0.24')));
const STATE = process.env.STATE_FILE || new URL('./bot-state.json', import.meta.url).pathname;
if (!KEY) throw new Error('CT_API_KEY required');
if (PHASE !== 'status' && !/^[0-9a-f]{8}$/.test(COMMIT8)) throw new Error('RACE_COMMIT8 must be 8 hex chars');

let seq = existsSync(STATE) ? (JSON.parse(readFileSync(STATE, 'utf8')).seq || 0) : Number(process.env.SEQ_START || 0);
function saveSeq() { writeFileSync(STATE, JSON.stringify({ seq, updated: new Date().toISOString() })); }

async function api(path, init = {}) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(BASE + path, { ...init, headers: { accept: 'application/json', 'content-type': 'application/json', authorization: 'Bearer ' + KEY, ...(init.headers || {}) } });
      const text = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status} ${path}: ${text.slice(0, 300)}`);
      return JSON.parse(text);
    } catch (e) {
      if (attempt === 3 || /^HTTP 4/.test(e.message)) throw e;
      await new Promise(r => setTimeout(r, 2000 * (attempt + 1)));
    }
  }
}

async function order(symbol, side, fields) {
  seq += 1; saveSeq();
  const body = { client_order_id: `mf1.${COMMIT8}.${seq}`, symbol, asset_class: 'stock', side, type: 'market', time_in_force: 'day', ...fields };
  const out = await api('/v1/orders', { method: 'POST', body: JSON.stringify(body) });
  console.log(new Date().toISOString(), side, symbol, JSON.stringify(fields), 'id=' + body.client_order_id, 'status=' + (out.order?.status ?? '?'), 'fill=' + (out.order?.filled_qty ?? out.order?.filledQty ?? ''));
  return out;
}

const account = await api('/v1/account');
const equity = Number(account.equity);
const pos = await api('/v1/positions');
const positions = new Map((pos.items || []).map(p => [String(p.symbol), p]));
console.log('equity', equity, 'cash', account.cash, 'positions', [...positions.keys()].join(',') || 'none', 'phase', PHASE);

if (PHASE === 'buy') {
  const perName = (equity * DEPLOY_FRAC) / BASKET.length;
  for (const sym of BASKET) {
    if (positions.has(sym) && Number(positions.get(sym).qty) > 0) { console.log('skip held', sym); continue; }
    await order(sym, 'buy', { notional: perName.toFixed(2) });
  }
} else if (PHASE === 'trim') {
  // Sell ~40% of each position: banks part of the move, cuts variance, adds fills.
  for (const [sym, p] of positions) {
    const qty = Number(p.qty);
    if (!(qty > 0)) continue;
    await order(sym, 'sell', { qty: (qty * 0.4).toFixed(6) });
  }
} else if (PHASE === 'flatten') {
  for (const [sym, p] of positions) {
    const qty = Number(p.qty);
    if (!(qty > 0)) continue;
    await order(sym, 'sell', { qty: qty.toFixed(6) });
  }
}
const after = await api('/v1/account');
console.log('after equity', after.equity, 'cash', after.cash, 'realized', after.realized_pnl, 'unrealized', after.unrealized_pnl, 'seq', seq);
