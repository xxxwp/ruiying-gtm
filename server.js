const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { Pool } = require('pg');

const PORT = Number(process.env.PORT || 8867);
const HOST = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
const ROOT = __dirname;
const DATA_VER = '2026-07-04-fullstack-v1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
};

const stages = [
  ['目标客户', 0], ['销售线索', 10], ['需求理解', 20], ['方案价值展示', 40],
  ['招投标/合同', 70], ['交付', 100], ['运营', 100], ['丢失', 0],
];
const stageProbability = Object.fromEntries(stages);
const needBantcStages = new Set(['方案价值展示', '招投标/合同', '交付', '运营']);
const entityTypes = new Set(['opportunities', 'powerMaps', 'visits', 'todos', 'activities', 'monthlyGoals', 'weeklyProgress', 'achievements', 'knowledgeEntries']);

const users = [
  { name: '刘新宁', role: 'ops', bizLines: [], title: '销售运营' },
  { name: '邢飞', role: 'bizLead', bizLines: ['金融', '新业务'], title: '金融/新业务条线负责人' },
  { name: '刘一博', role: 'bizLead', bizLines: ['运营商'], title: '运营商条线负责人' },
  { name: '沈阳', role: 'bizLead', bizLines: ['运营商'], title: '运营商条线负责人' },
  { name: '沈卫', role: 'sales', bizLines: ['金融'], title: '金融销售' },
  { name: '蒋昊', role: 'sales', bizLines: ['金融'], title: '金融销售' },
  { name: '许容华', role: 'sales', bizLines: ['运营商'], title: '运营商销售' },
  { name: '许祖卿', role: 'sales', bizLines: ['运营商'], title: '运营商销售' },
  { name: '黄金凰', role: 'sales', bizLines: ['运营商'], title: '运营商销售' },
  { name: '岳如冰', role: 'sales', bizLines: ['运营商'], title: '运营商销售' },
  { name: '赵文杰', role: 'sales', bizLines: ['新业务'], title: '新业务销售' },
  { name: '王忠明', role: 'sales', bizLines: ['其他'], title: '其他销售' },
];

function buildPgConfig() {
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
  const hasPgParts = Boolean(process.env.PGHOST && process.env.PGDATABASE && process.env.PGUSER);
  if (!hasDatabaseUrl && !hasPgParts) {
    throw new Error('缺少 PostgreSQL 连接信息：请设置 DATABASE_URL，或设置 PGHOST/PGPORT/PGDATABASE/PGUSER/PGPASSWORD。不会回退到 SQLite。');
  }

  const sslRequired = ['require', 'true', '1'].includes(String(process.env.PGSSLMODE || process.env.PGSSL || '').toLowerCase());
  const base = hasDatabaseUrl
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.PGHOST,
        port: Number(process.env.PGPORT || 5432),
        database: process.env.PGDATABASE,
        user: process.env.PGUSER,
        password: process.env.PGPASSWORD,
      };

  return sslRequired ? { ...base, ssl: { rejectUnauthorized: false } } : base;
}

let pgConfig;
try {
  pgConfig = buildPgConfig();
} catch (err) {
  console.error('PostgreSQL 配置错误：', err.message);
  process.exit(1);
}

const pool = new Pool(pgConfig);
const DB_LABEL = process.env.DATABASE_URL ? 'DATABASE_URL' : `${process.env.PGUSER}@${process.env.PGHOST}:${process.env.PGPORT || 5432}/${process.env.PGDATABASE}`;

pool.on('error', (err) => {
  console.error('PostgreSQL 连接池错误：', err.message);
});

async function query(client, sql, params = []) {
  return client ? client.query(sql, params) : pool.query(sql, params);
}

