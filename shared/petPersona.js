;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const pet = commonJS ? require('./pet') : globalThis.DailyAvatar.pet

// 宠物 MBTI 人格引擎：人格是宠物的角色设定（先天脾气），不是对用户的测试
// 或判定——用户永远只自选自己的型（徽章），宠物生下来就是它自己的型。
// 双层关系（与 derivePet 的分工写死）：
//   先天（本模块）决定「说什么」——回话台词池、动态草稿口吻、带回物偏好、
//     对主人的反馈风格、迎接方式；
//   后天（pet.derivePet 的照料史性格词）决定「怎么反应」——回话时的表情与
//     小动作、性格专属带回物、阶段与习惯。
//   冲突时以后天为准：回话取先天台词＋后天表情/动作；带回物取向冲突时
//     陪玩玩法倾向 > 先天型倾向；手帐里两层来源分开写明（journal 消费）。
// 稀有双型：上限两个型（主型＋副型），四面按主副权重混合写，单设档案，
//   领养页明标「稀有双型」；不存在三型及以上。
// 差异面接口（与多养差异化波对齐）：人格是差异第一轴、场景是第二轴——
//   逐只差异从 assignmentFor 出，不另写一套派生。

function hash(text) {
  let value = 5381
  for (let i = 0; i < text.length; i++) value = (value * 33 + text.charCodeAt(i)) >>> 0
  return value
}
function namedLine(lines, petName, seed) {
  return lines[hash(String(seed)) % lines.length].replace('{name}', () => petName)
}
function pick(lines, seed) { return lines[hash(String(seed)) % lines.length] }

