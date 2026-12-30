;(function () {
// 目录转正单品 (第二波 30 + 第三波 40 + 第四波 54 + 第五波 10 = 134 件；
// 修复波二 (2026-12-30) 追加 27 件 = 162 件: classic/identity 矢量 mark 件的
// 成品版 (MBTI 标志配件 15 + 星座符号挂件 12), 见 docs/shots_fix2/DONE.md；
// 2026-12-29 回版波追加 cat_fx_03 雪花飘飘加密粒子后过特效门转正 = 135 件): 从 docs/catalog/
// items.json 候选池按高频优先级选出, 已按肉色+3D 定版风格真渲染并过
// 单品质检门 (tools/qc_items.py) 与目检对版, 成品图在 assets/dress_items/
// (fx 件 image 指向透明底正本, 奶油底图记 displayImage)。
// 与 illustratedAvatar.accessories / identity.ITEMS 同属 dress 装扮体系:
// category:'rendered', 每件带 image 指向成品图 (不再是示意图标)。
// 替补库存: cat_hand_09 钓鱼竿 / cat_hand_10 棒棒糖已渲染过门但未进本目录,
// 名单见 shared/rendered_dress.json 与 docs/shots_backend2/DONE.md。
const ITEMS = [
  {"id": "cat_hat_01", "name": "奶油草莓帽", "category": "rendered", "catalogCategory": "hat", "slot": "head", "mark": "🍓", "image": "assets/dress_items/cat_hat_01.webp"},
  {"id": "cat_hat_02", "name": "渔夫遮阳帽", "category": "rendered", "catalogCategory": "hat", "slot": "head", "mark": "👒", "image": "assets/dress_items/cat_hat_02.webp"},
  {"id": "cat_hat_03", "name": "棒球小帽", "category": "rendered", "catalogCategory": "hat", "slot": "head", "mark": "🧢", "image": "assets/dress_items/cat_hat_03.webp"},
  {"id": "cat_hat_04", "name": "贝雷帽", "category": "rendered", "catalogCategory": "hat", "slot": "head", "mark": "🎨", "image": "assets/dress_items/cat_hat_04.webp"},
  {"id": "cat_hat_05", "name": "毛线针织帽", "category": "rendered", "catalogCategory": "hat", "slot": "head", "mark": "🧶", "image": "assets/dress_items/cat_hat_05.webp"},
  {"id": "cat_hat_06", "name": "星星发箍帽", "category": "rendered", "catalogCategory": "hat", "slot": "head", "mark": "⭐", "image": "assets/dress_items/cat_hat_06.webp"},
  {"id": "cat_hat_07", "name": "皇冠小帽", "category": "rendered", "catalogCategory": "hat", "slot": "head", "mark": "👑", "image": "assets/dress_items/cat_hat_07.webp"},
  {"id": "cat_hat_08", "name": "厨师高帽", "category": "rendered", "catalogCategory": "hat", "slot": "head", "mark": "👨‍🍳", "image": "assets/dress_items/cat_hat_08.webp"},
  {"id": "cat_hat_09", "name": "睡帽软角", "category": "rendered", "catalogCategory": "hat", "slot": "head", "mark": "🌙", "image": "assets/dress_items/cat_hat_09.webp"},
  {"id": "cat_hat_10", "name": "花环头冠", "category": "rendered", "catalogCategory": "hat", "slot": "head", "mark": "🌸", "image": "assets/dress_items/cat_hat_10.webp"},
  {"id": "cat_hat_11", "name": "牛仔宽檐帽", "category": "rendered", "catalogCategory": "hat", "slot": "head", "mark": "🤠", "image": "assets/dress_items/cat_hat_11.webp"},
  {"id": "cat_hat_12", "name": "圣诞小红帽", "category": "rendered", "catalogCategory": "hat", "slot": "head", "mark": "🎅", "image": "assets/dress_items/cat_hat_12.webp"},
  {"id": "cat_face_01", "name": "圆框眼镜", "category": "rendered", "catalogCategory": "face", "slot": "face", "mark": "👓", "image": "assets/dress_items/cat_face_01.webp"},
  {"id": "cat_face_02", "name": "墨镜耍酷", "category": "rendered", "catalogCategory": "face", "slot": "face", "mark": "🕶️", "image": "assets/dress_items/cat_face_02.webp"},
  {"id": "cat_face_03", "name": "星星墨镜", "category": "rendered", "catalogCategory": "face", "slot": "face", "mark": "🤩", "image": "assets/dress_items/cat_face_03.webp"},
  {"id": "cat_face_04", "name": "爱心眼镜", "category": "rendered", "catalogCategory": "face", "slot": "face", "mark": "😍", "image": "assets/dress_items/cat_face_04.webp"},
  {"id": "cat_face_05", "name": "单片眼镜", "category": "rendered", "catalogCategory": "face", "slot": "face", "mark": "🧐", "image": "assets/dress_items/cat_face_05.webp"},
  {"id": "cat_face_06", "name": "睡眠眼罩", "category": "rendered", "catalogCategory": "face", "slot": "face", "mark": "😴", "image": "assets/dress_items/cat_face_06.webp"},
  {"id": "cat_face_07", "name": "腮红贴贴", "category": "rendered", "catalogCategory": "face", "slot": "face", "mark": "🌸", "image": "assets/dress_items/cat_face_07.webp", "padTop": 1.7},
  {"id": "cat_face_08", "name": "小胡子贴", "category": "rendered", "catalogCategory": "face", "slot": "face", "mark": "🥸", "image": "assets/dress_items/cat_face_08.webp", "padTop": 1.401},
  {"id": "cat_face_09", "name": "创可贴脸贴", "category": "rendered", "catalogCategory": "face", "slot": "face", "mark": "🩹", "image": "assets/dress_items/cat_face_09.webp", "padTop": 0.9},
  {"id": "cat_face_10", "name": "泪痣小星", "category": "rendered", "catalogCategory": "face", "slot": "face", "mark": "💧", "image": "assets/dress_items/cat_face_10.webp", "padTop": 0.699},
  {"id": "cat_hand_01", "name": "冰淇淋筒", "category": "rendered", "catalogCategory": "hand", "slot": "hand", "mark": "🍦", "image": "assets/dress_items/cat_hand_01.webp"},
  {"id": "cat_hand_02", "name": "珍珠奶茶", "category": "rendered", "catalogCategory": "hand", "slot": "hand", "mark": "🧋", "image": "assets/dress_items/cat_hand_02.webp"},
  {"id": "cat_hand_03", "name": "小旗子", "category": "rendered", "catalogCategory": "hand", "slot": "hand", "mark": "🚩", "image": "assets/dress_items/cat_hand_03.webp"},
  {"id": "cat_hand_04", "name": "魔法棒", "category": "rendered", "catalogCategory": "hand", "slot": "hand", "mark": "🪄", "image": "assets/dress_items/cat_hand_04.webp"},
  {"id": "cat_hand_05", "name": "气球小狗", "category": "rendered", "catalogCategory": "hand", "slot": "hand", "mark": "🎈", "image": "assets/dress_items/cat_hand_05.webp"},
  {"id": "cat_hand_06", "name": "书本一册", "category": "rendered", "catalogCategory": "hand", "slot": "hand", "mark": "📖", "image": "assets/dress_items/cat_hand_06.webp"},
  {"id": "cat_hand_07", "name": "麦克风", "category": "rendered", "catalogCategory": "hand", "slot": "hand", "mark": "🎤", "image": "assets/dress_items/cat_hand_07.webp"},
  {"id": "cat_hand_08", "name": "小提琴", "category": "rendered", "catalogCategory": "hand", "slot": "hand", "mark": "🎻", "image": "assets/dress_items/cat_hand_08.webp"},
  {"id": "cat_outfit_01", "name": "列车员制服套装", "category": "rendered", "catalogCategory": "outfit", "slot": "body", "mark": "🚂", "image": "assets/dress_items/cat_outfit_01.webp"},
  {"id": "cat_outfit_02", "name": "森林漫步套装", "category": "rendered", "catalogCategory": "outfit", "slot": "body", "mark": "🌲", "image": "assets/dress_items/cat_outfit_02.webp"},
  {"id": "cat_outfit_03", "name": "草莓奶油裙装", "category": "rendered", "catalogCategory": "outfit", "slot": "body", "mark": "🍰", "image": "assets/dress_items/cat_outfit_03.webp"},
  {"id": "cat_outfit_04", "name": "水手服套装", "category": "rendered", "catalogCategory": "outfit", "slot": "body", "mark": "⚓", "image": "assets/dress_items/cat_outfit_04.webp"},
  {"id": "cat_outfit_05", "name": "恐龙连体装", "category": "rendered", "catalogCategory": "outfit", "slot": "body", "mark": "🦖", "image": "assets/dress_items/cat_outfit_05.webp"},
  {"id": "cat_outfit_06", "name": "蜜蜂条纹装", "category": "rendered", "catalogCategory": "outfit", "slot": "body", "mark": "🐝", "image": "assets/dress_items/cat_outfit_06.webp"},
  {"id": "cat_outfit_07", "name": "宇航员套装", "category": "rendered", "catalogCategory": "outfit", "slot": "body", "mark": "🚀", "image": "assets/dress_items/cat_outfit_07.webp"},
  {"id": "cat_outfit_08", "name": "小厨师围裙装", "category": "rendered", "catalogCategory": "outfit", "slot": "body", "mark": "🍳", "image": "assets/dress_items/cat_outfit_08.webp"},
  {"id": "cat_outfit_09", "name": "雨衣小黄鸭装", "category": "rendered", "catalogCategory": "outfit", "slot": "body", "mark": "🦆", "image": "assets/dress_items/cat_outfit_09.webp"},
  {"id": "cat_outfit_10", "name": "睡衣星星装", "category": "rendered", "catalogCategory": "outfit", "slot": "body", "mark": "🌟", "image": "assets/dress_items/cat_outfit_10.webp"},
  {"id": "cat_pack_01", "name": "小熊背包", "category": "rendered", "catalogCategory": "pack", "slot": "back", "mark": "🎒", "image": "assets/dress_items/cat_pack_01.webp"},
  {"id": "cat_pack_02", "name": "翅膀小书包", "category": "rendered", "catalogCategory": "pack", "slot": "back", "mark": "🪽", "image": "assets/dress_items/cat_pack_02.webp"},
  {"id": "cat_pack_03", "name": "胡萝卜斜挎包", "category": "rendered", "catalogCategory": "pack", "slot": "back", "mark": "🥕", "image": "assets/dress_items/cat_pack_03.webp"},
  {"id": "cat_pack_04", "name": "星星单肩包", "category": "rendered", "catalogCategory": "pack", "slot": "back", "mark": "👜", "image": "assets/dress_items/cat_pack_04.webp"},
  {"id": "cat_pack_05", "name": "相机小包", "category": "rendered", "catalogCategory": "pack", "slot": "back", "mark": "📷", "image": "assets/dress_items/cat_pack_05.webp"},
  {"id": "cat_pack_06", "name": "气球一束", "category": "rendered", "catalogCategory": "pack", "slot": "back", "mark": "🎈", "image": "assets/dress_items/cat_pack_06.webp"},
  {"id": "cat_pack_07", "name": "雨伞背带", "category": "rendered", "catalogCategory": "pack", "slot": "back", "mark": "☂️", "image": "assets/dress_items/cat_pack_07.webp"},
  {"id": "cat_pack_08", "name": "画板背夹", "category": "rendered", "catalogCategory": "pack", "slot": "back", "mark": "🖼️", "image": "assets/dress_items/cat_pack_08.webp"},
  {"id": "cat_neck_01", "name": "红围巾", "category": "rendered", "catalogCategory": "neck", "slot": "neck", "mark": "🧣", "image": "assets/dress_items/cat_neck_01.webp"},
  {"id": "cat_neck_02", "name": "珊瑚粉领结", "category": "rendered", "catalogCategory": "neck", "slot": "neck", "mark": "🎀", "image": "assets/dress_items/cat_neck_02.webp"},
  {"id": "cat_neck_03", "name": "红绳金铃铛项圈", "category": "rendered", "catalogCategory": "neck", "slot": "neck", "mark": "🔔", "image": "assets/dress_items/cat_neck_03.webp"},
  {"id": "cat_neck_04", "name": "珍珠小项链", "category": "rendered", "catalogCategory": "neck", "slot": "neck", "mark": "📿", "image": "assets/dress_items/cat_neck_04.webp"},
  {"id": "cat_neck_05", "name": "星星吊坠链", "category": "rendered", "catalogCategory": "neck", "slot": "neck", "mark": "⭐", "image": "assets/dress_items/cat_neck_05.webp"},
  {"id": "cat_neck_06", "name": "花环围脖", "category": "rendered", "catalogCategory": "neck", "slot": "neck", "mark": "🌼", "image": "assets/dress_items/cat_neck_06.webp"},
  {"id": "cat_neck_07", "name": "格纹小围巾", "category": "rendered", "catalogCategory": "neck", "slot": "neck", "mark": "🧣", "image": "assets/dress_items/cat_neck_07.webp"},
  {"id": "cat_neck_08", "name": "小领结黑缎", "category": "rendered", "catalogCategory": "neck", "slot": "neck", "mark": "🎩", "image": "assets/dress_items/cat_neck_08.webp"},
  {"id": "cat_wing_01", "name": "小蝴蝶翅膀", "category": "rendered", "catalogCategory": "wing", "slot": "back", "mark": "🦋", "image": "assets/dress_items/cat_wing_01.webp"},
  {"id": "cat_wing_02", "name": "天使小翅膀", "category": "rendered", "catalogCategory": "wing", "slot": "back", "mark": "👼", "image": "assets/dress_items/cat_wing_02.webp"},
  {"id": "cat_wing_03", "name": "恶魔小翅膀", "category": "rendered", "catalogCategory": "wing", "slot": "back", "mark": "😈", "image": "assets/dress_items/cat_wing_03.webp"},
  {"id": "cat_wing_04", "name": "蜜蜂翅膀", "category": "rendered", "catalogCategory": "wing", "slot": "back", "mark": "🐝", "image": "assets/dress_items/cat_wing_04.webp"},
  {"id": "cat_wing_05", "name": "星星尾巴", "category": "rendered", "catalogCategory": "wing", "slot": "back", "mark": "🌠", "image": "assets/dress_items/cat_wing_05.webp"},
  {"id": "cat_wing_06", "name": "松鼠大尾巴", "category": "rendered", "catalogCategory": "wing", "slot": "back", "mark": "🐿️", "image": "assets/dress_items/cat_wing_06.webp"},
  {"id": "cat_wing_07", "name": "小恐龙尾巴", "category": "rendered", "catalogCategory": "wing", "slot": "back", "mark": "🦕", "image": "assets/dress_items/cat_wing_07.webp"},
  {"id": "cat_wing_08", "name": "彩虹拖尾", "category": "rendered", "catalogCategory": "wing", "slot": "back", "mark": "🌈", "image": "assets/dress_items/cat_wing_08.webp"},
  {"id": "cat_furniture_01", "name": "云朵小床", "category": "rendered", "catalogCategory": "furniture", "slot": "room", "mark": "🛏️", "image": "assets/dress_items/cat_furniture_01.webp"},
  {"id": "cat_furniture_02", "name": "蘑菇小凳", "category": "rendered", "catalogCategory": "furniture", "slot": "room", "mark": "🍄", "image": "assets/dress_items/cat_furniture_02.webp"},
  {"id": "cat_furniture_03", "name": "书架满满", "category": "rendered", "catalogCategory": "furniture", "slot": "room", "mark": "📚", "image": "assets/dress_items/cat_furniture_03.webp"},
  {"id": "cat_furniture_04", "name": "茶几下午茶", "category": "rendered", "catalogCategory": "furniture", "slot": "room", "mark": "🫖", "image": "assets/dress_items/cat_furniture_04.webp"},
  {"id": "cat_furniture_05", "name": "落地小灯", "category": "rendered", "catalogCategory": "furniture", "slot": "room", "mark": "💡", "image": "assets/dress_items/cat_furniture_05.webp"},
  {"id": "cat_furniture_06", "name": "地毯圆圆", "category": "rendered", "catalogCategory": "furniture", "slot": "room", "mark": "🧶", "image": "assets/dress_items/cat_furniture_06.webp"},
  {"id": "cat_hair_01", "name": "呆毛翘翘", "category": "rendered", "catalogCategory": "hair", "slot": "head", "mark": "〰️", "image": "assets/dress_items/cat_hair_01.webp"},
  {"id": "cat_hair_02", "name": "双丸子头", "category": "rendered", "catalogCategory": "hair", "slot": "head", "mark": "🍡", "image": "assets/dress_items/cat_hair_02.webp"},
  {"id": "cat_hair_03", "name": "蝴蝶结发带", "category": "rendered", "catalogCategory": "hair", "slot": "head", "mark": "🎀", "image": "assets/dress_items/cat_hair_03.webp"},
  {"id": "cat_hair_04", "name": "爆炸蓬蓬头", "category": "rendered", "catalogCategory": "hair", "slot": "head", "mark": "💥", "image": "assets/dress_items/cat_hair_04.webp"},
  {"id": "cat_hair_05", "name": "小辫子一对", "category": "rendered", "catalogCategory": "hair", "slot": "head", "mark": "🪢", "image": "assets/dress_items/cat_hair_05.webp"},
  {"id": "cat_hair_06", "name": "星星发夹组", "category": "rendered", "catalogCategory": "hair", "slot": "head", "mark": "✨", "image": "assets/dress_items/cat_hair_06.webp"},
  {"id": "cat_hair_07", "name": "彩虹挑染撮", "category": "rendered", "catalogCategory": "hair", "slot": "head", "mark": "🌈", "image": "assets/dress_items/cat_hair_07.webp"},
  {"id": "cat_hair_08", "name": "猫耳发箍", "category": "rendered", "catalogCategory": "hair", "slot": "head", "mark": "🐱", "image": "assets/dress_items/cat_hair_08.webp"},
  {"id": "cat_id_zodiac_badge_01", "name": "白羊座胸标", "category": "rendered", "catalogCategory": "id_zodiac_badge", "slot": "chest", "mark": "♈", "image": "assets/dress_items/cat_id_zodiac_badge_01.webp"},
  {"id": "cat_id_zodiac_badge_02", "name": "金牛座胸标", "category": "rendered", "catalogCategory": "id_zodiac_badge", "slot": "chest", "mark": "♉", "image": "assets/dress_items/cat_id_zodiac_badge_02.webp"},
  {"id": "cat_id_zodiac_badge_03", "name": "双子座胸标", "category": "rendered", "catalogCategory": "id_zodiac_badge", "slot": "chest", "mark": "♊", "image": "assets/dress_items/cat_id_zodiac_badge_03.webp"},
  {"id": "cat_id_zodiac_badge_04", "name": "巨蟹座胸标", "category": "rendered", "catalogCategory": "id_zodiac_badge", "slot": "chest", "mark": "♋", "image": "assets/dress_items/cat_id_zodiac_badge_04.webp"},
  {"id": "cat_id_zodiac_badge_05", "name": "狮子座胸标", "category": "rendered", "catalogCategory": "id_zodiac_badge", "slot": "chest", "mark": "♌", "image": "assets/dress_items/cat_id_zodiac_badge_05.webp"},
  {"id": "cat_id_zodiac_badge_06", "name": "处女座胸标", "category": "rendered", "catalogCategory": "id_zodiac_badge", "slot": "chest", "mark": "♍", "image": "assets/dress_items/cat_id_zodiac_badge_06.webp"},
  {"id": "cat_id_zodiac_badge_07", "name": "天秤座胸标", "category": "rendered", "catalogCategory": "id_zodiac_badge", "slot": "chest", "mark": "♎", "image": "assets/dress_items/cat_id_zodiac_badge_07.webp"},
  {"id": "cat_id_zodiac_badge_08", "name": "天蝎座胸标", "category": "rendered", "catalogCategory": "id_zodiac_badge", "slot": "chest", "mark": "♏", "image": "assets/dress_items/cat_id_zodiac_badge_08.webp"},
  {"id": "cat_id_zodiac_badge_09", "name": "射手座胸标", "category": "rendered", "catalogCategory": "id_zodiac_badge", "slot": "chest", "mark": "♐", "image": "assets/dress_items/cat_id_zodiac_badge_09.webp"},
  {"id": "cat_id_zodiac_badge_10", "name": "摩羯座胸标", "category": "rendered", "catalogCategory": "id_zodiac_badge", "slot": "chest", "mark": "♑", "image": "assets/dress_items/cat_id_zodiac_badge_10.webp"},
  {"id": "cat_id_zodiac_badge_11", "name": "水瓶座胸标", "category": "rendered", "catalogCategory": "id_zodiac_badge", "slot": "chest", "mark": "♒", "image": "assets/dress_items/cat_id_zodiac_badge_11.webp"},
  {"id": "cat_id_zodiac_badge_12", "name": "双鱼座胸标", "category": "rendered", "catalogCategory": "id_zodiac_badge", "slot": "chest", "mark": "♓", "image": "assets/dress_items/cat_id_zodiac_badge_12.webp"},
  {"id": "cat_id_mbti_badge_01", "name": "INTJ 紫老头挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_01.webp"},
  {"id": "cat_id_mbti_badge_02", "name": "INTP 瓶子姐挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_02.webp"},
  {"id": "cat_id_mbti_badge_03", "name": "ENTJ 大姐头挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_03.webp"},
  {"id": "cat_id_mbti_badge_04", "name": "ENTP 骨折眉毛挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_04.webp"},
  {"id": "cat_id_mbti_badge_05", "name": "INFJ 绿老头挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_05.webp"},
  {"id": "cat_id_mbti_badge_06", "name": "INFP 小蝴蝶挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_06.webp"},
  {"id": "cat_id_mbti_badge_07", "name": "ENFJ 宝剑哥挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_07.webp"},
  {"id": "cat_id_mbti_badge_08", "name": "ENFP 快乐小狗挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_08.webp"},
  {"id": "cat_id_mbti_badge_09", "name": "ISTJ 蓝老头挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_09.webp"},
  {"id": "cat_id_mbti_badge_10", "name": "ISFJ 小护士挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_10.webp"},
  {"id": "cat_id_mbti_badge_11", "name": "ESTJ 尺子姐挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_11.webp"},
  {"id": "cat_id_mbti_badge_12", "name": "ESFJ 男妈妈挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_12.webp"},
  {"id": "cat_id_mbti_badge_13", "name": "ISTP 电钻哥挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_13.webp"},
  {"id": "cat_id_mbti_badge_14", "name": "ISFP 小画家挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_14.webp"},
  {"id": "cat_id_mbti_badge_15", "name": "ESTP 墨镜哥挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_15.webp"},
  {"id": "cat_id_mbti_badge_16", "name": "ESFP 锤子姐挂座胸标", "category": "rendered", "catalogCategory": "id_mbti_badge", "slot": "chest", "mark": "🏷️", "image": "assets/dress_items/cat_id_mbti_badge_16.webp"},
  {"id": "cat_fx_01", "name": "星星环绕", "category": "rendered", "catalogCategory": "fx", "slot": "fx", "mark": "✨", "image": "assets/dress_items/cat_fx_01.png", "displayImage": "assets/dress_items/cat_fx_01.webp"},
  {"id": "cat_fx_02", "name": "花瓣飘落", "category": "rendered", "catalogCategory": "fx", "slot": "fx", "mark": "🌸", "image": "assets/dress_items/cat_fx_02.png", "displayImage": "assets/dress_items/cat_fx_02.webp"},
  {"id": "cat_fx_03", "name": "雪花飘飘", "category": "rendered", "catalogCategory": "fx", "slot": "fx", "mark": "❄️", "image": "assets/dress_items/cat_fx_03.png", "displayImage": "assets/dress_items/cat_fx_03.webp"},
  {"id": "cat_fx_04", "name": "泡泡环绕", "category": "rendered", "catalogCategory": "fx", "slot": "fx", "mark": "🫧", "image": "assets/dress_items/cat_fx_04.png", "displayImage": "assets/dress_items/cat_fx_04.webp"},
  {"id": "cat_fx_05", "name": "爱心浮动", "category": "rendered", "catalogCategory": "fx", "slot": "fx", "mark": "💗", "image": "assets/dress_items/cat_fx_05.png", "displayImage": "assets/dress_items/cat_fx_05.webp"},
  {"id": "cat_fx_06", "name": "音符跳动", "category": "rendered", "catalogCategory": "fx", "slot": "fx", "mark": "🎵", "image": "assets/dress_items/cat_fx_06.png", "displayImage": "assets/dress_items/cat_fx_06.webp"},
  {"id": "cat_fx_07", "name": "彩虹光晕", "category": "rendered", "catalogCategory": "fx", "slot": "fx", "mark": "🌈", "image": "assets/dress_items/cat_fx_07.png", "displayImage": "assets/dress_items/cat_fx_07.webp"},
  {"id": "cat_gesture_01", "name": "挥手打招呼", "category": "rendered", "catalogCategory": "gesture", "slot": "pose", "mark": "👋", "image": "assets/dress_items/cat_gesture_01.webp"},
  {"id": "cat_gesture_02", "name": "双手比心", "category": "rendered", "catalogCategory": "gesture", "slot": "pose", "mark": "🫶", "image": "assets/dress_items/cat_gesture_02.webp"},
  {"id": "cat_gesture_03", "name": "抱抱张开手", "category": "rendered", "catalogCategory": "gesture", "slot": "pose", "mark": "🤗", "image": "assets/dress_items/cat_gesture_03.webp"},
  {"id": "cat_gesture_04", "name": "蹦跳庆祝", "category": "rendered", "catalogCategory": "gesture", "slot": "pose", "mark": "🎉", "image": "assets/dress_items/cat_gesture_04.webp"},
  {"id": "cat_gesture_05", "name": "托腮思考", "category": "rendered", "catalogCategory": "gesture", "slot": "pose", "mark": "🤔", "image": "assets/dress_items/cat_gesture_05.webp"},
  {"id": "cat_gesture_06", "name": "敬礼端正", "category": "rendered", "catalogCategory": "gesture", "slot": "pose", "mark": "🫡", "image": "assets/dress_items/cat_gesture_06.webp"},
  {"id": "cat_gesture_07", "name": "叉腰得意", "category": "rendered", "catalogCategory": "gesture", "slot": "pose", "mark": "😤", "image": "assets/dress_items/cat_gesture_07.webp"},
  {"id": "cat_gesture_08", "name": "捂嘴偷笑", "category": "rendered", "catalogCategory": "gesture", "slot": "pose", "mark": "🤭", "image": "assets/dress_items/cat_gesture_08.webp"},
  {"id": "cat_gesture_09", "name": "伸懒腰", "category": "rendered", "catalogCategory": "gesture", "slot": "pose", "mark": "🥱", "image": "assets/dress_items/cat_gesture_09.webp"},
  {"id": "cat_gesture_10", "name": "原地转圈", "category": "rendered", "catalogCategory": "gesture", "slot": "pose", "mark": "🌀", "image": "assets/dress_items/cat_gesture_10.webp"},
  {"id": "cat_gesture_11", "name": "鞠躬道谢", "category": "rendered", "catalogCategory": "gesture", "slot": "pose", "mark": "🙇", "image": "assets/dress_items/cat_gesture_11.webp"},
  {"id": "cat_gesture_12", "name": "飞吻送出", "category": "rendered", "catalogCategory": "gesture", "slot": "pose", "mark": "😘", "image": "assets/dress_items/cat_gesture_12.webp"},
  {"id": "cat_fx_08", "name": "萤火点点", "category": "rendered", "catalogCategory": "fx", "slot": "fx", "mark": "🌟", "image": "assets/dress_items/cat_fx_08.png", "displayImage": "assets/dress_items/cat_fx_08.webp"},
  {"id": "cat_outfit_13", "name": "冬日毛衣套装", "category": "rendered", "catalogCategory": "outfit", "slot": "body", "mark": "🧥", "image": "assets/dress_items/cat_outfit_13.webp"},
  {"id": "cat_outfit_14", "name": "海岛度假套装", "category": "rendered", "catalogCategory": "outfit", "slot": "body", "mark": "🏝️", "image": "assets/dress_items/cat_outfit_14.webp"},
  {"id": "cat_hand_11", "name": "热狗小吃", "category": "rendered", "catalogCategory": "hand", "slot": "hand", "mark": "🌭", "image": "assets/dress_items/cat_hand_11.webp"},
  {"id": "cat_hand_12", "name": "应援棒", "category": "rendered", "catalogCategory": "hand", "slot": "hand", "mark": "🪇", "image": "assets/dress_items/cat_hand_12.webp"},
  {"id": "cat_furniture_09", "name": "壁挂照片墙", "category": "rendered", "catalogCategory": "furniture", "slot": "room", "mark": "🖼️", "image": "assets/dress_items/cat_furniture_09.webp"},
  {"id": "cat_furniture_10", "name": "猫爬架", "category": "rendered", "catalogCategory": "furniture", "slot": "room", "mark": "🐱", "image": "assets/dress_items/cat_furniture_10.webp"},
  {"id": "cat_furniture_11", "name": "暖炉小火", "category": "rendered", "catalogCategory": "furniture", "slot": "room", "mark": "🔥", "image": "assets/dress_items/cat_furniture_11.webp"},
  {"id": "cat_furniture_12", "name": "吊床摇摇", "category": "rendered", "catalogCategory": "furniture", "slot": "room", "mark": "🌴", "image": "assets/dress_items/cat_furniture_12.webp"},
  {"id": "cat_furniture_07", "name": "窗台花盆", "category": "rendered", "catalogCategory": "furniture", "slot": "room", "mark": "🪴", "image": "assets/dress_items/cat_furniture_07.webp"},
  {"id": "cat_idacc_intj", "name": "紫老头长胡子", "category": "rendered", "catalogCategory": "id_acc", "slot": "neck", "mark": "🧔", "image": "assets/dress_items/cat_idacc_intj.webp"},
  {"id": "cat_idacc_entp", "name": "骨折眉毛贴", "category": "rendered", "catalogCategory": "id_acc", "slot": "face", "mark": "🩹", "image": "assets/dress_items/cat_idacc_entp.webp"},
  {"id": "cat_idacc_istj", "name": "蓝老头圆眼镜", "category": "rendered", "catalogCategory": "id_acc", "slot": "face", "mark": "👓", "image": "assets/dress_items/cat_idacc_istj.webp"},
  {"id": "cat_idacc_estp", "name": "墨镜哥的墨镜", "category": "rendered", "catalogCategory": "id_acc", "slot": "face", "mark": "🕶️", "image": "assets/dress_items/cat_idacc_estp.webp"},
  {"id": "cat_idacc_intp", "name": "瓶子姐的药水瓶", "category": "rendered", "catalogCategory": "id_acc", "slot": "hand", "mark": "🧪", "image": "assets/dress_items/cat_idacc_intp.webp"},
  {"id": "cat_idacc_infj", "name": "绿老头茶杯", "category": "rendered", "catalogCategory": "id_acc", "slot": "hand", "mark": "🍵", "image": "assets/dress_items/cat_idacc_infj.webp"},
  {"id": "cat_idacc_enfj", "name": "宝剑哥的小宝剑", "category": "rendered", "catalogCategory": "id_acc", "slot": "hand", "mark": "🗡️", "image": "assets/dress_items/cat_idacc_enfj.webp"},
  {"id": "cat_idacc_estj", "name": "尺子姐的直尺", "category": "rendered", "catalogCategory": "id_acc", "slot": "hand", "mark": "📏", "image": "assets/dress_items/cat_idacc_estj.webp"},
  {"id": "cat_idacc_istp", "name": "电钻哥的螺丝刀", "category": "rendered", "catalogCategory": "id_acc", "slot": "hand", "mark": "🪛", "image": "assets/dress_items/cat_idacc_istp.webp"},
  {"id": "cat_idacc_isfp", "name": "小画家调色盘", "category": "rendered", "catalogCategory": "id_acc", "slot": "hand", "mark": "🎨", "image": "assets/dress_items/cat_idacc_isfp.webp"},
  {"id": "cat_idacc_esfp", "name": "锤子姐的小锤子", "category": "rendered", "catalogCategory": "id_acc", "slot": "hand", "mark": "🔨", "image": "assets/dress_items/cat_idacc_esfp.webp"},
  {"id": "cat_idacc_entj", "name": "大姐头指挥肩章", "category": "rendered", "catalogCategory": "id_acc", "slot": "chest", "mark": "🎖️", "image": "assets/dress_items/cat_idacc_entj.webp"},
  {"id": "cat_idacc_enfp", "name": "快乐小狗耳朵", "category": "rendered", "catalogCategory": "id_acc", "slot": "head", "mark": "🐶", "image": "assets/dress_items/cat_idacc_enfp.webp"},
  {"id": "cat_idacc_isfj", "name": "小护士十字帽", "category": "rendered", "catalogCategory": "id_acc", "slot": "head", "mark": "✚", "image": "assets/dress_items/cat_idacc_isfj.webp"},
  {"id": "cat_idacc_esfj", "name": "小蛋糕围裙", "category": "rendered", "catalogCategory": "id_acc", "slot": "body", "mark": "🧁", "image": "assets/dress_items/cat_idacc_esfj.webp"},
  {"id": "cat_idpen_aries", "name": "白羊座符号挂件", "category": "rendered", "catalogCategory": "id_pendant", "slot": "chest", "mark": "♈", "image": "assets/dress_items/cat_idpen_aries.webp"},
  {"id": "cat_idpen_taurus", "name": "金牛座符号挂件", "category": "rendered", "catalogCategory": "id_pendant", "slot": "chest", "mark": "♉", "image": "assets/dress_items/cat_idpen_taurus.webp"},
  {"id": "cat_idpen_gemini", "name": "双子座符号挂件", "category": "rendered", "catalogCategory": "id_pendant", "slot": "chest", "mark": "♊", "image": "assets/dress_items/cat_idpen_gemini.webp"},
  {"id": "cat_idpen_cancer", "name": "巨蟹座符号挂件", "category": "rendered", "catalogCategory": "id_pendant", "slot": "chest", "mark": "♋", "image": "assets/dress_items/cat_idpen_cancer.webp"},
  {"id": "cat_idpen_leo", "name": "狮子座符号挂件", "category": "rendered", "catalogCategory": "id_pendant", "slot": "chest", "mark": "♌", "image": "assets/dress_items/cat_idpen_leo.webp"},
  {"id": "cat_idpen_virgo", "name": "处女座符号挂件", "category": "rendered", "catalogCategory": "id_pendant", "slot": "chest", "mark": "♍", "image": "assets/dress_items/cat_idpen_virgo.webp"},
  {"id": "cat_idpen_libra", "name": "天秤座符号挂件", "category": "rendered", "catalogCategory": "id_pendant", "slot": "chest", "mark": "♎", "image": "assets/dress_items/cat_idpen_libra.webp"},
  {"id": "cat_idpen_scorpio", "name": "天蝎座符号挂件", "category": "rendered", "catalogCategory": "id_pendant", "slot": "chest", "mark": "♏", "image": "assets/dress_items/cat_idpen_scorpio.webp"},
  {"id": "cat_idpen_sagittarius", "name": "射手座符号挂件", "category": "rendered", "catalogCategory": "id_pendant", "slot": "chest", "mark": "♐", "image": "assets/dress_items/cat_idpen_sagittarius.webp"},
  {"id": "cat_idpen_capricorn", "name": "摩羯座符号挂件", "category": "rendered", "catalogCategory": "id_pendant", "slot": "chest", "mark": "♑", "image": "assets/dress_items/cat_idpen_capricorn.webp"},
  {"id": "cat_idpen_aquarius", "name": "水瓶座符号挂件", "category": "rendered", "catalogCategory": "id_pendant", "slot": "chest", "mark": "♒", "image": "assets/dress_items/cat_idpen_aquarius.webp"},
  {"id": "cat_idpen_pisces", "name": "双鱼座符号挂件", "category": "rendered", "catalogCategory": "id_pendant", "slot": "chest", "mark": "♓", "image": "assets/dress_items/cat_idpen_pisces.webp"}
]
const getItem = id => ITEMS.find(i => i.id === id) || null

// 定制页「成品配饰」区的品类分组（陈列顺序与目录转正顺序一致）。
const CATEGORIES = [
  ['hat', '帽子'], ['face', '眼镜面饰'], ['hand', '手持物'], ['outfit', '服装套装'],
  ['pack', '背包肩饰'], ['neck', '颈部装扮'], ['wing', '翅膀尾饰'], ['hair', '发型发饰'],
  ['id_mbti_badge', 'MBTI 挂座胸标'], ['id_zodiac_badge', '星座胸标'],
  ['fx', '动态特效'], ['gesture', '手势姿势'], ['furniture', '小屋家具'], ['id_acc', 'MBTI 标志配件'], ['id_pendant', '星座符号挂件']
]
const CATEGORY_NAMES = Object.fromEntries(CATEGORIES)
const GROUPS = CATEGORIES
  .map(([key, name]) => ({ key, name, items: ITEMS.filter(i => i.catalogCategory === key) }))
  .filter(g => g.items.length)

// 佩戴解析：与 identity 同口径——未知 id 抛错、同一 slot 只许一件。
// 返回归一化结果（itemIds 按目录顺序去重）＋已解析的件，供各展示面直接用。
function resolveRenderedWorn(input) {
  const empty = { itemIds: [], items: [] }
  if (input == null) return empty
  const rawIds = Array.isArray(input) ? input : input.itemIds
  if (rawIds == null) return empty
  if (!Array.isArray(rawIds)) throw new TypeError('成品配饰佩戴集须为数组')
  const ids = [...new Set(rawIds)]
  const items = ids.map(id => {
    const item = getItem(id)
    if (!item) throw new Error('未知成品配饰：' + id)
    return item
  })
  const slots = new Set()
  for (const item of items) {
    if (slots.has(item.slot)) throw new Error('同一位置只能戴一件：' + item.slot)
    slots.add(item.slot)
  }
  const order = new Map(ITEMS.map((item, i) => [item.id, i]))
  const itemIds = items.map(i => i.id).sort((a, b) => order.get(a) - order.get(b))
  return { itemIds, items: itemIds.map(getItem) }
}

// 切换一件：已戴则摘下；未戴则戴上，同 slot 的旧件自动让位（与经典/身份装扮并行共存）。
function toggleRenderedWorn(input, id) {
  const current = resolveRenderedWorn(input)
  const item = getItem(id)
  if (!item) throw new Error('未知成品配饰：' + id)
  if (current.itemIds.includes(id)) return { itemIds: current.itemIds.filter(x => x !== id) }
  const kept = current.items.filter(i => i.slot !== item.slot).map(i => i.id)
  return { itemIds: [...kept, id] }
}

// 成品图路径：image 记的是仓库根相对路径，Web 在 web/ 下、小程序包根为 /。
// 叠穿正本 = alphaImage：assets/dress_items_alpha/<id>.png（透明底＋陈列
// 围裙已剥离＋画布紧裁，与生产合成链 tools/overlay_render.py 同源同语义），
// 双端预览与生产链只许消费这一份；image 的奶油底产品图只许作陈列缩略
// （webThumb/miniThumb 的 displayImage 口径），不许上身。
const alphaImage = item => item.image.replace('assets/dress_items/', 'assets/dress_items_alpha/').replace(/\.webp$/, '.png')
const webImage = item => '../' + alphaImage(item)
// 资源基址开关(与 species.js 同口径):默认 '' 本地;注入云存储前缀后小程序图走远程。
let ASSET_BASE = ''
const setAssetBase = base => { ASSET_BASE = String(base || '').replace(/\/+$/, '') }
const miniImage = item => ASSET_BASE ? ASSET_BASE + '/' + alphaImage(item) : '/' + alphaImage(item)
const webThumb = item => '../' + (item.displayImage || item.image)
const miniThumb = item => ASSET_BASE ? ASSET_BASE + '/' + (item.displayImage || item.image) : '/' + (item.displayImage || item.image)

// —— 身份徽章的成品图映射：MBTI 16 型挂座胸标与星座 12 件胸标是 identity
// 徽章/挂件的真渲染成品图正本（同在本目录、slot 均为 chest）。定制页预览与
// 展示合成一律经此映射取件，视图层不许另行拼 id 或拿徽章单品图充佩戴效果。
const MBTI_MEDALS = ITEMS.filter(i => i.catalogCategory === 'id_mbti_badge')
  .sort((a, b) => a.id < b.id ? -1 : 1)
const ZODIAC_MEDALS = ITEMS.filter(i => i.catalogCategory === 'id_zodiac_badge')
  .sort((a, b) => a.id < b.id ? -1 : 1)
// 星座顺序与 shared/identity.js ZODIAC_ROWS 同源（白羊→双鱼），胸标编号同序。
const ZODIAC_SLUGS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']
// type 可为四字母（'INTJ'）、标签 id（'mbti:INTJ'）或标签对象。
function mbtiMedalFor(type) {
  if (!type) return null
  const raw = typeof type === 'string' ? type : type.label || type.id || ''
  const label = String(raw).replace(/^mbti:/, '')
  return MBTI_MEDALS.find(i => i.name.startsWith(label + ' ')) || null
}
// slug 可为 'aries'、标签 id（'zodiac:aries'）或 identity 挂件 id（'idzodiac_aries'）。
function zodiacMedalFor(slug) {
  if (!slug) return null
  const key = String(slug).replace(/^zodiac:/, '').replace(/^idzodiac_/, '')
  const idx = ZODIAC_SLUGS.indexOf(key)
  return idx < 0 ? null : (ZODIAC_MEDALS[idx] || null)
}


// —— classic/identity 矢量 mark 件的成品图映射（修复波二）：经典颈部装扮与
// 小蝴蝶翅膀的成品正本是同名 rendered 件（cat_neck_01..03 / cat_wing_01）；
// 其余 identity 配件与星座挂件的成品版在本目录 id_acc / id_pendant 两组。
// 视图层解析 classic/identity id 时一律经此映射取成品件，不许拿 mark 充佩戴。
const IDACC_RENDERED = {
  intj: 'cat_idacc_intj', entp: 'cat_idacc_entp', istj: 'cat_idacc_istj',
  estp: 'cat_idacc_estp', intp: 'cat_idacc_intp', infj: 'cat_idacc_infj',
  enfj: 'cat_idacc_enfj', estj: 'cat_idacc_estj', istp: 'cat_idacc_istp',
  isfp: 'cat_idacc_isfp', esfp: 'cat_idacc_esfp', entj: 'cat_idacc_entj',
  enfp: 'cat_idacc_enfp', isfj: 'cat_idacc_isfj', esfj: 'cat_idacc_esfj'
}
const CLASSIC_IDENTITY_RENDERED = {
  acc_scarf: 'cat_neck_01', acc_bowtie: 'cat_neck_02', acc_bell: 'cat_neck_03',
  idacc_infp: 'cat_wing_01'
}
function renderedForDressId(id) {
  if (!id) return null
  if (CLASSIC_IDENTITY_RENDERED[id]) return getItem(CLASSIC_IDENTITY_RENDERED[id])
  const acc = /^idacc_([a-z]{4})$/.exec(id)
  if (acc && IDACC_RENDERED[acc[1]]) return getItem(IDACC_RENDERED[acc[1]])
  const zod = /^idzodiac_([a-z]+)$/.exec(id)
  if (zod) return getItem('cat_idpen_' + zod[1])
  return getItem(id)
}

const api = { ITEMS, getItem, CATEGORIES, CATEGORY_NAMES, GROUPS,
  resolveRenderedWorn, toggleRenderedWorn, alphaImage, webImage, miniImage, webThumb, miniThumb, setAssetBase,
  mbtiMedalFor, zodiacMedalFor, MBTI_MEDALS, ZODIAC_MEDALS, renderedForDressId }
if (typeof module !== 'undefined' && module.exports) module.exports = api
else (globalThis.DailyAvatar ||= {}).renderedDress = api
})()
