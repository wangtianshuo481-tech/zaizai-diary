'use strict'
// 示范 IP 展示件（业主 2026-12-31 02:25 定展示规格；2026-12-31 W7 起
// 并入示范 IP 口径）：「崽崽 Diary 官方」示范 IP 按真实参赛件的完整规格
// 做的展示案例（角色设计主图＋动态场景图＋一句话故事），作用是给后来的
// IP 立想象模板与质量标尺。身份明示「示范 IP」：不冒充用户作品、
// 不进 db.chart、不参与自然名次排序、无领养/助力计数——纯展示位。
// 素材全部复用项目已过线资产（第一梯队 3D 静图经眼审 PASS、样板待机
// 短片、定稿 idle 动图），同一写实毛绒家族；逐件来源见 WAVE_WEB_DONE。
const ZaizaiShowcase = [
  {
    id: 'official-juanjuan',
    title: { zh: '卷卷', en: 'Juanjuan' },
    story: {
      zh: '头顶一朵奶油卷，慢吞吞地把每个日子都过成晴天。',
      en: 'A swirl of cream on its head, slowly turning every day into a sunny one.'
    },
    master: 'assets/showcase/juanjuan_3d_still_fix.jpg',
    scenes: [{ src: 'assets/showcase/juanjuan_idle.mp4', type: 'video' }]
  },
  {
    id: 'official-jiutuan',
    title: { zh: '揪团', en: 'Jiutuan' },
    story: {
      zh: '像刚出炉的小包子，轻轻揪一揪，心情就软下来。',
      en: 'Like a fresh bun out of the steamer — give it a tiny pinch and your mood softens.'
    },
    master: 'assets/showcase/jiutuan_3d_still.jpg',
    scenes: [{ src: 'assets/showcase/jiutuan_idle.mp4', type: 'video' }]
  },
  {
    id: 'official-mitata',
    title: { zh: '蜜塌塌', en: 'Mitata' },
    story: {
      zh: '头顶的蜜滴永远不会干，甜就是它看世界的方式。',
      en: 'The honey drop on its head never dries — sweetness is how it sees the world.'
    },
    master: 'assets/showcase/mitata_3d_still.jpg',
    scenes: [{ src: 'assets/showcase/03_mitata_idle.mp4', type: 'video' }]
  },
  {
    id: 'official-tuanjiu',
    title: { zh: '团啾', en: 'Tuanjiu' },
    story: {
      zh: '头顶两片小叶子，风一吹就想出发去看看远方。',
      en: 'Two little leaves on its head; every breeze makes it want to see faraway places.'
    },
    master: 'assets/showcase/tuanjiu_3d_still.jpg',
    scenes: [{ src: 'assets/showcase/04_tuanjiu_idle.mp4', type: 'video' }]
  }
]