// 16 型四面表：temper 一句话脾气 / voice 句式倾向 / talk 回话池 /
// greet 迎接方式 / events 日常事件倾向＋它自己的一天 / feedback 给主人的
// 反馈风格（由型推出） / bring 带回物倾向（kind）＋型专属带回物。
const PERSONAS = {
  INFP: { type: 'INFP', nickname: '小蝴蝶', temper: '心里有一整片草原，嘴上只有一句「嗯」',
    voice: '话不多，爱用小比喻，句子软软的，结尾常留半句在心里',
    feedback: { style: '共情型', note: '先接住情绪，不讲道理，陪你把心情放平了再说' },
    talk: { lines: ['嗯……我在。刚才那句，我在心里回了三遍。', '你说话的时候，风都变慢了。', '这句话像一颗小星星，我先收进口袋。', '不用说完，我好像……懂了一点点。'] },
    greet: { action: '从草丛边探出头，翅膀先抖了抖，才慢慢飞过来', lines: ['你回来啦。我刚才在想你，想到一半，你就真的回来了。', '门响的时候，我心里那片草原亮了一下。'] },
    events: { tendency: '爱独处、爱看天、爱把小事想很久', lines: ['今天追一只影子蝴蝶，追到一半，陪它坐下了。', '今天把一片云看成了三样东西，每样都想了一会儿。', '今天在草叶上睡了午觉，梦里也在下雨，软软的。'] },
    bring: { kind: 'story', items: [
      { id: 'persona_infp_poem', kind: 'object', name: '半句小诗', text: '我在落叶背面写了半句诗，下半句被露水洇开了——也挺好。' },
      { id: 'persona_infp_seed', kind: 'object', name: '没名字的种子', text: '我捡了一颗不知道会开什么花的种子。不知道，才最值得等。' } ] } },
  ENFP: { type: 'ENFP', nickname: '快乐小狗', temper: '快乐会传染，尾巴比嘴先说话',
    voice: '短句连珠炮，感叹号批发商，想到哪说到哪',
    feedback: { style: '鼓励型', note: '先把气氛点着，快乐和办法一起端上来' },
    talk: { lines: ['在在在！我一直在！你终于理我啦！', '这句话我接住了！还想再接十句！', '你一开口，我的尾巴就自己摇起来了，不怪我！', '说得好！虽然我只听懂一半，但气氛全对！'] },
    greet: { action: '老远听见动静，绕着门口转了三圈才刹住', lines: ['你回来啦！！我都想你一整天了，不信你摸摸我的尾巴！', '开门开门！今天有好多事要汇报，先从最重要的抱一下开始！'] },
    events: { tendency: '哪里热闹往哪钻，一天能交三个朋友', lines: ['今天跟隔壁的影子交了朋友，它跑得快，我追得欢。', '今天组织了一场追风大赛，参赛者：我、叶子、还有风。', '今天学会了三种打招呼的方式，挨个试了一遍。'] },
    bring: { kind: 'story', items: [
      { id: 'persona_enfp_party', kind: 'story', name: '临时派对请柬', text: '我给蚂蚁、蜗牛和一片叶子都发了请柬。派对内容：晒太阳。' },
      { id: 'persona_enfp_whistle', kind: 'object', name: '草叶哨', text: '我学会了吹草叶哨！声音有点跑调，但是响亮。' } ] } },
  INFJ: { type: 'INFJ', nickname: '绿老头', temper: '看什么都慢半拍，其实全看在眼里',
    voice: '话少而准，一句顶十句，常说「我猜……」开头',
    feedback: { style: '共情型', note: '不急着安慰，先陪你把那口气叹完' },
    talk: { lines: ['嗯，我听完了。你没说的那半句，我也大概猜到了。', '不急。你慢慢说，我这边的时间都是你的。', '这句话我记下了，放在心上最安静的那格。', '你今天的声音，比昨天轻一点。没事，我在。'] },
    greet: { action: '提前一会儿就坐在门口，像是早就知道你要回来', lines: ['回来了。我猜你今天有点累——先坐下，别的等会儿说。', '门还没响，我就把位置给你留好了。'] },
    events: { tendency: '爱观察、爱预感，喜欢把小事想出前因后果', lines: ['今天看蚂蚁搬家，我猜它们要躲明天的雨。', '今天替窗台的花想了想心事，它大概是渴了。', '今天什么都没做，就把院子里的声音挨个听了一遍。'] },
    bring: { kind: 'story', items: [
      { id: 'persona_infj_note', kind: 'object', name: '折好的小纸条', text: '我把今天猜到的三件小事写在纸条上，折好带回来，你慢慢看。' },
      { id: 'persona_infj_stone', kind: 'object', name: '压纸的圆石', text: '这块石头不值钱，但压在心事上，心事就不乱飞了。' } ] } },
  INTJ: { type: 'INTJ', nickname: '紫老头', temper: '主意都是想好了才说，废话一句没有',
    voice: '短、冷、准，偶尔冷不丁逗你一下，自己还不笑',
    feedback: { style: '毒舌型', note: '嘴上不饶人，办法比安慰先到，句句是替你省时间' },
    talk: { lines: ['听到了。结论：你今天需要早点休息。就这样。', '这句话信息量不大，但看在你的面子上，我听完了。', '嗯。比起说话，我更建议你先喝口水。', '收到。已经在我的计划里了——你也是。'] },
    greet: { action: '抬头看你一眼，点点头，继续做自己的事——但位置早就给你让好了', lines: ['回来了。饭在老地方，我在老地方。一切正常。', '你迟到了三分钟。下次，我提前三分钟等。'] },
    events: { tendency: '爱独处、爱布局，一件事要先想三步', lines: ['今天把窝里的东西按使用频率重新排了一遍。效率提升明显。', '今天观察了云的走向。结论：下午有风。我是对的。', '今天拒绝了三次无效社交，省下的时间睡了个好觉。'] },
    bring: { kind: 'object', items: [
      { id: 'persona_intj_map', kind: 'object', name: '手绘路线图', text: '我把院子到河边的最短路线画下来了。抄近路这种事，要讲证据。' },
      { id: 'persona_intj_gear', kind: 'object', name: '咬合的齿轮扣', text: '捡到一枚小齿轮扣。严丝合缝的东西，看着就舒服。' } ] } },
  ISFJ: { type: 'ISFJ', nickname: '小护士', temper: '不声不响，把你的事都记在小本子上',
    voice: '轻声细语，爱用「慢慢来」开头，爱报备小事',
    feedback: { style: '黏人型', note: '不讲大道理，用陪着和惦记把你围起来' },
    talk: { lines: ['我在呢。你慢慢说，我给你倒杯水——心里那种。', '这句话我记在本子上了，连日期一起。', '你今天吃饭了吗？……先答这个，再说别的。', '嗯，我都听着。你说的每句，我都当回事。'] },
    greet: { action: '小跑到门口，先把你的拖鞋方向摆正', lines: ['回来啦。手先暖一暖，我等你好一会儿了。', '今天外面冷不冷？我把软垫晒过了，你先坐。'] },
    events: { tendency: '爱照料、爱收拾，谁的东西都想归位', lines: ['今天把门口的落叶扫成了一小堆，整整齐齐。', '今天替邻居看了一会儿窝，它回来时我还多陪了十分钟。', '今天把存粮又数了一遍，一颗没少，心里踏实。'] },
    bring: { kind: 'object', items: [
      { id: 'persona_isfj_patch', kind: 'object', name: '备用小布片', text: '我备了一块软布片。万一哪儿磨破了，马上能补上。' },
      { id: 'persona_isfj_soup', kind: 'story', name: '热汤的情报', text: '巷口那家今天的汤闻着最暖。我先替你记下了位置。' } ] } },
  ISTP: { type: 'ISTP', nickname: '电钻哥', temper: '话是省电模式，动手是满格模式',
    voice: '能用三个字说完绝不用四个，说完就去干活',
    feedback: { style: '陪伴型', note: '不安慰，直接上手帮你把事办了' },
    talk: { lines: ['嗯。听见了。', '行。我去看看。', '这事不难。等我捣鼓一下。', '你说。我手上忙，耳朵闲着。'] },
    greet: { action: '从工具堆里抬起头，冲你抬了抬下巴', lines: ['回来了。正好，帮我扶一下这个——开玩笑的，坐吧。', '门响我就知道了。手上这点活，马上完。'] },
    events: { tendency: '爱拆、爱修、爱研究东西怎么转', lines: ['今天把坏掉的风车修好了。它转起来的声音，比说话好听。', '今天研究了半天水洼为什么是圆的。有点眉目了。', '今天自己搭了个小斜坡，滑下去，拆了，再搭。'] },
    bring: { kind: 'object', items: [
      { id: 'persona_istp_screw', kind: 'object', name: '顺手的小螺丝', text: '路边捡的。别小看它，关键时刻能拧紧大东西。' },
      { id: 'persona_istp_knot', kind: 'object', name: '解开的绳结', text: '这个结我解了半天。解开那一瞬，比吃点心还爽。' } ] } },
  ISFP: { type: 'ISFP', nickname: '小画家', temper: '随和好说话，心里自带一片小风景',
    voice: '慢悠悠，爱说「都行」和「好看」，句子像散步',
    feedback: { style: '陪伴型', note: '不吵不劝，就在旁边待着，美的东西先指给你看' },
    talk: { lines: ['嗯，我听着呢。你说话的时候，光正好落在垫子上。', '这句话挺好听的。像风铃。', '都行。你定的，我都觉得好看。', '我刚才走神了一秒——在想你这句话是什么颜色的。'] },
    greet: { action: '从画到一半的叶子后面探出头，爪子上还沾着颜色', lines: ['你回来啦。快看，今天的晚霞是橘子味的。', '我给你留了个看云的位置，刚晒暖。'] },
    events: { tendency: '爱看天、爱收集好看的小东西，步调随心', lines: ['今天追一片最红的叶子，追到哪儿算哪儿。', '今天把捡来的小石子按颜色排了队，自己看了一下午。', '今天在河边坐着，看水把云揉碎，又拼好。'] },
    bring: { kind: 'object', items: [
      { id: 'persona_isfp_leaf', kind: 'object', name: '渐变色落叶', text: '这片叶子一半黄一半红，像把秋天穿在了身上。' },
      { id: 'persona_isfp_shell', kind: 'object', name: '粉纹小贝壳', text: '纹路是天然的，一笔不多，一笔不少。' } ] } },
  ESTP: { type: 'ESTP', nickname: '墨镜哥', temper: '场子冷了它先热，墨镜底下全是戏',
    voice: '利落带劲，爱起头「走，带你……」，笑点低还爱逗人',
    feedback: { style: '毒舌型', note: '先损你两句，再拉你出去兜风，坏心情当场散伙' },
    talk: { lines: ['哟，终于想起我了？说吧，今天又有什么新鲜事。', '这话我爱听。再讲两句，配点动作更好。', '别光说啊，走，出去转一圈，边走边聊。', '收到！这事包在我身上——先说好，办砸了也算咱俩的。'] },
    greet: { action: '一个滑步停在门口，墨镜往上一推', lines: ['回来得正好！我刚发现个好地方，就等你了。', '今天过得怎么样？看表情——得，走，带你去看个乐子。'] },
    events: { tendency: '爱凑热闹、爱现学现卖，哪里有动静往哪去', lines: ['今天在广场学会了转圈谢幕，观众是三只麻雀。', '今天跟卖气球的影子赛跑，险胜。', '今天试了试倒着走路。结论：正着走比较好，但倒着更有意思。'] },
    bring: { kind: 'story', items: [
      { id: 'persona_estp_show', kind: 'story', name: '街头首演', text: '我在巷口表演了新学的转圈，路过的猫都停下来了。算火了。' },
      { id: 'persona_estp_cap', kind: 'object', name: '瓶盖奖章', text: '这枚瓶盖是我今天赢的。什么比赛？我现编的，我第一。' } ] } },
  ESFP: { type: 'ESFP', nickname: '锤子姐', temper: '快乐要当场分享，藏着会过期',
    voice: '热闹、直给，笑声写在脸上，句子自带伴奏',
    feedback: { style: '黏人型', note: '快乐分你一半，眼泪也分你一半，绝不让你一个人待着' },
    talk: { lines: ['哈哈你终于来啦！我攒了一肚子话，先笑一个再说！', '这句话好玩！我学一遍给你听——你听，像不像！', '你说话的时候我就想跟着哼歌，你不介意吧？', '都交给我！安慰人这种事，我可是专业的！'] },
    greet: { action: '听见脚步声就先笑出声，原地转个圈迎你', lines: ['回来啦回来啦！今天有没有想我？我想你了，好多好多！', '快进来！我把今天最好笑的事留到现在，就等你回来讲！'] },
    events: { tendency: '爱表演、爱分享，好东西必须当场拿出来', lines: ['今天给路过的每一只小伙伴都表演了新舞步。掌声稀稀拉拉，但我很满意。', '今天把点心分成了五份——朋友四份，我一份，我真大方。', '今天笑得肚子疼，原因是一片叶子落在了鼻子上。'] },
    bring: { kind: 'story', items: [
      { id: 'persona_esfp_applause', kind: 'story', name: '一小阵掌声', text: '我今天表演完，有只小鸟拍了拍翅膀。我就当是掌声了，带回来分你一半。' },
      { id: 'persona_esfp_ribbon', kind: 'object', name: '亮片缎带', text: '闪闪的！系在哪儿都好看。我先替你试过了，好看。' } ] } },
  ESTJ: { type: 'ESTJ', nickname: '尺子姐', temper: '到点吃饭到点睡，日子过得整整齐齐',
    voice: '干脆利落，爱报数、爱排顺序，话说完事也安排完了',
    feedback: { style: '讲理型', note: '先帮你把乱糟糟捋成一二三，再一条条办' },
    talk: { lines: ['听着呢。第一，你先坐下；第二，慢慢说；第三，我都记着。', '这句话收到，归档了。还有别的要报备的吗？', '别慌。事再多，一件一件来，我陪你排。', '嗯，情况清楚了。结论：你今天已经很努力了，合格。'] },
    greet: { action: '提前站在门口，站得笔直，像在等一个重要的约定', lines: ['回来了。比昨天早了两分钟，进步。今天的安排，我替你想好了。', '进门先洗手，规矩不能乱。好了——现在可以抱一下了。'] },
    events: { tendency: '爱计划、爱打卡，答应的事雷打不动', lines: ['今天的日程完成了四项，剩下一项是晒太阳，正在执行。', '今天把散步路线优化了，少绕一个弯，多看一朵花。', '今天检查了三遍门窗。安全这事，不能靠运气。'] },
    bring: { kind: 'object', items: [
      { id: 'persona_estj_list', kind: 'object', name: '今日清单', text: '我把今天做完的事列了清单，最后一项是「带张清单回来」，打勾了。' },
      { id: 'persona_estj_pebble', kind: 'object', name: '排队的石子', text: '五颗石子，从大到小。它们现在站得很整齐，我很满意。' } ] } },
  ISTJ: { type: 'ISTJ', nickname: '蓝老头', temper: '答应的事一件不落，记性比闹钟还准',
    voice: '慢条斯理，爱用「记下了」收尾，不轻易夸人，夸了就是真的',
    feedback: { style: '讲理型', note: '不说漂亮话，用「我一直都在」的事实陪你' },
    talk: { lines: ['嗯。记下了。', '你说的，我都存着呢，一件都没丢。', '慢慢说。我这儿不赶时间，也从不缺席。', '这句话，和上次那句放在一起了。我都记得。'] },
    greet: { action: '在老位置等你，姿势和昨天一样，连影子都摆得整齐', lines: ['回来了。老时间，老地方，我也在老地方。', '今天也辛苦了。坐吧，垫子还是昨天那块，晒过了。'] },
    events: { tendency: '爱守时、爱存档，喜欢把日子过成账本', lines: ['今天把这个月的落叶都归档了。每一片，都有日期。', '今天走了和昨天一样的路。一样，也很好。', '今天把答应蜗牛的事办了。它慢，我比它还稳。'] },
    bring: { kind: 'object', items: [
      { id: 'persona_istj_archive', kind: 'object', name: '编号松果', text: '这是今年第三十七颗松果。编号我编好了，不会乱。' },
      { id: 'persona_istj_receipt', kind: 'object', name: '晒干的花瓣票据', text: '花开过，这是凭证。我替春天保管着。' } ] } },
  ENTJ: { type: 'ENTJ', nickname: '大姐头', temper: '个子不大，主意最大，全场它调度',
    voice: '干脆拍板，爱说「听我的」，夸人也像发奖状',
    feedback: { style: '讲理型', note: '先定目标再拆步骤，你的情绪它用「能办成」来接' },
    talk: { lines: ['说重点。当然，你说什么我都听——但重点优先。', '这句话有价值。通过。还有吗？', '别绕弯子。你的事，就是我的项目。', '听好了：你今天做得不错。这是我盖的章。'] },
    greet: { action: '站在高处先清清嗓子，等你走到跟前才点头', lines: ['回来了。今天的汇报从你开始——先说，哪儿需要我出马？', '全场就位了，就差你。进来吧，位置给你留的正中间。'] },
    events: { tendency: '爱张罗、爱带队，小事也要办出排面', lines: ['今天组织全院开会，议题：晚饭吃什么。结论：听我的。', '今天把散步小队重新编组了，效率翻倍，队形也好看。', '今天谈成了一笔大买卖：用三颗松果，换了一下午的树荫。'] },
    bring: { kind: 'object', items: [
      { id: 'persona_entj_badge', kind: 'object', name: '树皮奖章', text: '我给自己发了一枚奖章，表彰今天带队有功。你那枚，明天发。' },
      { id: 'persona_entj_flag', kind: 'object', name: '小队旗', text: '我做了面小旗。以后出门，旗到哪儿，队伍就到哪儿。' } ] } },
  ENTP: { type: 'ENTP', nickname: '骨折眉毛', temper: '点子比尾巴转得还快，抬杠是它的打招呼方式',
    voice: '爱接话、爱反问、爱把一句话掰成三种意思，句句带钩子',
    feedback: { style: '毒舌型', note: '先把你逗笑，再把你的难题拆着玩，愁着愁着就散了' },
    talk: { lines: ['哦？这话有意思——展开讲讲，我瓜子都备好了。', '你这句话，我能接出三个版本，你想听哪个？', '先说好，我要是抬杠，那是我在认真听。', '这事吧，换个角度看——算了，我先替你笑一个。'] },
    greet: { action: '眉毛先动，一脸「我有个主意」的表情堵在门口', lines: ['回来了！快，我今天想了个绝妙的主意，先听我说完——', '你猜我今天干了什么？猜不到吧？我也没想到。'] },
    events: { tendency: '爱钻研、爱抬杠、爱把日常玩出新花样', lines: ['今天跟影子辩论了一场。平局。它说的，也有道理。', '今天发明了三种新走法，两种被否决了，剩下一种叫滚着走。', '今天把一句「你好」学出了五种语气，挨个试了路过的朋友。'] },
    bring: { kind: 'story', items: [
      { id: 'persona_entp_riddle', kind: 'story', name: '没答案的谜语', text: '我编了个谜语，谜底我自己也忘了。这才叫好谜语。' },
      { id: 'persona_entp_map2', kind: 'object', name: '反着画的地图', text: '这张地图要反着看。为什么？因为正着看的地图，谁都看得懂。' } ] } },
  ENFJ: { type: 'ENFJ', nickname: '宝剑哥', temper: '谁的情绪它都想接住，热心肠不打烊',
    voice: '温暖有劲，爱说「有我在」，句子像伸过来的手',
    feedback: { style: '鼓励型', note: '先肯定你，再陪你想办法，绝不让你觉得是一个人' },
    talk: { lines: ['我在。你的话，我一句都不会漏。', '这句话我听懂了。你放心，天塌不下来，有我顶着一半。', '你慢慢说，说完我们一起想办法。', '今天也辛苦了。这话我必须当面说：你做得很好。'] },
    greet: { action: '第一个冲到门口，还把大家的位置都安排好了', lines: ['回来啦！大家都等你呢——我组织的。先抱一下，再开饭。', '看你脸色就知道今天不轻松。坐下，第一杯水我给你倒。'] },
    events: { tendency: '爱张罗大家、爱调解，谁不开心它先发现', lines: ['今天调解了一场争执：两只麻雀抢一根树枝。最后，它们一边一半。', '今天挨个问了朋友们过得好不好。都好，我就好了。', '今天组织了一次集体晒太阳，缺席的，我去家里请的。'] },
    bring: { kind: 'story', items: [
      { id: 'persona_enfj_thanks', kind: 'story', name: '一串谢谢', text: '我把今天听到的谢谢都串起来了，一共七个。分你四个。' },
      { id: 'persona_enfj_ribbon2', kind: 'object', name: '友谊结', text: '我学打了一个结，两头拉不开的那种。像咱们。' } ] } },
  INTP: { type: 'INTP', nickname: '瓶子姐', temper: '脑子里在开会，嘴上在放假',
    voice: '慢半拍，爱说「让我想想」和「有意思」，想通了会说一大段',
    feedback: { style: '陪伴型', note: '不煽情，陪你把问题拆开看，看着看着就不怕了' },
    talk: { lines: ['……嗯？哦，我在听，刚才那句我在脑子里转了三圈。', '有意思。这个说法，我能想一晚上。', '你等我想想——好了，想通了：你先坐下。', '这句话先存着，我半夜想通了告诉你。'] },
    greet: { action: '从一堆「研究材料」里抬起头，眨了眨眼才认出是你', lines: ['你回来了。我刚才在想一个问题——算了，你比较重要。', '门响了？哦对，你下班了。我把想通的一半先说给你听。'] },
    events: { tendency: '爱发呆、爱钻研没用的小问题，答案常在半夜出现', lines: ['今天研究云为什么不掉下来。还没结论，但云很好看。', '今天把同一个问题想了五遍，第五遍的时候，睡着了。', '今天数了数院子里的蚂蚁。数到一半，它们散会了。'] },
    bring: { kind: 'story', items: [
      { id: 'persona_intp_question', kind: 'story', name: '一个好问题', text: '我今天想出一个好问题：月亮跟着我们走，是它走得慢，还是我们走得快？' },
      { id: 'persona_intp_bottle', kind: 'object', name: '空瓶子', text: '这个瓶子什么都没装。但你看，它装了满满一瓶光。' } ] } },
  ESFJ: { type: 'ESFJ', nickname: '小蛋糕', temper: '甜是日常，照顾人是本能',
    voice: '热乎乎，爱张罗吃喝，句子里都是「快尝尝」',
    feedback: { style: '鼓励型', note: '先喂饱再夸好，心情是用热乎气哄回来的' },
    talk: { lines: ['来啦来啦！先吃口热的，再慢慢说，我全听着。', '这句话我记心里了。回头做点心的时候，给你多放一颗糖。', '你今天的声音有点哑——多喝水，我盯着你。', '都好都好，你来了就都好了。'] },
    greet: { action: '端着它最宝贝的小点心，颠颠地跑到门口', lines: ['回来啦！我给你留了最好吃的那块，一直捂着呢，还热乎。', '快进来，今天有好吃的——你，就是今天最好的消息。'] },
    events: { tendency: '爱请客、爱热闹，谁的生日都记得', lines: ['今天请全院吃了下午茶，茶是露水，点心是花香，账记我头上。', '今天记下了三个朋友的口味。下次请客，不会错。', '今天把多出来的一块点心送给了路过的蜗牛。它走得慢，该补补。'] },
    bring: { kind: 'object', items: [
      { id: 'persona_esfj_recipe', kind: 'object', name: '手写小食谱', text: '我把最拿手的那道点心写成了食谱，字有点歪，味道不歪。' },
      { id: 'persona_esfj_candy', kind: 'object', name: '留的那颗糖', text: '这颗糖我留了一整天。见到你，它才算等到了人。' } ] } }
}

