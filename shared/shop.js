;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
// 核心状态功能、好友人数、基础表情永不进付费墙。
// 不做试用自动扣费，已购权益不追溯改规则。退款规则明示，沙箱不扣款，无需退款。
// 口径回撤（Wang 2026-12-26 18:22 改定）：照片生成转后期功能、前期不做，
// 创建＝免费部件自搭，商店只卖装扮/风格。「形象生成包」已下架、freeRedo 权益已撤；
// freeRedo 的账号读写保留在 store 层但停用，后期生成上线时再启用。
const rules = [
  '记状态、跟好友互动、用基础表情，永远免费；好友有多少，都不会拿这个卡你。',
  // 商业化红线（SPEC_V3 §9.4，与 never_disappoint R5 同源）：情感动作永不收费。
  '聊天、喂食、陪玩、结伴、记忆、宝物，还有它迎你回来，永远免费：不限量换收费，也不会插广告；收费只卖更多的角色、更好看的装扮和做好的成品内容。',
  '全部商品一次买断：没有试用完偷偷扣费，也没有自动续费。',
  '买过的权益不追溯改规则：以后调价、改版，你已经解锁的照样能用。',
  '现在是沙箱模拟支付，不会真扣你的钱；正式支付接上以后，退款按商店的退款说明来。'
]

const products = [
  // 商店第一位主推选限定装扮包：¥6.9 价格带低、含双丸子/小皇冠等标志性部件，
  // 适合前期低门槛转化；全装扮解锁包 ¥9.9 作第二档承接重度用户。
  { id: 'pack_limited', name: '限定装扮包', type: 'avatar', price: 6.9,
    // juju 保留旧版角色权益。
    benefit: '双丸子、葡萄发色、小披风、小皇冠、桃花主色', grants: ['buns','hair4','cape','crown','cloth7','juju'] },
  // 原「重生成/新风格包」改口径为纯风格/装扮组合包，与生成无关；
  // id 保留 pack_actions：状态特殊动作权益（web/data、saveAvatar 等）按此 id 判断，不可改名。
  { id: 'pack_actions', name: '风格装扮组合包', type: 'action', price: 3.9,
    benefit: '卡面、贴纸、特殊动作配成一套，不用自己一件件凑', grants: ['pack_actions'] },
  { id: 'pack_all', name: '全装扮解锁包', type: 'avatar', price: 9.9,
    benefit: '衣柜一次全开：所有装扮随便穿，不用再单件解锁', grants: ['pack_all'] },
  // 差距审计第二轮补齐方案商品表 (V3 §9.2): 限定角色包与历史回顾包。
  // 限定角色包的权益落点是「限定配色」: 全部物种各有一款星云限定配色
  // (species colors 中 limited:true), 由 store.setIllustrated 在保存时按
  // char_limited 权益把关, 未解锁选不了、存不进。
  { id: 'pack_character', name: '限定角色包', type: 'character', price: 6.9,
    benefit: '每只崽都多一套星云配色，领养和换装时就能选', grants: ['char_limited'] },
  // 历史回顾包方案价带为「待定」, 本轮定价 ¥3.9 与风格组合包同带;
  // 权益落点是独立的年度回顾页 (Web #/review 、小程序 pages/review),
  // 表情库本身的基础月度小结永远免费, 不进付费墙 (付费墙红线不动)。
  { id: 'pack_history', name: '历史回顾包', type: 'feature', price: 3.9,
    benefit: '把这一年做成一本小册子：每个月什么样、哪种状态最多、连着记了多少天', grants: ['pack_history'] }
]

// 已下架商品的等值迁移：旧「形象生成包 pack_image ¥9.9」订单支付时迁移为等值装扮权益
// （全装扮解锁包 grants），保证历史订单可正常结算、已购判断不报错。
const legacyMigration = {
  pack_image: { grants: ['pack_all'], note: '形象生成包已下架，订单等值迁移为全装扮解锁包权益' }
}

function isPartUnlocked(part, unlockedIds = []) {
  const ids = new Set(unlockedIds)
  return !part.paid || ids.has('pack_all') || ids.has(part.id)
}

function isOwned(product, unlockedIds = []) {
  return product.grants.every(id => unlockedIds.includes(id)) ||
    (product.type === 'avatar' && unlockedIds.includes('pack_all'))
}

