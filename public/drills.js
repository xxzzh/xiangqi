// Foundational Xiangqi checkmate and middlegame tactical drills for deliberate practice.
(function (root) {
  const { XiangqiRules } = typeof module !== 'undefined' && module.exports ? require('./rules') : root;

  const TACTICAL_DRILLS = [
    // ===== 基础杀法（一步杀） =====
    {
      id: 'white-face',
      type: 'mate',
      title: '白脸将 · 借帅助力',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '3k5/2P5R/9/p8/9/9/9/9/9/4K4 w - - 0 1',
      goal: '红方先行，一步将死黑方。',
      hint: '观察红帅已经封住了黑将向右走的路线，再看看高兵能保护哪一格。',
      explanation: '车一平六直切将门，红兵护车、红帅封中路，黑将无路可退，这是最基础的“白脸将”杀法。',
      solution: ['i8d8']
    },
    {
      id: 'horse-cannon',
      type: 'mate',
      title: '马后炮 · 经典联杀',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '3k5/9/3N5/9/C8/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，一步将死黑方。',
      hint: '红马已经在四路控制了黑将的横向退路，正好可以充当炮架。',
      explanation: '炮九平六借马为架将军，马控横向、炮锁纵线，是实战中出现频率极高的“马后炮”。',
      solution: ['a5d5']
    },
    {
      id: 'double-cannon',
      type: 'mate',
      title: '重炮杀 · 双炮同线',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '3k1C3/R8/3a5/9/7C1/9/9/9/9/4K4 w - - 0 1',
      goal: '红方先行，一步将死黑方。',
      hint: '红车已经封死了黑将下移的路线，把另一门炮调到底线形成双炮同线。',
      explanation: '炮二进四构成底线重炮，黑将横向移不出炮线、向下又被红车封锁，一击制胜。',
      solution: ['h5h9']
    },
    {
      id: 'smothered-palace',
      type: 'mate',
      title: '闷宫杀 · 借敌堵路',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '3aka3/4n4/9/9/6N2/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，一步将死黑方。',
      hint: '黑将被自己的双士和马完全堵死，找一步跳马将军的格子。',
      explanation: '马三进四直接将军，马将不可垫子，黑将周围被己方棋子塞满且无法蹩马腿，形成经典“闷宫杀”。',
      solution: ['g5f7']
    },
    {
      id: 'iron-bolt',
      type: 'mate',
      title: '铁门栓 · 牵制中士',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '4ka3/4a4/9/p3P4/3R5/4C4/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，一步将死黑方。',
      hint: '中路红炮借中兵钉死了黑方中士，红帅又看着四路线，底线已经失守。',
      explanation: '车六进四直杀底线，黑士被炮牵制不敢吃车，黑将又因将帅照面不能吃车，是经典“铁门栓”。',
      solution: ['d5d9']
    },
    {
      id: 'fishing-horse',
      type: 'mate',
      title: '钓鱼马 · 锁死将门',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '3ak4/9/6N2/9/7R1/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，一步将死黑方。',
      hint: '三路马已经封住了黑将所有出路，直接用大子给底线最后一击。',
      explanation: '钓鱼马同时封住将门两处要道，车二进四顺势底线将死。',
      solution: ['h5h9']
    },
    {
      id: 'pierce-heart',
      type: 'mate',
      title: '大胆穿心 · 弃车砍士',
      category: '基础杀法',
      difficulty: '初级',
      movesToMate: 1,
      fen: '3nkn3/R3a4/9/9/9/9/9/9/9/4K4 w - - 0 1',
      goal: '红方先行，一步将死黑方。',
      hint: '注意黑将左右已被自己的双马堵死，且红帅正在中路虎视眈眈。',
      explanation: '车九平五直接砍掉中士，黑将吃车会犯将帅照面，左右又被己方马堵住，一招“大胆穿心”绝杀。',
      solution: ['a8e8']
    },

    // ===== 进阶杀法（两步连杀） =====
    {
      id: 'double-rook',
      type: 'mate',
      title: '双车错 · 交替逼杀',
      category: '进阶杀法',
      difficulty: '初级',
      movesToMate: 2,
      fen: '9/4k4/R8/1R7/9/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，两步将死黑方。',
      hint: '先用一车把黑将逼回底线，另一车紧接着封底绝杀。',
      explanation: '车八进二逼退黑将，再车九进二封死底线。双车错是残局最核心的收官杀法。',
      solution: ['b6b8', 'e8e9', 'a7a9']
    },
    {
      id: 'crouching-horse',
      type: 'mate',
      title: '卧槽马 · 车马连杀',
      category: '进阶杀法',
      difficulty: '初级',
      movesToMate: 2,
      fen: '3aka3/9/9/R6N1/9/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，两步将死黑方。',
      hint: '先跳卧槽马将军，逼黑将离开底线，再用车横扫二线。',
      explanation: '马二进三卧槽将军逼黑将进一，接着车九进二横切二线，马控上下、车封左右，形成教科书级车马杀。',
      solution: ['h6g8', 'e9e8', 'a6a8']
    },
    {
      id: 'rook-cannon-king',
      type: 'mate',
      title: '车炮借帅 · 步步紧逼',
      category: '进阶杀法',
      difficulty: '中级',
      movesToMate: 2,
      fen: '3k5/9/R8/3P5/2C6/9/9/9/9/4K4 w - - 0 1',
      goal: '红方先行，两步将死黑方。',
      hint: '先用车把黑将逼离底线，再把炮平到四路线借兵为架。',
      explanation: '车九进二逼黑将进一，随后炮七平六借四路兵为炮架，车控顶、帅封侧、炮穿纵线，三子完美协同。',
      solution: ['a7a9', 'd9d8', 'c5d5']
    },
    {
      id: 'deflect-king',
      type: 'mate',
      title: '弃车引离 · 借敌闷宫',
      category: '进阶杀法',
      difficulty: '中级',
      movesToMate: 2,
      fen: '3nkn3/3P4R/2n6/9/6N2/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，两步将死黑方。',
      hint: '六路红兵守住了中路要道，先大胆平车弃子，逼黑马自己堵住将门。',
      explanation: '车一平五弃车将军，因红兵护车黑将不能吃车，黑马被迫马3进5吃车堵住自己将门，随后马三进四闷宫绝杀！',
      solution: ['i8e8', 'c7e8', 'g5f7']
    },

    // ===== 中盘得子战术（抽、捉、牵、闪） =====
    {
      id: 'fork-knight-rook',
      type: 'tactic',
      title: '卧槽抽车 · 马捉双',
      category: '中盘得子',
      difficulty: '入门',
      movesToMate: 2,
      fen: '3aka3/9/8r/7N1/9/9/9/9/R8/3K5 w - - 0 1',
      goal: '红方先行，利用将军抽吃黑方大车！',
      hint: '找一步跳卧槽马将军的格子，它能同时照住黑将和九路黑车。',
      explanation: '马二进三卧槽将军同时抽吃九路黑车，黑将被迫应将后，红马顺势马三退一白得大车。',
      solution: ['h6g8', 'e9e8', 'g8i7']
    },
    {
      id: 'discovery-cannon-rook',
      type: 'tactic',
      title: '闪将抽车 · 闪击战术',
      category: '中盘得子',
      difficulty: '初级',
      movesToMate: 2,
      fen: '3a5/r2k5/3C4R/9/3N5/9/3C5/9/9/5K3 w - - 0 1',
      goal: '红方先行，用闪将战术抽吃黑方无根大车！',
      hint: '四路线红马正挡着双炮重炮线；把红马跳到既能闪露重炮将军、又能吃黑车的位置。',
      explanation: '马六进七闪露双炮重炮将军，同时红马直接瞄准 1 路黑车，黑将应将后红马轻松吃车！',
      solution: ['d5c7', 'd8e8', 'c7a8']
    },
    {
      id: 'cannon-skewer-rook',
      type: 'tactic',
      title: '底炮抽车 · 隔山打牛',
      category: '中盘得子',
      difficulty: '入门',
      movesToMate: 2,
      fen: '1P1k4r/9/9/9/C8/9/9/9/4A4/4K4 w - - 0 1',
      goal: '红方先行，借高兵作炮架一炮打穿底线吃车！',
      hint: '底线高兵正好能当炮架，先将军把黑将赶走，后方的黑车就无处可逃。',
      explanation: '炮九进四借七路兵将军，黑将因红帅封五路只能进一，随后炮九平一隔山打牛吃掉黑车。',
      solution: ['a5a9', 'd9d8', 'a9i9']
    },
    {
      id: 'rook-skewer-rook',
      type: 'tactic',
      title: '底车串打 · 直线抽车',
      category: '中盘得子',
      difficulty: '入门',
      movesToMate: 2,
      fen: '3k4r/9/9/9/R8/9/9/9/9/4K4 w - - 0 1',
      goal: '红方先行，用直线串打白吃黑方底线大车！',
      hint: '黑将和黑车正好站在同一条底线上，把车拉到底线将军即可串打。',
      explanation: '车九进四底线将军，黑将避让后红车顺势车九平一吃掉后方无根黑车，是最实用的串打战术。',
      solution: ['a5a9', 'd9d8', 'a9i9']
    },
    {
      id: 'angle-horse-cannon',
      type: 'tactic',
      title: '挂角抽炮 · 一子双攻',
      category: '中盘得子',
      difficulty: '入门',
      movesToMate: 2,
      fen: '3aka3/9/9/7c1/6N2/9/9/9/R8/3K5 w - - 0 1',
      goal: '红方先行，利用挂角马将军抽吃黑方边路无根炮！',
      hint: '找一步挂角将军的跳马点，同时把黑方 8 路炮纳入攻击范围。',
      explanation: '马三进四挂角将军兼捉黑炮，黑将进一应将后，红马退吃黑炮，净赚一大子。',
      solution: ['g5f7', 'e9e8', 'f7h6']
    },
    {
      id: 'rook-fork-horse',
      type: 'tactic',
      title: '底车捉马 · 借帅封路',
      category: '中盘得子',
      difficulty: '初级',
      movesToMate: 2,
      fen: '3ak3n/9/9/9/6R2/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，借红帅封锁路线，用将军白吃黑方边马！',
      hint: '红帅已锁住六路线，把红车推进底线将军就能同时困住黑马。',
      explanation: '车三进四底线将军同时紧贴捉死九路黑马，黑将只能进一，红车顺手吃马。',
      solution: ['g5g9', 'e9e8', 'g9i9']
    },
    {
      id: 'pin-capture-rook',
      type: 'tactic',
      title: '中炮牵制 · 白吃黑车',
      category: '中盘得子',
      difficulty: '初级',
      movesToMate: 1,
      fen: '4k4/R3r4/9/4n4/9/9/9/4C4/9/3K5 w - - 0 1',
      goal: '红方先行，一步利用中炮牵制直接白吃黑方大车！',
      hint: '注意中路红炮借黑马正暗暗瞄准黑将，黑将其实根本不敢吃掉二线的棋子！',
      explanation: '车九平五直接白吃黑车并将军！黑将如果吃车会犯中炮将军（被铁门栓式牵制），红方一步净赚一车。',
      solution: ['a8e8']
    },
    {
      id: 'counter-check-win-rook',
      type: 'tactic',
      title: '以攻代守 · 反将抽车',
      category: '中盘得子',
      difficulty: '中级',
      movesToMate: 2,
      fen: '3aka3/9/9/7r1/6N2/9/9/7C1/9/3K5 w - - 0 1',
      goal: '黑车正在瞄准红二路炮！不要被动逃炮，找出反将抽吃黑车的妙手！',
      hint: '逃炮太被动！看看你的三路马能不能一步跳出去将军，同时反捉黑方八路大车。',
      explanation: '马三进四不逃反攻，挂角将军同时抽吃威胁红炮的黑车！实战中遇到威胁，先查有没有“反将抽子”的强手。',
      solution: ['g5f7', 'e9e8', 'f7h6']
    },

    // ===== v1.5.0 扩容杀法题（+9 题） =====
    {
      id: 'side-tiger',
      type: 'mate',
      title: '侧面虎 · 车马封门',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '3k5/9/5N3/8p/R8/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，一步将死黑方。',
      hint: '四路马像老虎蹲在侧面，已经封死了黑将向中路和二线逃跑的所有格子。',
      explanation: '车九进四底线将军！四路马已牢牢锁死五路底线和四路二线，形成经典“侧面虎”杀法。',
      solution: ['a5a9']
    },
    {
      id: 'twin-horses',
      type: 'mate',
      title: '双马饮泉 · 经典绝杀',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '3k5/9/5N3/8p/1N7/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，一步用双马将死黑方。',
      hint: '右翼红马已经锁死了黑将全部退路，把左翼红马跳到七路高钓位直接将军！',
      explanation: '马八进七直接将军，双马分别控制将门左右与纵深，一攻一封，正是“双马饮泉”经典原型。',
      solution: ['b5c7']
    },
    {
      id: 'heaven-earth-cannon',
      type: 'mate',
      title: '天地炮 · 纵横牵制',
      category: '基础杀法',
      difficulty: '初级',
      movesToMate: 1,
      fen: '3akn3/4a4/4P4/9/C8/9/9/4C4/9/3K5 w - - 0 1',
      goal: '红方先行，利用中炮牵制一步沉底将死黑方。',
      hint: '中路红炮借中兵钉死了黑方中士，底线黑士正好可以当做炮架。',
      explanation: '炮九进四沉底借黑士将军！黑将四周被己方棋子堵死，中士又被中炮钉死无法动弹，天地炮一击致命。',
      solution: ['a5a9']
    },
    {
      id: 'two-ghosts-knock',
      type: 'mate',
      title: '二鬼拍门 · 双兵绝杀',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '3nk4/3P1P3/9/9/9/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，利用双高兵配合老帅一步将死黑方。',
      hint: '过河双兵紧贴将门，彼此可以互相保护，找一步平兵入心的绝杀。',
      explanation: '兵四平五直接将军，六路高兵护住中兵、红帅封死四路线，正是实战威力巨大的“二鬼拍门”。',
      solution: ['f8e8']
    },
    {
      id: 'high-fishing-horse',
      type: 'mate',
      title: '高钓马 · 锁死中宫',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '4ka3/9/2N6/8p/R8/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，一步将死黑方。',
      hint: '七路高钓马同时封住了黑将向左与向下的出路，右侧又被黑士堵住。',
      explanation: '高钓马占领宫角要害封死两处退路，车九进四底线直接绝杀。',
      solution: ['a5a9']
    },
    {
      id: 'clamp-rook-cannon',
      type: 'mate',
      title: '夹车炮 · 车炮连环',
      category: '进阶杀法',
      difficulty: '初级',
      movesToMate: 2,
      fen: '3ak4/2P6/9/4P4/C8/6R2/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，两步将死黑方。',
      hint: '先用大车沉底把黑将赶到二线，再借七路高兵平炮或进炮形成车炮夹击。',
      explanation: '车三进五先逼黑将进一，再炮九进三借七路兵将军，底车封顶、中兵封底、红帅锁侧，形成严密“夹车炮”。',
      solution: ['g4g9', 'e9e8', 'a5a8']
    },
    {
      id: 'angle-horse-rook-mate',
      type: 'mate',
      title: '挂角车马 · 逼宫绝杀',
      category: '进阶杀法',
      difficulty: '初级',
      movesToMate: 2,
      fen: '3aka3/9/9/4P4/R5N2/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，两步将死黑方。',
      hint: '先跳挂角马将军把黑将逼离底线，再用大车横扫二线收网。',
      explanation: '马三进四挂角将军逼黑将进一，紧接着车九进三横扫二线，中兵封下、挂角马封上，两步绝杀。',
      solution: ['g5f7', 'e9e8', 'a5a8']
    },
    {
      id: 'sac-rook-iron-bolt',
      type: 'mate',
      title: '大刀剜心 · 弃车砍士',
      category: '进阶杀法',
      difficulty: '中级',
      movesToMate: 2,
      fen: '3ak4/R3a4/9/p3P4/8R/9/4C4/9/9/5K3 w - - 0 1',
      goal: '红方先行，大胆弃车两步将死黑方。',
      hint: '先平车直接砍掉中士，逼黑方底士吃车自塞中路，再用另一车沉底绝杀！',
      explanation: '车九平五弃车砍士！黑将吃车会被中炮照杀，只能士4进5吃车，随后车一进四沉底，中士被中炮钉死无法动弹，绝杀！',
      solution: ['a8e8', 'd9e8', 'i5i9']
    },
    {
      id: 'crouching-horse-cannon',
      type: 'mate',
      title: '卧槽炮杀 · 马炮合璧',
      category: '进阶杀法',
      difficulty: '中级',
      movesToMate: 2,
      fen: '3aka3/2P6/9/4P2N1/C8/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，两步将死黑方。',
      hint: '先跳卧槽马将军把黑将逼进二线，再利用七路高兵作炮架沉炮将军！',
      explanation: '马二进三卧槽将军逼黑将进一，接着炮九进三借七路兵横扫二线，马锁顶线、中兵封底，完美收官。',
      solution: ['h6g8', 'e9e8', 'a5a8']
    },

    // ===== v1.5.0 扩容中盘得子战术（+8 题） =====
    {
      id: 'left-crouching-fork-rook',
      type: 'tactic',
      title: '左翼卧槽 · 跳马抽车',
      category: '中盘得子',
      difficulty: '入门',
      movesToMate: 2,
      fen: '3aka3/9/r8/1N7/9/9/9/9/8R/5K3 w - - 0 1',
      goal: '红方先行，左翼卧槽将军抽吃黑方大车！',
      hint: '左翼八路马能一步跳入七路卧槽位，将军的同时正好瞄准黑方 1 路车。',
      explanation: '马八进七卧槽将军并捉 1 路黑车，黑将进一应将后，红马退吃黑车，轻松大优。',
      solution: ['b6c8', 'e9e8', 'c8a7']
    },
    {
      id: 'discovered-rook-win-rook',
      type: 'tactic',
      title: '闪车露炮 · 隔山抽车',
      category: '中盘得子',
      difficulty: '初级',
      movesToMate: 1,
      fen: '4k4/4n4/9/r3R4/9/1n7/4C4/9/9/3K5 w - - 0 1',
      goal: '红方先行，借中炮闪将直接白吃黑方有根大车！',
      hint: '黑方 1 路车虽然有马保护，但红车让开中路后就会闪露中炮将军！',
      explanation: '车五平九直接吃车并闪露中炮将军！黑方被迫先应将，红方白赚大车。',
      solution: ['e6a6']
    },
    {
      id: 'double-check-win-rook',
      type: 'tactic',
      title: '双将抽车 · 无法垫子',
      category: '中盘得子',
      difficulty: '中级',
      movesToMate: 2,
      fen: '3ak4/9/4N4/7r1/9/4R4/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，走出强力“双将”抽吃黑方大车！',
      hint: '中路红马挡住了中路红车；把红马跳到既将军又捉黑车的格子形成双将！',
      explanation: '马五进三走出车马双将！双将无法垫子，黑将只能平 6 躲避，随后马三退二白吃黑车。',
      solution: ['e7g8', 'e9f9', 'g8h6']
    },
    {
      id: 'cannon-pin-win-cannon',
      type: 'tactic',
      title: '中炮钉子 · 白吃黑炮',
      category: '中盘得子',
      difficulty: '入门',
      movesToMate: 1,
      fen: '4k4/R3c4/9/4n4/9/9/9/4C4/9/3K5 w - - 0 1',
      goal: '红方先行，利用中炮牵制一步白吃黑方中路炮！',
      hint: '中路红炮借黑马盯着黑将，黑将根本不敢出来吃二线的棋子。',
      explanation: '车九平五直接白吃黑炮并将军，黑将因中炮牵制不敢吃车，红方净赚一炮。',
      solution: ['a8e8']
    },
    {
      id: 'cannon-backrank-win-horse',
      type: 'tactic',
      title: '底炮穿串 · 隔山打马',
      category: '中盘得子',
      difficulty: '入门',
      movesToMate: 2,
      fen: '1P1k4n/9/9/9/C8/9/9/9/4A4/4K4 w - - 0 1',
      goal: '红方先行，借高兵作炮架底线串打黑方边马！',
      hint: '把九路炮沉到底线将军，黑将避让后边路黑马立刻暴露在炮口下。',
      explanation: '炮九进四借七路兵将军，黑将受红帅封锁只能进一，随后炮九平一打死边马。',
      solution: ['a5a9', 'd9d8', 'a9i9']
    },
    {
      id: 'second-rank-rook-skewer',
      type: 'tactic',
      title: '二线串打 · 逼宫抽车',
      category: '中盘得子',
      difficulty: '初级',
      movesToMate: 2,
      fen: '3a1a3/4k3r/9/4P4/R8/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，在二线发动串打抽吃黑方大车！',
      hint: '黑将和黑车站在同一条二线上，中兵已封住黑将下路，直接进车二线将军！',
      explanation: '车九进三二线将军并串打黑车，黑将只能退回底线，红车顺势横扫二线白得大车。',
      solution: ['a5a8', 'e8e9', 'a8i8']
    },
    {
      id: 'high-horse-fork-cannon',
      type: 'tactic',
      title: '高钓抽炮 · 借帅双攻',
      category: '中盘得子',
      difficulty: '初级',
      movesToMate: 2,
      fen: '3k5/9/9/c8/1N7/9/9/9/8R/4K4 w - - 0 1',
      goal: '红方先行，跳高钓马将军同时抽吃黑方边路无根炮！',
      hint: '红帅已经封住了五路线，把八路马跳到七路高钓位即可将军兼捉炮。',
      explanation: '马八进七将军同时瞄准 1 路黑炮，黑将只能进一，红马退九吃炮得子。',
      solution: ['b5c7', 'd9d8', 'c7a6']
    },
    {
      id: 'vertical-rook-skewer',
      type: 'tactic',
      title: '纵线串打 · 借将抽车',
      category: '中盘得子',
      difficulty: '初级',
      movesToMate: 2,
      fen: '3r5/3k5/9/9/2R6/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，在纵线上直接串打抽吃黑方底线大车！',
      hint: '黑将正好挡在黑车前面！把红车平到四路线将军即可把黑将赶开。',
      explanation: '车七平六纵线将军！黑将无处可退只能平五让开四路线，红车直杀底线白吃黑车。',
      solution: ['c5d5', 'd8e8', 'd5d9']
    },

    // ===== 扩容杀法题（+14 题，杀法总计 34 题） =====
    {
      id: 'horse-cannon-right',
      type: 'mate',
      title: '右翼马后炮 · 平炮绝杀',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '5k3/9/5N3/8p/8C/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，一步将死黑方。',
      hint: '四路马已经封住了黑将向左平出的路线，把底线红炮平到马后形成马后炮。',
      explanation: '炮一平四借四路马为炮架将军，马封横线、炮锁纵线，干净利落绝杀。',
      solution: ['i5f5']
    },
    {
      id: 'pawn-king-mate',
      type: 'mate',
      title: '老兵破宫 · 借帅助力',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '3k5/2P6/3P5/8p/9/9/9/9/9/4K4 w - - 0 1',
      goal: '红方先行，用双高兵配合老帅一步将死黑方。',
      hint: '红帅已锁死中路，七路高兵正看着六路二线，大胆推进六路兵！',
      explanation: '兵六进一贴将将军，七路高兵护兵、红帅封中路，黑将既不能吃兵也无处可逃。',
      solution: ['d7d8']
    },
    {
      id: 'center-double-cannon',
      type: 'mate',
      title: '中路重炮 · 直线锁杀',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '3rkr3/9/4C4/9/9/C8/9/9/9/4K4 w - - 0 1',
      goal: '红方先行，一步用中路双炮将死黑方。',
      hint: '黑将左右被自己的双车塞死，把九路炮平到中路构成纵线重炮！',
      explanation: '炮九平五构成中路纵线重炮，黑将进退仍在炮线上、双车又无法垫子，一步绝杀。',
      solution: ['a4e4']
    },
    {
      id: 'angle-horse-smother',
      type: 'mate',
      title: '挂角闷宫 · 窝心自堵',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '3aka3/4n4/9/9/2N6/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，一步跳马将死黑方。',
      hint: '黑将被双士和窝心马围得水泄不通，找一步挂角跳马直接将军。',
      explanation: '马七进六挂角将军，马将不可垫子，黑方窝心马正好堵死了黑将唯一退路！',
      solution: ['c5d7']
    },
    {
      id: 'side-tiger-right',
      type: 'mate',
      title: '右翼侧面虎 · 车马封门',
      category: '基础杀法',
      difficulty: '入门',
      movesToMate: 1,
      fen: '5k3/9/3N5/p8/8R/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，一步将死黑方。',
      hint: '六路马从侧面锁死了黑将向左和向下的两个逃生口，底线大车直入即可。',
      explanation: '车一进四底线将军，六路马严密封住五路底线和四路二线，形成右翼侧面虎绝杀。',
      solution: ['i5i9']
    },
    {
      id: 'rook-horse-double-check',
      type: 'mate',
      title: '车马双将 · 绝杀无解',
      category: '基础杀法',
      difficulty: '初级',
      movesToMate: 1,
      fen: '3ak4/9/4N4/p8/9/4R4/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，一步走出“双将”直接将死黑方！',
      hint: '中路马挡住了中路车，把马跳到卧槽位既将军又露出中车将军。',
      explanation: '马五进三走出车马双将！红帅封四路、中车封中路、卧槽马将军无法垫子，一步绝杀。',
      solution: ['e7g8']
    },
    {
      id: 'cannon-horse-double-check',
      type: 'mate',
      title: '马炮双将 · 借敌炮架',
      category: '基础杀法',
      difficulty: '初级',
      movesToMate: 1,
      fen: '3ak4/4n4/4N4/p8/9/9/4C4/9/9/5K3 w - - 0 1',
      goal: '红方先行，一步跳马形成“马炮双将”绝杀！',
      hint: '红马让开中路后，黑方窝心马刚好成为红中炮的炮架！',
      explanation: '马五进三形成马炮双将！双将无法垫子，黑将四周被红帅与己子封死，绝杀无解。',
      solution: ['e7g8']
    },
    {
      id: 'vertical-double-rook',
      type: 'mate',
      title: '纵线双车错 · 借帅逼杀',
      category: '进阶杀法',
      difficulty: '初级',
      movesToMate: 2,
      fen: '4k4/9/9/9/2R6/1R7/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，两步用双车交替纵线将死黑方。',
      hint: '红帅已锁住四路线，先用一车占中路把黑将逼向六路，再用另一车封死六路线。',
      explanation: '车七平五先逼黑将平 4，再车八平六直接纵线绝杀！这是双车错的纵向用法。',
      solution: ['c5e5', 'e9d9', 'b4d4']
    },
    {
      id: 'rook-heavy-cannon-2',
      type: 'mate',
      title: '沉车重炮 · 两步合围',
      category: '进阶杀法',
      difficulty: '初级',
      movesToMate: 2,
      fen: '3ak4/1C7/9/4P4/C5R2/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，两步将死黑方。',
      hint: '先用大车沉底把黑将逼进二线，再利用八路炮当炮架把九路炮升到二线构成重炮。',
      explanation: '车三进四逼黑将进一，接着炮九进三形成二线重炮，底车封顶、中兵封底、红帅封侧，绝杀！',
      solution: ['g5g9', 'e9e8', 'a5a8']
    },
    {
      id: 'left-crouching-horse-mate',
      type: 'mate',
      title: '左翼卧槽 · 车马连杀',
      category: '进阶杀法',
      difficulty: '初级',
      movesToMate: 2,
      fen: '3aka3/9/9/1N6R/9/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，左翼卧槽两步将死黑方。',
      hint: '先跳左翼七路卧槽马将军把黑将逼进二线，再进右车横扫二线。',
      explanation: '马八进七卧槽将军逼黑将进一，随后车一进二横切二线，马锁顶线、车封二线绝杀。',
      solution: ['b6c8', 'e9e8', 'i6i8']
    },
    {
      id: 'left-angle-horse-rook-mate',
      type: 'mate',
      title: '左翼挂角 · 车马逼宫',
      category: '进阶杀法',
      difficulty: '初级',
      movesToMate: 2,
      fen: '3aka3/9/9/4P4/2N5R/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，两步将死黑方。',
      hint: '先跳左翼挂角马逼黑将进二线，再用大车切入二线收网。',
      explanation: '马七进六挂角将军逼黑将进一，再车一进三直切二线，中兵封下路，两步绝杀。',
      solution: ['c5d7', 'e9e8', 'i5i8']
    },
    {
      id: 'sac-rook-white-face',
      type: 'mate',
      title: '弃车砍士 · 借帅白脸',
      category: '进阶杀法',
      difficulty: '中级',
      movesToMate: 2,
      fen: '3ak4/R3aP3/9/p8/8R/9/9/9/9/4K4 w - - 0 1',
      goal: '红方先行，大胆弃车砍士，借老帅之力两步绝杀！',
      hint: '红帅就在中路虎视眈眈！先平车砍掉中士，逼黑底士吃车自锁中路。',
      explanation: '车九平五弃车砍士！黑将吃车会犯将帅照面，被迫士4进5吃车，随后车一进四沉底绝杀，中士被红帅钉死不敢动弹！',
      solution: ['a8e8', 'd9e8', 'i5i9']
    },
    {
      id: 'right-rook-cannon-king',
      type: 'mate',
      title: '右翼车炮 · 借帅三联',
      category: '进阶杀法',
      difficulty: '初级',
      movesToMate: 2,
      fen: '5k3/9/R8/5P3/8C/9/9/9/9/4K4 w - - 0 1',
      goal: '红方先行，两步将死黑方。',
      hint: '先用车沉底逼黑将进二线，再平炮到四路借四路兵为架将死黑方。',
      explanation: '车九进二逼黑将进一，随后炮一平四借四路兵成炮架，底车封顶、红帅封中，三子联动绝杀。',
      solution: ['a7a9', 'f9f8', 'i5f5']
    },
    {
      id: 'crouch-horse-pawn-mate',
      type: 'mate',
      title: '卧槽高兵 · 步步锁喉',
      category: '进阶杀法',
      difficulty: '中级',
      movesToMate: 2,
      fen: '3ak4/2P6/3P5/4P2N1/9/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，用马和过河高兵两步将死黑方！',
      hint: '先跳卧槽马把黑将赶到二线，再用七路高兵平六贴身绝杀（有六路兵保护）。',
      explanation: '马二进三卧槽逼黑将进一，紧接着兵七平六贴身将军！六路兵护兵、中兵封底、红帅封四路，精妙绝杀！',
      solution: ['h6g8', 'e9e8', 'c8d8']
    },

    // ===== 扩容中盘得子战术（+10 题，中盘战术总计 26 题） =====
    {
      id: 'left-angle-fork-cannon',
      type: 'tactic',
      title: '左翼挂角 · 跳马抽炮',
      category: '中盘得子',
      difficulty: '入门',
      movesToMate: 2,
      fen: '3aka3/9/9/1c7/2N6/9/9/9/8R/5K3 w - - 0 1',
      goal: '红方先行，跳左翼挂角马将军抽吃黑方 2 路炮！',
      hint: '七路马一步跳到六路挂角位，既将军又同时捉住黑方 2 路炮。',
      explanation: '马七进六挂角将军并捉炮，黑将进一应将后红马退吃黑炮，净赚一大子。',
      solution: ['c5d7', 'e9e8', 'd7b6']
    },
    {
      id: 'right-rook-skewer-rook',
      type: 'tactic',
      title: '右车沉底 · 反向串打',
      category: '中盘得子',
      difficulty: '入门',
      movesToMate: 2,
      fen: 'r4k3/9/9/9/8R/9/9/9/9/4K4 w - - 0 1',
      goal: '红方先行，用右车底线串打白吃黑方 1 路大车！',
      hint: '黑将和 1 路黑车站在同一底线上，右车直接进底将军即可串打。',
      explanation: '车一进四底线将军，黑将受红帅封锁只能进一，随后车一平九白得黑车。',
      solution: ['i5i9', 'f9f8', 'i9a9']
    },
    {
      id: 'left-rook-fork-horse',
      type: 'tactic',
      title: '左车沉底 · 借帅捉马',
      category: '中盘得子',
      difficulty: '初级',
      movesToMate: 2,
      fen: 'n3ka3/9/9/9/2R6/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，借红帅封锁路线，底线将军白吃黑方边马！',
      hint: '红帅已锁住六路线，把七路车直接推进底线将军就能把黑马卡死在角里。',
      explanation: '车七进四底线将军兼捉 1 路边马，黑将只能进一，红车平九吃马得子。',
      solution: ['c5c9', 'e9e8', 'c9a9']
    },
    {
      id: 'right-cannon-skewer-rook',
      type: 'tactic',
      title: '右翼底炮 · 隔山抽车',
      category: '中盘得子',
      difficulty: '入门',
      movesToMate: 2,
      fen: 'r4k1P1/9/9/9/8C/9/9/9/4A4/4K4 w - - 0 1',
      goal: '红方先行，借二路高兵作炮架沉底抽吃黑方大车！',
      hint: '一路红炮推进底线借二路兵将军，逼黑将离开底线后直接打车。',
      explanation: '炮一进四借高兵将军，黑将只能进一，随后炮一平九隔山打死 1 路黑车。',
      solution: ['i5i9', 'f9f8', 'i9a9']
    },
    {
      id: 'vertical-rook-skewer-right',
      type: 'tactic',
      title: '右纵串打 · 逼将抽车',
      category: '中盘得子',
      difficulty: '初级',
      movesToMate: 2,
      fen: '5r3/5k3/9/9/6R2/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，在四路纵线发动串打白吃黑方底线大车！',
      hint: '黑将挡在黑车正前方，把红车平到四路线将军即可逼走黑将。',
      explanation: '车三平四纵线将军，黑将被迫平 5 让路，红车直冲底线白吃黑车。',
      solution: ['g5f5', 'f8e8', 'f5f9']
    },
    {
      id: 'second-rank-skewer-right',
      type: 'tactic',
      title: '右翼二线 · 横扫抽车',
      category: '中盘得子',
      difficulty: '初级',
      movesToMate: 2,
      fen: '3a1a3/r3k4/9/4P4/8R/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，二线横向串打抽吃黑方 1 路大车！',
      hint: '中兵已封住黑将下路，直接进车二线将军串打黑车！',
      explanation: '车一进三二线将军并串打黑车，黑将只能退回底线，红车车一平九白得黑车。',
      solution: ['i5i8', 'e8e9', 'i8a8']
    },
    {
      id: 'left-counter-check-win-rook',
      type: 'tactic',
      title: '左翼反将 · 救炮抽车',
      category: '中盘得子',
      difficulty: '中级',
      movesToMate: 2,
      fen: '3aka3/9/9/1r7/2N6/9/9/1C7/9/5K3 w - - 0 1',
      goal: '黑车正瞄准红八路炮！别被动逃炮，找出反将抽吃黑车的强手！',
      hint: '七路马跳到六路挂角反将，同时反捉威胁红炮的 2 路黑车！',
      explanation: '马七进六挂角反将抽车，化被动为主动，一步解危并白赚大车。',
      solution: ['c5d7', 'e9e8', 'd7b6']
    },
    {
      id: 'left-double-check-win-rook',
      type: 'tactic',
      title: '左翼双将 · 绝妙抽车',
      category: '中盘得子',
      difficulty: '中级',
      movesToMate: 2,
      fen: '4ka3/9/4N4/1r7/9/4R4/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，走出左翼车马“双将”抽吃黑方 2 路大车！',
      hint: '中路马跳往左翼七路卧槽位，既将军又闪露中车将军，同时捉住黑车！',
      explanation: '马五进七走出车马双将！双将不能垫子，黑将只能平 4 躲避，随后马七退八白吃黑车。',
      solution: ['e7c8', 'e9d9', 'c8b6']
    },
    {
      id: 'discovered-rook-win-cannon',
      type: 'tactic',
      title: '闪车露炮 · 隔山吃炮',
      category: '中盘得子',
      difficulty: '初级',
      movesToMate: 1,
      fen: '4k4/4n4/9/4R3c/9/7n1/4C4/9/9/5K3 w - - 0 1',
      goal: '红方先行，借中炮闪将直接白吃黑方有根保护的边炮！',
      hint: '黑方 9 路炮虽有马保护，但红车平一吃炮的同时会闪露中炮将军！',
      explanation: '车五平一直接吃炮并闪露中炮将军，黑方被迫应将，红方净赚一炮。',
      solution: ['e6i6']
    },
    {
      id: 'cannon-pin-win-horse',
      type: 'tactic',
      title: '中炮钉子 · 白吃黑马',
      category: '中盘得子',
      difficulty: '入门',
      movesToMate: 1,
      fen: '4k4/4n3R/9/4c4/9/9/9/4C4/9/5K3 w - - 0 1',
      goal: '红方先行，利用中炮牵制一步白吃黑方中路窝心马！',
      hint: '中路红炮隔着黑炮盯着黑将，黑将根本不敢出来吃二线的红车。',
      explanation: '车一平五直接砍掉黑马并将军！黑将若吃车会犯中炮将军，红方一步净得一马。',
      solution: ['i8e8']
    }
  ];

  function verifyDrillMove(drill, playedHistory, uci) {
    const game = new XiangqiRules(drill.fen);
    for (const m of playedHistory) game.play(m);
    const stepIndex = playedHistory.length;
    game.play(uci);
    if (game.legalMoves().length === 0) {
      return { status: 'solved', reply: null, message: `杀棋成功！${drill.explanation}` };
    }
    const expected = drill.solution[stepIndex];
    if (uci === expected) {
      const reply = drill.solution[stepIndex + 1] || null;
      if (reply) {
        return {
          status: 'continue',
          reply,
          message: drill.type === 'tactic' ? '漂亮！先手将军成功，紧接着完成得子！' : '好棋！继续完成下一步绝杀。'
        };
      }
      return {
        status: 'solved',
        reply: null,
        message: `${drill.type === 'tactic' ? '得子成功！' : '杀棋成功！'}${drill.explanation}`
      };
    }
    const maxPlies = drill.movesToMate * 2 - 1;
    if (stepIndex + 1 >= maxPlies) {
      return {
        status: 'wrong',
        reply: null,
        message: drill.type === 'tactic'
          ? '这一步没有抓住得子良机，请点“重做本题”再找先手抽吃或牵制招法。'
          : `这一步没有在 ${drill.movesToMate} 步内将死对方，请重试或查看提示。`
      };
    }
    return {
      status: 'wrong',
      reply: null,
      message: drill.type === 'tactic'
        ? '方向不太对，优先检查有没有带“将军”的抽吃、闪击或牵制招法。'
        : '方向不太对，再想想能直接限制黑将或强制应将的一手。'
    };
  }

  const api = { TACTICAL_DRILLS, verifyDrillMove };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
