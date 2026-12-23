// Foundational Xiangqi checkmate drills for deliberate tactical practice.
(function (root) {
  const { XiangqiRules } = typeof module !== 'undefined' && module.exports ? require('./rules') : root;

  const TACTICAL_DRILLS = [
    {
      id: 'white-face',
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
    {
      id: 'double-rook',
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
      title: '弃车引离 · 借敌闷宫',
      category: '进阶杀法',
      difficulty: '中级',
      movesToMate: 2,
      fen: '3nkn3/3P4R/2n6/9/6N2/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，两步将死黑方。',
      hint: '六路红兵守住了中路要道，先大胆平车弃子，逼黑马自己堵住将门。',
      explanation: '车一平五弃车将军，因红兵护车黑将不能吃车，黑马被迫马3进5吃车堵住自己将门，随后马三进四闷宫绝杀！',
      solution: ['i8e8', 'c7e8', 'g5f7']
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
        return { status: 'continue', reply, message: '好棋！继续完成下一步绝杀。' };
      }
      return { status: 'solved', reply: null, message: `杀棋成功！${drill.explanation}` };
    }
    const maxPlies = drill.movesToMate * 2 - 1;
    if (stepIndex + 1 >= maxPlies) {
      return { status: 'wrong', reply: null, message: `这一步没有在 ${drill.movesToMate} 步内将死对方，请重试或查看提示。` };
    }
    return { status: 'wrong', reply: null, message: '方向不太对，再想想能直接限制黑将或强制应将的一手。' };
  }

  const api = { TACTICAL_DRILLS, verifyDrillMove };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