async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      name TEXT PRIMARY KEY,
      role TEXT NOT NULL,
      biz_lines JSONB NOT NULL DEFAULT '[]'::jsonb,
      title TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS entities (
      type TEXT NOT NULL,
      id TEXT NOT NULL,
      data JSONB NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY(type, id)
    );
    CREATE INDEX IF NOT EXISTS idx_entities_type ON entities(type);
  `);

  for (const [index, user] of users.entries()) {
    await upsertUser(user, index);
  }
  const currentVer = await getMeta('data_ver');
  const countResult = await pool.query('SELECT COUNT(*)::int AS c FROM entities');
  if (currentVer !== DATA_VER || countResult.rows[0].c === 0) await resetDemoData();
}

async function upsertMeta(key, value, client) {
  await query(client, 'INSERT INTO meta(key, value) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value', [key, value]);
}

async function getMeta(key, client) {
  const result = await query(client, 'SELECT value FROM meta WHERE key = $1', [key]);
  return result.rows[0]?.value || null;
}

async function upsertUser(user, sortOrder, client) {
  await query(
    client,
    `INSERT INTO users(name, role, biz_lines, title, sort_order)
     VALUES ($1, $2, $3::jsonb, $4, $5)
     ON CONFLICT(name) DO UPDATE SET
       role = EXCLUDED.role,
       biz_lines = EXCLUDED.biz_lines,
       title = EXCLUDED.title,
       sort_order = EXCLUDED.sort_order`,
    [user.name, user.role, JSON.stringify(user.bizLines), user.title, sortOrder]
  );
}

function uid(prefix) { return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`; }
function nowIso() { return new Date().toISOString(); }
function monthNow() { return new Date().toISOString().slice(0, 7); }
function parseJson(value, fallback) { try { return JSON.parse(value); } catch (_) { return fallback; } }
function normalizeJsonValue(value, fallback) {
  if (value === null || value === undefined) return fallback;
  return typeof value === 'string' ? parseJson(value, fallback) : value;
}
async function getUsers(client) {
  const result = await query(client, 'SELECT name, role, biz_lines, title FROM users ORDER BY sort_order, name', []);
  return result.rows.map((u) => ({ name: u.name, role: u.role, bizLines: normalizeJsonValue(u.biz_lines, []), title: u.title }));
}
async function getUser(name, client) { return (await getUsers(client)).find((u) => u.name === name); }
async function getActor(req, url) {
  const name = decodeURIComponent(req.headers['x-user'] || url.searchParams.get('user') || '').trim();
  return getUser(name);
}
async function allEntities(type, client) {
  const result = await query(client, 'SELECT data FROM entities WHERE type = $1 ORDER BY created_at DESC, id DESC', [type]);
  return result.rows.map((r) => normalizeJsonValue(r.data, null)).filter(Boolean);
}
async function getEntity(type, id, client) {
  const result = await query(client, 'SELECT data FROM entities WHERE type = $1 AND id = $2', [type, id]);
  return result.rows[0] ? normalizeJsonValue(result.rows[0].data, null) : null;
}
async function saveEntity(type, entity, client) {
  const at = entity.createdAt || nowIso();
  const updatedAt = entity.updatedAt || at;
  await query(
    client,
    `INSERT INTO entities(type, id, data, created_at, updated_at)
     VALUES ($1, $2, $3::jsonb, $4, $5)
     ON CONFLICT(type, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`,
    [type, entity.id, JSON.stringify(entity), at, updatedAt]
  );
  return entity;
}
async function insertEntity(type, entity, client) {
  await query(
    client,
    'INSERT INTO entities(type, id, data, created_at, updated_at) VALUES ($1, $2, $3::jsonb, $4, $5)',
    [type, entity.id, JSON.stringify(entity), entity.createdAt || nowIso(), entity.updatedAt || entity.createdAt || nowIso()]
  );
}
async function removeEntity(type, id, client) {
  const result = await query(client, 'DELETE FROM entities WHERE type = $1 AND id = $2', [type, id]);
  return result.rowCount > 0;
}