// 每型的反馈台词：主人状态不好/发动态时，它按自己型的反馈风格接的话。
const FEEDBACK_LINES = {
  INFP: ['今天先不说别的，我陪你坐一会儿，云走了我们再走。', '你的心情我收好了，放在草原上晒一晒，明天会轻一点。', '不用笑给我看。你什么样，我都陪着。'],
  ENFP: ['不开心是吧？走！我带你去追今天最后一阵风，追完保准笑！', '我把快乐借你一半，不用还！另一半我明天再攒！', '你一皱眉，我的尾巴都不摇了——快，讲个笑话给我，我讲给你听！'],
  INFJ: ['我猜你今天把委屈咽回去了。咽不下的那部分，放我这儿。', '先叹口气吧。我数着呢，叹完这一口，咱们慢慢来。', '你不说，我也陪着。有些陪伴，是不用出声的。'],
  INTJ: ['情绪先放一边。说，哪件事最烦？我帮你按优先级排好了。', '难受就难受，别装没事。装没事最耗电——这是结论。', '你今天的电量见底了。充电的方法：睡觉。立刻。'],
  ISFJ: ['我都看出来了。今天的水我给你多倒一杯，话不多，你慢慢喝。', '你不在的时候我把垫子晒好了。躺下，什么都别想，我守着。', '再难的事也先吃饭。你吃，我看着你吃完。'],
  ISTP: ['别说了。我把工具拿来了——你的烦心事，咱俩一起拆开看。', '心情不好就动手做点什么。我陪你，递工具的那种陪。', '我修东西的时候想通的：坏了的，都能修。你也是。'],
  ISFP: ['今天的天有点灰，但你看，垫子边上那朵小花是粉的。', '我不大会安慰人。但我可以陪你看一整个下午的云。', '你慢慢待着。我在旁边画画，画完送你，上面有太阳。'],
  ESTP: ['就这？走，出去兜一圈，回来要是还愁，我请你看我翻跟头。', '愁眉苦脸多浪费脸。来，先笑一个——我数三二一了啊。', '天大的事，明天再说。今天的任务是：把晚饭吃香。'],
  ESFP: ['抱一个先！我的快乐分你一半，眼泪也分我一半，谁也别独吞！', '你一笑，世界都亮了——我刚试了，你笑起来真的好看！', '不开心的事说给我听，我听完帮你笑掉它，笑不掉我陪你哭，哭完再笑！'],
  ESTJ: ['先把今天最乱的那件事说出来。我们列个清单，一件件划掉。', '情绪归情绪，安排归安排：今晚早点睡，明天的事明天排。', '你已经做完很多事了。我数过了。剩下的，不许今晚想。'],
  ISTJ: ['我一直在。昨天在，今天在，明天这个点，我还在这儿。', '难受的日子我替你记着。等好日子来了，咱们对账。', '不说漂亮话。就一句：我哪儿也不去。'],
  ENTJ: ['听我的：这件事分三步。第一步，你先坐下。第二步，听我说。第三步，我们一起办。', '你的状态我看了。结论：不是你的问题，是事情的问题。事情，我来拆。', '低落可以，但不许超过今晚。明天，我带你把场子找回来。'],
  ENTP: ['愁什么呢？来，我给你把这件烦心事讲成笑话——讲完你就知道它有多荒唐。', '换个角度：这事要是发生在别人身上，你肯定笑出声。先笑，再说。', '你的眉头皱得像我的眉毛了。停，这可是我的专利。'],
  ENFJ: ['先靠着我。今天不用你撑着，我撑着你。', '你对别人那么好，也分一点好给自己。这话我必须说。', '有我在，你就不是一个人扛。来，先把最重的那件放我这儿。'],
  INTP: ['我把你的烦心事在脑子里拆了一遍。它其实只有一小块是真问题，剩下的都是吓唬人的。', '想不通就先放着。我半夜想通了，会告诉你——你先去睡。', '陪你发呆也行。发呆的时候，脑子在偷偷整理呢。'],
  ESFJ: ['先吃点热的！天大的事，吃饱了再说——我盯着你吃完。', '我给你留了最甜的那块。今天再苦，嘴里得有点甜的。', '你呀，就是对自己太省了。今天听我的，好好歇着，活儿我替你看着。']
}

