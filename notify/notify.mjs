// 매일 아침 GitHub Actions 에서 실행돼요.
// Firestore 에서 정기 결제·여행·예약·내 일정·할 일·목표를 읽고, 오늘/내일 일정을 모아 등록된 기기로 푸시를 보내요.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../shared/cal.js');
require('../shared/goals.js');
const Cal = globalThis.Cal, Goals = globalThis.Goals;

const MAX = 6; // 구역당 최대 줄 수

export function buildDigest(D, today) {
  const M = D.members || ['진우', '유정'], who = t => (t.owner === '0' || t.owner === '1') && M[+t.owner] ? ` (${M[+t.owner]})` : '';
  const tmrw = Cal.addDays(today, 1), in7 = Cal.addDays(today, 7);
  const trip = id => (D.trips || []).find(t => t.id === id);
  const lines = (date, isToday) => {
    const L = [];
    for (const { bill } of Cal.billDates(D.bills || [], date, date))
      L.push(['', `💳 ${bill.name} ${Cal.money(bill.amount, bill.currency)}`]);
    for (const t of D.trips || []) if (t.start === date) L.push(['', `✈️ ${t.name} 출발`]);
    for (const b of D.books || []) {
      if (!trip(b.tripId)) continue;
      if (b.kind === 'stay') {
        if (b.date === date) L.push([b.time || '', `🏨 ${b.title} 체크인${b.time ? ' ' + b.time : ''}`]);
        if (b.endDate === date) L.push([b.endTime || '', `🏨 ${b.title} 체크아웃${b.endTime ? ' ' + b.endTime : ''}`]);
      } else if (b.date === date) L.push([b.time || '', `🎫 ${b.time ? Cal.tr(b.time, (!b.endDate || b.endDate === b.date) ? b.endTime : '') + ' ' : ''}${b.title}`]);
    }
    if (isToday) for (const i of D.items || []) if (trip(i.tripId) && i.date === date) L.push([i.time || '', `📍 ${i.time ? Cal.tr(i.time, i.endTime) + ' ' : ''}${i.title}`]);
    for (const { event: o } of Cal.ownDates(D.own || [], date, date)) {
      const bd = o.kind === 'bday', name = bd && !/생일$/.test(o.title) ? o.title + ' 생일' : o.title;
      L.push([o.time || '', `${bd ? '🎂' : '📌'} ${o.time ? Cal.tr(o.time, o.endTime) + ' ' : ''}${name}`]);
    }
    for (const t of D.todos || []) if (!t.done && t.title && t.date === date) L.push([t.time || '', `☑️ ${t.time ? t.time + ' ' : ''}${t.title}${who(t)}`]);
    return L.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(x => x[1]);
  };
  const clip = arr => arr.length > MAX ? [...arr.slice(0, MAX), `외 ${arr.length - MAX}건`] : arr;
  const heads = [];
  for (const t of D.trips || []) if (t.start === in7) heads.push(`✈️ ${t.name} 출발 7일 전이에요`);
  const od = (D.todos || []).filter(t => !t.done && t.title && t.date && t.date < today).sort((a, b) => (a.date < b.date ? -1 : 1));
  const overdue = od.length ? [`⏰ 지난 할 일 ${od.length}건`, ...od.slice(0, 3).map(t => `· ${t.title}${who(t)}`), ...(od.length > 3 ? [`· 외 ${od.length - 3}건`] : [])] : [];
  const goalParts = [];
  for (const { p, left, rest } of Goals.remaining(D.goals || [], D.goalLogs || [], today)) {
    goalParts.push(`🎯 ${Goals.PNOW[p]} 목표 ${left === 0 ? '오늘 마감' : `마감 D-${left}`} · ${rest.length}개 남음`);
    for (const { g, pr } of rest.slice(0, 3)) goalParts.push(`· ${g.icon ? g.icon + ' ' : ''}${g.title} (${Goals.fmt(pr.val)}/${Goals.fmt(pr.target)}${Goals.unitOf(g)})`);
    if (rest.length > 3) goalParts.push(`· 외 ${rest.length - 3}개`);
  }
  const td = lines(today, true), tm = lines(tmrw, false);
  if (!td.length && !tm.length && !heads.length && !overdue.length && !goalParts.length) return null;
  const parts = [...heads, ...overdue];
  if (td.length) parts.push('오늘', ...clip(td));
  if (tm.length) parts.push('내일', ...clip(tm));
  parts.push(...goalParts);
  const title = td.length || tm.length
    ? '📅 ' + [td.length ? `오늘 ${td.length}건` : '', tm.length ? `내일 ${tm.length}건` : ''].filter(Boolean).join(' · ')
    : heads.length ? '📅 곧 여행이에요' : overdue.length ? '⏰ 지난 할 일이 있어요' : '🎯 목표 마감이 다가와요';
  return { title, body: parts.join('\n'), url: td.length || tm.length || heads.length ? 'calendar/' : './' };
}