function seedOpp(id, name, customerName, industry, userType, stage, revenue, grossProfit, collection, salesPerson, closeDate, isKeyAccount, withBantc) {
  return {
    id, name, customerName, industry, userType, stage, revenue, grossProfit, collection, probability: stageProbability[stage],
    salesPerson, closeDate, isKeyAccount,
    bantcBudget: withBantc ? `${revenue}万左右，分两期` : '',
    bantcAuthority: withBantc ? '业务负责人 + 信息科技部联合决策' : '',
    bantcNeeds: withBantc ? '提升营销转化、经营分析与自动化运营能力' : '',
    bantcTimeline: withBantc ? closeDate : '',
    bantcCompetitor: withBantc ? '传统 CRM 厂商与本地集成商' : '',
    nbMeeting: withBantc, nbMeetingPass: withBantc, nbMeetingLink: '', nbMeetingNote: withBantc ? '建议继续推进，重点控制交付边界。' : '',
    stageHistory: [{ stage, at: nowIso(), by: salesPerson }], createdAt: nowIso(), updatedAt: nowIso(),
  };
}

function makeSeed() {
  const opps = [
    seedOpp('opp1', '内蒙中行智能营销平台二期', '中国银行内蒙古分行', '金融', '老客户扩盘', '方案价值展示', 980, 360, 420, '沈卫', '2026-08', true, true),
    seedOpp('opp2', '广东联通数智运营中台', '广东联通', '运营商', '老客户续约', '招投标/合同', 1450, 520, 660, '许容华', '2026-09', true, true),
    seedOpp('opp3', '山东联通AI客服质检', '山东联通', '运营商', '新客户', '需求理解', 620, 210, 180, '许祖卿', '2026-10', false, false),
    seedOpp('opp4', '新能源集团营销驾驶舱', '华北新能源集团', '新业务', '新客户', '销售线索', 410, 150, 80, '赵文杰', '2026-11', false, false),
    seedOpp('opp5', '省农商行数字员工方案', '某省农商行', '数智人', '新客户', '目标客户', 360, 120, 0, '蒋昊', '2026-12', false, false),
    seedOpp('opp6', '政企园区经营分析平台', '临港园区管委会', '政企', '新客户', '交付', 720, 260, 500, '王忠明', '2026-07', true, true),
  ];
  return {
    opportunities: opps,
    powerMaps: [
      { id: uid('pm'), oppId: 'opp1', name: '王处长', title: '个金部负责人', influence: '支持', importance: '高', note: '关注营销转化与合规', createdAt: nowIso(), updatedAt: nowIso() },
      { id: uid('pm'), oppId: 'opp2', name: '李总', title: '政企BG副总', influence: '支持', importance: '高', note: '预算拍板人', createdAt: nowIso(), updatedAt: nowIso() },
    ],
    visits: [
      { id: uid('visit'), oppId: 'opp1', date: '2026-07-02', mode: '线上会议', contact: '王处长/产品经理', purpose: '二期范围确认', content: '客户认可一期效果，要求补充场景收益测算。', plan: '下周提交价值测算和报价策略。', result: '推进到方案价值展示', source: '手动', createdBy: '沈卫', createdAt: nowIso(), updatedAt: nowIso() },
      { id: uid('visit'), oppId: 'opp2', date: '2026-07-01', mode: '线下拜访', contact: '李总', purpose: '投标前沟通', content: '确认标书关键评分点。', plan: '联合 COE 完善行业案例。', result: '招投标准备充分', source: '手动', createdBy: '许容华', createdAt: nowIso(), updatedAt: nowIso() },
    ],
    todos: [
      { id: uid('todo'), project: '内蒙中行二期', desc: '补齐价值测算材料', note: '突出新增收入与人效提升', owner: '沈卫', dueDate: '2026-07-08', status: '进行中', industry: '金融', progress: '已约 COE 评审', oppId: 'opp1', createdAt: nowIso(), updatedAt: nowIso() },
      { id: uid('todo'), project: '广东联通中台', desc: '标书评分点拆解', note: '按评分项映射能力清单', owner: '许容华', dueDate: '2026-07-06', status: '待办', industry: '运营商', progress: '', oppId: 'opp2', createdAt: nowIso(), updatedAt: nowIso() },
    ],
    activities: [
      { id: uid('act'), type: '商机', text: '广东联通数智运营中台推进到招投标/合同', user: '许容华', createdAt: nowIso(), updatedAt: nowIso() },
      { id: uid('act'), type: '拜访', text: '沈卫新增内蒙中行二期拜访记录', user: '沈卫', createdAt: nowIso(), updatedAt: nowIso() },
    ],
    monthlyGoals: [
      { id: uid('goal'), month: monthNow(), person: '沈卫', bizLine: '金融', dimensions: { oppCount: 5, revenue: 1200, gp: 420, collection: 650, visits: 8, leads: 3 }, status: '已通过', reviewer: '邢飞', reviewComment: '聚焦中行和农商行重点项目', createdAt: nowIso(), updatedAt: nowIso() },
      { id: uid('goal'), month: monthNow(), person: '许容华', bizLine: '运营商', dimensions: { oppCount: 6, revenue: 1600, gp: 560, collection: 800, visits: 10, leads: 4 }, status: '待审核', reviewer: '', reviewComment: '', createdAt: nowIso(), updatedAt: nowIso() },
    ],
    weeklyProgress: [],
    achievements: [
      { id: uid('ach'), project: '政企园区经营分析平台', oppId: 'opp6', bizLine: '政企', owner: '王忠明', signedRevenue: 720, collection: 500, date: '2026-07-01', note: '首期款已回', createdAt: nowIso(), updatedAt: nowIso() },
      { id: uid('ach'), project: '广东联通续约首批', oppId: 'opp2', bizLine: '运营商', owner: '许容华', signedRevenue: 320, collection: 160, date: '2026-06-28', note: '续约框架内首批确认', createdAt: nowIso(), updatedAt: nowIso() },
    ],
    knowledgeEntries: [
      { id: uid('know'), type: '赢单复盘', title: '政企园区项目赢单复盘', project: '政企园区经营分析平台', biz: '政企', reason: '客户高层关注经营看板，现场原型演示命中痛点。', lesson: '早期用可视化原型对齐价值，比堆功能清单更有效。', tags: '原型,高层汇报,政企', author: '王忠明', createdAt: nowIso(), updatedAt: nowIso() },
      { id: uid('know'), type: '经验分享', title: '运营商投标评分点拆解模板', project: '广东联通数智运营中台', biz: '运营商', reason: '评分项需要逐条映射案例、资质、交付保障。', lesson: '提前维护能力-案例-证据矩阵，投标期能显著提速。', tags: '投标,运营商,模板', author: '许容华', createdAt: nowIso(), updatedAt: nowIso() },
    ],
  };
}

