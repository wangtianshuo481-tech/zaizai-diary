;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
// 用户自设部件表（备选创建路径「自己捏一个」与模板预填共用）。
// paid 为明确标记：付费部件由商店权益 grants 按 id 解锁，pack_all 解锁全部。
const P = (id, name, params = {}, paid = false) => ({ id, name, paid, ...params })

const parts = {
  face: [
    P('round', '团子脸', { shape: 'round' }),
    P('oval', '鹅蛋脸', { shape: 'oval' }),
    P('square', '方糖脸', { shape: 'square' }),
    P('mochi', '糯米脸', { shape: 'mochi' }, true),
    P('heart', '瓜子脸', { shape: 'heart' }, true),
    P('pear', '梨形脸', { shape: 'pear' })
  ],
  skin: [
    P('skin0', '奶白', { color: '#FFE7C4' }),
    P('skin1', '蜜桃', { color: '#FFD7A8' }),
    P('skin2', '小麦', { color: '#EDB98A' }),
    P('skin3', '可可', { color: '#C68A5E' }),
    P('skin4', '蜜棕', { color: '#B57A48' }),
    P('skin5', '深可可', { color: '#8C5A33' })
  ],
  hair: [
    P('longstraight', '长直发', { shape: 'longstraight' }),
    P('longcurl', '长卷发', { shape: 'longcurl' }),
    P('twintails', '双马尾', { shape: 'twintails' }),
    P('highpony', '高马尾', { shape: 'highpony' }),
    P('sidepony', '单马尾', { shape: 'sidepony' }),
    P('bob', '波波头', { shape: 'bob' }),
    P('crop', '短碎发', { shape: 'crop' }),
    P('buns', '双丸子', { shape: 'buns' }, true),
    P('curl', '云朵卷', { shape: 'curl' }, true),
    P('hime', '姬发式', { shape: 'hime' }),
    P('braid', '单麻花辫', { shape: 'braid' }),
    P('twinbraids', '双麻花辫', { shape: 'twinbraids' }),
    P('wolf', '狼尾发', { shape: 'wolf' }, true),
    P('shaggy', '蓬松短发', { shape: 'shaggy' }),
    P('mushroom', '蘑菇头', { shape: 'mushroom' }),
    P('spiky', '刺猬头', { shape: 'spiky' })
  ],
  hairColor: [
    P('hair0', '可可', { color: '#573D40' }),
    P('hair1', '墨夜', { color: '#2B2B40' }),
    P('hair2', '栗子', { color: '#A25439' }),
    P('hair3', '蜂蜜', { color: '#EBA947' }),
    P('hair4', '葡萄', { color: '#8462AF' }, true),
    P('hair5', '湖蓝', { color: '#4A90B8' }, true),
    P('hair6', '樱粉', { color: '#F28BB4' }, true),
    P('hair7', '奶金', { color: '#EED49A' }, true),
    P('hair8', '薄荷', { color: '#62BFA0' }, true),
    P('hair9', '雾灰', { color: '#8FA3B8' })
  ],
  eyes: [
    P('round', '圆眼', { shape: 'round' }),
    P('almond', '杏眼', { shape: 'almond' }),
    P('dot', '豆豆眼', { shape: 'dot' }),
    P('sparkle', '星星眼', { shape: 'sparkle' }, true),
    P('tsurime', '吊眼', { shape: 'tsurime' }),
    P('tareme', '垂眼', { shape: 'tareme' }),
    P('heart', '爱心眼', { shape: 'heart' }, true),
    P('longlash', '长睫眼', { shape: 'longlash' })
  ],
  brows: [
    P('soft', '柔眉', { shape: 'soft' }),
    P('straight', '平眉', { shape: 'straight' }),
    P('arched', '挑眉', { shape: 'arched' }),
    P('thick', '粗眉', { shape: 'thick' }),
    P('thin', '细眉', { shape: 'thin' }),
    P('worried', '八字眉', { shape: 'worried' })
  ],
  mouth: [
    P('smile', '微笑嘴', { shape: 'smile' }),
    P('grin', '露齿笑', { shape: 'grin' }),
    P('cat', '猫嘴', { shape: 'cat' }),
    P('smallo', '小圆嘴', { shape: 'smallo' }),
    P('flat', '平嘴', { shape: 'flat' }),
    P('pout', '嘟嘟嘴', { shape: 'pout' })
  ],
  outfit: [
    P('tee', '条纹衫', { shape: 'tee' }),
    P('hood', '连帽衫', { shape: 'hood' }),
    P('sweater', '毛衣', { shape: 'sweater' }),
    P('shirt', '白领衫', { shape: 'shirt' }),
    P('bib', '背带裤', { shape: 'bib' }),
    P('sailor', '水手服', { shape: 'sailor' }),
    P('jacket', '运动外套', { shape: 'jacket' }),
    P('cape', '小披风', { shape: 'cape' }, true),
    P('dress', '连衣裙', { shape: 'dress' }, true),
    P('maid', '女仆装', { shape: 'maid' }, true),
    P('school', '学院制服', { shape: 'school' }),
    P('hanfu', '汉服', { shape: 'hanfu' }),
    P('sport', '运动套装', { shape: 'sport' }),
    P('pajama', '睡衣', { shape: 'pajama' })
  ],
  mainColor: [
    P('cloth0', '青柠', { color: '#ACD865' }),
    P('cloth1', '海盐', { color: '#699EEA' }),
    P('cloth2', '西瓜', { color: '#FF7474' }),
    P('cloth3', '薄荷', { color: '#54CDB6' }),
    P('cloth4', '燕麦', { color: '#EEC894' }),
    P('cloth5', '紫藤', { color: '#B699EF' }, true),
    P('cloth6', '橘子', { color: '#FF923F' }, true),
    P('cloth7', '桃花', { color: '#F68BB9' }, true)
  ],
  accessory: [
    P('none', '无', { shape: 'none' }),
    P('bow', '蝴蝶结', { shape: 'bow' }),
    P('bunny', '兔耳帽', { shape: 'bunny' }),
    P('glasses', '圆眼镜', { shape: 'glasses' }),
    P('headphones', '耳机', { shape: 'headphones' }),
    P('star', '星星发卡', { shape: 'star' }),
    P('pin', '发夹', { shape: 'pin' }),
    P('crown', '小皇冠', { shape: 'crown' }, true),
    P('flower', '雏菊', { shape: 'flower' }, true),
    P('beret', '贝雷帽', { shape: 'beret' }),
    P('scarf', '围巾', { shape: 'scarf' }),
    P('halo', '小光环', { shape: 'halo' }, true)
  ],
  temperament: [
    P('soft', '温柔', { blush: 0.45 }),
    P('cool', '酷酷', { blush: 0.2 }),
    P('bright', '灵动', { blush: 0.85 }, true)
  ]
}