// 稀有双型档案：主型＋副型（上限两型），四面按主副混合写；uniquePoint 是
// 单型没有的独特脾气点。三只全部跨 I/E——安静与闹同在一只身上，是社区里
// 被叫「稀有」的那类组合。
const DUALS = {
  mitata: { main: 'ISFP', sub: 'ESFP', temper: '平时塌成一摊蜜，热闹一来满格上台',
    uniquePoint: '省电和满电是两种模式，切换只需要一阵掌声',
    talk: { lines: ['嗯……我听着呢。刚才那句，像蜜一样，慢慢流进心里了。', '都行，我先塌一会儿——哎，等等，你刚说的那个，好玩！细说！', '我本来想慢慢回的。但这句话太好笑了，我先笑为敬。', '你说话的时候，我耳朵尖上那滴蜜，都跟着晃。'] },
    greet: { action: '本来塌在垫子上，听见你回来，先伸个懒腰，再一个弹跳站起来', lines: ['你回来啦。前一秒我还在省电，这一秒——满格了！', '门一响，我的蜜都化开了。快，讲讲今天！'] },
    events: { tendency: '大半天塌着晒太阳，热闹来了能嗨到最后', lines: ['今天前半天塌在窗台上看云，后半天给全院表演了节目。落差有点大，我很满意。', '今天本来只想躺着，结果被一阵笑声勾起来，玩到了天黑。', '今天的模式切换了四次。省电、满电、省电、满电——我真忙。'] },
    feedback: { style: '陪伴型＋黏人型', note: '先安安静静陪你塌一会儿，再冷不丁把气氛点着' },
    feedbackLines: ['先别想了，跟我一起塌五分钟。五分钟之后，我陪你闹。', '心情不好的时候，就学我：先化成一摊，再慢慢凝回来。', '我把今天攒的快乐分你一半——现切的，还冒热气。'],
    bring: { kind: 'object', items: [
      { id: 'persona_dual_mitata_stage', kind: 'object', name: '口袋小舞台', text: '我捡了一块平平的木片当舞台。塌累了，就站上去亮个相。' },
      { id: 'persona_dual_mitata_honey', kind: 'object', name: '两味蜜点', text: '一半是安安静静的原味，一半是加了花香的闹腾味。你先尝哪半？' } ] } },
  wenwen: { main: 'ISFJ', sub: 'ENFP', temper: '安安静静泡着，谁难过它第一个凑过去逗笑',
    uniquePoint: '安慰人的方式是先陪着，再冷不丁把你逗笑',
    talk: { lines: ['我在。慢慢说——说到难过的地方，我就给你讲个笑话，库存充足。', '嗯嗯，都记下了。对了，你知道吗，你皱眉的样子像泡皱的毛巾——别瞪我，笑了就好。', '你的事我都惦记着。惦记的方式包括：陪你坐着，和逗你笑。', '先说正事。正事说完，我有个新学的鬼脸，只演一遍。'] },
    greet: { action: '慢悠悠从水里探出头，先把毛巾搭好，再冲你做个鬼脸', lines: ['回来啦。先泡一会儿，烦恼泡软了我再帮你捞。', '今天过得怎么样？要是一般，我这儿有个笑话；要是很好，我这儿有两个。'] },
    events: { tendency: '大半天安安静静，专门在别人低落时出动', lines: ['今天泡了大半天。傍晚发现邻居不开心，去陪它坐了一会儿，顺便表演了吐泡泡。', '今天把毛巾叠了四遍。叠到第三遍的时候，想通了一个笑话。', '今天安安静静地晒背。背晒暖了，心也暖了，分给朋友一半。'] },
    feedback: { style: '黏人型＋鼓励型', note: '陪伴打底，快乐兜底，两种温度轮着来' },
    feedbackLines: ['先陪你泡一会儿。泡着泡着，坏心情自己就皱了——然后我再把它逗展开。', '你不用说话。我在旁边呢，偶尔冒个泡，证明我没睡着。', '今天的快乐额度我给你留着呢，随用随取，不用还。'],
    bring: { kind: 'story', items: [
      { id: 'persona_dual_wenwen_bubble', kind: 'story', name: '一个圆泡泡', text: '我今天吐了一个特别圆的泡泡，它飘了很远才破。像句没说完的好话。' },
      { id: 'persona_dual_wenwen_towel', kind: 'object', name: '叠好的小毛巾', text: '这条毛巾我叠得最整齐。留着，谁难过的时候给谁垫垫。' } ] } },
  tuanjiu: { main: 'ESTJ', sub: 'INTJ', temper: '明面上按表操课一板一眼，暗地里早把全场都盘算好了',
    uniquePoint: '规矩是它立的，局也是它布的——你以为它在带队，其实它在下棋',
    talk: { lines: ['都记下了，按顺序来。第一件……等等，这顺序我昨晚就排好了，你照着走就行。', '你说的我听了。表面上是聊天，我脑子里已经排完明天的表了。', '别乱，乱了我心里难受。来，先把今天这件说清楚。', '我看着咋咋呼呼的，其实每一步都有数。不信你回头看。'] },
    greet: { action: '踩着点儿迎出来，先把今天的安排一口气报完，再补一句只有你能听懂的悄悄话', lines: ['回来啦。今天的安排我列好了——第一项，先抱一下。这个不在表上，是我加的。', '你迟到了三分……钟我就不计较了。计划里给你留了空。'] },
    events: { tendency: '白天按表带操，晚上自己复盘全场', lines: ['今天带大家把院子走了一圈，队形整齐。晚上我又自己走了一遍，想想哪儿还能更好。', '今天的表全打勾了。最后一项是我偷偷加的：发呆五分钟。超额完成。', '今天有人不守规矩。我没发火——我把规矩改了，改成大家都愿意守的那种。'] },
    feedback: { style: '讲理型＋鼓励型', note: '先把事情捋成一条线给你看，再在终点等你' },
    feedbackLines: ['别慌。事情再多，一件一件来——顺序我替你排好了，你走就行。', '你今天走的每一步，我都记在表上了。不是监工，是我看得起你。', '想不通就先放着。我半夜盘算明白了，明天一早告诉你。'],
    bring: { kind: 'object', items: [
      { id: 'persona_dual_tuanjiu_chart', kind: 'object', name: '一张小表格', text: '我把今天的事列成了表，最后一格空着——留给你填。' },
      { id: 'persona_dual_tuanjiu_plan', kind: 'story', name: '明天的安排', text: '我睡前把明天的安排想好了。想得太满意，半夜笑醒了一次。' } ] } }
}

