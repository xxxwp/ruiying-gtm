(function () {
  'use strict';

  const CURRENT_USER_KEY = 'ruiying_current_user';
  const DATA_VER = '2026-07-04-fullstack-v1';
  const LOGO_SRC = './assets/logo.jpg';

  const stages = [
    ['目标客户', 0], ['销售线索', 10], ['需求理解', 20], ['方案价值展示', 40],
    ['招投标/合同', 70], ['交付', 100], ['运营', 100], ['丢失', 0],
  ];
  const needBantcStages = new Set(['方案价值展示', '招投标/合同', '交付', '运营']);
  const bizLines = ['金融', '运营商', '新业务', '数智人', '政企', '其他'];
  const stageProbability = Object.fromEntries(stages);
  let users = [];

  let store = emptyStore();
  let currentUser = null;
  let saveQueue = Promise.resolve();
  let page = 'dashboard';
  let filters = { oppStage: '', oppBiz: '', oppSearch: '', todoStatus: '', knowSearch: '', goalStatus: '', goalMonth: monthNow(), skillSearch: '', skillCategory: '' };
  let detailOppId = null;
  let detailTab = 'base';

  const app = document.getElementById('app');
  const toastRoot = document.getElementById('toast-root');

  const skillCategories = ['全部', 'Featured', 'Frontend', 'Agent Workflow', 'Cloud & DevOps', 'Code Quality', 'Collaboration', 'AI Media', 'Database', 'Productivity', 'Security'];
  const skillCatalogNames = [
    'frontend-design', 'agent-browser', 'vercel-react-best-practices', 'web-design-guidelines', 'microsoft-foundry', 'azure-compute', 'tdd', 'triage', 'handoff', 'supabase-postgres-best-practices',
    'github-actions-docs', 'lark-doc', 'lark-base', 'ai-image-generation', 'video-edit', 'code-review', 'browser-automation', 'prompt-engineering', 'project-onboarding', 'api-test-runner',
    'react-component-architect', 'nextjs-app-router', 'vue-ui-patterns', 'tailwind-design-system', 'css-layout-debugger', 'accessibility-auditor', 'responsive-web-checklist', 'storybook-docs', 'frontend-performance', 'design-token-mapper',
    'form-validation', 'mobile-web-polish', 'animation-motion-guide', 'component-test-helper', 'state-management-guide', 'vite-build-optimizer', 'web-components-lab', 'chart-design-kit', 'dashboard-ui-patterns', 'frontend-i18n',
    'agent-orchestrator', 'multi-agent-planner', 'task-decomposition', 'context-engineering', 'memory-management', 'tool-use-playbook', 'autonomous-debugger', 'research-agent', 'meeting-summary-agent', 'codebase-navigator',
    'prd-to-tasks', 'spec-review', 'async-handoff', 'daily-standup-agent', 'issue-triage-agent', 'release-note-agent', 'knowledge-base-agent', 'workflow-router', 'agent-evaluation', 'ai-pair-programmer',
    'aws-lambda', 'aws-bedrock-agents', 'azure-functions', 'azure-kubernetes-service', 'google-cloud-run', 'vercel-deployments', 'netlify-edge-functions', 'cloudflare-workers', 'docker-best-practices', 'kubernetes-debugging',
    'terraform-modules', 'pulumi-infra', 'github-actions-workflows', 'gitlab-ci-pipelines', 'observability-stack', 'prometheus-grafana', 'opentelemetry-tracing', 'incident-response', 'feature-flags', 'deployment-checklist',
    'unit-test-generator', 'integration-test-planner', 'e2e-playwright', 'jest-testing-library', 'vitest-guide', 'eslint-config', 'prettier-formatting', 'typescript-strict-mode', 'refactor-assistant', 'static-analysis',
    'dependency-upgrade', 'security-code-scan', 'code-smell-detector', 'coverage-report', 'mutation-testing', 'clean-architecture', 'api-contract-tests', 'regression-test-suite', 'bug-reproduction', 'pull-request-review',
    'lark-wiki', 'lark-sheets', 'lark-im', 'lark-calendar', 'lark-approval', 'slack-workflow', 'notion-docs', 'confluence-publisher', 'jira-ticket-helper', 'linear-issue-sync',
    'github-issues', 'gitlab-merge-requests', 'meeting-notes', 'decision-log', 'stakeholder-update', 'roadmap-planning', 'product-requirements', 'customer-feedback', 'onboarding-checklist', 'team-retrospective',
    'stable-diffusion-workflow', 'ai-video-generation', 'runway-video-studio', 'podcast-summary', 'transcript-cleaner', 'image-prompt-studio', 'brand-asset-generator', 'social-media-copy', 'short-video-script', 'thumbnail-maker',
    'voiceover-script', 'slide-deck-maker', 'marketing-campaign', 'content-calendar', 'seo-content-brief', 'product-demo-video', 'creative-brief', 'visual-storyboard', 'media-metadata', 'caption-localization',
    'postgres-query-tuning', 'mysql-schema-review', 'redis-cache-patterns', 'mongodb-data-modeling', 'elasticsearch-search', 'clickhouse-analytics', 'sqlite-local-first', 'prisma-orm-guide', 'drizzle-orm-guide', 'database-migration-plan',
    'data-quality-checks', 'etl-pipeline-helper', 'dbt-model-review', 'warehouse-metrics', 'vector-db-rag', 'pinecone-retrieval', 'qdrant-search', 'neo4j-graph-query', 'backup-restore-runbook', 'schema-diff-review',
    'calendar-planner', 'inbox-zero', 'personal-crm', 'note-taking-system', 'focus-mode', 'habit-tracker', 'weekly-review', 'okr-tracker', 'todo-prioritizer', 'travel-planner',
    'expense-organizer', 'hiring-pipeline', 'resume-reviewer', 'interview-prep', 'learning-plan', 'documentation-writer', 'spreadsheet-automation', 'report-generator', 'data-visualization', 'decision-matrix',
    'owasp-top-10', 'secret-scanner', 'threat-modeling', 'auth0-integration', 'oauth-best-practices', 'jwt-audit', 'dependency-vulnerability', 'cloud-security-baseline', 'container-security', 'supply-chain-security',
    'privacy-review', 'gdpr-checklist', 'pii-redaction', 'access-control-review', 'incident-postmortem', 'security-headers', 'csrf-protection', 'rate-limit-design', 'audit-log-review', 'secure-coding-guide'
  ];
  const skillCategoryCycle = skillCategories.slice(1);
  const skillCategoryDescriptions = {
    Featured: '官方精选 Skill，适合快速体验真实 marketplace 的下载、镜像和 CLI 安装链路。',
    Frontend: '前端工程与体验优化 Skill，覆盖组件、样式、可访问性、性能和设计系统实践。',
    'Agent Workflow': 'Agent 工作流 Skill，帮助团队拆解任务、沉淀上下文并编排多工具协作。',
    'Cloud & DevOps': '云服务与 DevOps Skill，覆盖部署、CI/CD、可观测性、基础设施和事故响应。',
    'Code Quality': '代码质量 Skill，聚焦测试、静态分析、重构、覆盖率和评审流程。',
    Collaboration: '协同办公 Skill，连接文档、IM、Issue、会议和团队决策记录。',
    'AI Media': 'AI 内容与媒体 Skill，支持图像、视频、脚本、营销内容和多语言素材生产。',
    Database: '数据库与数据工程 Skill，覆盖查询优化、建模、迁移、质量检查和向量检索。',
    Productivity: '效率工具 Skill，帮助个人和团队管理计划、任务、文档、报表和复盘。',
    Security: '安全与合规 Skill，面向权限、隐私、漏洞、供应链和安全编码检查。',
  };
  const skillSourceOwners = ['skills', 'github', 'vercel', 'microsoft', 'azure', 'supabase', 'lark', 'openai', 'anthropic', 'cloudflare', 'docker', 'kubernetes', 'notion', 'slack', 'linear', 'postgres', 'security', 'testing', 'design', 'agentic'];
  const popularSkills = skillCatalogNames.map((name, index) => {
    const category = skillCategoryCycle[Math.floor(index / 20) % skillCategoryCycle.length];
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const owner = skillSourceOwners[index % skillSourceOwners.length];
    const source = `${owner}/${slug}`;
    const heat = 99 - Math.floor(index / 10) * 3 - (index % 3);
    return {
      id: `skill-${index + 1}`,
      name,
      category,
      source,
      description: skillCategoryDescriptions[category],
      installs: 248000 - index * 1370,
      heat: Math.max(68, heat),
      tags: [category.toLowerCase().replace(/[^a-z0-9]+/g, '-'), owner, index < 20 ? 'official-pick' : 'marketplace'],
      officialUrl: `https://www.skills.sh/${encodeURIComponent(owner)}/${encodeURIComponent(slug)}`,
      mirrorUrl: `https://mirror.skills.local/${encodeURIComponent(owner)}/${encodeURIComponent(slug)}`,
      installCommand: `npx skills add ${source}@${slug}`,
    };
  });

  function uid(prefix) { return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`; }
  function nowIso() { return new Date().toISOString(); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function monthNow() { return new Date().toISOString().slice(0, 7); }
  function fmtDate(value) { return value ? String(value).slice(0, 10) : '-'; }
  function money(value) { return `${Number(value || 0).toLocaleString('zh-CN', { maximumFractionDigits: 1 })}万`; }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"]/g, (s) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[s]));
  }
  function num(value) { return Number(value || 0); }
  function roleText(role) { return ({ sales: '销售', bizLead: '业务线负责人', ops: '运营/总监' })[role] || role; }
  function userByName(name) { return users.find((u) => u.name === name); }
  function salesUsers() { return users.filter((u) => u.role === 'sales'); }
  function stageClass(stage) {
    if (stage === '丢失') return 'red';
    if (['交付', '运营'].includes(stage)) return 'green';
    if (['方案价值展示', '招投标/合同'].includes(stage)) return 'yellow';
    return '';
  }
  function filteredByPermission(list, accessor) {
    if (!currentUser) return [];
    if (currentUser.role === 'ops') return list;
    if (currentUser.role === 'sales') return list.filter((item) => accessor(item).salesPerson === currentUser.name || accessor(item).owner === currentUser.name || accessor(item).person === currentUser.name || accessor(item).author === currentUser.name);
    return list.filter((item) => currentUser.bizLines.includes(accessor(item).industry || accessor(item).bizLine || accessor(item).biz || ''));
  }
  function visibleOpps() { return filteredByPermission(store.opportunities, (x) => x); }
  function visibleVisits() {
    const oppIds = new Set(visibleOpps().map((o) => o.id));
    return store.visits.filter((v) => oppIds.has(v.oppId) || (currentUser && v.createdBy === currentUser.name));
  }
  function visibleTodos() { return filteredByPermission(store.todos, (x) => x); }
  function visibleGoals() { return filteredByPermission(store.monthlyGoals, (x) => x); }
  function visibleAchievements() { return filteredByPermission(store.achievements, (x) => x); }
  function visibleKnowledge() { return filteredByPermission(store.knowledgeEntries, (x) => x); }
  function canReviewGoal(goal) { return currentUser && (currentUser.role === 'ops' || (currentUser.role === 'bizLead' && currentUser.bizLines.includes(goal.bizLine))); }
  function canCreateGoal() { return currentUser && currentUser.role !== 'sales'; }

  function emptyStore() {
    return { _ver: DATA_VER, opportunities: [], powerMaps: [], visits: [], todos: [], activities: [], monthlyGoals: [], weeklyProgress: {}, achievements: [], knowledgeEntries: [] };
  }
  async function api(path, options = {}) {
    const headers = { 'Content-Type': 'application/json; charset=utf-8', ...(options.headers || {}) };
    let url = path;
    if (currentUser && path.startsWith('/api/') && !/[?&]user=/.test(path)) {
      url += `${path.includes('?') ? '&' : '?'}user=${encodeURIComponent(currentUser.name)}`;
    }
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `请求失败：${res.status}`);
    return data;
  }
  function normalizeState(next) {
    const source = next && next.state ? next.state : next;
    const weeklyProgress = source && source.weeklyProgress && !Array.isArray(source.weeklyProgress) ? source.weeklyProgress : {};
    return { ...emptyStore(), ...(source || {}), weeklyProgress };
  }
  async function loadUsers() {
    const data = await api('/api/users');
    users = data.users || [];
  }
  async function selectUser(name) {
    const data = await api('/api/session', { method: 'POST', body: JSON.stringify({ user: name }) });
    currentUser = data.user;
    localStorage.setItem(CURRENT_USER_KEY, currentUser.name);
    await loadState();
  }
  async function loadState() {
    if (!currentUser) { store = emptyStore(); return; }
    const next = await api(`/api/state?user=${encodeURIComponent(currentUser.name)}`);
    store = normalizeState(next);
  }
  async function initialize() {
    try {
      await loadUsers();
      const saved = localStorage.getItem(CURRENT_USER_KEY);
      if (saved && users.some((u) => u.name === saved)) await selectUser(saved);
    } catch (err) {
      toast(`初始化失败：${err.message}`, 'error');
    }
    render();
  }
  function saveStore() {
    if (!currentUser) return saveQueue;
    const snapshot = JSON.stringify(store);
    saveQueue = saveQueue.then(async () => {
      const next = await api('/api/state', { method: 'PUT', body: snapshot });
      store = normalizeState(next);
    }).catch((err) => toast(`保存失败：${err.message}`, 'error'));
    return saveQueue;
  }
  async function resetStore() {
    if (!currentUser) return;
    try {
      const data = await api('/api/reset', { method: 'POST', body: JSON.stringify({ user: currentUser.name }) });
      store = normalizeState(data.state);
      toast('已重置演示数据', 'success');
    } catch (err) {
      toast(`重置失败：${err.message}`, 'error');
    }
    render();
  }
  function logActivity(text, type = '系统') {
    store.activities.unshift({ id: uid('act'), type, text, createdAt: nowIso(), user: currentUser ? currentUser.name : '系统' });
    store.activities = store.activities.slice(0, 60);
  }

  function render() {
    if (!currentUser) { renderLogin(); return; }
    app.innerHTML = shell(renderPage());
    bindCommon();
  }
  function renderLogin() {
    app.innerHTML = `
      <main class="login">
        <section class="login-card">
          <div class="login-hero">
            <img class="logo login-logo" src="${LOGO_SRC}" alt="睿赢 Logo">
            <h1>睿赢 · 智能增长工作台</h1>
            <p>AI 驱动的商机增长中枢，帮助团队从线索、拜访到目标进展形成经营闭环。</p>
            <div class="side-note">覆盖商机管道、拜访协同、目标推进、达成复盘与知识沉淀。</div>
          </div>
          <div class="login-main">
            <h2>选择一个身份开始试玩</h2>
            <p class="muted">按角色自动呈现对应经营视角，安全聚焦当前负责范围。</p>
            <div class="user-grid">
              ${users.map((u) => `<button class="user-card" data-login="${escapeHtml(u.name)}"><strong>${escapeHtml(u.name)}</strong><br><span class="tag ${u.role === 'ops' ? 'purple' : u.role === 'bizLead' ? 'yellow' : ''}">${roleText(u.role)}</span><p class="muted">${escapeHtml(u.title)}｜${escapeHtml(u.bizLines.join('、') || '全公司')}</p></button>`).join('')}
            </div>
          </div>
        </section>
      </main>`;
    document.querySelectorAll('[data-login]').forEach((btn) => btn.addEventListener('click', async () => {
      try {
        await selectUser(btn.dataset.login);
        toast(`已切换为 ${currentUser.name}`, 'success');
        render();
      } catch (err) {
        toast(`登录失败：${err.message}`, 'error');
      }
    }));
  }
  function shell(pageHtml) {
    const navs = [
      ['dashboard', '仪表盘'], ['opportunities', '商机管理'], ['visits', '拜访记录'], ['todos', '待办'], ['goals', '目标管理'], ['achievements', '达成上传'], ['knowledge', '知识库'], ['skills', 'Skill 广场'],
    ];
    return `<div class="app-shell">
      <aside class="sidebar">
        <div class="brand"><img class="logo" src="${LOGO_SRC}" alt="睿赢 Logo"><div><div class="brand-title">睿赢</div><div class="brand-sub">AI 驱动的商机增长中枢</div></div></div>
        ${navs.map(([id, name]) => `<button class="nav-btn ${page === id ? 'active' : ''}" data-page="${id}"><span>${name}</span><span>›</span></button>`).join('')}
        <div class="side-note"><strong>当前权限</strong><br>${escapeHtml(currentUser.name)}｜${roleText(currentUser.role)}<br>${escapeHtml(currentUser.bizLines.join('、') || '全公司数据')}</div>
      </aside>
      <main class="main">
        <header class="topbar">
          <div><div class="page-title">${pageTitle()}</div><div class="page-desc">${pageDesc()}</div></div>
          <div class="top-actions">
            <select id="userSwitch" class="input" aria-label="切换用户">${users.map((u) => `<option value="${escapeHtml(u.name)}" ${u.name === currentUser.name ? 'selected' : ''}>${escapeHtml(u.name)}｜${roleText(u.role)}</option>`).join('')}</select>
            <button class="btn danger" id="resetDemo">重置演示数据</button>
            <button class="btn ghost" id="logout">退出</button>
          </div>
        </header>
        <section class="content">${pageHtml}</section>
      </main>
      <div class="modal-backdrop" id="modalRoot"></div>
      <aside class="drawer" id="drawerRoot"></aside>
    </div>`;
  }
  function pageTitle() { return ({ dashboard: '仪表盘', opportunities: '商机管理', visits: '拜访记录', todos: '待办管理', goals: '目标管理', achievements: '达成上传', knowledge: '知识库', skills: 'Skill 广场' })[page]; }
  function pageDesc() { return ({
    dashboard: '聚合关键经营指标，快速发现重点客户、风险项目和增长机会。',
    opportunities: '围绕客户、阶段、收入与关键动作管理商机推进。',
    visits: '沉淀拜访过程，并自动提炼可同步到目标进展的经营摘要。',
    todos: '把会议结论和推进动作变成可追踪的团队待办。',
    goals: '按月度目标和周度进展跟踪重点商机推进质量。',
    achievements: '沉淀签约与回款达成，支持经营复盘和业务汇报。',
    knowledge: '复用赢单经验、行业材料和项目复盘资产。',
    skills: `精选 ${popularSkills.length} 个官方风格 Skill，以产品化组件展示可下载、可复制、可扩展的 marketplace。`,
  })[page]; }
  function renderPage() {
    return ({ dashboard: renderDashboard, opportunities: renderOpportunities, visits: renderVisits, todos: renderTodos, goals: renderGoals, achievements: renderAchievements, knowledge: renderKnowledge, skills: renderSkillSquare })[page]();
  }
  function bindCommon() {
    document.querySelectorAll('[data-page]').forEach((btn) => btn.addEventListener('click', () => { page = btn.dataset.page; detailOppId = null; render(); }));
    document.getElementById('userSwitch').addEventListener('change', async (e) => {
      try {
        await selectUser(e.target.value);
        toast('角色已切换，已加载对应权限范围', 'success');
      } catch (err) {
        toast(`切换失败：${err.message}`, 'error');
      }
      render();
    });
    document.getElementById('logout').addEventListener('click', () => { currentUser = null; store = emptyStore(); localStorage.removeItem(CURRENT_USER_KEY); render(); });
    document.getElementById('resetDemo').addEventListener('click', resetStore);
    bindPageEvents();
  }

  function metrics(opps = visibleOpps()) {
    const active = opps.filter((o) => !['丢失', '交付', '运营'].includes(o.stage));
    const weighted = opps.reduce((sum, o) => sum + num(o.revenue) * num(o.probability) / 100, 0);
    const avgProb = opps.length ? Math.round(opps.reduce((sum, o) => sum + num(o.probability), 0) / opps.length) : 0;
    return { count: opps.length, active: active.length, weighted, avgProb };
  }
  function renderDashboard() {
    const opps = visibleOpps();
    const m = metrics(opps);
    const achievements = visibleAchievements();
    const totalSigned = achievements.reduce((s, a) => s + num(a.signedRevenue), 0);
    const totalCollection = achievements.reduce((s, a) => s + num(a.collection), 0);
    return `<div class="grid cards">
      ${metricCard('全部商机', m.count, '当前权限范围')}${metricCard('活跃商机', m.active, '未丢失/未完结')}${metricCard('加权管道', money(m.weighted), '按阶段概率折算')}${metricCard('平均概率', `${m.avgProb}%`, `签约 ${money(totalSigned)}｜回款 ${money(totalCollection)}`)}
    </div>
    <div class="grid two" style="margin-top:16px">
      <div class="grid">
        <section class="card"><div class="card-title">分业务线统计</div>${renderBizStats(opps, achievements)}</section>
        <section class="card"><div class="card-title">商机阶段分布</div>${renderStageDistribution(opps)}</section>
      </div>
      <div class="grid">
        <section class="card"><div class="card-title">力保客户 / 重点项目</div>${renderKeyOpps(opps)}</section>
        <section class="card"><div class="card-title">近期动态</div>${renderActivities()}</section>
      </div>
    </div>`;
  }
  function metricCard(label, value, hint) { return `<section class="card metric">${label}<strong>${value}</strong><span class="trend">${hint}</span></section>`; }
  function renderBizStats(opps, achievements) {
    const lines = [...new Set([...bizLines, ...opps.map((o) => o.industry)])].filter((b) => opps.some((o) => o.industry === b) || achievements.some((a) => a.bizLine === b));
    return `<div class="grid cards">${lines.map((b) => {
      const bo = opps.filter((o) => o.industry === b); const ba = achievements.filter((a) => a.bizLine === b);
      const target = b === '金融' ? 2200 : b === '运营商' ? 2600 : b === '新业务' ? 1200 : 800;
      const signed = ba.reduce((s, a) => s + num(a.signedRevenue), 0); const rate = Math.min(100, Math.round(signed / target * 100));
      return `<div class="card" style="box-shadow:none"><div class="card-title"><span>${b}</span><span class="tag ${rate >= 80 ? 'green' : rate >= 50 ? 'yellow' : 'red'}">${rate}%</span></div><div class="muted">签约 ${money(signed)} / 目标 ${money(target)}</div><div class="progress"><span style="width:${rate}%"></span></div><p class="muted">商机 ${bo.length} 个｜加权 ${money(metrics(bo).weighted)}</p></div>`;
    }).join('')}</div>`;
  }
  function renderStageDistribution(opps) {
    const max = Math.max(1, ...stages.map(([s]) => opps.filter((o) => o.stage === s).length));
    return `<div class="stage-bar">${stages.map(([s]) => {
      const list = opps.filter((o) => o.stage === s); const amount = list.reduce((sum, o) => sum + num(o.revenue), 0);
      return `<div class="stage-row"><span>${s}</span><div class="progress"><span style="width:${list.length / max * 100}%"></span></div><span>${list.length}个｜${money(amount)}</span></div>`;
    }).join('')}</div>`;
  }
  function renderKeyOpps(opps) {
    const list = opps.filter((o) => o.isKeyAccount);
    if (!list.length) return '<div class="empty">暂无力保客户</div>';
    return list.map((o) => `<div class="activity-item"><strong>⭐ ${escapeHtml(o.name)}</strong><span>${escapeHtml(o.customerName)}｜${escapeHtml(o.salesPerson)}｜<span class="tag ${stageClass(o.stage)}">${o.stage}</span></span><span class="muted">收入 ${money(o.revenue)}，预计 ${escapeHtml(o.closeDate)}</span></div>`).join('');
  }
  function renderActivities() {
    const visibleNames = new Set(visibleOpps().flatMap((o) => [o.name, o.salesPerson]));
    const acts = currentUser.role === 'ops' ? store.activities : store.activities.filter((a) => visibleNames.has(a.user) || a.user === currentUser.name || currentUser.bizLines.some((b) => a.text.includes(b)));
    return `<div class="activity">${acts.slice(0, 20).map((a) => `<div class="activity-item"><strong>${escapeHtml(a.type)}｜${escapeHtml(a.text)}</strong><span class="activity-time">${fmtDate(a.createdAt)} · ${escapeHtml(a.user)}</span></div>`).join('') || '<div class="empty">暂无动态</div>'}</div>`;
  }

  function renderOpportunities() {
    const rows = visibleOpps().filter((o) => (!filters.oppStage || o.stage === filters.oppStage) && (!filters.oppBiz || o.industry === filters.oppBiz) && (!filters.oppSearch || `${o.name}${o.customerName}${o.salesPerson}`.includes(filters.oppSearch)));
    return `<section class="card"><div class="card-title"><span>商机列表</span><button class="btn primary" id="newOpp">新建商机</button></div>
      <div class="filters"><input class="input" id="oppSearch" placeholder="搜索商机/客户/负责人" value="${escapeHtml(filters.oppSearch)}"><select class="input" id="oppStage"><option value="">全部阶段</option>${stages.map(([s]) => `<option ${filters.oppStage === s ? 'selected' : ''}>${s}</option>`).join('')}</select><select class="input" id="oppBiz"><option value="">全部业务线</option>${bizLines.map((b) => `<option ${filters.oppBiz === b ? 'selected' : ''}>${b}</option>`).join('')}</select></div>
      <div class="table-wrap"><table><thead><tr><th>商机名称</th><th>客户</th><th>业务线</th><th>负责人</th><th>阶段</th><th>阶段停留</th><th>预计签约</th><th>收入/毛利</th><th>回款</th><th>概率</th><th>力保</th><th>更新</th><th>操作</th></tr></thead><tbody>${rows.map(oppRow).join('') || '<tr><td colspan="13" class="empty">暂无商机</td></tr>'}</tbody></table></div></section>`;
  }
  function oppRow(o) {
    const last = o.stageHistory[o.stageHistory.length - 1];
    const days = Math.max(0, Math.floor((Date.now() - new Date(last.at).getTime()) / 86400000));
    return `<tr><td><button class="btn small ghost" data-detail="${o.id}">${escapeHtml(o.name)}</button></td><td>${escapeHtml(o.customerName)}</td><td><span class="tag">${escapeHtml(o.industry)}</span></td><td>${escapeHtml(o.salesPerson)}</td><td><span class="tag ${stageClass(o.stage)}">${escapeHtml(o.stage)}</span></td><td>${days}天</td><td>${escapeHtml(o.closeDate)}</td><td>${money(o.revenue)} / ${money(o.grossProfit)}</td><td>${money(o.collection)}</td><td>${o.probability}%</td><td>${o.isKeyAccount ? '⭐' : '-'}</td><td>${fmtDate(o.updatedAt)}</td><td><button class="btn small" data-edit-opp="${o.id}">编辑</button> <button class="btn small danger" data-del-opp="${o.id}">删除</button></td></tr>`;
  }

  function renderVisits() {
    return `<section class="card"><div class="card-title"><span>拜访记录</span><button class="btn primary" id="newVisit">新增拜访</button></div><div class="table-wrap"><table><thead><tr><th>关联商机</th><th>时间</th><th>形式</th><th>受访人</th><th>结果</th><th>来源</th><th>创建时间</th><th>操作</th></tr></thead><tbody>${visibleVisits().map((v) => { const o = store.opportunities.find((x) => x.id === v.oppId); return `<tr><td>${escapeHtml(o ? o.name : '未关联')}</td><td>${escapeHtml(v.date)}</td><td>${escapeHtml(v.mode)}</td><td>${escapeHtml(v.contact)}</td><td>${escapeHtml(v.result)}</td><td><span class="tag ${v.source === 'AI 生成' ? 'purple' : ''}">${escapeHtml(v.source)}</span></td><td>${fmtDate(v.createdAt)}</td><td><button class="btn small danger" data-del-visit="${v.id}">删除</button></td></tr>`; }).join('') || '<tr><td colspan="8" class="empty">暂无拜访</td></tr>'}</tbody></table></div></section>`;
  }

  function renderTodos() {
    const todos = visibleTodos().filter((t) => !filters.todoStatus || t.status === filters.todoStatus);
    const cols = ['待办', '进行中', '已完成'];
    return `<div class="grid two"><section class="card"><div class="card-title"><span>周会待办闭环</span><button class="btn primary" id="newTodo">新增待办</button></div><div class="filters"><select class="input" id="todoStatus"><option value="">全部状态</option>${cols.map((s) => `<option ${filters.todoStatus === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div><div class="kanban">${cols.map((c) => `<div><h3>${c}</h3>${todos.filter((t) => t.status === c).map(todoCard).join('') || '<div class="empty">暂无</div>'}</div>`).join('')}</div></section><section class="card"><div class="card-title">会议文本解析生成待办</div><div class="field"><label>会议记录</label><textarea id="meetingText" placeholder="示例：沈卫下周三前补齐内蒙中行价值测算；许容华负责广东联通标书评分点拆解。"></textarea></div><button class="btn primary" id="parseTodos" style="margin-top:12px">解析并生成待办</button><p class="muted">简单规则：按分号/换行切句，识别成员姓名、日期词和动作描述。</p></section></div>`;
  }
  function todoCard(t) { return `<div class="todo-card"><strong class="${t.status === '已完成' ? 'status-done' : ''}">${escapeHtml(t.desc)}</strong><p class="muted">${escapeHtml(t.project)}｜${escapeHtml(t.owner)}｜${escapeHtml(t.dueDate)}</p><p>${escapeHtml(t.note || t.progress || '')}</p><button class="btn small" data-toggle-todo="${t.id}">${t.status === '已完成' ? '重开' : '完成'}</button> <button class="btn small danger" data-del-todo="${t.id}">删除</button></div>`; }

  function renderGoals() {
    const rows = visibleGoals().filter((g) => (!filters.goalStatus || g.status === filters.goalStatus) && (!filters.goalMonth || g.month === filters.goalMonth));
    const week = getWeekIndex();
    return `<div class="grid"><section class="card"><div class="card-title"><span>月度目标审批</span>${canCreateGoal() ? '<button class="btn primary" id="newGoal">制定月度目标</button>' : ''}</div><div class="filters"><input type="month" class="input" id="goalMonth" value="${escapeHtml(filters.goalMonth)}"><select class="input" id="goalStatus"><option value="">全部状态</option>${['待审核', '已通过', '需修改'].map((s) => `<option ${filters.goalStatus === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div><div class="table-wrap"><table><thead><tr><th>月份</th><th>负责人</th><th>业务线</th><th>商机/收入/毛利/回款</th><th>拜访/线索</th><th>状态</th><th>审核</th></tr></thead><tbody>${rows.map(goalRow).join('') || '<tr><td colspan="7" class="empty">暂无目标</td></tr>'}</tbody></table></div></section><section class="card"><div class="card-title"><span>周度进展录入</span><button class="btn primary" id="saveWeek">保存本周进展</button></div><div class="filters"><input type="month" class="input" id="weekMonth" value="${escapeHtml(filters.goalMonth)}"><select class="input" id="weekNo">${[1,2,3,4].map((w) => `<option value="${w}" ${week === w ? 'selected' : ''}>W${w}</option>`).join('')}</select></div>${renderWeeklyTable()}</section></div>`;
  }
  function goalRow(g) {
    return `<tr><td>${escapeHtml(g.month)}</td><td>${escapeHtml(g.person)}</td><td><span class="tag">${escapeHtml(g.bizLine)}</span></td><td>${g.dimensions.oppCount}个 / ${money(g.dimensions.revenue)} / ${money(g.dimensions.gp)} / ${money(g.dimensions.collection)}</td><td>${g.dimensions.visits}次 / ${g.dimensions.leads}条</td><td><span class="tag ${g.status === '已通过' ? 'green' : g.status === '需修改' ? 'red' : 'yellow'}">${g.status}</span><br><span class="muted">${escapeHtml(g.reviewComment || '')}</span></td><td>${canReviewGoal(g) && g.status === '待审核' ? `<button class="btn small" data-review-goal="${g.id}" data-status="已通过">通过</button> <button class="btn small danger" data-review-goal="${g.id}" data-status="需修改">驳回</button>` : '-'}</td></tr>`;
  }
  function getWeekIndex() { return Number(sessionStorage.getItem('ruiying_week_no') || '1'); }
  function weekKey() { return `${filters.goalMonth}-W${getWeekIndex()}`; }
  function weekKeyFromDate(value) {
    const dateText = value || today();
    const day = Number(String(dateText).slice(8, 10) || '1');
    const weekNo = Math.min(4, Math.max(1, Math.ceil(day / 7)));
    return `${String(dateText).slice(0, 7)}-W${weekNo}`;
  }
  function buildVisitSummary(visit, opp) {
    const customer = opp ? opp.customerName : '客户';
    const project = opp ? opp.name : '未关联项目';
    const stage = visit.nextStage && visit.nextStage !== '不变' ? `阶段推进到「${visit.nextStage}」` : (opp ? `当前处于「${opp.stage}」阶段` : '保持跟进');
    const signals = [visit.purpose && `目标：${visit.purpose}`, visit.content && `沟通：${visit.content}`, visit.result && `结果：${visit.result}`, visit.plan && `下一步：${visit.plan}`].filter(Boolean).join('；');
    return `AI 周进展总结（${fmtDate(visit.date)}）：${project}本周完成${visit.mode || '拜访'}，面向${customer}${visit.contact ? `（${visit.contact}）` : ''}${signals ? `，${signals}` : ''}；${stage}。`;
  }
  function syncVisitToWeeklyProgress(visit, opp, summaryOverride) {
    if (!opp) return null;
    const key = weekKeyFromDate(visit.date || today());
    store.weeklyProgress[key] = store.weeklyProgress[key] || {};
    const item = store.weeklyProgress[key][opp.id] || { goal: '', progress: '' };
    const summary = summaryOverride || buildVisitSummary(visit, opp);
    const existing = item.progress || '';
    const marker = `AI 周进展总结（${fmtDate(visit.date)}）`;
    const merged = existing.includes(marker)
      ? existing.split('\n').map((line) => line.includes(marker) ? summary : line).join('\n')
      : [existing, summary].filter(Boolean).join('\n');
    store.weeklyProgress[key][opp.id] = { ...item, progress: merged };
    return key;
  }
  function renderWeeklyTable() {
    const wk = store.weeklyProgress[weekKey()] || {};
    const last = store.weeklyProgress[`${filters.goalMonth}-W${Math.max(1, getWeekIndex() - 1)}`] || {};
    const opps = visibleOpps().filter((o) => !['丢失', '运营'].includes(o.stage));
    return `<div class="table-wrap"><table><thead><tr><th>商机/项目</th><th>阶段</th><th>上周目标</th><th>上周进展</th><th>本周目标</th><th>本周进展</th></tr></thead><tbody>${opps.map((o) => `<tr><td>${escapeHtml(o.name)}</td><td><span class="tag ${stageClass(o.stage)}">${o.stage}</span></td><td>${escapeHtml((last[o.id] || {}).goal || '-')}</td><td>${escapeHtml((last[o.id] || {}).progress || '-')}</td><td><textarea data-week-goal="${o.id}">${escapeHtml((wk[o.id] || {}).goal || '')}</textarea></td><td><textarea data-week-progress="${o.id}">${escapeHtml((wk[o.id] || {}).progress || '')}</textarea></td></tr>`).join('') || '<tr><td colspan="6" class="empty">暂无活跃商机</td></tr>'}</tbody></table></div>`;
  }

  function renderAchievements() {
    const rows = visibleAchievements();
    return `<div class="grid cards">${metricCard('签约收入合计', money(rows.reduce((s, a) => s + num(a.signedRevenue), 0)), '经营录入统计')}${metricCard('实际回款合计', money(rows.reduce((s, a) => s + num(a.collection), 0)), '回款确认')}${metricCard('已签约项目数', rows.length, '达成项目沉淀')}${metricCard('平均回款率', `${Math.round((rows.reduce((s,a)=>s+num(a.collection),0)/(rows.reduce((s,a)=>s+num(a.signedRevenue),0)||1))*100)}%`, '回款/签约')}</div><section class="card" style="margin-top:16px"><div class="card-title"><span>达成数据列表</span><button class="btn primary" id="newAch">新增签约/回款</button></div><div class="table-wrap"><table><thead><tr><th>项目</th><th>业务线</th><th>负责人</th><th>签约收入</th><th>回款</th><th>日期</th><th>说明</th><th>操作</th></tr></thead><tbody>${rows.map((a) => `<tr><td>${escapeHtml(a.project)}</td><td><span class="tag">${escapeHtml(a.bizLine)}</span></td><td>${escapeHtml(a.owner)}</td><td>${money(a.signedRevenue)}</td><td>${money(a.collection)}</td><td>${escapeHtml(a.date)}</td><td>${escapeHtml(a.note)}</td><td><button class="btn small danger" data-del-ach="${a.id}">删除</button></td></tr>`).join('') || '<tr><td colspan="8" class="empty">暂无达成数据</td></tr>'}</tbody></table></div></section>`;
  }

  function renderKnowledge() {
    const list = visibleKnowledge().filter((k) => !filters.knowSearch || `${k.title}${k.project}${k.reason}${k.lesson}${k.tags}`.includes(filters.knowSearch));
    const counts = ['赢单复盘', '输单复盘', '经验分享', '方案文档'].map((t) => [t, list.filter((k) => k.type === t).length]);
    return `<div class="grid cards">${counts.map(([t,c]) => metricCard(t, c, '知识条目')).join('')}</div><section class="card" style="margin-top:16px"><div class="card-title"><span>知识条目</span><button class="btn primary" id="newKnow">新增知识</button></div><div class="filters"><input class="input" id="knowSearch" placeholder="搜索标题/项目/标签/经验" value="${escapeHtml(filters.knowSearch)}"></div><div class="knowledge-list">${list.map((k) => `<article class="knowledge-item"><div class="card-title"><span>${escapeHtml(k.title)}</span><span class="tag ${k.type.includes('输') ? 'red' : k.type.includes('赢') ? 'green' : 'purple'}">${escapeHtml(k.type)}</span></div><p class="muted">${escapeHtml(k.project)}｜${escapeHtml(k.biz)}｜${escapeHtml(k.author)}｜${fmtDate(k.createdAt)}</p><p><strong>关键原因：</strong>${escapeHtml(k.reason)}</p><p><strong>经验教训：</strong>${escapeHtml(k.lesson)}</p><p><span class="tag">${escapeHtml(k.tags)}</span></p><button class="btn small danger" data-del-know="${k.id}">删除</button></article>`).join('') || '<div class="empty">暂无知识条目</div>'}</div></section>`;
  }

  function renderSkillSquare() {
    const list = popularSkills.filter((s) => {
      const text = `${s.name}${s.category}${s.description}${s.tags.join('')}`;
      return (!filters.skillCategory || s.category === filters.skillCategory) && (!filters.skillSearch || text.includes(filters.skillSearch));
    });
    return `<div class="skill-hero card"><div><span class="tag purple">热门 ${popularSkills.length}</span><h2>AI Skill 能力广场</h2><p>把真实生态风格的官方 Skill 包装成可展示、可下载、可复制安装的 marketplace。</p></div><div class="skill-hero-stats"><strong>${popularSkills.length}</strong><span>精选 Skill</span><strong>${list.length}</strong><span>当前筛选</span></div></div>
      <section class="card" style="margin-top:16px"><div class="card-title"><span>热门 Skill</span><span class="muted">按热度排序，点击下载选择官方源、镜像源或 CLI 安装命令</span></div>
      <div class="skill-toolbar"><input class="input" id="skillSearch" placeholder="搜索 Skill / 场景 / 标签" value="${escapeHtml(filters.skillSearch)}"><select class="input" id="skillCategory">${skillCategories.map((c) => `<option value="${c === '全部' ? '' : escapeHtml(c)}" ${filters.skillCategory === c || (!filters.skillCategory && c === '全部') ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}</select></div>
      <div class="skill-grid">${list.map(skillCard).join('') || '<div class="empty">没有匹配的 Skill</div>'}</div></section>`;
  }
  function skillCard(skill) {
    return `<article class="skill-card"><div class="skill-card-head"><div class="skill-icon">${escapeHtml(skill.name.slice(0, 1).toUpperCase())}</div><span class="tag">${escapeHtml(skill.category)}</span></div><h3>${escapeHtml(skill.name)}</h3><p>${escapeHtml(skill.description)}</p><div class="skill-meta"><span>🔥 ${skill.heat}</span><span>${Math.round(skill.installs / 10000)}万安装</span><span>${escapeHtml(skill.source)}</span></div><div class="skill-tags">${skill.tags.map((t) => `<span>${escapeHtml(t)}</span>`).join('')}</div><button class="btn primary skill-download" data-skill-id="${skill.id}">下载</button></article>`;
  }

  function bindPageEvents() {
    if (page === 'opportunities') bindOpportunityEvents();
    if (page === 'visits') bindVisitEvents();
    if (page === 'todos') bindTodoEvents();
    if (page === 'goals') bindGoalEvents();
    if (page === 'achievements') bindAchievementEvents();
    if (page === 'knowledge') bindKnowledgeEvents();
    if (page === 'skills') bindSkillEvents();
  }
  function bindOpportunityEvents() {
    document.getElementById('newOpp').addEventListener('click', () => openOppModal());
    ['oppSearch', 'oppStage', 'oppBiz'].forEach((id) => document.getElementById(id).addEventListener('input', (e) => { filters[id === 'oppSearch' ? 'oppSearch' : id === 'oppStage' ? 'oppStage' : 'oppBiz'] = e.target.value; render(); }));
    document.querySelectorAll('[data-edit-opp]').forEach((b) => b.addEventListener('click', () => openOppModal(b.dataset.editOpp)));
    document.querySelectorAll('[data-del-opp]').forEach((b) => b.addEventListener('click', () => { store.opportunities = store.opportunities.filter((o) => o.id !== b.dataset.delOpp); logActivity('删除一个商机', '商机'); saveStore(); toast('商机已删除', 'success'); render(); }));
    document.querySelectorAll('[data-detail]').forEach((b) => b.addEventListener('click', () => openDetail(b.dataset.detail)));
  }
  function bindVisitEvents() {
    document.getElementById('newVisit').addEventListener('click', openVisitModal);
    document.querySelectorAll('[data-del-visit]').forEach((b) => b.addEventListener('click', () => { store.visits = store.visits.filter((v) => v.id !== b.dataset.delVisit); saveStore(); toast('拜访已删除', 'success'); render(); }));
  }
  function bindTodoEvents() {
    document.getElementById('newTodo').addEventListener('click', openTodoModal);
    document.getElementById('todoStatus').addEventListener('change', (e) => { filters.todoStatus = e.target.value; render(); });
    document.querySelectorAll('[data-toggle-todo]').forEach((b) => b.addEventListener('click', () => { const t = store.todos.find((x) => x.id === b.dataset.toggleTodo); t.status = t.status === '已完成' ? '进行中' : '已完成'; saveStore(); toast('待办状态已更新', 'success'); render(); }));
    document.querySelectorAll('[data-del-todo]').forEach((b) => b.addEventListener('click', () => { store.todos = store.todos.filter((t) => t.id !== b.dataset.delTodo); saveStore(); toast('待办已删除', 'success'); render(); }));
    document.getElementById('parseTodos').addEventListener('click', parseTodosFromMeeting);
  }
  function bindGoalEvents() {
    const newGoal = document.getElementById('newGoal'); if (newGoal) newGoal.addEventListener('click', openGoalModal);
    document.getElementById('goalMonth').addEventListener('change', (e) => { filters.goalMonth = e.target.value; render(); });
    document.getElementById('goalStatus').addEventListener('change', (e) => { filters.goalStatus = e.target.value; render(); });
    document.getElementById('weekMonth').addEventListener('change', (e) => { filters.goalMonth = e.target.value; render(); });
    document.getElementById('weekNo').addEventListener('change', (e) => { sessionStorage.setItem('ruiying_week_no', e.target.value); render(); });
    document.getElementById('saveWeek').addEventListener('click', saveWeekProgress);
    document.querySelectorAll('[data-review-goal]').forEach((b) => b.addEventListener('click', () => { const g = store.monthlyGoals.find((x) => x.id === b.dataset.reviewGoal); g.status = b.dataset.status; g.reviewer = currentUser.name; g.reviewComment = b.dataset.status === '已通过' ? '审核通过' : '请补充关键项目拆解后重提'; g.updatedAt = nowIso(); logActivity(`${g.person} ${g.month} 月度目标${g.status}`, '目标'); saveStore(); toast(`目标已${g.status}`, 'success'); render(); }));
  }
  function bindAchievementEvents() {
    document.getElementById('newAch').addEventListener('click', openAchievementModal);
    document.querySelectorAll('[data-del-ach]').forEach((b) => b.addEventListener('click', () => { store.achievements = store.achievements.filter((a) => a.id !== b.dataset.delAch); saveStore(); toast('达成记录已删除', 'success'); render(); }));
  }
  function bindKnowledgeEvents() {
    document.getElementById('newKnow').addEventListener('click', openKnowledgeModal);
    document.getElementById('knowSearch').addEventListener('input', (e) => { filters.knowSearch = e.target.value; render(); });
    document.querySelectorAll('[data-del-know]').forEach((b) => b.addEventListener('click', () => { store.knowledgeEntries = store.knowledgeEntries.filter((k) => k.id !== b.dataset.delKnow); saveStore(); toast('知识条目已删除', 'success'); render(); }));
  }
  function bindSkillEvents() {
    document.getElementById('skillSearch').addEventListener('input', (e) => { filters.skillSearch = e.target.value.trim(); render(); });
    document.getElementById('skillCategory').addEventListener('change', (e) => { filters.skillCategory = e.target.value; render(); });
    document.querySelectorAll('[data-skill-id]').forEach((b) => b.addEventListener('click', () => openSkillDownloadModal(b.dataset.skillId)));
  }

  function modal(title, body, onSubmit) {
    const root = document.getElementById('modalRoot');
    root.innerHTML = `<form class="modal"><div class="modal-head"><strong>${title}</strong><button type="button" class="btn ghost" data-close-modal>关闭</button></div><div class="modal-body">${body}</div><div class="modal-foot"><button type="button" class="btn ghost" data-close-modal>取消</button><button class="btn primary" type="submit">保存</button></div></form>`;
    root.classList.add('show');
    root.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
    root.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = e.currentTarget.querySelector('[type="submit"]');
      if (submitBtn.disabled) return;
      submitBtn.disabled = true;
      try {
        await onSubmit(new FormData(e.currentTarget));
      } catch (err) {
        toast(err.message || '保存失败', 'error');
      } finally {
        if (submitBtn.isConnected) submitBtn.disabled = false;
      }
    });
  }
  function closeModal() { const root = document.getElementById('modalRoot'); root.classList.remove('show'); root.innerHTML = ''; }
  function field(name, label, value = '', type = 'text', opts = '') { return `<div class="field"><label>${label}</label><input name="${name}" type="${type}" value="${escapeHtml(value)}" ${opts}></div>`; }
  function selectField(name, label, value, options) { return `<div class="field"><label>${label}</label><select name="${name}">${options.map((o) => `<option value="${escapeHtml(o)}" ${o === value ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('')}</select></div>`; }
  function selectPairs(name, label, value, options) { return `<div class="field"><label>${label}</label><select name="${name}">${options.map((o) => `<option value="${escapeHtml(o.value)}" ${o.value === value ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('')}</select></div>`; }
  function textField(name, label, value = '') { return `<div class="field"><label>${label}</label><textarea name="${name}">${escapeHtml(value)}</textarea></div>`; }

  function openSkillDownloadModal(skillId) {
    const skill = popularSkills.find((s) => s.id === skillId);
    if (!skill) return;
    const root = document.getElementById('modalRoot');
    root.innerHTML = `<div class="modal skill-modal" role="dialog" aria-modal="true" aria-label="下载 ${escapeHtml(skill.name)}"><div class="modal-head"><div><strong>${escapeHtml(skill.name)}</strong><p class="muted">${escapeHtml(skill.category)}｜${escapeHtml(skill.source)}｜热度 ${skill.heat}｜${Math.round(skill.installs / 10000)}万安装</p></div><button type="button" class="btn ghost" data-close-modal>关闭</button></div><div class="modal-body"><p>${escapeHtml(skill.description)}</p><div class="download-options"><button class="download-card" data-open-url="${escapeHtml(skill.officialUrl)}"><strong>原网站下载</strong><span>打开 skills.sh 官方详情页，适合查看介绍和版本信息。</span></button><button class="download-card" data-open-url="${escapeHtml(skill.mirrorUrl)}"><strong>镜像网站下载</strong><span>打开 mirror.skills.local 镜像入口，适合演示下载链路和备用访问。</span></button><button class="download-card" data-copy-command="${escapeHtml(skill.installCommand)}"><strong>复制安装命令</strong><span>${escapeHtml(skill.installCommand)}</span></button></div></div><div class="modal-foot"><button type="button" class="btn ghost" data-close-modal>取消</button></div></div>`;
    root.classList.add('show');
    root.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
    root.querySelectorAll('[data-open-url]').forEach((b) => b.addEventListener('click', () => window.open(b.dataset.openUrl, '_blank', 'noopener,noreferrer')));
    root.querySelectorAll('[data-copy-command]').forEach((b) => b.addEventListener('click', async () => {
      const command = b.dataset.copyCommand;
      try {
        if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(command);
        else {
          const temp = document.createElement('textarea');
          temp.value = command;
          document.body.appendChild(temp);
          temp.select();
          document.execCommand('copy');
          temp.remove();
        }
        toast('安装命令已复制', 'success');
      } catch (err) {
        toast('复制失败，请手动复制命令', 'error');
      }
    }));
  }

  function openOppModal(id) {
    const o = id ? store.opportunities.find((x) => x.id === id) : { stage: '目标客户', probability: 0, industry: currentUser.bizLines[0] || '金融', salesPerson: currentUser.role === 'sales' ? currentUser.name : salesUsers()[0].name, userType: '新客户' };
    modal(id ? '编辑商机' : '新建商机', `<div class="split">${field('name','商机名称',o.name,'text','required')}${field('customerName','客户名称',o.customerName,'text','required')}${selectField('industry','业务线',o.industry,bizLines)}${selectField('userType','用户类型',o.userType,['新客户','老客户扩盘','老客户续约'])}${selectField('stage','销售阶段',o.stage,stages.map(([s])=>s))}${field('probability','成交概率(%)',o.probability,'number','min="0" max="100"')}${field('revenue','预期收入(万元)',o.revenue,'number','min="0" step="0.1"')}${field('grossProfit','毛利(万元)',o.grossProfit,'number','min="0" step="0.1"')}${field('collection','回款(万元)',o.collection,'number','min="0" step="0.1"')}${selectField('salesPerson','负责人',o.salesPerson,salesUsers().map((u)=>u.name))}${field('closeDate','预计签约时间',o.closeDate,'month')}${selectField('isKeyAccount','力保客户',String(Boolean(o.isKeyAccount)),['false','true'])}</div><h3>BANT-C 信息</h3><div class="split">${field('bantcBudget','B 预算',o.bantcBudget)}${field('bantcAuthority','A 决策人',o.bantcAuthority)}${textField('bantcNeeds','N 客户需求',o.bantcNeeds)}${field('bantcTimeline','T 招标时间',o.bantcTimeline,'month')}${field('bantcCompetitor','C 友商',o.bantcCompetitor)}${selectField('nbMeeting','是否召开 NB 会',String(Boolean(o.nbMeeting)),['false','true'])}${selectField('nbMeetingPass','是否通过 NB 会',String(Boolean(o.nbMeetingPass)),['false','true'])}${field('nbMeetingLink','NB 会链接/纪要',o.nbMeetingLink)}${textField('nbMeetingNote','NB 会结论',o.nbMeetingNote)}</div>`, (fd) => {
      const data = Object.fromEntries(fd.entries());
      const requiredBantc = ['bantcBudget','bantcAuthority','bantcNeeds','bantcTimeline','bantcCompetitor'];
      if (needBantcStages.has(data.stage) && requiredBantc.some((k) => !String(data[k] || '').trim())) { toast('进入“方案价值展示”及后续阶段前，必须补齐 BANT-C 五字段', 'error'); return; }
      const next = { ...o, ...data, revenue: num(data.revenue), grossProfit: num(data.grossProfit), collection: num(data.collection), probability: num(data.probability), isKeyAccount: data.isKeyAccount === 'true', nbMeeting: data.nbMeeting === 'true', nbMeetingPass: data.nbMeetingPass === 'true', updatedAt: nowIso() };
      if (id && o.stage !== next.stage) next.stageHistory = [...o.stageHistory, { stage: next.stage, at: nowIso(), by: currentUser.name }];
      if (!id) { next.id = uid('opp'); next.createdAt = nowIso(); next.stageHistory = [{ stage: next.stage, at: nowIso(), by: currentUser.name }]; store.opportunities.unshift(next); } else { store.opportunities = store.opportunities.map((x) => x.id === id ? next : x); }
      logActivity(`${id ? '更新' : '新增'}商机：${next.name}`, '商机'); saveStore(); closeModal(); toast(requiredBantc.every((k) => next[k]) ? '商机已保存，BANT-C 完整，请尽快召开 NB 会决策' : '商机已保存', 'success'); render();
    });
    document.querySelector('[name="stage"]').addEventListener('change', (e) => { document.querySelector('[name="probability"]').value = stageProbability[e.target.value]; });
  }

  function openDetail(id) {
    detailOppId = id; const o = store.opportunities.find((x) => x.id === id); const drawer = document.getElementById('drawerRoot');
    const visits = store.visits.filter((v) => v.oppId === id); const maps = store.powerMaps.filter((p) => p.oppId === id);
    const body = detailTab === 'base' ? `<div class="grid cards">${metricCard('收入', money(o.revenue), '预计')}${metricCard('毛利', money(o.grossProfit), '预计')}${metricCard('回款', money(o.collection), '预计')}${metricCard('概率', `${o.probability}%`, o.stage)}</div><h3>阶段时间轴</h3><div class="timeline">${o.stageHistory.map((h) => `<div class="timeline-item"><strong>${escapeHtml(h.stage)}</strong><br><span class="muted">${fmtDate(h.at)}｜${escapeHtml(h.by)}</span></div>`).join('')}</div><h3>BANT-C</h3><p>B: ${escapeHtml(o.bantcBudget || '未填')}</p><p>A: ${escapeHtml(o.bantcAuthority || '未填')}</p><p>N: ${escapeHtml(o.bantcNeeds || '未填')}</p><p>T: ${escapeHtml(o.bantcTimeline || '未填')}</p><p>C: ${escapeHtml(o.bantcCompetitor || '未填')}</p>` : detailTab === 'power' ? `<div class="knowledge-list">${maps.map((p) => `<div class="knowledge-item"><strong>${escapeHtml(p.name)}｜${escapeHtml(p.title)}</strong><p>${escapeHtml(p.influence)}｜关键程度：${escapeHtml(p.importance)}</p><p class="muted">${escapeHtml(p.note)}</p></div>`).join('') || '<div class="empty">暂无权力地图</div>'}</div>` : `<div class="timeline">${visits.map((v) => `<div class="timeline-item"><strong>${escapeHtml(v.date)} ${escapeHtml(v.mode)}</strong><p>${escapeHtml(v.content)}</p><p class="muted">后续：${escapeHtml(v.plan)}</p></div>`).join('') || '<div class="empty">暂无活动记录</div>'}</div>`;
    drawer.innerHTML = `<div class="drawer-head"><div><h2>${escapeHtml(o.name)}</h2><p class="muted">${escapeHtml(o.customerName)}｜${escapeHtml(o.salesPerson)}｜${escapeHtml(o.industry)}</p></div><button class="btn ghost" id="closeDrawer">关闭</button></div><div class="drawer-body"><div class="tabs">${[['base','基本信息'],['power','权力地图'],['activity','活动记录']].map(([id2,n]) => `<button class="tab ${detailTab === id2 ? 'active' : ''}" data-detail-tab="${id2}">${n}</button>`).join('')}</div>${body}</div>`;
    drawer.classList.add('show'); document.getElementById('closeDrawer').addEventListener('click', () => drawer.classList.remove('show'));
    document.querySelectorAll('[data-detail-tab]').forEach((b) => b.addEventListener('click', () => { detailTab = b.dataset.detailTab; openDetail(detailOppId); }));
  }

  function openVisitModal() {
    const opps = visibleOpps();
    modal('新增拜访记录', `<div class="split">${selectPairs('oppId','关联商机',opps[0] ? opps[0].id : '',opps.map((o)=>({value:o.id,label:`${o.name}｜${o.customerName}`})))}${field('date','拜访日期',today(),'date')}${selectField('mode','拜访形式','线上会议',['线下拜访','线上会议','电话沟通'])}${field('contact','受访人','','text','required')}${field('purpose','拜访目的')}${textField('content','沟通内容')}${textField('plan','后续计划')}${field('result','拜访结果')}${selectField('nextStage','推进阶段（可选）','不变',['不变',...stages.map(([s])=>s)])}</div>`, (fd) => {
      const d = Object.fromEntries(fd.entries()); if (!d.oppId) { toast('请先创建可关联商机', 'error'); return; }
      const visit = { id: uid('visit'), ...d, source: '手动', createdBy: currentUser.name, createdAt: nowIso(), updatedAt: nowIso() };
      store.visits.unshift(visit);
      const opp = store.opportunities.find((o) => o.id === d.oppId);
      if (opp && d.nextStage && d.nextStage !== '不变') { if (needBantcStages.has(d.nextStage) && ['bantcBudget','bantcAuthority','bantcNeeds','bantcTimeline','bantcCompetitor'].some((k)=>!opp[k])) { toast('推进到该阶段前需先补齐商机 BANT-C', 'error'); store.visits.shift(); return; } opp.stage = d.nextStage; opp.probability = stageProbability[d.nextStage]; opp.stageHistory.push({ stage: d.nextStage, at: nowIso(), by: currentUser.name }); opp.updatedAt = nowIso(); }
      const syncedWeek = syncVisitToWeeklyProgress(visit, opp);
      logActivity(`新增拜访：${opp ? opp.name : '未关联商机'}${syncedWeek ? `，已同步 ${syncedWeek} 周进展` : ''}`, '拜访'); saveStore(); closeModal(); toast(syncedWeek ? `拜访已保存，本地智能总结已同步到 ${syncedWeek} 周进展` : '拜访记录已保存', 'success'); render();
    });
  }
  function openTodoModal() {
    const opps = visibleOpps();
    modal('新增待办', `<div class="split">${field('project','项目名称','','text','required')}${field('desc','待办描述','','text','required')}${textField('note','说明')}${selectField('owner','负责人',currentUser.name,users.map((u)=>u.name))}${field('dueDate','要求完成日期',today(),'date')}${selectField('status','状态','待办',['待办','进行中','已完成'])}${selectField('industry','行业/业务线',currentUser.bizLines[0] || '金融',bizLines)}${selectPairs('oppId','关联商机',opps[0] ? opps[0].id : '',[{value:'',label:'不关联'},...opps.map((o)=>({value:o.id,label:o.name}))])}${textField('progress','进展描述')}</div>`, (fd) => { store.todos.unshift({ id: uid('todo'), ...Object.fromEntries(fd.entries()), createdAt: nowIso() }); logActivity('新增待办', '待办'); saveStore(); closeModal(); toast('待办已新增', 'success'); render(); });
  }
  function parseTodosFromMeeting() {
    const text = document.getElementById('meetingText').value.trim(); if (!text) { toast('请先输入会议文本', 'error'); return; }
    const sentences = text.split(/[；;。\n]/).map((s) => s.trim()).filter(Boolean);
    let count = 0;
    sentences.forEach((s) => {
      const owner = users.find((u) => s.includes(u.name)); const opp = visibleOpps().find((o) => s.includes(o.name.slice(0, 4)) || s.includes(o.customerName.slice(0, 4)));
      store.todos.unshift({ id: uid('todo'), project: opp ? opp.name : '会议待办', desc: s.replace(owner ? owner.name : '', '').trim(), note: '由会议文本解析生成', owner: owner ? owner.name : currentUser.name, dueDate: today(), status: '待办', industry: opp ? opp.industry : (currentUser.bizLines[0] || '其他'), progress: '', oppId: opp ? opp.id : '', createdAt: nowIso() }); count += 1;
    });
    logActivity(`会议文本解析生成 ${count} 条待办`, '待办'); saveStore(); toast(`已生成 ${count} 条待办`, 'success'); render();
  }
  function openGoalModal() {
    modal('制定月度目标', `<div class="split">${field('month','月份',filters.goalMonth,'month')}${selectField('person','负责人',salesUsers()[0].name,salesUsers().map((u)=>u.name))}${selectField('bizLine','业务线',currentUser.bizLines[0] || '金融',bizLines)}${field('oppCount','商机数量',5,'number')}${field('revenue','签约收入',1000,'number')}${field('gp','毛利',350,'number')}${field('collection','回款',600,'number')}${field('visits','拜访次数',8,'number')}${field('leads','新增线索',3,'number')}</div>`, (fd) => { const d = Object.fromEntries(fd.entries()); store.monthlyGoals.unshift({ id: uid('goal'), month: d.month, person: d.person, bizLine: d.bizLine, dimensions: { oppCount: num(d.oppCount), revenue: num(d.revenue), gp: num(d.gp), collection: num(d.collection), visits: num(d.visits), leads: num(d.leads) }, status: '待审核', reviewer: '', reviewComment: '', createdAt: nowIso(), updatedAt: nowIso() }); saveStore(); closeModal(); toast('月度目标已提交待审核', 'success'); render(); });
  }
  function saveWeekProgress() {
    const key = weekKey(); store.weeklyProgress[key] = store.weeklyProgress[key] || {};
    document.querySelectorAll('[data-week-goal]').forEach((el) => { const id = el.dataset.weekGoal; store.weeklyProgress[key][id] = store.weeklyProgress[key][id] || {}; store.weeklyProgress[key][id].goal = el.value; });
    document.querySelectorAll('[data-week-progress]').forEach((el) => { const id = el.dataset.weekProgress; store.weeklyProgress[key][id] = store.weeklyProgress[key][id] || {}; store.weeklyProgress[key][id].progress = el.value; });
    saveStore(); toast('周度进展已保存', 'success'); render();
  }
  function openAchievementModal() {
    const opps = visibleOpps();
    modal('新增签约/回款记录', `<div class="split">${selectPairs('oppId','关联商机',opps[0] ? opps[0].id : '',opps.map((o)=>({value:o.id,label:o.name})))}${field('project','项目名称',opps[0] ? opps[0].name : '')}${selectField('bizLine','业务线',opps[0] ? opps[0].industry : '金融',bizLines)}${selectField('owner','负责人',currentUser.name,users.map((u)=>u.name))}${field('signedRevenue','签约收入',0,'number')}${field('collection','回款金额',0,'number')}${field('date','日期',today(),'date')}${field('note','说明')}</div>`, (fd) => { store.achievements.unshift({ id: uid('ach'), ...Object.fromEntries(fd.entries()), signedRevenue: num(fd.get('signedRevenue')), collection: num(fd.get('collection')), createdAt: nowIso() }); saveStore(); closeModal(); toast('达成记录已新增', 'success'); render(); });
  }
  function openKnowledgeModal() {
    modal('新增知识条目', `<div class="split">${selectField('type','类型','经验分享',['赢单复盘','输单复盘','经验分享','方案文档'])}${field('title','标题','','text','required')}${field('project','关联项目')}${selectField('biz','业务线',currentUser.bizLines[0] || '金融',bizLines)}${textField('reason','成功关键/失败原因')}${textField('lesson','经验教训')}${field('tags','标签')}${selectField('author','作者',currentUser.name,users.map((u)=>u.name))}</div>`, (fd) => { store.knowledgeEntries.unshift({ id: uid('know'), ...Object.fromEntries(fd.entries()), createdAt: nowIso(), updatedAt: nowIso() }); saveStore(); closeModal(); toast('知识条目已新增', 'success'); render(); });
  }
  function toast(message, type = '') {
    const div = document.createElement('div'); div.className = `toast ${type}`; div.textContent = message; toastRoot.appendChild(div); setTimeout(() => div.remove(), 2800);
  }

  initialize();
})();