let sequence = 0
function createOrder(productId, userId, orderNo = 'demo-' + Date.now() + '-' + ++sequence) {
  const product = products.find(p => p.id === productId)
  if (!product || !userId) throw new Error('商品或用户无效')
  return { orderNo, userId, productId, name: product.name, type: product.type,
    price: product.price, benefit: product.benefit, createdAt: new Date().toISOString(),
    paymentStatus: 'pending', paidAt: null, callbackResult: null, refundStatus: 'none', unlockedIds: [] }
}

// 返回已支付订单及本次权益。账号持久化由 store.sandboxPay 完成。
function sandboxPay(order) {
  const product = products.find(p => p.id === order.productId)
  const legacy = legacyMigration[order.productId]
  if (!product && !legacy) throw new Error('订单无效')
  if (product && order.price !== product.price) throw new Error('订单无效')
  if (order.refundStatus !== 'none') throw new Error('订单无效')
  if (order.paymentStatus === 'paid') return order
  if (order.paymentStatus !== 'pending') throw new Error('订单不可支付')
  if (!product) {
    return { ...order, paymentStatus: 'paid', paidAt: new Date().toISOString(),
      callbackResult: { sandbox: true, success: true, migratedFrom: order.productId, note: legacy.note },
      unlockedIds: legacy.grants.slice() }
  }
  return { ...order, paymentStatus: 'paid', paidAt: new Date().toISOString(),
    callbackResult: { sandbox: true, success: true }, unlockedIds: product.grants.slice() }
}

const payAdapter = {
  // TODO: 真实支付需要 AppID、主体、商户号，服务端核验回调后发放权益。
  pay(order) { throw new Error('当前仅支持沙箱体验，不产生真实扣款') }
}

const GIFT_TTL_MS = 24 * 3600 * 1000

function createGift(productId, senderId, recipientId, giftId) {
  if (!senderId || !recipientId || !String(senderId).trim() || !String(recipientId).trim()) {
    throw new Error('送礼人和受赠人不能为空')
  }
  if (senderId === recipientId) throw new Error('不能送给自己')
  const order = createOrder(productId, senderId)
  return {
    giftId: giftId ?? 'gift-' + order.orderNo, order, senderId, recipientId,
    productId, name: order.name, price: order.price, status: 'unpaid',
    createdAt: order.createdAt, paidAt: null, expiresAt: null, claimedAt: null,
    grants: [], refundStatus: 'none'
  }
}

function payGift(gift) {
  if (gift.status !== 'unpaid') return gift
  // 仅模拟支付，不向送礼人账号写入订单权益。
  gift.order = sandboxPay(gift.order)
  gift.paidAt = gift.order.paidAt
  gift.expiresAt = new Date(Date.parse(gift.paidAt) + GIFT_TTL_MS).toISOString()
  gift.status = 'pending_claim'
  return gift
}

function refundGift(gift, status) {
  gift.status = status
  gift.refundStatus = 'refunded'
  gift.order.refundStatus = 'refunded'
}

function expireGift(gift, atMs = Date.now()) {
  if (gift.status !== 'pending_claim' || !(atMs > Date.parse(gift.expiresAt))) return false
  refundGift(gift, 'expired')
  return true
}

function claimGift(gift, claimerId, recipientUnlockedIds = [], atMs = Date.now()) {
  if (claimerId !== gift.recipientId) throw new Error('只能由受赠人领取')
  if (gift.status === 'claimed') throw new Error('礼物已领取')
  if (gift.status !== 'pending_claim') throw new Error('礼物不可领取')
  if (expireGift(gift, atMs)) return { gift, grants: [], outcome: 'expired_refunded' }

  const product = products.find(p => p.id === gift.productId)
  if (isOwned(product, recipientUnlockedIds)) {
    refundGift(gift, 'already_owned')
    return { gift, grants: [], outcome: 'already_owned_refunded' }
  }
  gift.claimedAt = new Date(atMs).toISOString()
  gift.status = 'claimed'
  gift.grants = product.grants.slice()
  return { gift, grants: gift.grants.slice(), outcome: 'claimed' }
}

function giftViewFor(gift, viewerId) {
  // 不采集地址或电话，视图只选取下列字段，结构上保证送礼人看不到受赠人地址类信息。
  const { giftId, productId, name, price, status, expiresAt, senderId, recipientId } = gift
  const view = { giftId, productId, name, price, status, expiresAt }
  if (viewerId === senderId) return view
  if (viewerId === recipientId) return { ...view, senderId }
  throw new Error('无权查看礼物')
}

const api = { products, rules, legacyMigration, isOwned, isPartUnlocked, createOrder, sandboxPay, payAdapter,
  GIFT_TTL_MS, createGift, payGift, claimGift, expireGift, giftViewFor }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).shop = api
})()