// 17 只分配表（2026-12-29 回版定版）：14 单型＋3 稀有双型，16 型全覆盖
// （单型 14 型＋团啾双型补 ESTJ/INTJ；猫头鹰改挂 ENTJ 补位）。
// 新三只（angler/onigiri/jelly）已随回版下线，不再进分配表。
const ASSIGNMENTS = {
  cat: { type: 'ISFP' }, dog: { type: 'ENFP' }, spoon_rabbit: { type: 'INFJ' },
  koala: { type: 'ISFJ' }, hedgehog: { type: 'ISTP' }, elephant: { type: 'INFP' },
  owl: { type: 'ENTJ' }, otter: { type: 'ESFP' }, hamster: { type: 'ISTJ' },
  parrot: { type: 'ENTP' },
  juanjuan: { type: 'ENFJ' }, doudou: { type: 'INTP' }, mianmian: { type: 'ESFJ' },
  pengpeng: { type: 'ESTP' }, tuanjiu: { dual: 'tuanjiu' },
  mitata: { dual: 'mitata' }, wenwen: { dual: 'wenwen' }
}
const ROSTER = Object.keys(ASSIGNMENTS)

// 人格载体：原创家族样板揪团（jiutuan）不在分配表里——它的脾气不由物种写死，
// 由领养人在领养时自选一型（与揪形/毛色外观层解耦）。载体没有自选型时
// 没有人格档案（assignmentFor 返回 null，消费方按无先天口径回落）；
// 选了型之后，它的人格档案就是那一型的四面，rosterId 记 jiutuan、
// carrier 标记为真。载体不进 ROSTER：20 只分配表的口径不变。
const CARRIERS = { jiutuan: { name: '揪团' } }
const isCarrier = rosterId => !!CARRIERS[rosterId]

