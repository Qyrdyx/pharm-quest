/* 药理闯关 · 设置与学习记录的状态：考试范围、设置、统计、错题本、掌握度、高频错误 */
import { PG, reg } from "./registry.js";
import { LS } from "./storage.js";
import { DM, DR, G, GM } from "../data/index.js";

reg({ sel: () => sel, DEFAULT_TYPES: () => DEFAULT_TYPES, savedCfg: () => savedCfg, cfg: () => cfg, stats: () => stats, wrong: () => wrong, mwrong: () => mwrong, mastery: () => mastery, reports: () => reports, dstat: () => dstat, dHit: () => dHit, HOT_MIN: () => HOT_MIN, HOT_DONE: () => HOT_DONE, save: () => save, track: () => track, trackQ: () => trackQ, masteryOf: () => masteryOf, poolGroups: () => poolGroups, poolDrugs: () => poolDrugs }, { sel: v => { sel = v; }, wrong: v => { wrong = v; }, mwrong: v => { mwrong = v; }, mastery: v => { mastery = v; }, reports: v => { reports = v; }, dstat: v => { dstat = v; } });

/* ================= 持久化状态 ================= */
export let sel = new Set(LS.get("sel", G.map(g => g.id)).filter(id => GM.has(id)));
export const DEFAULT_TYPES = { cn: 1, en: 1, group: 1, note: 1, mech: 1, feat: 1, odd: 1, pair: 1, multi: 1, tf: 1, fm: 1, dm: 1, fi: 1, di: 1, fa: 1, da: 1, ga: 1, xf: 1, xd: 1, xs: 1 };
export const savedCfg = LS.get("cfg", {});
export const cfg = Object.assign({ fx: 2, shake: 1, ach: 1, fade: 1, ecoOpts: { bg: 1, ecg: 1, anim: 1, deco: 1, holo: 1, fx: 1 }, matchRounds: 3, count: 20, timer: 0, lives: 0, music: 0.45, sfx: 0.7, track: 2, playMode: "one", playlist: [], eco: matchMedia("(pointer: coarse)").matches ? 1 : 0 }, savedCfg, { types: Object.assign({}, DEFAULT_TYPES, savedCfg.types || {}), ecoOpts: Object.assign({ bg: 1, ecg: 1, anim: 1, deco: 1, holo: 1, fx: 1 }, savedCfg.ecoOpts || {}) });
export const stats = Object.assign({ games: 0, answered: 0, correct: 0, bestCombo: 0 }, LS.get("stats", {}));
stats.best = Object.assign({ quiz: 0, sort: 0, match: 0, case: 0 }, stats.best || {});
export let wrong = LS.get("wrong", {});
export let mwrong = LS.get("mwrong", {});   // 连线错题：{ "m:12": 次数 }，前缀是连线类型 cn / m / i / a
export let mastery = LS.get("mastery", {});   // { 组id: { a: 计入的作答数, c: 其中答对, t: 最近时间, e: 熟练度, d: 练过几天, day: 最近练的日期, n: 那天已计入几题 } }
export let reports = LS.get("reports", []);
/* 每种药的累计记录：w 错 / r 对 / s 当前连对 / t 最近一次出错 */
export let dstat = LS.get("dstat", null);
if (!dstat) { dstat = {}; Object.keys(wrong).forEach(k => { if (k[0] !== "g" && DM.get(+k)) dstat[k] = { w: wrong[k], r: 0, s: 0, t: Date.now() }; }); }
export function dHit(d, ok) {
  if (!d || !d.no) return;
  const x = dstat[d.no] || (dstat[d.no] = { w: 0, r: 0, s: 0, t: 0 });
  if (ok) { x.r++; x.s++; } else { x.w++; x.s = 0; x.t = Date.now(); }
}
export const HOT_MIN = 2, HOT_DONE = 3;   // 错 2 次进榜；之后连对 3 次算攻克   // 用户标记“这题有问题”的题
export const save = () => { if (window.__restoring) return; try { cfg.trackName = PG.TRACKS[cfg.track].name; } catch (e) {} LS.set("dstat", dstat); LS.set("sel", [...sel]); LS.set("cfg", cfg); LS.set("stats", stats); LS.set("wrong", wrong); LS.set("mastery", mastery); LS.set("reports", reports); LS.set("mwrong", mwrong); };
/* ---------- 熟练度（闪卡用） ----------
 * 以前是“累计答对率”：一局里连刷十几题就能点亮，涨得太快。现在：
 * 1. 熟练度 e = 偏向最近作答的正确率：答对 +UP（离 100% 越远涨得越多），答错只扣 DOWN（比涨的少，不至于一题就打回原形）；
 * 2. 每组每天最多计入 DAY_CAP 题，一天里刷再多也不会一下子攒满（超出的答对、答错都不计）；
 * 3. 记下练过几天（d），高档闪卡要求分几天练（间隔重复）；
 * 4. 闪卡档位只升不降（b = 达到过的最高档），褪色只是提醒复习。 */
export const DAY_CAP = 20, UP = 0.15, DOWN = 0.06;
export const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
/* 旧格式（只有累计题数 / 答对数）的记录：熟练度用原来的答对率，题数、天数按“每天 DAY_CAP 题”折算；原来点亮的档位保留 */
const OLD_TIERS = [[10, 0.8], [30, 0.9], [50, 0.95]];
export function mrec(id) {
  const m = mastery[id]; if (!m) return null;
  if (m.e == null) { const a = m.a || 0, c = m.c || 0, r = (c + 1) / (a + 2);
    m.b = Math.max(m.b || 0, OLD_TIERS.filter(([A, M]) => a >= A && r >= M).length);
    m.e = r; m.d = Math.ceil(a / DAY_CAP); m.day = a ? dayKey(m.t || Date.now()) : 0; m.n = 0; }
  return m;
}
/* 记录某个药物组的一次作答 */
export function track(g, ok) {
  if (!g) return;
  if (!mastery[g.id]) mastery[g.id] = { a: 0, c: 0, t: 0, e: 0.5, d: 0, day: 0, n: 0 };
  const m = mrec(g.id), today = dayKey();
  if (m.day !== today) { m.day = today; m.n = 0; }
  m.t = Date.now();
  if (m.n >= DAY_CAP) return;   // 今天这组已经计满
  if (m.n === 0) m.d = (m.d || 0) + 1;
  m.n++; m.a++; if (ok) m.c++;
  m.e = ok ? m.e + (1 - m.e) * UP : m.e * (1 - DOWN);
}
export function trackQ(q, ok) {
  const gs = new Set();
  if (q.ref.group) gs.add(q.ref.group);
  if (q.ref.drug) gs.add(q.ref.drug.g);
  if (q.ref.odd) gs.add(q.ref.odd);
  if (q.ref.pair) { gs.add(q.ref.pair.a.g); gs.add(q.ref.pair.b.g); }
  gs.forEach(g => track(g, ok));
  if (q.ref.drug) dHit(q.ref.drug, ok);
}
/* 掌握度 = 熟练度 e（见上），未练过返回 null */
export function masteryOf(id) { const m = mrec(id); return m && m.a ? m.e : null; }
export const poolGroups = () => G.filter(g => sel.has(g.id));
export const poolDrugs = () => DR.filter(d => sel.has(d.g.id));