async function resetDemoData(client) {
  const seed = makeSeed();
  const runner = async (txClient) => {
    await query(txClient, 'DELETE FROM entities');
    for (const [type, rows] of Object.entries(seed)) {
      for (const entity of rows) {
        await insertEntity(type, entity, txClient);
      }
    }
    await upsertMeta('data_ver', DATA_VER, txClient);
    await upsertMeta('seeded_at', nowIso(), txClient);
  };
  return client ? runner(client) : withTransaction(runner);
}

function canSeeOpp(actor, opp) {
  if (!actor) return false;
  if (actor.role === 'ops') return true;
  if (actor.role === 'sales') return opp.salesPerson === actor.name;
  return actor.bizLines.includes(opp.industry);
}
async function visibleOppIds(actor, client) { return new Set((await allEntities('opportunities', client)).filter((o) => canSeeOpp(actor, o)).map((o) => o.id)); }
async function filterList(type, actor, client) {
  const rows = await allEntities(type, client);
  if (!actor) return [];
  if (actor.role === 'ops') return rows;
  const oppIds = await visibleOppIds(actor, client);
  return rows.filter((item) => {
    if (type === 'opportunities') return canSeeOpp(actor, item);
    if (type === 'visits' || type === 'powerMaps') return oppIds.has(item.oppId) || item.createdBy === actor.name;
    if (type === 'todos') return item.owner === actor.name || actor.bizLines.includes(item.industry || item.bizLine || '') || oppIds.has(item.oppId);
    if (type === 'monthlyGoals') return item.person === actor.name || actor.bizLines.includes(item.bizLine || '');
    if (type === 'weeklyProgress') return oppIds.has(item.oppId);
    if (type === 'achievements') return item.owner === actor.name || actor.bizLines.includes(item.bizLine || '') || oppIds.has(item.oppId);
    if (type === 'knowledgeEntries') return item.author === actor.name || actor.bizLines.includes(item.biz || item.bizLine || '');
    if (type === 'activities') return item.user === actor.name || actor.bizLines.some((b) => String(item.text || '').includes(b));
    return false;
  });
}
async function canMutateEntity(type, actor, entity, client) {
  if (!actor) return false;
  if (actor.role === 'ops') return true;
  if (type === 'opportunities') return canSeeOpp(actor, entity);
  if (type === 'visits' || type === 'powerMaps') return entity.createdBy === actor.name || (await visibleOppIds(actor, client)).has(entity.oppId);
  if (type === 'todos') return entity.owner === actor.name || actor.bizLines.includes(entity.industry || '');
  if (type === 'monthlyGoals') return actor.role !== 'sales' && actor.bizLines.includes(entity.bizLine || '');
  if (type === 'weeklyProgress') return (await visibleOppIds(actor, client)).has(entity.oppId);
  if (type === 'achievements') return entity.owner === actor.name || actor.bizLines.includes(entity.bizLine || '');
  if (type === 'knowledgeEntries') return entity.author === actor.name || actor.bizLines.includes(entity.biz || '');
  if (type === 'activities') return entity.user === actor.name || actor.bizLines.some((b) => String(entity.text || '').includes(b));
  return false;
}

