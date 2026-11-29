/* ==========================================================
   星座撞一下 · data.js
   所有文案与数值集中在这里，改内容不用碰逻辑
   ========================================================== */

/* 12 星座：glyph 符号 / g 元素 / d 生日区间（用于反查） */
const STARS = [
  { n:'白羊座', g:'fire',  d:'3.21 – 4.19',  gl:'\u2648' },
  { n:'金牛座', g:'earth', d:'4.20 – 5.20',  gl:'\u2649' },
  { n:'双子座', g:'air',   d:'5.21 – 6.21',  gl:'\u264A' },
  { n:'巨蟹座', g:'water', d:'6.22 – 7.22',  gl:'\u264B' },
  { n:'狮子座', g:'fire',  d:'7.23 – 8.22',  gl:'\u264C' },
  { n:'处女座', g:'earth', d:'8.23 – 9.22',  gl:'\u264D' },
  { n:'天秤座', g:'air',   d:'9.23 – 10.23', gl:'\u264E' },
  { n:'天蝎座', g:'water', d:'10.24 – 11.22',gl:'\u264F' },
  { n:'射手座', g:'fire',  d:'11.23 – 12.21',gl:'\u2650' },
  { n:'摩羯座', g:'earth', d:'12.22 – 1.19', gl:'\u2651' },
  { n:'水瓶座', g:'air',   d:'1.20 – 2.18',  gl:'\u2652' },
  { n:'双鱼座', g:'water', d:'2.19 – 3.20',  gl:'\u2653' }
];

/* 元素中文名 + 海报用色 */
const ELS = {
  fire:  { n:'火', c:['#ff7d4d','#ffc046'] },
  earth: { n:'土', c:['#55c9a4','#d8c46a'] },
  air:   { n:'风', c:['#8ba8ff','#c3a6ff'] },
  water: { n:'水', c:['#3fd6c8','#7a8dff'] }
};

const MBTIS = [
  ['INTJ','建筑师'],['INTP','逻辑学家'],['ENTJ','指挥官'],['ENTP','辩论家'],
  ['INFJ','提倡者'],['INFP','调停者'],['ENFJ','主人公'],['ENFP','竞选者'],
  ['ISTJ','检查员'],['ISFJ','守卫者'],['ESTJ','总经理'],['ESFJ','执政官'],
  ['ISTP','鉴赏家'],['ISFP','探险家'],['ESTP','企业家'],['ESFP','表演者']
];

/* 依恋：只做互动描述，不带任何诊断口径 */
const ATT = {
  secure:   { n:'安全型', short:'稳',  desc:'你能靠近，也能独处。被逼近时你不跑。' },
  anxious:  { n:'焦虑型', short:'追',  desc:'你怕被丢下，所以总在确认。' },
  avoidant: { n:'回避型', short:'退',  desc:'你不是不爱，是一被靠近就想喘口气。' },
  fearful:  { n:'恐惧型', short:'撕',  desc:'你既想要，又怕要。靠近和逃离都是你。' }
};

/* ---------- 人设称号：4 元素 × 4 依恋 ---------- */
/* 这是最容易被截图转发的一层：短、准、有点文学性、不像诊断 */
const TITLES = {
  'fire|secure':   { t:'燃点很稳的火', s:'你热，但不灼人。靠近你的人是暖的，不是被烧的。' },
  'fire|anxious':  { t:'怕熄灭的火',   s:'你烧得很急，是因为总担心下一秒没人添柴。' },
  'fire|avoidant': { t:'烧完就退的火', s:'你给得又快又猛，然后突然需要一间没人的房间。' },
  'fire|fearful':  { t:'一边点火一边跑', s:'你把火举得很高，又怕它照出你自己。' },

  'earth|secure':  { t:'会扎根的土',   s:'别人在你身边会慢慢松下来 —— 你不需要赢，你只需要在。' },
  'earth|anxious': { t:'反复确认的土', s:'你种下什么就想看到它长，一天不看三次就慌。' },
  'earth|avoidant':{ t:'关起门的土',   s:'你把一切都安排好了，只是没留一扇门给别人进来。' },
  'earth|fearful': { t:'想长又怕长的土', s:'你渴望被栽进谁的生活，又怕根扎下去拔不出来。' },

  'air|secure':    { t:'自由但不飘',   s:'你能飞，也记得回来。这是很少见的本事。' },
  'air|anxious':   { t:'一直在等回音的风', s:'你说完话就站在原地，等一个「我听见了」。' },
  'air|avoidant':  { t:'吹过就走的风', s:'你留下的是凉和好闻的味道，不是地址。' },
  'air|fearful':   { t:'想落地又怕落地', s:'你把行李打开了三次，又拉上三次。' },

  'water|secure':  { t:'能承住深的水', s:'别人敢在你面前哭，是因为你不会被淹没。' },
  'water|anxious': { t:'一直涨的潮',   s:'你的爱是漫上来的，对方常常发现时已经到胸口。' },
  'water|avoidant':{ t:'不让人下水的水', s:'你深得可怕，但你一直在岸边说「别下来，冷」。' },
  'water|fearful': { t:'又深又退的暗流', s:'你把最真的那句话咽回去，然后怪对方没听见。' }
};
function titleOf(el, att){
  const k = (el||'air') + '|' + (att||'secure');
  return TITLES[k] || TITLES['air|secure'];
}

