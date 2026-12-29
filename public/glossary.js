// Beginner-friendly Xiangqi Glossary, Basic Operations & Classic Visual Diagrams.
(function (root) {
  const rules = typeof module !== 'undefined' && module.exports ? require('./rules') : root;
  const { XiangqiRules, START_FEN } = rules;

  function fenAfter(moves, baseFen = START_FEN) {
    const g = new XiangqiRules(baseFen);
    for (const uci of moves) g.play(uci);
    return g.toFEN();
  }

  const GLOSSARY_CATEGORIES = [
    { id: 'all', label: '全部术语' },
    { id: 'pieces', label: '棋子走法与规则' },
    { id: 'basics', label: '新手入门与基础' },
    { id: 'openings', label: '经典开局图谱' },
    { id: 'tactics', label: '中盘术语与棋理' },
    { id: 'checkmates', label: '经典杀法图谱' },
    { id: 'notation', label: '棋谱记法与残局词' }
  ];

  const XIANGQI_GLOSSARY = [
    // ===== 0. 棋子走法与规则（pieces） =====
    {
      id: 'piece-king-rule',
      category: 'pieces',
      term: '帥 / 將（帅与将的走法规则）',
      alias: '九宫直横走一步 · 不可照面',
      summary: '红方称“帅”、黑方称“将”，是全盘核心，被将死或困毙即判负。',
      moveRule: '只能在己方 3×3 九宫格内活动，每次向前、后、左、右直走 1 格，不能斜走，也不能走出九宫；且红帅与黑将不能在同一竖线上无遮挡直接照面。',
      callExample: '红方：帅五进一（前进一步）、帅五平四（横移到四路）、帅五退一（后退一步）；黑方：将5进1、将5平4、将5退1。',
      tip: '残局中老帅/老将经常主动“出肋”（平四或平六）协助大子制造白脸将绝杀。',
      demoFen: '4k4/9/9/9/9/9/9/9/9/3K5 w - - 0 1',
      demoMove: 'd0d1'
    },
    {
      id: 'piece-advisor-rule',
      category: 'pieces',
      term: '仕 / 士（仕与士的走法规则）',
      alias: '九宫斜走一步 · 贴身护王',
      summary: '红方称“仕”、黑方称“士”，每方各 2 枚，负责守卫九宫、抵御中炮和近身攻杀。',
      moveRule: '只能在己方九宫格内沿斜线每次走 1 格，不能直走横走，也不能出九宫（全盘只有九宫内 5 个合法落点）。',
      callExample: '斜线棋子进退写“落到的路数”：红方 仕四进五、仕六进五、仕五退四；黑方 士4进5、士6进5、士5退6（仕/士没有“平”）。',
      tip: '补士时通常往对方进攻较强的一侧或避开中炮线补起；注意留好将门退路，防被闷宫。',
      demoFen: fenAfter(['h2e2', 'h9g7', 'h0g2', 'i9h9']),
      demoMove: 'd0e1'
    },
    {
      id: 'piece-elephant-rule',
      category: 'pieces',
      term: '相 / 象（相与象的走法规则）',
      alias: '飞田不过河 · 怕塞象眼',
      summary: '红方称“相”、黑方称“象”，每方各 2 枚，主要防守中路和底线，保护阵形厚实。',
      moveRule: '每次走“田”字对角（横跨 2 格且竖跨 2 格），终身不能跨过楚河汉界（全盘只有己方半场 7 个固定落点）；若“田”字正中心有任意棋子（称“塞象眼”），则不能往该方向飞。',
      callExample: '斜线棋子写“落点路数”：红方 相三进五（三路相飞到五路）、相七进五、相五退三；黑方 象3进5、象7进9、象5退7（没有“平”）。',
      tip: '双相/双象连环（一个居中、一个在底）防守最稳固，中局最忌丢掉“中象”导致中路崩溃。',
      demoFen: START_FEN,
      demoMove: 'g0e2'
    },
    {
      id: 'piece-horse-rule',
      category: 'pieces',
      term: '馬 / 馬（马的走法规则）',
      alias: '马走日 · 怕蹩马腿',
      summary: '红黑均称“马”，每方各 2 枚，能跨过河界深入敌阵，攻守灵活，残局威力极大。',
      moveRule: '每次走“日”字对角（先直或横走 1 格，再斜走 1 格），全盘不限区域；但第一步紧贴马的那个十字相邻格若有任意棋子（称“蹩马腿”），则不能朝该方向跳。',
      callExample: '斜线棋子写“落点路数”：红方 马二进三（二路马向前跳到三路）、马八进七、马三退五；黑方 马8进7、马2进3、马7退5（没有“平”）。',
      tip: '口诀“开局正马稳，残局马胜炮”。向前跳叫“进”，往自己底线方向跳回叫“退”。',
      demoFen: fenAfter(['h2e2', 'h9g7']),
      demoMove: 'h0g2'
    },
    {
      id: 'piece-rook-rule',
      category: 'pieces',
      term: '車 / 車（车的走法规则）',
      alias: '横竖直冲 · 全场最强主力',
      summary: '红黑均称“车”，每方各 2 枚，俗称“一车十子寒”，是象棋中最核心的进攻与控制力量。',
      moveRule: '只要直线路径上没有其他棋子阻挡，可以向前、后、左、右任意格数直走，不可斜走、不可越子；走到对方棋子所在格即可直接吃掉它。',
      callExample: '直线棋子“进/退写走的步数，平写目标路数”：红方 车一平二（横移到二路）、车二进六（向前走 6 格）、车二退二；黑方 车9平8、车8进6、车8退2。',
      tip: '开局最核心的任务之一就是尽快“亮出双车”，抢占要道、河口或肋道。',
      demoFen: fenAfter(['h2e2', 'h9g7', 'h0g2', 'i9h9']),
      demoMove: 'i0h0'
    },
    {
      id: 'piece-cannon-rule',
      category: 'pieces',
      term: '炮 / 炮（炮的走法规则）',
      alias: '走同车 · 隔一子打牛吃子',
      summary: '红黑均称“炮”，每方各 2 枚，开局和中盘棋子多时远程威慑与牵制力极强。',
      moveRule: '不吃子时与车完全相同（横竖无阻挡任意直走）；吃子时必须与目标敌子在同一横线或竖线上，且中间“正好隔着 1 颗棋子”（不管红黑，称为“炮架”），多一子或少一子都不能吃。',
      callExample: '直线棋子“进/退写步数，平写目标路数”：红方 炮二平五（平到五路）、炮八进四（向前走 4 格）、炮五退一；黑方 炮8平5、炮8平9、炮2进4。',
      tip: '注意区分：炮不吃子时不能越子，只有吃子（含将军）时才必须隔 1 个炮架。',
      demoFen: START_FEN,
      demoMove: 'h2e2'
    },
    {
      id: 'piece-pawn-rule',
      category: 'pieces',
      term: '兵 / 卒（兵与卒的走法规则）',
      alias: '未过河直进 · 过河能平 · 永不后退',
      summary: '红方称“兵”、黑方称“卒”，每方各 5 枚，素有“小卒过河顶大车”之说。',
      moveRule: '未过楚河汉界前，每次只能向前直走 1 格；跨过河界后，每次可以向前走 1 格或向左/右横走 1 格；无论是否过河，终身绝对不能后退！',
      callExample: '红方：兵七进一（向前 1 格）、过河后 兵七平六（横移到六路）；黑方：卒7进1、过河后 卒7平6（兵/卒永远没有“退”）。',
      tip: '走到对方底线的兵叫“老兵/底兵”，不能再前进但仍可左右横走；实战尽量把兵送到九宫二线（高兵）威力最大。',
      demoFen: '4k4/9/9/2P6/9/9/9/9/9/3K5 w - - 0 1',
      demoMove: 'c6d6'
    },
    {
      id: 'both-sides-naming-guide',
      category: 'pieces',
      term: '双方走棋步骤称呼总对照表',
      alias: '红中文、黑数字 · 四字记谱全攻略',
      summary: '看懂电视解说和所有中国象棋棋谱的核心规律：只要分清“红黑视角”和“直线/斜线棋子”，任何一步棋都能脱口而出！',
      moveRule: '① 红方用中文数字（一至九，从红方右往左数），黑方用阿拉伯数字（1 至 9，从黑方右往左数）；② 动作词统一为：朝对方底线走叫“进”，朝己方底线走叫“退”，横着走叫“平”。',
      callExample: '【直线子（车炮兵帅将）】进/退写“走几格”，平写“到哪路”→ 如红 车二进六 / 黑 车8进6、红 炮二平五 / 黑 炮8平5；【斜线子（马相象仕士）】进/退一律写“落到哪一路”→ 如红 马二进三 / 黑 马8进7、红 相三进五 / 黑 士4进5；【同路双子】靠前的叫“前车/前马”，靠后的叫“后车/后马”。',
      tip: '一句话速记：红看中文从右数，黑看数字从右数；直子进退算步数，斜子进退报落路！',
      demoFen: fenAfter(['h2e2', 'h9g7', 'h0g2', 'i9h9', 'i0h0', 'b9c7']),
      demoMove: 'c3c4'
    },

    // ===== 1. 新手入门与基础（basics） =====
    {
      id: 'board-palace-river',
      category: 'basics',
      term: '楚河汉界与九宫',
      alias: '河界 / 九宫格',
      summary: '象棋棋盘共 9 条竖线（路）、10 条横线，中间空白处叫“楚河汉界”；双方底线正中带斜叉的 3×3 区域叫“九宫”。',
      tip: '帅/将和仕/士终身不能走出九宫；相/象不能过河；兵/卒过河后才能左右横走。',
      demoFen: START_FEN,
      demoMove: null
    },
    {
      id: 'file-coordinates',
      category: 'basics',
      term: '红黑路数怎么看（九—一 / 1—9）',
      alias: '纵线编号',
      summary: '面向棋盘时，双方都是“从自己的右手边往左手边数”：红方用中文数字“一到九”，黑方用阿拉伯数字“1到9”。',
      tip: '所以红方的“二路”正对着黑方的“8路”；棋谱上“炮二平五”意思是红方二路的炮平移到五路。',
      demoFen: START_FEN,
      demoMove: 'h2e2'
    },
    {
      id: 'move-verbs',
      category: 'basics',
      term: '记谱三字口诀：进、退、平',
      alias: '看懂棋谱第一步',
      summary: '每步棋谱通常由 4 个字组成：“棋子 + 所在路数 + 动作（进/退/平）+ 目标格/步数”。向前走叫“进”，往回走叫“退”，横着走叫“平”。',
      tip: '直线走的棋子（车、炮、兵、帅）进退写“走了几步”，斜线走的棋子（马、相、仕）进退写“落到哪一路”（如马二进三）。',
      demoFen: fenAfter(['h2e2', 'h9g7']),
      demoMove: 'h0g2'
    },
    {
      id: 'horse-leg-elephant-eye',
      category: 'basics',
      term: '蹩马腿与塞象眼',
      alias: '马走日、象走田的限制',
      summary: '马走“日”字，如果紧贴马前进方向的十字格上有棋子（不管红黑），就叫“蹩马腿”，不能往那边跳；相/象走“田”字，田字正中心有子叫“塞象眼”。',
      tip: '实战中经常挺三/七兵来“活马”（让马跳得出），或故意放子堵住对方马腿限制其进攻。',
      demoFen: fenAfter(['h2e2', 'h9g7', 'h0g2', 'i9h9', 'i0h0', 'b9c7']),
      demoMove: 'c3c4'
    },
    {
      id: 'flying-generals',
      category: 'basics',
      term: '将帅照面（王不见王）',
      alias: '明将 / 借帅力',
      summary: '红帅和黑将在同一条竖线上时，中间必须至少隔着一颗棋子，否则判为非法。',
      tip: '残局和杀法里最常用的“借帅助力 / 白脸将”，就是利用这条规则让红帅像隐形大车一样封锁一整条中路！',
      demoFen: '3k5/2P5R/9/p8/9/9/9/9/9/4K4 w - - 0 1',
      demoMove: 'i8d8',
      drillId: 'white-face'
    },
    {
      id: 'initiative-tempo',
      category: 'basics',
      term: '先手与后手（抢先 / 失先）',
      alias: '主动权与节奏',
      summary: '走一步棋逼得对方不得不按你的节奏应招（例如将军、捉无根子、先出主力），叫“占先手”；被迫被动防守叫“落入后手”。',
      tip: '象棋名言“宁失一子，不失一先”。开局多抢出一两步出车节奏，往往比贪吃一个小兵重要得多。',
      demoFen: fenAfter(['h2e2', 'h9g7', 'h0g2']),
      demoMove: 'i9h9'
    },
    {
      id: 'piece-values',
      category: 'basics',
      term: '子力价值参考口诀',
      alias: '一车十子寒',
      summary: '粗略参考分值：车 ≈ 9 分，炮 ≈ 4.5 分，马 ≈ 4 分，士/象 ≈ 2 分，未过河兵 ≈ 1 分，过河兵 ≈ 2 分。',
      tip: '记住“开局炮重、残局马强”（开局棋子多炮架多，残局空旷马更灵活）；一般不要轻易用一车换双子，除非能直接攻杀。',
      demoFen: fenAfter(['h2e2', 'h9g7', 'h0g2', 'i9h9']),
      demoMove: 'i0h0'
    },

    // ===== 2. 经典开局图谱（openings） =====
    {
      id: 'opening-center-cannon',
      category: 'openings',
      term: '当头炮（中炮局）',
      alias: '炮二平五 / 炮八平五',
      summary: '第一步就把炮平到中路，直接瞄准对方中兵/中卒和将门，是象棋中最具攻击性、也最受新手欢迎的主流先手开局。',
      tip: '口诀“当头炮，马来跳”，架中炮后通常紧跟跳正马、出直车，快速形成中路攻势。',
      demoFen: START_FEN,
      demoMove: 'h2e2',
      courseId: 'cannon'
    },
    {
      id: 'opening-screen-horse',
      category: 'openings',
      term: '屏风马',
      alias: '双正马护中卒',
      summary: '黑方左右两匹马分别跳到 3 路和 7 路，像一扇屏风稳稳护住中卒，同时给两翼大车让开通道，是后手对抗中炮最稳健的经典阵型。',
      tip: '图谱特征：黑方马8进7、马2进3形成双正马，车9平8亮出直车，攻守兼备。',
      demoFen: fenAfter(['h2e2', 'h9g7', 'h0g2', 'i9h9', 'i0h0', 'b9c7']),
      demoMove: 'c3c4',
      courseId: 'cannon'
    },
    {
      id: 'opening-same-cannon',
      category: 'openings',
      term: '顺手炮（顺炮）',
      alias: '同方向对架中炮',
      summary: '红方走炮二平五，黑方也走同侧的炮8平5针锋相对。双方在同一条中线展开高速对攻，讲究“直车对横车、寸土必争”。',
      tip: '顺炮变化最激烈，最能锻炼计算力；双方出车速度决定谁抢到先手。',
      demoFen: fenAfter(['h2e2', 'h7e7', 'h0g2', 'h9g7', 'i0h0', 'i9i8']),
      demoMove: 'b0c2',
      courseId: 'same-cannon'
    },
    {
      id: 'opening-opposite-cannon',
      category: 'openings',
      term: '列手炮（列炮）',
      alias: '反方向对架中炮',
      summary: '红方炮二平五，黑方走另一侧的炮2平5。两门中炮呈对角方向架起，双方各自在异翼快速出车，局面开放、杀机四伏。',
      tip: '走列手炮时必须时刻留意对方中路抢攻和肋道快车，切忌贪吃边兵丢了中路。',
      demoFen: fenAfter(['h2e2', 'b7e7', 'h0g2', 'b9c7', 'i0h0', 'a9b9']),
      demoMove: 'b0c2',
      courseId: 'opposite-cannon'
    },
    {
      id: 'opening-sandwiched-horse',
      category: 'openings',
      term: '反宫马',
      alias: '士角炮配双正马',
      summary: '面对红方中炮，黑方先跳左马，再走炮8平6（士角炮）护中并让开右车路，随后跳右马。阵形紧凑弹性极强，专门反击中炮急攻。',
      tip: '图谱特征：黑方 6 路士角炮 + 双正马，既避开红车过河压马，又能伺机出右直车反击。',
      demoFen: fenAfter(['h2e2', 'b9c7', 'h0g2', 'h7f7', 'i0h0', 'h9g7']),
      demoMove: 'b0c2',
      courseId: 'sandwiched-horse'
    },
    {
      id: 'opening-angel-guide',
      category: 'openings',
      term: '仙人指路',
      alias: '兵七进一 / 兵三进一',
      summary: '第一步轻推七路兵或三路兵，像伸手探路一样试探对方意图：先活通己方马路，再根据对手走法灵活切换中炮、飞相或起马。',
      tip: '对手常用“卒底炮”（炮2平3）最强硬反击，红方常见应对是还架中炮或飞相稳守。',
      demoFen: START_FEN,
      demoMove: 'c3c4',
      courseId: 'pawn'
    },
    {
      id: 'opening-elephant',
      category: 'openings',
      term: '飞相局',
      alias: '相三进五 / 相七进五',
      summary: '首步飞起中相加固中路，以静制动、稳中带杀。非常适合喜欢后发制人、重视阵形厚实度的棋手。',
      tip: '飞相局不急于拼杀，讲究双马连环、稳出双车，等对手露出破绽再反客为主。',
      demoFen: START_FEN,
      demoMove: 'g0e2',
      courseId: 'elephant'
    },
    {
      id: 'opening-single-horse',
      category: 'openings',
      term: '单提马',
      alias: '一正马 + 一边马',
      summary: '黑方一边跳正马（马2进3），另一边跳边马（马8进9），专门防止红方过河车压马，并快速亮出左翼横车反击。',
      tip: '图谱特征：黑方右马落边路 9 路，看似委屈却让红方过河车无处发力，是极具实战韧性的冷门好阵。',
      demoFen: fenAfter(['h2e2', 'b9c7', 'h0g2', 'h9i7', 'i0h0', 'a9a8']),
      demoMove: 'c3c4',
      courseId: 'single-horse'
    },

    // ===== 3. 中盘术语与棋理（tactics） =====
    {
      id: 'term-river-rook',
      category: 'tactics',
      term: '过河车与巡河车',
      alias: '车深入卒林 / 车守河口',
      summary: '大车跨过楚河汉界深入对方兵卒林线（红车到对方 4 线）叫“过河车”，压迫力极强；大车停在己方河沿（红车进四）叫“巡河车”，攻守兼备。',
      tip: '过河车既能横扫兵卒、又能压马牵制；但也要防对方“平炮兑车”或赶车丢先手。',
      demoFen: fenAfter(['h2e2', 'h9g7', 'h0g2', 'i9h9', 'i0h0', 'b9c7', 'c3c4', 'g6g5']),
      demoMove: 'h0h6'
    },
    {
      id: 'term-rib-file',
      category: 'tactics',
      term: '肋道（占肋车）',
      alias: '四路与六路线',
      summary: '紧挨着中路两侧的“四路”和“六路”竖线叫“肋道”，直通对方九宫两肋（士角要害）。',
      tip: '象棋名言“车占肋道，威力倍增”。横车或直车占领肋道后，配合中炮往往能直接撕开对方九宫防线。',
      demoFen: fenAfter(['h2e2', 'h7e7', 'h0g2', 'h9g7', 'i0h0', 'i9i8', 'b0c2']),
      demoMove: 'i8d8'
    },
    {
      id: 'term-cannon-trade-rook',
      category: 'tactics',
      term: '平炮兑车',
      alias: '炮8平9 邀兑过河车',
      summary: '当红方走出中炮过河车压境时，黑方经典应对是“炮8平9”，亮出 8 路车直接邀兑红方过河车，化解红方强攻。',
      tip: '这是中国象棋最著名的中局定式之一，后续红方常走车二平三压马、黑方炮9退1准备平7打车。',
      demoFen: fenAfter(['h2e2', 'h9g7', 'h0g2', 'i9h9', 'i0h0', 'b9c7', 'c3c4', 'g6g5', 'h0h6']),
      demoMove: 'h7i7'
    },
    {
      id: 'term-hollow-cannon',
      category: 'tactics',
      term: '空头炮',
      alias: '中炮直对将门无子阻挡',
      summary: '中路架起中炮，且炮与对方老将/老帅之间一颗棋子都没有，称为“空头炮”。',
      tip: '空头炮本身虽不直接将军，但只要随时填进任意一颗子当炮架就是绝杀或抽子，压迫力堪比多一个大车！',
      demoFen: '4k4/9/9/9/9/9/9/1C7/9/3K5 w - - 0 1',
      demoMove: 'b2e2'
    },
    {
      id: 'term-heart-horse',
      category: 'tactics',
      term: '窝心马',
      alias: '马跳九宫正中（反面教材）',
      summary: '己方的马被迫跳到九宫正中心（红方五路二线 / 黑方 5 路 2 线），正好堵在老帅/老将身前，既挡将路又容易当对手中炮的炮架。',
      tip: '棋谚说“马入窝心，不死也昏”。实战中尽量避免走成窝心马，反之若能逼对手跳成窝心马往往大占便宜。',
      demoFen: '4k4/4n4/9/9/9/9/1C7/9/9/3K5 w - - 0 1',
      demoMove: 'b3e3'
    },
    {
      id: 'term-crouching-horse',
      category: 'tactics',
      term: '卧槽马',
      alias: '马占三路或七路二线将军',
      summary: '马跳到对方底线前一行、宫角外侧的格子（如红马跳到 g8 或 c8），一步直接将军同时常兼顾抽吃对方大子或配合大车绝杀。',
      tip: '卧槽马是实战杀伤力最高的进攻点之一，进攻时先看卧槽位，防守时也要盯紧对手的马别让它轻松卧槽！',
      demoFen: '3aka3/9/8r/7N1/9/9/9/9/R8/3K5 w - - 0 1',
      demoMove: 'h6g8',
      drillId: 'fork-knight-rook'
    },
    {
      id: 'term-angle-horse',
      category: 'tactics',
      term: '挂角马',
      alias: '马占对方九宫上角',
      summary: '马跳到对方九宫的两个上角位（四路三线或六路三线），直接将军且封死将门，常与大车配合形成逼宫杀或抽子。',
      tip: '记住：卧槽马偏外一步、挂角马贴宫角、钓鱼马退宫外一格——三者合称攻城“三匹快马”。',
      demoFen: '3aka3/9/9/7c1/6N2/9/9/9/R8/3K5 w - - 0 1',
      demoMove: 'g5f7',
      drillId: 'angle-horse-cannon'
    },
    {
      id: 'term-fishing-horse',
      category: 'tactics',
      term: '钓鱼马（高钓马）',
      alias: '马占对方三/七路三线锁宫',
      summary: '马蹲在对方三路或七路的“三线”（兵卒林后一行），本身不直接将军，却同时锁死对方老将上移与平出的两条逃生通道。',
      tip: '一旦形成钓鱼马，只需大车或双炮在底线或二线一击即可绝杀！',
      demoFen: '3ak4/9/6N2/9/7R1/9/9/9/9/3K5 w - - 0 1',
      demoMove: 'h5h9',
      drillId: 'fishing-horse'
    },
    {
      id: 'term-pin-discovery',
      category: 'tactics',
      term: '牵制（钉子）与闪击（闪将）',
      alias: '隔子钉死 / 移子露将',
      summary: '“牵制”是用车或炮隔着对方一子盯住老将或大子，使中间的子不敢乱动；“闪击”是移开挡在车/炮前的己方子，突然露出后方将军同时吃子。',
      tip: '图中红车直接白吃中路黑车！因为黑方中炮后面还藏着红方中炮牵制，黑将根本不敢吃车。',
      demoFen: '4k4/R3r4/9/4n4/9/9/9/4C4/9/3K5 w - - 0 1',
      demoMove: 'a8e8',
      drillId: 'pin-capture-rook'
    },
    {
      id: 'term-skewer-fork',
      category: 'tactics',
      term: '串打（抽将）与捉双',
      alias: '一子双攻 / 隔山抽车',
      summary: '“抽将/串打”是将军的同时瞄准对方后方或侧翼的无根大子，等对方应将后顺手白吃；“捉双”是一步棋同时威胁对方两颗大子令其顾此失彼。',
      tip: '实战遇到被捉时，别急着逃子，先查有没有“反将抽子”的以攻代守妙手！',
      demoFen: '3k4r/9/9/9/R8/9/9/9/9/4K4 w - - 0 1',
      demoMove: 'a5a9',
      drillId: 'rook-skewer-rook'
    },

    // ===== 4. 经典杀法图谱（checkmates） =====
    {
      id: 'mate-white-face',
      category: 'checkmates',
      term: '白脸将',
      alias: '借帅助力绝杀',
      summary: '用己方红帅在纵线上封死黑将平出的路线，再用车、兵或马从侧面将军，让黑将因“不能将帅照面”而无路可逃。',
      tip: '学象棋必学的第 1 个杀法，残局单车胜孤将、高兵胜孤将的核心全靠白脸将。',
      demoFen: '3k5/2P5R/9/p8/9/9/9/9/9/4K4 w - - 0 1',
      demoMove: 'i8d8',
      drillId: 'white-face'
    },
    {
      id: 'mate-horse-cannon',
      category: 'checkmates',
      term: '马后炮',
      alias: '马控横线、炮锁纵线',
      summary: '马站在对方老将前两格处封住横向退路，同时充当炮架，炮在马后一格直接隔马将军绝杀。',
      tip: '马后炮出现频率极高，特点是“马封左右、炮锁直线”，对方垫不了子也逃不掉。',
      demoFen: '3k5/9/3N5/9/C8/9/9/9/9/5K3 w - - 0 1',
      demoMove: 'a5d5',
      drillId: 'horse-cannon'
    },
    {
      id: 'mate-double-cannon',
      category: 'checkmates',
      term: '重炮杀',
      alias: '双炮同线重叠将军',
      summary: '两门炮站在同一条直线或横线上，前炮当前架、后炮借前炮将军，且对方老将离开该线的路线已被封死。',
      tip: '重炮杀往往配合大车封锁二线，形成底线双炮绝杀，新手一学就会。',
      demoFen: '3k1C3/R8/3a5/9/7C1/9/9/9/9/4K4 w - - 0 1',
      demoMove: 'h5h9',
      drillId: 'double-cannon'
    },
    {
      id: 'mate-smothered',
      category: 'checkmates',
      term: '闷宫杀',
      alias: '借敌方己子堵死将门',
      summary: '对方老将被自己的双士和马/车塞满周围动弹不得，我方用炮借架或跳马（马将不能垫子）一步绝杀。',
      tip: '棋谚“士象挤满宫，谨防被闷死”，防守时要给老将留一口“透气孔”。',
      demoFen: '3aka3/4n4/9/9/6N2/9/9/9/9/3K5 w - - 0 1',
      demoMove: 'g5f7',
      drillId: 'smothered-palace'
    },
    {
      id: 'mate-iron-bolt',
      category: 'checkmates',
      term: '铁门栓',
      alias: '中炮钉士、底车封门',
      summary: '中炮借兵/子牢牢钉死对方中士，己方老帅封住另一肋道，再用大车直杀底线将死对手，宛如把门栓死。',
      tip: '铁门栓是中炮攻杀的终极形态之一，常搭配“大胆穿心”弃车砍中士发动。',
      demoFen: '4ka3/4a4/9/p3P4/3R5/4C4/9/9/9/3K5 w - - 0 1',
      demoMove: 'd5d9',
      drillId: 'iron-bolt'
    },
    {
      id: 'mate-two-ghosts',
      category: 'checkmates',
      term: '二鬼拍门',
      alias: '双高兵紧逼九宫两肋',
      summary: '两颗过河高兵（或一车一兵）分别占领对方九宫四路、六路二线要道，彼此保护、封死将门，再平兵入心绝杀。',
      tip: '过河双兵配合老帅威力惊人，即便没有大车，双高兵也常能强行攻破双士防线！',
      demoFen: '3nk4/3P1P3/9/9/9/9/9/9/9/5K3 w - - 0 1',
      demoMove: 'f8e8',
      drillId: 'two-ghosts-knock'
    },
    {
      id: 'mate-double-rook',
      category: 'checkmates',
      term: '双车错',
      alias: '两车交替进逼底线',
      summary: '两辆大车像剪刀一样交替在不同横线上将军，一步步把对方老将逼回底线后封杀。',
      tip: '残局最基本的收官杀法：一车先封住一条线，另一车将军把敌将赶向底线，两步搞定！',
      demoFen: '9/4k4/R8/1R7/9/9/9/9/9/3K5 w - - 0 1',
      demoMove: 'b6b8',
      drillId: 'double-rook'
    },

    // ===== 5. 棋谱记法与残局词（notation） =====
    {
      id: 'note-front-back',
      category: 'notation',
      term: '棋谱里的“前”与“后”',
      alias: '同线双子怎么记（前车 / 后炮）',
      summary: '当己方两颗相同的棋子站在同一条竖线上时，靠近对方底线的那颗叫“前”（如前车、前马），靠近自己底线的叫“后”（如后车、后马）。',
      tip: '例如图中两辆红车都在九路，前面的红车向前走一格记作“前车进一”，后面的红车平到六路记作“后车平六”。',
      demoFen: '3k5/9/9/R8/9/R8/9/9/9/4K4 w - - 0 1',
      demoMove: 'a6a7'
    },
    {
      id: 'note-trade-sac-hanging',
      category: 'notation',
      term: '兑子、弃子与无根（送吃）',
      alias: '实战交换常用词',
      summary: '“兑子”是双方等价互换（如车换车）；“弃子”是故意放弃一颗子来换取绝杀或大优；“无根”指棋子没有任何友子保护，容易被白吃。',
      tip: '新手涨棋最快的第一步就是每走一步前默念一句：“我走完后，有没有哪个大子变成无根送吃了？”',
      demoFen: fenAfter(['h2e2', 'h9g7', 'h0g2', 'i9h9', 'i0h0', 'b9c7', 'c3c4', 'g6g5', 'h0h6']),
      demoMove: 'h7i7'
    },
    {
      id: 'note-check-stalemate',
      category: 'notation',
      term: '将军、应将、垫子与困毙',
      alias: '胜负判定基础规则',
      summary: '攻击对方将帅叫“将军”，对方必须立刻“应将”（躲将、吃掉将军子或派子“垫子”挡住）；轮到一方走棋却无任何合法着法（哪怕没被将军）叫“困毙”，在象棋中困毙直接判负！',
      tip: '注意区分国际象棋：中国象棋里“无子可走（困毙）”是输棋，不是和棋！',
      demoFen: '4k4/9/4P4/9/9/9/9/9/9/4K4 w - - 0 1',
      demoMove: 'e7e8'
    },
    {
      id: 'note-perpetual-rules',
      category: 'notation',
      term: '长将、长捉与一将一捉',
      alias: '禁止循环违例规则',
      summary: '象棋正式规则禁止一方连续不停地将军（长将）或不停追捉对方同一无根大子（长捉），违者不变作负；但“长兑”“长拦”等通常允许不变作和。',
      tip: '正式比赛中重复三次局面需由规则判定是否违例：单方面长将、长捉通常判负，双方合理循环不变则判和棋，实战切忌盲目重复。',
      demoFen: START_FEN,
      demoMove: null
    },
    {
      id: 'note-advisors-formation',
      category: 'notation',
      term: '仕相全、单缺士、单缺象与羊角士',
      alias: '残局防守阵型名称',
      summary: '双士双象齐备叫“仕相全”；少一士叫“单缺士”，少一象叫“单缺象”；一士在底线、一士在宫顶形成犄角护宫叫“羊角士”（最抗单车攻杀）。',
      tip: '残局记口诀：“单车难破仕相全，巧胜单缺象，必胜单缺士；防守见单车，多摆羊角士”。',
      demoFen: '4k4/4a4/3a5/9/9/9/9/1R7/9/3K5 w - - 0 1',
      demoMove: 'b2b9'
    },
    {
      id: 'note-win-vs-draw-endgame',
      category: 'notation',
      term: '必胜、巧胜与官和（例和）',
      alias: '残局定式评估词',
      summary: '“必胜”指只要不犯错一定能赢（如单车胜双士、单马胜单士）；“巧胜”指特定好位置才能赢（如单车巧胜单缺象）；“官和/例和”指双方正常走必定和棋（如单马对单象、单炮仕相全对单象）。',
      tip: '残局阶段分清“必胜、巧胜、官和”能帮你迅速决定是强攻取胜，还是及时兑子守和，大幅提升实战胜率。',
      demoFen: '4k4/4a4/9/9/9/9/4N4/9/9/4K4 w - - 0 1',
      demoMove: 'e3d5'
    },
    {
      id: 'general-three-phases',
      category: 'basics',
      term: '开局、中局与残局（三阶段）',
      alias: '一盘棋的三个阶段',
      summary: '一盘象棋通常分为开局（约前 10 回合，核心是尽快出车马炮、占领好点）、中局（主力全面接触，核心是战术攻杀与兑子争优）、残局（大子减少，核心是靠兵卒与将帅配合精算收官）。',
      tip: '通用原则：开局重速度（尽快出动大子），中局重配合与计算，残局重精确与老帅助攻。',
      demoFen: START_FEN,
      demoMove: 'h2e2'
    },
    {
      id: 'general-four-ranks',
      category: 'basics',
      term: '底线、二线、宫顶线、卒林线与河口线',
      alias: '棋盘横线的通用叫法',
      summary: '棋手和解说常按功能称呼各条横线：最底边叫“底线”，九宫中行叫“二线（底二线）”，九宫最前边叫“宫顶线（三线）”，兵卒初始排布线叫“兵林线/卒林线”，紧贴楚河汉界叫“河口线（河沿）”。',
      tip: '听懂这五条横线的名字，解说一说“车沉底线”“车压卒林”“巡河车”“卧槽二线”，脑海里立刻就有画面！',
      demoFen: fenAfter(['h2e2', 'h9g7', 'h0g2', 'i9h9', 'i0h0', 'b9c7', 'c3c4', 'g6g5']),
      demoMove: 'h0h4'
    },
    {
      id: 'general-cannon-positions',
      category: 'tactics',
      term: '士角炮、过宫炮与巡河炮',
      alias: '棋手常说的经典炮位',
      summary: '炮平到己方四路或六路（士角位置）叫“士角炮”；开局一步把一侧炮直接平移到另一侧肋道（如炮二平六）叫“过宫炮”；炮进二升到河口线（如炮二进二）叫“巡河炮”。',
      tip: '这三种炮位都重在避开对方直车瞄准、兼顾两翼调度，是除中炮外最常见的实战炮形。',
      demoFen: START_FEN,
      demoMove: 'h2d2'
    },
    {
      id: 'general-horse-positions',
      category: 'tactics',
      term: '正马、边马、盘河马与连环马',
      alias: '棋手常说的经典马位',
      summary: '开局向中路跳（马二进三 / 马八进七）叫“正马”；向边线跳（马二进一 / 马八进九）叫“边马”；进到己方河口线（四、六路河沿）叫“盘河马”；两匹马彼此互相保护叫“连环马”。',
      tip: '正马控制中心最稳健，边马便于给车让路，盘河马攻击力强，连环马防守最难被逐个击破。',
      demoFen: fenAfter(['g0e2', 'b7e7', 'h0g2', 'b9c7', 'b0c2', 'a9b9', 'c3c4', 'g6g5']),
      demoMove: 'c2d4'
    }
  ];

  const api = { GLOSSARY_CATEGORIES, XIANGQI_GLOSSARY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