function validateOpportunity(opp) {
  if (!opp.name || !opp.customerName || !opp.stage || !opp.industry || !opp.salesPerson) {
    return '商机名称、客户、业务线、阶段、负责人不能为空';
  }
  if (!Object.prototype.hasOwnProperty.call(stageProbability, opp.stage)) return `未知销售阶段：${opp.stage}`;
  const requiredBantc = ['bantcBudget', 'bantcAuthority', 'bantcNeeds', 'bantcTimeline', 'bantcCompetitor'];
  if (needBantcStages.has(opp.stage) && requiredBantc.some((k) => !String(opp[k] || '').trim())) {
    return '进入“方案价值展示”及后续阶段前，必须补齐 BANT-C 五字段';
  }
  return '';
}
function normalizeOpportunity(input, old, actor) {
  const next = { ...(old || {}), ...input };
  next.id = old?.id || input.id || uid('opp');
  next.revenue = Number(next.revenue || 0);
  next.grossProfit = Number(next.grossProfit || 0);
  next.collection = Number(next.collection || 0);
  next.probability = stageProbability[next.stage];
  next.isKeyAccount = Boolean(next.isKeyAccount === true || next.isKeyAccount === 'true');
  next.nbMeeting = Boolean(next.nbMeeting === true || next.nbMeeting === 'true');
  next.nbMeetingPass = Boolean(next.nbMeetingPass === true || next.nbMeetingPass === 'true');
  next.createdAt = old?.createdAt || nowIso();
  next.updatedAt = nowIso();
  const history = Array.isArray(old?.stageHistory) ? [...old.stageHistory] : [];
  if (!old || old.stage !== next.stage) history.push({ stage: next.stage, at: nowIso(), by: actor?.name || next.salesPerson || '系统' });
  next.stageHistory = history;
  return next;
}
async function addActivity(type, text, actor, client) {
  await saveEntity('activities', { id: uid('act'), type, text, user: actor?.name || '系统', createdAt: nowIso(), updatedAt: nowIso() }, client);
}