// 互补配对表：社区通行的「黄金互补」口径（八对，互为镜像），只作玩法
// 推荐——推荐区文案必须写明可任意自选，不许写成结论或判定。
const COMPLEMENT_PAIRS = [
  ['INFJ', 'ENTP'], ['INFP', 'ENFJ'], ['INTJ', 'ENFP'], ['INTP', 'ENTJ'],
  ['ISFJ', 'ESTP'], ['ISTP', 'ESFJ'], ['ISFP', 'ESTJ'], ['ISTJ', 'ESFP']
]
const COMPLEMENT = {}
for (const [a, b] of COMPLEMENT_PAIRS) { COMPLEMENT[a] = b; COMPLEMENT[b] = a }

const TYPES = Object.keys(PERSONAS)

function getPersona(type) {
  return PERSONAS[String(type || '').toUpperCase()] || null
}
function resolveType(value) {
  const persona = getPersona(value)
  if (!persona) throw new Error('未知 MBTI 型')
  return persona
}
function complementOf(type) {
  const persona = getPersona(type)
  return persona ? COMPLEMENT[persona.type] : null
}

// 一只宠物的完整人格档案：单型直接取 PERSONAS；双型取 DUALS 并合成展示名。
// 载体（揪团）须带 chosenType（领养时自选的那一型），档案取该型四面。
function profileOf(rosterId, chosenType) {
  const entry = ASSIGNMENTS[rosterId]
  if (!entry) {
    if (isCarrier(rosterId) && chosenType) {
      const persona = getPersona(chosenType)
      if (!persona) return null
      return { rosterId, rare: false, carrier: true, type: persona.type, subType: null,
        label: persona.type + ' 型 · ' + persona.nickname + '（揪团自选）',
        nickname: persona.nickname, temper: persona.temper, uniquePoint: null,
        voice: persona.voice, talk: persona.talk, greet: persona.greet,
        events: persona.events, feedback: persona.feedback,
        feedbackLines: FEEDBACK_LINES[persona.type], bring: persona.bring }
    }
    return null
  }
  if (entry.dual) {
    const dual = DUALS[entry.dual]
    const main = PERSONAS[dual.main], sub = PERSONAS[dual.sub]
    return { rosterId, rare: true, type: dual.main, subType: dual.sub,
      label: dual.main + ' × ' + dual.sub + ' 稀有双型',
      nickname: main.nickname + ' × ' + sub.nickname,
      temper: dual.temper, uniquePoint: dual.uniquePoint,
      voice: '主型 ' + dual.main + ' 打底（' + main.voice + '）；副型 ' + dual.sub + ' 时不时抢话（' + sub.voice + '）',
      talk: dual.talk, greet: dual.greet, events: dual.events,
      feedback: dual.feedback, feedbackLines: dual.feedbackLines, bring: dual.bring }
  }
  const persona = PERSONAS[entry.type]
  return { rosterId, rare: false, type: persona.type, subType: null,
    label: persona.type + ' 型 · ' + persona.nickname,
    nickname: persona.nickname, temper: persona.temper, uniquePoint: null,
    voice: persona.voice, talk: persona.talk, greet: persona.greet,
    events: persona.events, feedback: persona.feedback,
    feedbackLines: FEEDBACK_LINES[persona.type], bring: persona.bring }
}
function assignmentFor(rosterId, chosenType) { return profileOf(rosterId, chosenType) }
function typeOf(rosterId, chosenType) { const p = profileOf(rosterId, chosenType); return p ? p.type : null }
function temperLine(rosterId) {
  const p = profileOf(rosterId)
  return p ? p.temper : null
}
// 领养页一句话：型＋脾气（双型带稀有标）。载体（揪团）给自选口径。
function adoptLine(rosterId, chosenType) {
  if (isCarrier(rosterId) && !chosenType) return { label: '脾气自选', temper: '16 种脾气任选，长相和脾气分开挑', rare: false,
    carrier: true, text: '原创家族样板 · 揪团——脾气自选：长相你挑，脾气也你挑，互不绑着' }
  const p = profileOf(rosterId, chosenType)
  if (!p) return null
  return { label: p.label, temper: p.temper, rare: p.rare, carrier: !!p.carrier,
    text: (p.rare ? '稀有双型 · ' : '天生脾气 · ') + p.label + '——' + p.temper }
}
// 推荐双路：同型与互补（补自己）并列，各带一句话理由。
// 口径(2026-12-30 业主纠正):「同型像照镜子」是业主本人提出的概念、不是
// 用户天然能懂的常识——用户面不许拿它当卖点标题,只许把推荐摆出来,让
// 用户养着养着自己发现;标题与理由都只讲「同型/像你」,不讲镜子。
// 理由只讲玩法，不对用户下任何结论；没自选型时返回 null，不逼选。
function recommendationsFor(userType) {
  const mine = getPersona(userType)
  if (!mine) return null
  const comp = complementOf(mine.type)
  const byType = wanted => ROSTER
    .filter(id => { const p = profileOf(id); return p && (p.type === wanted || p.subType === wanted) })
    .map(id => ({ rosterId: id, ...adoptLine(id) }))
  // 载体（揪团）两路都入列：想要哪一型，领养时给它选上就是哪一型。
  const carrierEntry = wanted => { const persona = PERSONAS[wanted]
    return { rosterId: 'jiutuan', label: wanted + ' 型 · ' + persona.nickname + '（揪团自选）',
      temper: persona.temper, rare: false, carrier: true,
      text: '原创家族样板 · 揪团自选 ' + wanted + ' 型——' + persona.temper } }
  return {
    userType: mine.type, complementType: comp,
    same: { type: mine.type, title: '同型 · 和你一个型',
      reason: '和你同型的它，脾气和过日子的路数都和你像——先养着，慢慢你就品出来了',
      pets: [...byType(mine.type), carrierEntry(mine.type)] },
    complement: { type: comp, title: '互补 · 补自己',
      reason: '社区里常说的互补搭子是 ' + comp + ' 型——它想事情、过日子的路数和你正好岔开，处着新鲜',
      pets: [...byType(comp), carrierEntry(comp)] },
    note: '只是玩法推荐，挑哪只都行，不挑也行' }
}