/* ---------- 动作 ---------- */
const ACTS = [
  { k:'closer',    n:'靠近', d:'主动一点，把距离拉近' },
  { k:'back',      n:'后退', d:'退一步，给它空间' },
  { k:'probe',     n:'试探', d:'不明说，看它什么反应' },
  { k:'vulnerable',n:'示弱', d:'把你真实的不安说出口' },
  { k:'vanish',    n:'消失', d:'不联系，等它来找你' }
];
const ACT_KEYS = ['closer','back','probe','vulnerable','vanish'];

/* ---------- 数值模型 ---------- */
const BASE = {
  secure:   { closer: 12, back: -6, probe:  6, vulnerable: 10, vanish:-14 },
  anxious:  { closer: 10, back:-14, probe:  2, vulnerable: 12, vanish:-20 },
  avoidant: { closer:-12, back: 10, probe:  4, vulnerable: -8, vanish:  6 },
  fearful:  { closer: -5, back:  3, probe:  8, vulnerable:-10, vanish: -8 }
};
const STAR_MOD = {
  fire:  { closer: 3, back:-1, probe:-2, vulnerable: 1, vanish: 0 },
  earth: { closer:-1, back: 2, probe: 2, vulnerable: 0, vanish:-2 },
  air:   { closer: 0, back: 1, probe: 3, vulnerable:-1, vanish: 1 },
  water: { closer: 1, back:-3, probe: 0, vulnerable: 3, vanish:-1 }
};
function mbtiMod(m, k){
  const mod = { closer:0, back:0, probe:0, vulnerable:0, vanish:0 };
  if(!m) return 0;
  if(m[0] === 'I'){ mod.back += 2; mod.vulnerable += 2; mod.closer -= 2; }
  else            { mod.closer += 2; mod.back -= 2; mod.vanish -= 2; }
  if(m[2] === 'F'){ mod.vulnerable += 3; mod.probe -= 1; mod.closer += 1; }
  else            { mod.probe += 2; mod.vulnerable -= 2; }
  return mod[k];
}

const ROUNDS = [
  { scene:'初见之后，它三天没动静',     mod:{ closer:-2, back: 2, probe: 1, vulnerable:-1, vanish: 2 } },
  { scene:'它突然连发了一串消息',       mod:{ closer: 2, back:-2, probe: 0, vulnerable: 1, vanish:-3 } },
  { scene:'约好见面，它临时说要加班',   mod:{ closer:-1, back: 2, probe: 1, vulnerable: 0, vanish:-2 } },
  { scene:'你发现它删了你们的合照',     mod:{ closer:-3, back: 1, probe: 2, vulnerable: 2, vanish: 0 } },
  { scene:'它问：我们算什么关系',       mod:{ closer: 1, back:-3, probe: 2, vulnerable: 3, vanish:-4 } }
];