async function buildState(actor, client) {
  const weeklyRows = await filterList('weeklyProgress', actor, client);
  const weeklyProgress = {};
  weeklyRows.forEach((r) => {
    weeklyProgress[r.weekKey] = weeklyProgress[r.weekKey] || {};
    weeklyProgress[r.weekKey][r.oppId] = { goal: r.goal || '', progress: r.progress || '' };
  });
  return {
    _ver: DATA_VER,
    currentUser: actor,
    opportunities: await filterList('opportunities', actor, client),
    powerMaps: await filterList('powerMaps', actor, client),
    visits: await filterList('visits', actor, client),
    todos: await filterList('todos', actor, client),
    activities: await filterList('activities', actor, client),
    monthlyGoals: await filterList('monthlyGoals', actor, client),
    weeklyProgress,
    achievements: await filterList('achievements', actor, client),
    knowledgeEntries: await filterList('knowledgeEntries', actor, client),
  };
}

function rowsFromWeeklyProgress(weeklyProgress) {
  const rows = [];
  Object.entries(weeklyProgress || {}).forEach(([weekKey, byOpp]) => {
    Object.entries(byOpp || {}).forEach(([oppId, value]) => {
      rows.push({
        id: `${weekKey}_${oppId}`,
        weekKey,
        oppId,
        goal: value?.goal || '',
        progress: value?.progress || '',
        createdAt: nowIso(),
        updatedAt: nowIso(),
      });
    });
  });
  return rows;
}

async function applyClientState(actor, body) {
  const payloadByType = {
    opportunities: Array.isArray(body.opportunities) ? body.opportunities : [],
    powerMaps: Array.isArray(body.powerMaps) ? body.powerMaps : [],
    visits: Array.isArray(body.visits) ? body.visits : [],
    todos: Array.isArray(body.todos) ? body.todos : [],
    activities: Array.isArray(body.activities) ? body.activities.slice(0, 120) : [],
    monthlyGoals: Array.isArray(body.monthlyGoals) ? body.monthlyGoals : [],
    weeklyProgress: rowsFromWeeklyProgress(body.weeklyProgress),
    achievements: Array.isArray(body.achievements) ? body.achievements : [],
    knowledgeEntries: Array.isArray(body.knowledgeEntries) ? body.knowledgeEntries : [],
  };

  await withTransaction(async (client) => {
    for (const [type, rows] of Object.entries(payloadByType)) {
      const incomingIds = new Set();
      for (const raw of rows) {
        const old = raw.id ? await getEntity(type, raw.id, client) : null;
        let entity = { ...raw, id: raw.id || uid(type.slice(0, 4)), createdAt: old?.createdAt || raw.createdAt || nowIso(), updatedAt: nowIso() };
        if (type === 'opportunities') {
          entity = normalizeOpportunity(entity, old, actor);
          const err = validateOpportunity(entity);
          if (err) throw new Error(err);
        }
        if (await canMutateEntity(type, actor, entity, client)) {
          incomingIds.add(entity.id);
          await saveEntity(type, entity, client);
        }
      }
      const existingRows = await filterList(type, actor, client);
      for (const existing of existingRows) {
        if (!incomingIds.has(existing.id) && await canMutateEntity(type, actor, existing, client)) await removeEntity(type, existing.id, client);
      }
    }
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        req.destroy();
        reject(new Error('请求体过大'));
      }
    });
    req.on('end', () => resolve(body ? parseJson(body, {}) : {}));
    req.on('error', reject);
  });
}
function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}
function sendError(res, status, message) { sendJson(res, status, { error: message }); }