// 一键模板 = 预填部件组合（点模板后可继续改任何一项，即成自己的角色）。
const templates = [
  { id: 'taotao', name: '桃桃', desc: '双马尾 · 蝴蝶结',
    config: { face: 'round', skin: 'skin0', hair: 'twintails', hairColor: 'hair3', eyes: 'round', brows: 'soft', mouth: 'grin', outfit: 'sweater', mainColor: 'cloth2', accessory: 'bow', temperament: 'soft' } },
  { id: 'lizi', name: '栗子', desc: '短发眼镜 · 森绿毛衣',
    config: { face: 'oval', skin: 'skin1', hair: 'crop', hairColor: 'hair2', eyes: 'round', brows: 'straight', mouth: 'flat', outfit: 'sweater', mainColor: 'cloth3', accessory: 'glasses', temperament: 'soft' } },
  { id: 'juju', name: '菊菊', desc: '金高马尾 · 背带裤',
    config: { face: 'round', skin: 'skin1', hair: 'highpony', hairColor: 'hair3', eyes: 'almond', brows: 'arched', mouth: 'smile', outfit: 'bib', mainColor: 'cloth4', accessory: 'pin', temperament: 'soft' } },
  { id: 'zixing', name: '紫星', desc: '紫双丸子 · 运动外套',
    config: { face: 'mochi', skin: 'skin0', hair: 'buns', hairColor: 'hair4', eyes: 'round', brows: 'soft', mouth: 'cat', outfit: 'jacket', mainColor: 'cloth5', accessory: 'star', temperament: 'cool' } }
]

const defaultConfig = {}
for (const key of Object.keys(parts)) defaultConfig[key] = parts[key][0].id

function resolveParts(config = {}) {
  const result = {}
  for (const key of Object.keys(parts)) {
    result[key] = parts[key].find(p => p.id === config[key]) || parts[key][0]
  }
  return result
}

function comboCount() {
  return Object.values(parts).reduce((n, g) => n * g.length, 1)
}

const api = { parts, templates, defaultConfig, resolveParts, comboCount }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).avatarParts = api
})()