/* ---------- 它读成（4 依恋 × 5 动作） ---------- */
const REACT = {
  secure: {
    closer:     '它接住了，也回了一份同样的重量 —— 「我在。」',
    back:       '它没多想，去做自己的事了 —— 「你需要空间，我知道。」',
    probe:      '它把话摊开说了 —— 「你直接问我就好。」',
    vulnerable: '它认真听完了，没急着安慰 —— 「谢谢你告诉我。」',
    vanish:     '它等了两天，然后发来一句：「你还好吗？」—— 没有指责。'
  },
  anxious: {
    closer:     '它几乎立刻回应了，比你还用力 —— 「你终于来了。」',
    back:       '它开始数你上次主动是几天前 —— 「是不是我哪里做错了。」',
    probe:      '它把你的试探当成信号，反复确认了三遍 —— 「你到底想说什么？」',
    vulnerable: '它被击中了。它一直在等你说这句话 —— 「我也想被你看见。」',
    vanish:     '它发了七条消息，最后一条是「算了」—— 然后删掉了其中五条。'
  },
  avoidant: {
    closer:     '它往后缩了半步 —— 「又来了，我喘不上气。」',
    back:       '它松了口气，甚至主动凑近了一点 —— 「这样刚好。」',
    probe:      '它没读懂你在试探，只觉得被盘问 —— 「你想确认什么？」',
    vulnerable: '它不知道怎么接。你的坦白让它想找借口离开 —— 「我不擅长这个。」',
    vanish:     '它没有找你。它在等你先开口，好告诉自己「果然还是我主动」—— 其实它在难过。'
  },
  fearful: {
    closer:     '它靠近了半步，又停住 —— 「我想要，但我怕。」',
    back:       '它反而追了一步，然后被自己吓到 —— 「我为什么会怕你走。」',
    probe:      '它开始过度解读，把你的试探当成推开 —— 「你是不是想结束。」',
    vulnerable: '它想接住你，但手在抖 —— 「我不确定我配不配。」',
    vanish:     '它既没追也没走。它站在原地，把自己冻住了。'
  }
};

/* ---------- 12 个对手（图鉴用） ---------- */
const NPCS = [
  { name:'先动', star:'白羊座', mbti:'ESTP', att:'secure',   line:'它不擅长等，但它会为你等一次。' },
  { name:'慢炖', star:'金牛座', mbti:'ISFJ', att:'secure',   line:'它不常说喜欢，但它记得你不吃香菜。' },
  { name:'回声', star:'双子座', mbti:'ENTP', att:'fearful',  line:'它把每句话都说得很轻，怕你当真，又怕你不当真。' },
  { name:'潮汐', star:'巨蟹座', mbti:'ISFJ', att:'anxious',  line:'它每天看一次你的在线状态，从不问你为什么不回。' },
  { name:'正午', star:'狮子座', mbti:'ENFJ', att:'secure',   line:'它把最好的位置留给你，还要装作是顺手。' },
  { name:'刻度', star:'处女座', mbti:'ISTP', att:'fearful',  line:'它把一切都量过一遍，只有心那块没敢量。' },
  { name:'天平', star:'天秤座', mbti:'ENFP', att:'anxious',  line:'它一直在权衡，其实早就选了你。' },
  { name:'深水', star:'天蝎座', mbti:'INTJ', att:'avoidant', line:'它不说想你，但它把你的每条动态都看了。' },
  { name:'远星', star:'射手座', mbti:'ENFP', att:'avoidant', line:'它跑得很快，但每次回头都在找你有没有跟上来。' },
  { name:'岸',   star:'摩羯座', mbti:'ISTJ', att:'secure',   line:'它不承诺永远，但它明天还在。' },
  { name:'卫星', star:'水瓶座', mbti:'INTP', att:'avoidant', line:'它绕着你的轨道转，却坚持说自己只是路过。' },
  { name:'涨潮', star:'双鱼座', mbti:'INFP', att:'anxious',  line:'它把你的一个表情包存了三年。' }
];
function npcByStar(s){ return NPCS.find(x => x.star === s) || null; }