async function handleApi(req, res, url) {
  const method = req.method || 'GET';
  const parts = url.pathname.split('/').filter(Boolean);
  const actor = await getActor(req, url);

  if (method === 'GET' && url.pathname === '/api/health') return sendJson(res, 200, { ok: true, status: 'OK', db: DB_LABEL, version: DATA_VER });
  if (method === 'GET' && url.pathname === '/api/users') return sendJson(res, 200, { users: await getUsers() });
  if (method === 'POST' && url.pathname === '/api/session') {
    const body = await readBody(req);
    const user = await getUser(body.user || body.name);
    if (!user) return sendError(res, 404, '用户不存在');
    return sendJson(res, 200, { user });
  }
  if (method === 'GET' && url.pathname === '/api/state') {
    if (!actor) return sendError(res, 401, '请通过 user 参数或 X-User 选择当前用户');
    return sendJson(res, 200, await buildState(actor));
  }
  if (method === 'PUT' && url.pathname === '/api/state') {
    if (!actor) return sendError(res, 401, '请通过 user 参数或 X-User 选择当前用户');
    await applyClientState(actor, await readBody(req));
    return sendJson(res, 200, await buildState(actor));
  }
  if (method === 'POST' && url.pathname === '/api/reset') {
    await resetDemoData();
    const user = actor || await getUser((await readBody(req)).user);
    return sendJson(res, 200, { ok: true, state: user ? await buildState(user) : null });
  }

  if (parts[0] !== 'api') return false;
  const type = parts[1];
  const id = parts[2];
  if (!entityTypes.has(type)) return false;
  if (!actor) return sendError(res, 401, '缺少当前用户');

  if (method === 'GET' && !id) return sendJson(res, 200, { [type]: await filterList(type, actor) });

  if (type === 'opportunities') {
    if (method === 'POST' && !id) {
      const body = await readBody(req);
      const next = normalizeOpportunity(body, null, actor);
      if (!await canMutateEntity(type, actor, next)) return sendError(res, 403, '无权创建该商机');
      const err = validateOpportunity(next); if (err) return sendError(res, 400, err);
      await saveEntity(type, next); await addActivity('商机', `新增商机：${next.name}`, actor);
      return sendJson(res, 201, { opportunity: next, state: await buildState(actor) });
    }
    if (method === 'PATCH' && id) {
      const old = await getEntity(type, id); if (!old) return sendError(res, 404, '商机不存在');
      if (!await canMutateEntity(type, actor, old)) return sendError(res, 403, '无权更新该商机');
      const next = normalizeOpportunity(await readBody(req), old, actor);
      if (!await canMutateEntity(type, actor, next)) return sendError(res, 403, '无权转移到该业务线/负责人');
      const err = validateOpportunity(next); if (err) return sendError(res, 400, err);
      await saveEntity(type, next); await addActivity('商机', `更新商机：${next.name}`, actor);
      return sendJson(res, 200, { opportunity: next, state: await buildState(actor) });
    }
    if (method === 'DELETE' && id) {
      const old = await getEntity(type, id); if (!old) return sendError(res, 404, '商机不存在');
      if (!await canMutateEntity(type, actor, old)) return sendError(res, 403, '无权删除该商机');
      await removeEntity(type, id); await addActivity('商机', `删除商机：${old.name}`, actor);
      return sendJson(res, 200, { ok: true, state: await buildState(actor) });
    }
  }

  if (type === 'visits' && method === 'POST' && !id) {
    const body = await readBody(req);
    const visit = { id: uid('visit'), ...body, source: body.source || '手动', createdBy: actor.name, createdAt: nowIso(), updatedAt: nowIso() };
    if (!await canMutateEntity(type, actor, visit)) return sendError(res, 403, '无权新增该拜访');
    if (body.nextStage && body.nextStage !== '不变') {
      const opp = await getEntity('opportunities', body.oppId);
      if (!opp || !await canMutateEntity('opportunities', actor, opp)) return sendError(res, 403, '无权推进该商机');
      const nextOpp = normalizeOpportunity({ stage: body.nextStage }, opp, actor);
      const err = validateOpportunity(nextOpp); if (err) return sendError(res, 400, err);
      await saveEntity('opportunities', nextOpp);
    }
    delete visit.nextStage;
    await saveEntity(type, visit); await addActivity('拜访', `新增拜访：${visit.contact || visit.oppId}`, actor);
    return sendJson(res, 201, { visit, state: await buildState(actor) });
  }

  if (type === 'weeklyProgress' && method === 'POST' && !id) {
    const body = await readBody(req);
    const rows = Array.isArray(body.rows) ? body.rows : [];
    for (const r of rows) {
      const item = { id: `${body.weekKey}_${r.oppId}`, weekKey: body.weekKey, oppId: r.oppId, goal: r.goal || '', progress: r.progress || '', createdAt: nowIso(), updatedAt: nowIso() };
      if (await canMutateEntity(type, actor, item)) await saveEntity(type, item);
    }
    await addActivity('目标', `保存 ${body.weekKey} 周度进展`, actor);
    return sendJson(res, 200, { ok: true, state: await buildState(actor) });
  }

  if (method === 'POST' && !id) {
    const body = await readBody(req);
    const entity = { id: body.id || uid(type.slice(0, 4)), ...body, createdAt: nowIso(), updatedAt: nowIso() };
    if (type === 'monthlyGoals') {
      entity.dimensions = entity.dimensions || { oppCount: Number(entity.oppCount || 0), revenue: Number(entity.revenue || 0), gp: Number(entity.gp || 0), collection: Number(entity.collection || 0), visits: Number(entity.visits || 0), leads: Number(entity.leads || 0) };
      entity.status = entity.status || '待审核';
      delete entity.oppCount; delete entity.revenue; delete entity.gp; delete entity.collection; delete entity.visits; delete entity.leads;
    }
    if (!await canMutateEntity(type, actor, entity)) return sendError(res, 403, '无权新增该数据');
    await saveEntity(type, entity); await addActivity('系统', `新增 ${type}`, actor);
    return sendJson(res, 201, { entity, state: await buildState(actor) });
  }
  if (method === 'PATCH' && id) {
    const old = await getEntity(type, id); if (!old) return sendError(res, 404, '数据不存在');
    if (!await canMutateEntity(type, actor, old)) return sendError(res, 403, '无权更新该数据');
    const body = await readBody(req);
    const next = { ...old, ...body, updatedAt: nowIso() };
    if (!await canMutateEntity(type, actor, next)) return sendError(res, 403, '无权转移该数据');
    await saveEntity(type, next); await addActivity('系统', `更新 ${type}`, actor);
    return sendJson(res, 200, { entity: next, state: await buildState(actor) });
  }
  if (method === 'DELETE' && id) {
    const old = await getEntity(type, id); if (!old) return sendError(res, 404, '数据不存在');
    if (!await canMutateEntity(type, actor, old)) return sendError(res, 403, '无权删除该数据');
    await removeEntity(type, id); await addActivity('系统', `删除 ${type}`, actor);
    return sendJson(res, 200, { ok: true, state: await buildState(actor) });
  }
  return sendError(res, 405, '不支持的 API 操作');
}

function safePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const normalized = path.normalize(decoded === '/' ? '/index.html' : decoded);
  const fullPath = path.join(ROOT, normalized);
  return fullPath.startsWith(ROOT) ? fullPath : path.join(ROOT, 'index.html');
}
function serveStatic(req, res) {
  const filePath = safePath(req.url || '/');
  fs.readFile(filePath, (err, content) => {
    if (err) {
      fs.readFile(path.join(ROOT, 'index.html'), (fallbackErr, fallback) => {
        if (fallbackErr) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not Found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(fallback);
      });
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || `${HOST}:${PORT}`}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      const handled = await handleApi(req, res, url);
      if (handled === false) sendError(res, 404, 'API 不存在');
      return;
    }
    serveStatic(req, res);
  } catch (err) {
    sendError(res, 500, err.message || '服务器错误');
  }
});

async function shutdown() {
  await pool.end();
}

process.on('SIGTERM', () => {
  shutdown().finally(() => process.exit(0));
});
process.on('SIGINT', () => {
  shutdown().finally(() => process.exit(0));
});

initDb()
  .then(() => {
    server.listen(PORT, HOST, () => {
      console.log(`睿赢 GTM 全栈服务已启动：http://${HOST}:${PORT}`);
      console.log(`PostgreSQL 数据库连接：${DB_LABEL}`);
    });
  })
  .catch((err) => {
    console.error('PostgreSQL 初始化失败：', err.message);
    process.exit(1);
  });
