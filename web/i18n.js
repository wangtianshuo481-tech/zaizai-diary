'use strict'
// 平台页双语文案层（全球平台口径）：所有平台页（榜单/作品/投稿/创作者中心）
// 的界面文案只从这里取，页面代码不许硬编码单语文案堵死扩展；新增语言＝
// 在 DICT 里加一列 + LANGS 加一项。语言偏好存 localStorage（zaizai:lang），
// 与 store 的卡面语言（cardLang）互不干扰：这里管平台页 UI，那里管状态卡。
// 内容层英文（状态名/状态词）走 shared/states、shared/personas 的 en 字段，
// 不在本文件重复。逻辑层（shared/chart.js）抛出的业务错误文案为中文原样
// 呈现（口径源在逻辑层），本层只管 UI 文案。
const ZaizaiI18n = (() => {
  const KEY = 'zaizai:lang'
  const LANGS = ['zh', 'en']
  let lang = 'zh'
  try { if (window.localStorage.getItem(KEY) === 'en') lang = 'en' } catch { /* 存储不可用时默认 zh */ }
  const listeners = []
  const DICT = {
    zh: {
      brand: '崽崽 Diary', nav_home: '小屋', nav_chart: '崽崽榜', nav_submit: '投稿', nav_creator: '创作者中心',
      switch_user: '切换演示账号', lang_toggle: 'EN',
      free: '免费', adopters: '{n} 人领养', cheers_n: '{n} 助力', rank_n: '第 {n} 名',
      promo_label: '推广', debut_badge: '出道', draft_badge: '草稿（未过审美门）',
      channel_platform: '平台创作', channel_self: '自带投稿', creator_by: '创作者 {name}',
      price_line: '领养价 {price}', sandbox_word: '沙箱',
      titles: { most_adopted: '本季最受欢迎', most_cheered: '本季最有故事', second_cheered: '本季最治愈', third_cheered: '本季最搞笑', best_new: '本季最佳新人' },
      // 榜单页
      chart_kicker: '崽崽榜 · 常设赛季', chart_natural: '自然榜', chart_promo_zone: '推广区',
      chart_promo_note: '这里是付费推广位，和自然名次完全分开：不进自然榜、不影响任何作品的排名。',
      chart_rule: '名次只数去重后的真实领养人数，不数金额、不数买票；助力免费、每人每天最多 3 次。',
      chart_open: '进行中', chart_settled: '已结算', chart_started: '{d} 开始', chart_ends: '{d} 结算',
      showcase_zone: '官方展示', showcase_badge: '官方展示',
      showcase_note: '官方按真实参赛规格做的展示案例，给你一个想象模板和质量标尺：不参赛、不进自然名次，也不能领养。',
      chart_debut_line: '本季出道：', chart_empty: '本季还没有作品上榜。去投稿第一件作品，它就会出现在这里。',
      trust_zone: '榜单公信', trust_counted: '当前计入名次的领养人数（去重后）',
      trust_removed: '已剔除的异常计数', trust_appeals: '申诉通道',
      trust_appeals_line: '已提交 {total} 条 · 待处理 {open} 条（作品页可提交，处理只复核不改计数）',
      trust_recent: '最近剔除记录', trust_none: '暂无异常计数记录。',
      appeal_title: '对名次或计数有异议？', appeal_ph: '写下你的异议（200 字内），提交后可在本页查处理状态',
      appeal_btn: '提交申诉', appeal_ok: '申诉已提交，处理状态会显示在本页。',
      appeal_mine: '我在这件作品的申诉', appeal_status_open: '待处理', appeal_status_resolved: '已处理', appeal_status_rejected: '复核后维持原计数',
      badge_zone: '崽崽榜认证徽章', badge_note: '把这段代码贴到你的主页或作品页，展示这件作品的认证（展示授权 · 沙箱登记，不收费）。',
      c_appeals: '我作品的申诉', c_appeals_empty: '还没有人对你的作品提交申诉。',
      c_appeal_from: '申诉人 {name}', c_appeal_resolve: '模拟处理：复核并回复',
      c_appeal_resolve_note: '已复核账本，计数口径无误（本地模拟处理）',
      matrix_title: '榜单矩阵', matrix_kicker: '物种 × 性格 × 地区',
      matrix_note: '按物种、性格、地区三个维度找榜：维度值只来自作品的真实标注；作品还没带标注的维度如实显示「未标注」，不拿别的数据冒充。',
      matrix_dim_unset: '未标注', matrix_dim_not_collected: '该维度暂无作品标注，全部作品归在「未标注」下。',
      matrix_filter_all: '全部', matrix_empty: '这个组合下暂时没有作品。',
      matrix_count: '{n} 件作品', nav_matrix: '榜单矩阵',
      chart_loading: '正在打开崽崽榜…', chart_loading_sub: '正在加载本季榜单，请稍等一下。',
      cheer_btn: '助力 +1', cheer_ok: '助力成功，谢谢你帮它往前走一步。',
      switched_user: '已切换演示账号。', op_failed: '操作没成功，再试一次。',
      load_failed: '页面加载失败了', load_failed_sub: '需要的页面文件没能加载进来，可能是网络不稳定或连接中断。数据都还在，请重新加载试试。',
      reload: '重新加载',
      // 作品详情页
      work_story_by: '上榜 {d}', work_rank_line: '当前名次 {rank} · {adopters} · {cheers}',
      work_rank_rule: '名次只数真实领养人数，价格不进排序。',
      work_debut_note: '本季出道作品：已进入官方阵容展示位',
      work_prod_candidate: '实物生产候选', work_collab_candidate: '联名候选',
      work_promo_note: '这件作品正在推广位展示（推广不影响自然名次）。',
      work_adopt: '领养 · {price}', work_adopt_free: '免费领养', work_adopted: '已领养',
      work_confirm_title: '确认领养', work_confirm_body: '领养价 {price}，沙箱支付，不真扣款。领养后它会住进你的小屋，聊天、喂食、陪玩、记忆全部免费——领养费买的是一件有主的作品，不给关系标价。',
      work_confirm_btn: '确认领养（沙箱，不真扣款）', work_cancel: '再想想',
      work_adopt_ok: '领养成功（沙箱支付，不真扣款）——它已经住进你的小屋了。',
      work_adopt_dup: '你已经领养过它了，不会重复计数。',
      work_go_home: '去小屋看看它', work_own_note: '这是你自己的作品，去创作者中心改价或买推广位。',
      work_go_creator: '去创作者中心', work_draft_note: '这件作品还在草稿状态（未过审美门），暂时不能领养和助力。',
      work_not_found: '没找到这件作品', work_not_found_sub: '它可能还没上榜，或者链接里的作品编号不对。回榜单看看本季作品吧。',
      work_back_chart: '回榜单', work_loading: '正在打开作品…',
      cheer_note: '助力免费，每人每天全场最多 3 次，不能给自己的作品助力。',
      // 投稿页
      submit_title: '投稿参赛', submit_kicker: '创作场 · 双通道投稿',
      submit_intro: '两种投稿方式选一种：平台创作把你的任意创作交给 AI 生成 3D 宠物（过审美门才上榜）；自带投稿直接上传你自己的角色设计和动态场景图。两条通道进同一个榜，名次只数真实领养人数。',
      tab_platform: '平台创作', tab_self: '自带投稿',
      f_title: '作品名', f_title_ph: '给它起个名字（24 字内）',
      f_story: '一句话故事', f_story_ph: '一句话说清它是谁（60 字内）',
      f_price: '领养价（元，0–99）', f_price_ph: '0 表示免费领养',
      f_source: '你的创作（图片链接或上传引用）', f_source_ph: '粘贴图片链接，或用下方按钮选一张图',
      f_pick: '选择图片文件', f_master: '角色设计主图（图片链接）', f_master_ph: '主图图片链接',
      f_scenes: '动态场景图（每行一个链接，1–6 张）', f_scenes_ph: '每行粘贴一个场景图链接',
      submit_platform_btn: '生成并投稿', submit_self_btn: '投稿上榜',
      submit_platform_note: '生成走平台管线：审美门 80 分才上榜，不过门自动重生成最多 3 次，仍不过回草稿并如实显示分数。原图只留引用，生成后按口径删除。',
      submit_self_note: '自带作品直接上榜：主图 1 张＋动态场景图 1–6 张＋一句话故事，就是一件完整的参赛作品。',
      gen_source_label: '生成来源',
      gen_demo: '演示产出（demo，未接真实生成）',
      gen_real: '真实生成 · Pollinations（免费公共服务）',
      gen_real_note: '真实生成走免费公共服务 Pollinations：免凭据、免付费，但稳定性与图片右下角水印不由平台保证；生成失败会自动回退演示产出并如实标注。演示产出不是AI 生成图。',
      gen_working: '正在真实生成主图（免费公共服务，可能要等一会儿）…',
      gen_fallback_note: '（真实生成没成功，已回退演示产出）',
      result_source_real: '· 本图由 Pollinations 真实生成',
      result_source_demo: '· 本图为演示产出',
      result_live: '已上榜！当前第 {rank} 名，审美门 {score} 分（第 {rolls} 次生成）。',
      result_draft: '这次没过审美门：{score} 分（共生成 {rolls} 次），已存为草稿，没有上榜。换个创作再试试。',
      result_self_live: '已上榜！当前第 {rank} 名。',
      result_view_work: '看作品页', result_view_chart: '去榜单',
      submit_loading: '正在打开投稿…',
      // 创作者中心
      creator_title: '创作者中心', creator_kicker: '我的作品 · 定价 · 分成账本',
      creator_loading: '正在打开创作者中心…',
      c_total_gross: '总流水', c_total_creator: '我应得（70%）', c_total_platform: '平台抽成（30%）',
      c_my_works: '我的作品', c_no_works: '你还没有作品。去投稿第一件，它会出现在这里。',
      c_go_submit: '去投稿', c_stats: '{adopters} · {cheers} · {rank}',
      c_rank_none: '未上榜', c_price_edit: '改价（元）', c_price_btn: '保存价格',
      c_price_ok: '价格已更新为 {price}。价格不进名次排序，榜面展示会实时联动。',
      c_promo_days: '推广天数', c_promo_price: '推广费 ¥{price}（¥10/天，沙箱）',
      c_promo_btn: '买推广位', c_promo_ok: '推广位已生效：{days} 天，明示「推广」、独立成区，不影响自然名次。',
      c_view_work: '作品页', c_ledger: '分成账本（逐笔）',
      c_ledger_empty: '还没有入账。有人领养你的付费作品后，每一笔都会记在这里。',
      c_ledger_kind_adopt: '领养', c_ledger_kind_promo: '推广',
      c_ledger_line: '{kind} · {work} · 流水 {gross} · 我得 {creator} · 平台 {platform}',
      c_ops: '赛季运营', c_settle_btn: '结算本季（演示）',
      c_settle_note: '结算后本季第 1 名出道（官方阵容位＋实物生产候选＋联名候选），叙事称号一并评出，新季自动开启、常设榜不断档。',
      c_settle_done: '已结算：出道作品《{title}》，新季已经开启。',
      c_settle_titles: '本季称号：'
    },
    en: {
      brand: 'Zaizai Diary', nav_home: 'My Den', nav_chart: 'Zaizai Chart', nav_submit: 'Submit', nav_creator: 'Creator Center',
      switch_user: 'Switch demo account', lang_toggle: '中文',
      free: 'Free', adopters: '{n} adoptions', cheers_n: '{n} cheers', rank_n: 'Rank #{n}',
      promo_label: 'Promoted', debut_badge: 'Debut', draft_badge: 'Draft (not past the aesthetic gate)',
      channel_platform: 'Platform creation', channel_self: 'Own work', creator_by: 'by {name}',
      price_line: 'Adoption price {price}', sandbox_word: 'sandbox',
      titles: { most_adopted: 'Most Loved This Season', most_cheered: 'Best Story This Season', second_cheered: 'Most Healing This Season', third_cheered: 'Funniest This Season', best_new: 'Best Newcomer This Season' },
      chart_kicker: 'Zaizai Chart · Always-on season', chart_natural: 'Natural Chart', chart_promo_zone: 'Promoted Zone',
      chart_promo_note: 'These are paid promotion slots, kept fully separate from the natural ranking: they never enter the natural chart and never affect any rank.',
      chart_rule: 'Rank counts deduplicated real adopters only — never money, never bought votes. Cheers are free, max 3 per person per day.',
      chart_open: 'Open', chart_settled: 'Settled', chart_started: 'started {d}', chart_ends: 'settles {d}',
      showcase_zone: 'Official Showcase', showcase_badge: 'Official',
      showcase_note: 'Official display cases built to the full entry spec — an imagination template and quality bar. They do not compete, never enter the natural ranking, and cannot be adopted.',
      chart_debut_line: 'Season debut: ', chart_empty: 'No works on the chart yet this season. Submit the first one and it will show up here.',
      trust_zone: 'Chart Integrity', trust_counted: 'Adopters currently counted toward rank (deduplicated)',
      trust_removed: 'Anomalous counts removed', trust_appeals: 'Appeals',
      trust_appeals_line: '{total} filed · {open} open (file from a work page; handling reviews only, never edits counts)',
      trust_recent: 'Recent removals', trust_none: 'No anomalous counts recorded yet.',
      appeal_title: 'Question a rank or a count?', appeal_ph: 'Describe your concern (max 200 characters); its handling status will show on this page',
      appeal_btn: 'File appeal', appeal_ok: 'Appeal filed — its status will show on this page.',
      appeal_mine: 'My appeals on this work', appeal_status_open: 'Open', appeal_status_resolved: 'Handled', appeal_status_rejected: 'Reviewed — count stands',
      badge_zone: 'Zaizai Chart Certified Badge', badge_note: 'Paste this snippet on your profile or work page to display this work’s certification (display license · sandbox registration, no charge).',
      c_appeals: 'Appeals on my works', c_appeals_empty: 'No appeals on your works yet.',
      c_appeal_from: 'From {name}', c_appeal_resolve: 'Simulate handling: review & reply',
      c_appeal_resolve_note: 'Ledger reviewed; the counting rule was applied correctly (local simulated handling)',
      matrix_title: 'Chart Matrix', matrix_kicker: 'Species × Persona × Region',
      matrix_note: 'Browse the chart by species, persona and region. Dimension values come only from real work labels; dimensions a work does not carry are honestly shown as “Unlabeled” — never filled with other data.',
      matrix_dim_unset: 'Unlabeled', matrix_dim_not_collected: 'No work carries this label yet; all works sit under “Unlabeled”.',
      matrix_filter_all: 'All', matrix_empty: 'No works under this combination yet.',
      matrix_count: '{n} works', nav_matrix: 'Matrix',
      chart_loading: 'Opening the Zaizai chart…', chart_loading_sub: 'Loading this season’s chart, one moment.',
      cheer_btn: 'Cheer +1', cheer_ok: 'Cheered — thanks for helping it move up.',
      switched_user: 'Demo account switched.', op_failed: 'That did not work — please try again.',
      load_failed: 'Page failed to load', load_failed_sub: 'The files this page needs did not load — the connection may be unstable. Your data is still there; please reload.',
      reload: 'Reload',
      work_story_by: 'Listed {d}', work_rank_line: '{rank} · {adopters} · {cheers}',
      work_rank_rule: 'Rank counts real adopters only; price never enters the ranking.',
      work_debut_note: 'Season debut work: now in the official lineup showcase',
      work_prod_candidate: 'Merch production candidate', work_collab_candidate: 'Collab candidate',
      work_promo_note: 'This work is currently shown in a promotion slot (promotion never affects natural rank).',
      work_adopt: 'Adopt · {price}', work_adopt_free: 'Adopt for free', work_adopted: 'Adopted',
      work_confirm_title: 'Confirm adoption', work_confirm_body: 'Price {price}, sandbox payment — no real charge. After adoption it moves into your den, and chatting, feeding, playing and memories are all free: the fee buys a creator’s work, never the relationship.',
      work_confirm_btn: 'Confirm adoption (sandbox, no real charge)', work_cancel: 'Not yet',
      work_adopt_ok: 'Adopted (sandbox payment, no real charge) — it now lives in your den.',
      work_adopt_dup: 'You already adopted this one; it is not counted twice.',
      work_go_home: 'See it in your den', work_own_note: 'This is your own work — change its price or buy a promotion slot in the Creator Center.',
      work_go_creator: 'Open Creator Center', work_draft_note: 'This work is still a draft (not past the aesthetic gate), so it cannot be adopted or cheered yet.',
      work_not_found: 'Work not found', work_not_found_sub: 'It may not be listed yet, or the link’s work id is wrong. Head back to the chart to see this season’s works.',
      work_back_chart: 'Back to chart', work_loading: 'Opening work…',
      cheer_note: 'Cheers are free, max 3 per person per day across all works; you cannot cheer your own work.',
      submit_title: 'Submit a Work', submit_kicker: 'Creation field · Two channels',
      submit_intro: 'Pick one of two channels: platform creation turns any of your creations into a 3D pet with AI (it must pass the aesthetic gate to be listed); own-work submission uploads your own character design and animated scene images directly. Both channels enter the same chart, and rank counts real adopters only.',
      tab_platform: 'Platform creation', tab_self: 'Own work',
      f_title: 'Work title', f_title_ph: 'Name it (max 24 characters)',
      f_story: 'One-line story', f_story_ph: 'One line on who it is (max 60 characters)',
      f_price: 'Adoption price (¥, 0–99)', f_price_ph: '0 means free adoption',
      f_source: 'Your creation (image link or upload reference)', f_source_ph: 'Paste an image link, or pick a file below',
      f_pick: 'Pick an image file', f_master: 'Character design (main image link)', f_master_ph: 'Main image link',
      f_scenes: 'Animated scene images (one link per line, 1–6)', f_scenes_ph: 'Paste one scene image link per line',
      submit_platform_btn: 'Generate & submit', submit_self_btn: 'Submit to chart',
      submit_platform_note: 'Generation runs the platform pipeline: 80 points at the aesthetic gate to be listed, up to 3 automatic re-rolls, otherwise it stays a draft and the score is shown honestly. The original is kept as a reference only and deleted per policy after generation.',
      submit_self_note: 'Own works are listed directly: 1 main image + 1–6 animated scene images + a one-line story make a complete entry.',
      gen_source_label: 'Generation source',
      gen_demo: 'Demo output (no real generation connected)',
      gen_real: 'Real generation · Pollinations (free public service)',
      gen_real_note: 'Real generation uses the free public Pollinations service: no credentials, no charge, but uptime and a small corner watermark are not guaranteed by this platform; on failure it falls back to demo output and says so. Demo output is not an AI-generated image.',
      gen_working: 'Generating the master image for real (free public service, may take a while)…',
      gen_fallback_note: '(Real generation failed; fell back to demo output)',
      result_source_real: '· Image really generated by Pollinations',
      result_source_demo: '· Image is demo output',
      result_live: 'Listed! Currently rank #{rank}, aesthetic gate {score} points (generation #{rolls}).',
      result_draft: 'Did not pass the aesthetic gate this time: {score} points (generated {rolls} times). Saved as a draft, not listed. Try another creation.',
      result_self_live: 'Listed! Currently rank #{rank}.',
      result_view_work: 'View work page', result_view_chart: 'Go to chart',
      submit_loading: 'Opening submission…',
      creator_title: 'Creator Center', creator_kicker: 'My works · Pricing · Revenue ledger',
      creator_loading: 'Opening Creator Center…',
      c_total_gross: 'Gross', c_total_creator: 'Mine (70%)', c_total_platform: 'Platform (30%)',
      c_my_works: 'My works', c_no_works: 'You have no works yet. Submit your first one and it will appear here.',
      c_go_submit: 'Submit a work', c_stats: '{adopters} · {cheers} · {rank}',
      c_rank_none: 'Not listed', c_price_edit: 'New price (¥)', c_price_btn: 'Save price',
      c_price_ok: 'Price updated to {price}. Price never enters ranking; the chart display updates live.',
      c_promo_days: 'Promotion days', c_promo_price: 'Fee ¥{price} (¥10/day, sandbox)',
      c_promo_btn: 'Buy promotion slot', c_promo_ok: 'Promotion slot live for {days} days: labeled “Promoted”, in its own zone, no effect on natural rank.',
      c_view_work: 'Work page', c_ledger: 'Revenue ledger (per entry)',
      c_ledger_empty: 'No entries yet. When someone adopts one of your paid works, every entry lands here.',
      c_ledger_kind_adopt: 'Adoption', c_ledger_kind_promo: 'Promotion',
      c_ledger_line: '{kind} · {work} · gross {gross} · mine {creator} · platform {platform}',
      c_ops: 'Season operations', c_settle_btn: 'Settle this season (demo)',
      c_settle_note: 'On settlement the season’s #1 debuts (official lineup slot + merch production candidate + collab candidate), narrative titles are awarded, and a new season opens automatically so the chart never goes dark.',
      c_settle_done: 'Settled: debut work “{title}”; a new season has opened.',
      c_settle_titles: 'Season titles: '
    }
  }
  // 称号在 shared/chart.js 里以中文 label 落账（work.titles 存 label 字符串、
  // season.titles 存 {key,label}）：按 key 优先、按 zh label 反查兜底做本地化。
  const TITLE_KEY_BY_ZH = {}
  for (const [key, label] of Object.entries(DICT.zh.titles)) TITLE_KEY_BY_ZH[label] = key
  function t(key, vars) {
    let s = (DICT[lang] && DICT[lang][key]) || DICT.zh[key] || key
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll('{' + k + '}', String(v))
    return s
  }
  function titleText(entry) {
    if (!entry) return ''
    if (typeof entry === 'object' && entry.key) return DICT[lang].titles[entry.key] || entry.label || entry.key
    const key = TITLE_KEY_BY_ZH[entry]
    return key ? DICT[lang].titles[key] : String(entry)
  }
  function setLang(next) {
    lang = LANGS.includes(next) ? next : 'zh'
    try { window.localStorage.setItem(KEY, lang) } catch { /* 忽略 */ }
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN'
    for (const fn of listeners) fn(lang)
  }
  return { t, titleText, setLang, onLang: fn => listeners.push(fn), get lang() { return lang }, LANGS }
})()