/* ---------- 四维自评 v2：原创游戏题库，未做信效度验证 ---------- */
const MQ_DIMS = [
  { key:'EI', name:'精力偏好', left:'E · 外向', right:'I · 内向' },
  { key:'SN', name:'信息偏好', left:'S · 实感', right:'N · 直觉' },
  { key:'TF', name:'决策偏好', left:'T · 思考', right:'F · 情感' },
  { key:'JP', name:'安排偏好', left:'J · 判断', right:'P · 知觉' }
];
// pole 是同意该陈述时计分的方向；四维交错，每维两端各 4 题。
const MQ = [
  { dim:'EI', pole:'E', q:'有空闲时间时，和别人一起活动通常比独处更让我恢复精神。' },
  { dim:'SN', pole:'S', q:'学习新东西时，我更喜欢先看具体示例，再理解背后的概念。' },
  { dim:'TF', pole:'T', q:'比较几个方案时，我通常先用一致的标准分析各自的利弊。' },
  { dim:'JP', pole:'J', q:'面对一周的任务，我更喜欢提前排好顺序再开始。' },
  { dim:'EI', pole:'I', q:'热闹的活动结束后，我通常需要一段独处时间来恢复精神。' },
  { dim:'SN', pole:'N', q:'接触新信息时，我常会先联想到它背后的规律或可能性。' },
  { dim:'TF', pole:'F', q:'做影响他人的决定时，我通常先考虑当事人的感受和重视的东西。' },
  { dim:'JP', pole:'P', q:'安排休息日时，我更喜欢留出较多空间，到时候再决定做什么。' },
  { dim:'EI', pole:'E', q:'有一个还没想成熟的点子时，我喜欢在交流中把它想清楚。' },
  { dim:'SN', pole:'S', q:'听别人介绍一件事时，我更想先弄清实际发生了什么。' },
  { dim:'TF', pole:'T', q:'讨论有分歧的问题时，我更自然地先检查推理是否一致。' },
  { dim:'JP', pole:'J', q:'出行前，先确定主要行程会让我更放松。' },
  { dim:'EI', pole:'I', q:'在小组讨论中，我更喜欢先自己想清楚，再开口表达。' },
  { dim:'SN', pole:'N', q:'读故事或看电影时，我常被隐含的主题和象征吸引。' },
  { dim:'TF', pole:'F', q:'讨论有分歧的问题时，我更自然地先了解各方为什么在意这件事。' },
  { dim:'JP', pole:'P', q:'旅行时，我喜欢根据当天的发现灵活改变安排。' },
  { dim:'EI', pole:'I', q:'即使和熟悉的人相处，我也喜欢在交流之间留一些安静的间隔。' },
  { dim:'SN', pole:'N', q:'面对熟悉的任务，我会自然地想到几种不同的新做法。' },
  { dim:'TF', pole:'F', q:'给别人反馈时，我会先考虑怎样表达才能照顾对方的处境。' },
  { dim:'JP', pole:'P', q:'做一个项目时，我更喜欢先探索几条路线，再决定用哪一种。' },
  { dim:'EI', pole:'E', q:'到了一个不熟悉的群体里，我通常愿意主动发起交流。' },
  { dim:'SN', pole:'S', q:'实际操作时，我更信赖有过验证的步骤和经验。' },
  { dim:'TF', pole:'T', q:'给别人反馈时，我会先指出问题本身和可以改进的地方。' },
  { dim:'JP', pole:'J', q:'做一个项目时，我更喜欢先确定阶段目标和完成时间。' },
  { dim:'EI', pole:'I', q:'可以自由选择时，我更偏好自己专注做事，而不是边做边交流。' },
  { dim:'SN', pole:'N', q:'规划一件事时，我更容易先想象未来可能形成的整体样子。' },
  { dim:'TF', pole:'F', q:'在效率相近的方案之间，我会优先选更符合参与者个人价值的方案。' },
  { dim:'JP', pole:'P', q:'非紧急的决定，我更愿意多保留一阵选择余地。' },
  { dim:'EI', pole:'E', q:'开心的事情发生后，我通常很快就想找人分享和聊一聊。' },
  { dim:'SN', pole:'S', q:'回顾一段经历时，我更容易记起其中具体的场景与细节。' },
  { dim:'TF', pole:'T', q:'遇到需要破例的请求时，我会先检查它是否符合一贯的原则。' },
  { dim:'JP', pole:'J', q:'信息已经足够时，我更喜欢尽早定下来，而不是一直保留选项。' }
];
const MQ_OPTIONS = [
  { value:2, label:'很符合' }, { value:1, label:'比较符合' },
  { value:0, label:'居中 / 看情况' },
  { value:-1, label:'不太符合' }, { value:-2, label:'很不符合' }
];
function scoreMq(answers){
  if(!Array.isArray(answers) || answers.length !== MQ.length) return null;
  // 显式逐项检查，稀疏数组和未答项不能当成中立答案。
  for(let i = 0; i < MQ.length; i++){
    if(!Number.isInteger(answers[i]) || answers[i] < -2 || answers[i] > 2) return null;
  }
  const dims = MQ_DIMS.map(dim => {
    let net = 0, count = 0, neutral = 0;
    MQ.forEach((q, i) => {
      if(q.dim !== dim.key) return;
      count++;
      if(answers[i] === 0) neutral++;
      net += answers[i] * (q.pole === dim.key[0] ? 1 : -1);
    });
    const max = count * 2;
    return { ...dim, net, max, neutral,
      letter:net > 0 ? dim.key[0] : net < 0 ? dim.key[1] : 'X',
      // 仅用于游戏内提醒的启发式阈值，不代表统计置信度。
      close:Math.abs(net) <= 2,
      leftPercent:Math.round(50 + net / max * 50)
    };
  });
  return { dims, code:dims.map(d => d.letter).join(''), neutral:answers.filter(v => v === 0).length };
}

