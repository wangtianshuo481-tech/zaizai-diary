;(function () {
  const SEASONS = [
    { title:'沿着河边去看海', chapters:[
      { n:1, place:'河边', title:'一片有帆的叶子', text:'我在河边找到一片卷起小角的叶子，放下水，正好有一面帆。我跟它约好，一起去看海。' },
      { n:2, place:'石桥', title:'桥洞里的约定', text:'小叶船先钻进石桥的肚子，我趴在另一头等它。等到鼻尖快碰着水，才看见那面小帆驮着一滴亮晶晶的水珠出来。' },
      { n:3, place:'芦苇荡', title:'沙沙声里的航道', text:'过了桥，芦苇把水面缝得密密的，我一下就跟丢了船。我伏低耳朵，听见一声轻轻的沙，拨开苇叶，它就在那儿。' },
      { n:4, place:'水车湾', title:'搭一趟水车', text:'芦苇尽头有架木水车，舀着我的小船转了半圈。我在岸上跟着转，晕乎乎地和它一起落进了草丛的影子里。' },
      { n:5, place:'柳树渡口', title:'一根长长的缆绳', text:'我捡起水车边的柳条，在渡口给小船拴了根缆绳。歇脚的时候，水把柳条捋得直直的，指向对岸一座白房子。' },
      { n:6, place:'白墙船厂', title:'第一道蓝线', text:'我搭渡船去了白房子，里面正给大船刷蓝漆。我也讨了一点，在小船的帆尖点了一道蓝。' },
      { n:7, place:'双河口', title:'跟着蓝色拐弯', text:'出了船厂，两条河在脚边碰头，我不知道该往哪边走。帆尖的蓝点拐了个弯，领我走向一群白鸟。' },
      { n:8, place:'白鹭浅滩', title:'借过一下', text:'白鹭们把浅滩站成了一排细细的栅栏。我小声说了句借过，一只白鹭抬起长腿，给小船开了门。' },
      { n:9, place:'旧盐仓', title:'风里的一粒盐', text:'沿着白鹭的脚印，我绕到旧盐仓背面。风把一粒盐送到我嘴边，原来还没见到海，就能先尝到它。' },
      { n:10, place:'潮汐码头', title:'倒着走的河', text:'盐仓外的码头上，我又看见了那点蓝，竟朝我漂回来。系船的爷爷说，是海来接我们了。' },
      { n:11, place:'灯塔脚下', title:'一明一暗', text:'我捧着小船爬上灯塔下的石阶，等潮水转身。灯光扫过去，沙丘那边有一条亮边，比我见过的河都宽。' },
      { n:12, place:'海边', title:'两行脚印到这里', text:'我翻过最后一座沙丘，海一下子铺到了天边。我把小船放进浪里，第一朵浪花就把它轻轻推回我怀里。' }
    ] },
    { title:'去山顶邮局寄一封信', chapters:[
      { n:1, place:'山脚', title:'海写的信纸', text:'我把看海的小叶船摊平，蓝色的帆尖正好当落款。山脚的路牌说，往上走十二站，就能给你寄封信。' },
      { n:2, place:'松林', title:'松针笔', text:'走进松林，我拣了根细松针当笔。写下你的名字时，针尖蘸着的晨露就用完了。' },
      { n:3, place:'山泉眼', title:'添一滴墨', text:'我顺着松根找到泉眼，在水边捡到一颗熟透的桑葚。用泉水调开一点紫，我终于能把你的名字描清楚了。' },
      { n:4, place:'苔藓坡', title:'毛茸茸的桌子', text:'我把信纸铺在泉眼上方的青苔上，写下小船坐水车的事。苔藓太软，写到转圈的地方，字也跟着滚了一圈。' },
      { n:5, place:'风铃亭', title:'听得见的逗号', text:'坡顶的亭子挂着一串风铃，我坐在下面接着写。每响一声我就点一个逗号，写到白鹭那一段，纸上已经满是小脚印。' },
      { n:6, place:'吊桥', title:'把风折进去', text:'出亭子就是吊桥，桥上的风把信纸掀了起来。我顺势把纸对折，让你拆信的时候也能吹到一点山风。' },
      { n:7, place:'栗子小屋', title:'口袋大小的信封', text:'桥那头的小屋在烤栗子，我向店主讨了一张干净的牛皮纸。我照着栗子袋折出一只小信封，信也沾了点甜香。' },
      { n:8, place:'云雾茶园', title:'一片叶子的地址', text:'我穿过小屋后的茶园，雾浓得看不清路。我却记得回家的每一个拐弯，把它们画在了信封背面。' },
      { n:9, place:'观云台', title:'晒一晒地图', text:'爬到观云台，雾全落在了我脚底下。我举起潮湿的小地图晾了晾，忽然在云缝里认出了咱们的屋顶。' },
      { n:10, place:'雪线石阶', title:'给屋顶点盏灯', text:'离开云台，石阶边已经积了一层薄雪。我在地图的小屋上添了一扇黄窗，天黑了邮差也能找到你。' },
      { n:11, place:'山脊红门', title:'最后一格空白', text:'雪地尽头有扇红门，门缝里飘出印泥的香味。我在信末挤出一行小字，拜托你等我回来一起拆。' },
      { n:12, place:'山顶邮局', title:'寄往有你的地方', text:'我推开红门，终于站在山顶邮局的柜台前。圆邮戳咚地落下，把一座小小的山盖在了那片看过海的叶子上。' }
    ] }
  ]
  const PER_SEASON = 12
  const TOTAL = SEASONS.length * PER_SEASON
  const moves = {
    慢热:['我先伸出一只爪子，等风来跟我打招呼。','我在原地站了一会儿，才轻轻迈出下一步。','我小声练习了两遍，才敢跟路过的鸟儿问好。'],
    贪吃:['我把兜里的小饼干掰下一角，留给回程。','我闻了闻爪子，还有早上面包的香气。','我舔掉嘴角的一粒芝麻，才舍得继续赶路。'],
    爱玩:['我踩着自己的影子，跳了三步。','我找了颗小石子，一路踢着走。','我和风赛了一小段，赢了半个鼻尖。'],
    黏人:['我把爪子蜷起来，假装还牵着你的手。','我悄悄给身边的你留了一个位置。','我对着回家的方向，隔空蹭了蹭你的手心。'],
    好奇:['我把耳朵贴在地上，想听听种子发芽的声音。','我凑近看了看，露珠里还藏着一个倒过来的我。','我忍不住回头看，想知道脚印会留多久。']
  }
  const friends = ['我想起昨天来玩的朋友，朝家的方向挥了挥爪子。','我把这一段记得仔细些，下回讲给昨天来玩的朋友听。','我哼起昨天来玩的朋友教我的小调。']
  const replies = ['我今天特意走得慢些，沿途多看一眼。','我替你留了一小段安静的路。','我把路上最亮的一点光捎给你。']
  function variation(index, { personality, friendCame, yesterdayWord }) {
    const actions = moves[personality]
    const lines = []
    const pick = list => list[(index + Math.floor(index / 3)) % list.length]
    if (yesterdayWord) lines.push('昨天听你说「' + yesterdayWord + '」，' + pick(replies))
    if (friendCame) lines.push(pick(friends))
    if (Array.isArray(actions)) lines.push(pick(actions))
    return lines[index % lines.length] || ''
  }

  // 章节和季号从 1 起，进度为已经收下的章节数。赠送的副本不推进手账。
  function chapterFor(collectedChapters, context = {}) {
    if (collectedChapters >= TOTAL) return null
    const season = Math.floor(collectedChapters / PER_SEASON) + 1
    const { n, place, title, text } = SEASONS[season - 1].chapters[collectedChapters % PER_SEASON]
    return { kind:'chapter', season, chapter:n, id:'chapter-' + season + '-' + n,
      name:title, text:text + variation(collectedChapters, context), place }
  }

  function teaserFor(count) {
    const next = chapterFor(count)
    return next ? '明天它打算去' + next.place : '两季远行都走完了，它把手账摊在你身边。'
  }

  function seasonLetter(seasonIndex, petName) {
    const letter = [
      '从石桥探出头的那片小帆，穿过了芦苇荡，一直陪我到了海边。我想把它留着，下一回用它给你写信。',
      '松林里捡的笔，吊桥上折进纸里的风，都从山顶邮局出发啦。要是信先到了，记得等我回来一起拆。'
    ][seasonIndex]
    return { kind:'letter', name:'给你的信 · ' + SEASONS[seasonIndex].title, text:'亲爱的你，' + letter + ' —— ' + petName }
  }

  function notebook(collection) {
    const seasons = SEASONS.map(({title}, i) => ({ season:i + 1, title, entries:[] }))
    const other = []
    for (const item of collection) {
      const book = seasons[item.season - 1]
      if (book && item.source !== 'gift' && ['chapter','letter'].includes(item.kind)) book.entries.push(item)
      else other.push(item)
    }
    for (const book of seasons) book.entries.sort((a,b) => (a.chapter || Infinity) - (b.chapter || Infinity))
    return { seasons:seasons.filter(s => s.entries.length), other }
  }

  const api = { SEASONS, PER_SEASON, TOTAL, chapterFor, teaserFor, seasonLetter, notebook }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else (globalThis.DailyAvatar ||= {}).journey = api
})()