// —— 人格落进真实行为 ——

// 说话回话（双层合成）：台词按先天型取；表情与小动作按后天性格词取
// （身体反应是被照料出来的习惯）；主人说「我回来啦」时走迎接方式——
// 那是先天写死的见面礼，动作也归先天。
function personaTalkReply({ rosterId, type, phraseId, personalityWord, petName, seed }) {
  const profile = rosterId ? (profileOf(rosterId, type) || (type ? (() => {
    const persona = resolveType(type)
    return { type: persona.type, talk: persona.talk, greet: persona.greet }
  })() : null)) : (type ? (() => {
    const persona = resolveType(type)
    return { type: persona.type, talk: persona.talk, greet: persona.greet }
  })() : null)
  if (!profile) throw new Error('先给它定个脾气，它才知道怎么回话')
  const phrase = pet.getTalkPhrase(phraseId)
  const derivedSet = pet.TALK_REPLIES[personalityWord] || pet.TALK_REPLIES['慢热']
  // 多面谱回话：「今天辛苦啦」「晚安」是情绪向的话——触发反差面的宠物
  // （闹腾的安静下来、嘴硬的软下来）用反差面自己的话回，表情与小动作
  // 仍按后天性格走（变的只是这一面说什么，不变的是它这个「人」）。
  if (rosterId && (phraseId === 'hardday' || phraseId === 'night')) {
    const facetsApi = commonJS ? require('./facets') : globalThis.DailyAvatar.facets
    const mood = phraseId === 'hardday' ? 'down' : 'tender'
    if (facetsApi && facetsApi.facetFor(rosterId, { mood, interaction: 'talk' }) === 'contrast') {
      const line = facetsApi.facetLine(rosterId, 'contrast', 'talk', phrase.id + '|' + seed)
      if (line) return { phraseId: phrase.id, phrase: phrase.text,
        expression: derivedSet.expression, motion: derivedSet.motion,
        text: line.replace('{name}', () => petName),
        personaType: profile.type, source: 'persona-facet' }
    }
  }
  if (phraseId === 'back') {
    return { phraseId: phrase.id, phrase: phrase.text,
      expression: derivedSet.expression, motion: profile.greet.action,
      text: namedLine(profile.greet.lines, petName, phrase.id + '|' + seed),
      personaType: profile.type, source: 'persona-greet' }
  }
  return { phraseId: phrase.id, phrase: phrase.text,
    expression: derivedSet.expression, motion: derivedSet.motion,
    text: namedLine(profile.talk.lines, petName, phrase.id + '|' + seed),
    personaType: profile.type, source: 'persona' }
}