/* ---------- 依恋 5 题 ---------- */
const QUIZ = [
  { q:'它三天没回你消息。',
    o:[ { t:'连发三条：你是不是不想理我了', a:{ anx:2 } },
        { t:'我也消失，看它会不会来找我',   a:{ avoid:2 } },
        { t:'发一条「忙完跟我说声」，然后去做自己的事', a:{ secure:2 } } ] },
  { q:'它突然说：我想一个人待几天。',
    o:[ { t:'是不是我做错什么了', a:{ anx:2 } },
        { t:'「哦，那你忙。」其实心里空了一块', a:{ avoid:2, anx:1 } },
        { t:'「好，需要我就找我。」', a:{ secure:2 } } ] },
  { q:'它说：你最近好像有点黏。',
    o:[ { t:'立刻反驳：我哪有', a:{ avoid:1, anx:1 } },
        { t:'慌了，开始反省自己是不是太烦', a:{ anx:2 } },
        { t:'「可能是有点，我在调整。」', a:{ secure:2 } } ] },
  { q:'吵完架，谁先开口？',
    o:[ { t:'我先，但它得先承认错', a:{ anx:1, avoid:1 } },
        { t:'我绝不先开口', a:{ avoid:2 } },
        { t:'谁先都行，把事说清楚就好', a:{ secure:2 } } ] },
  { q:'关系稳定下来以后，你通常会……',
    o:[ { t:'开始挑它的刺', a:{ avoid:2 } },
        { t:'总担心它哪天会走', a:{ anx:2 } },
        { t:'挺踏实的', a:{ secure:2 } } ] }
];

/* ---------- 双人契合：依恋配对修正值 ---------- */
const PAIR = {
  'secure|secure':14, 'secure|anxious':6, 'secure|avoidant':4,  'secure|fearful':3,
  'anxious|anxious':-6,'anxious|avoidant':-12,'anxious|fearful':-4,
  'avoidant|avoidant':-8,'avoidant|fearful':-9,'fearful|fearful':-2
};
function pairBonus(a, b){
  const k1 = a + '|' + b, k2 = b + '|' + a;
  if(k1 in PAIR) return PAIR[k1];
  if(k2 in PAIR) return PAIR[k2];
  return 0;
}
/* 依恋配对的一句话总结 */
const PAIR_DESC = {
  'secure|secure':   '你们是少见的组合：谁都不用猜，谁都不用演。',
  'secure|anxious':  '它的稳会慢慢把你放下来 —— 前提是你敢信它一次。',
  'secure|avoidant': '它不追你，所以你不会跑；它也不走，所以你会回来。',
  'secure|fearful':  '它是那种「你退它不追，你回它在」的人。对你正好。',
  'anxious|anxious': '两个都在等对方先说，于是两个人都在等。',
  'anxious|avoidant':'最典型的追逃：你越近它越退，它越退你越近。',
  'anxious|fearful': '你们都会过度解读，一次小沉默能演成一场分手。',
  'avoidant|avoidant':'谁都不肯先开口，最后谁都没开口。',
  'avoidant|fearful':'两个都在门口徘徊的人，谁也进不去。',
  'fearful|fearful': '你们互相照见对方的怕，也互相吓到对方。'
};
function pairDesc(a, b){
  const k1 = a + '|' + b, k2 = b + '|' + a;
  return PAIR_DESC[k1] || PAIR_DESC[k2] || PAIR_DESC['secure|secure'];
}