const todayIn = tz => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

async function main() {
  const { initializeApp, cert } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const { getMessaging } = await import('firebase-admin/messaging');
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT 비밀값이 비어 있어요.');
  initializeApp({ credential: cert(JSON.parse(raw)) });
  const db = getFirestore();
  const all = async c => (await db.collection(c).get()).docs.map(d => ({ id: d.id, ...d.data() }));
  const [bills, trips, books, items, own, todos, goals, goalLogs, tokens] = await Promise.all(['bills', 'trips', 'tripBookings', 'tripItems', 'calEvents', 'todos', 'goals', 'goalLogs', 'pushTokens'].map(all));
  const cfg = await db.doc('config/main').get(), members = cfg.exists && Array.isArray(cfg.data().members) ? cfg.data().members : undefined;
  const today = process.env.TODAY || todayIn(process.env.NOTIFY_TZ || 'Australia/Melbourne');
  console.log(`기준 날짜 ${today} · 등록된 기기 ${tokens.length}대`);
  let msg;
  if (process.env.TEST === '1') {
    const now = new Date(), fmt = tz => new Intl.DateTimeFormat('ko-KR', { timeZone: tz, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
    msg = { title: '🔔 테스트 알림', body: `알림이 잘 도착했어요!\n보낸 시각: 멜버른 ${fmt(process.env.NOTIFY_TZ || 'Australia/Melbourne')}\nUTC ${fmt('UTC')} · ${process.env.GITHUB_EVENT_NAME === 'schedule' ? '예약 실행' : '수동 실행'}`, url: 'calendar/' };
  }
  else msg = buildDigest({ bills, trips, books, items, own, todos, goals, goalLogs, members }, today);
  if (!msg) { console.log('보낼 일정이 없어요.'); return; }
  console.log(`보낼 내용:\n${msg.title}\n${msg.body}`);
  if (!tokens.length) { console.log('알림을 켠 기기가 없어요.'); return; }
  if (process.env.DRY_RUN === '1') { console.log('(DRY_RUN: 실제로 보내지 않았어요)'); return; }
  const list = tokens.map(t => t.token).filter(Boolean);
  let ok = 0, dead = [];
  for (let i = 0; i < list.length; i += 500) {
    const chunk = list.slice(i, i + 500);
    const res = await getMessaging().sendEachForMulticast({
      tokens: chunk,
      data: { title: msg.title, body: msg.body, url: msg.url, tag: 'daily' },
      webpush: { headers: { Urgency: 'high', TTL: '43200' } },
    });
    res.responses.forEach((r, j) => {
      if (r.success) ok++;
      else {
        console.log('실패:', r.error?.code);
        if (/registration-token-not-registered|invalid-registration-token/.test(r.error?.code || '')) dead.push(chunk[j]);
      }
    });
  }
  for (const t of tokens.filter(t => dead.includes(t.token))) await db.doc('pushTokens/' + t.id).delete();
  console.log(`전송 성공 ${ok}대${dead.length ? ` · 만료된 기기 ${dead.length}대 정리` : ''}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e); process.exit(1); });