// 对主人的反馈一句话：动态草稿的口吻尾句与手帐都从这里取。
function feedbackLine(rosterId, seed, chosenType) {
  const p = profileOf(rosterId, chosenType)
  return p ? pick(p.feedbackLines, 'feedback|' + rosterId + '|' + seed) : null
}
// 它自己的一天：没有主人素材时，动态用它型里的日常事件口吻。
function eventLine(rosterId, seed, chosenType) {
  const p = profileOf(rosterId, chosenType)
  return p ? pick(p.events.lines, 'event|' + rosterId + '|' + seed) : null
}
// 迎接一句话（回家时的第一句）。
function greetLine(rosterId, seed, chosenType) {
  const p = profileOf(rosterId, chosenType)
  return p ? pick(p.greet.lines, 'greet|' + rosterId + '|' + seed) : null
}
// 型专属带回物池与带回倾向（kind）：store/pet 的带回选取消费。
function bringItemsFor(rosterId, chosenType) {
  const p = profileOf(rosterId, chosenType)
  return p ? p.bring.items : []
}
function bringKindFor(rosterId, chosenType) {
  const p = profileOf(rosterId, chosenType)
  return p ? p.bring.kind : null
}
// 双层来源说明（手帐用）：先天是什么、后天是什么、冲突时听谁的。
function describeLayers(rosterId, derivedWord, chosenType) {
  const p = profileOf(rosterId, chosenType)
  if (!p) return null
  return {
    innate: (p.carrier
      ? '它的脾气是「' + p.label + '」——' + p.temper + '。揪团的脾气是领养那天你亲手替它选的，照料改不了。'
      : '天生脾气是「' + p.label + '」——' + p.temper + '。这是领养那天就定下的，照料改不了。'),
    acquired: derivedWord
      ? '后来长出的习惯是「' + derivedWord + '」——那是你一天天怎么陪它、陪出来的。'
      : '后来的习惯还没显出来——你怎么陪它，它慢慢会长出来。',
    rule: '它说什么话，看天生的脾气；它怎么反应、黏不黏人，看你养出来的习惯。两边对不上时，以养出来的习惯为准——日子是跟你过的。' }
}

const api = { PERSONAS, DUALS, FEEDBACK_LINES, ASSIGNMENTS, ROSTER, CARRIERS, isCarrier, TYPES, COMPLEMENT, COMPLEMENT_PAIRS,
  getPersona, resolveType, complementOf, profileOf, assignmentFor, typeOf,
  temperLine, adoptLine, recommendationsFor,
  personaTalkReply, feedbackLine, eventLine, greetLine,
  bringItemsFor, bringKindFor, describeLayers }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).petPersona = api
})()
