// Curated classic Xiangqi master-style games for "Guess the Master's Move" training.
(function (root) {
  const rules = typeof module !== 'undefined' && module.exports ? require('./rules') : root;
  const study = typeof module !== 'undefined' && module.exports ? require('./study') : root;
  const { START_FEN, XiangqiRules } = rules;

  const s = (move, note) => ({ move, note });

  const MASTER_GAMES = [
    {
      id: 'master-cannon-river',
      title: '中炮过河车对屏风马平炮兑车',
      tag: '中炮经典',
      description: '象棋史上最著名的经典对局阵型：体验红方过河车压制与黑方平炮兑车的精妙博弈。',
      fen: START_FEN,
      steps: [
        s('h2e2', '架中炮，先手抢占中路制高点。'),
        s('h9g7', '跳右正马护中卒，走稳屏风马第一步。'),
        s('h0g2', '出右正马保护中兵，同时为右车腾路。'),
        s('i9h9', '抢出右直车占领八路大通道。'),
        s('i0h0', '红方同样抢出右直车，对攻节奏就此拉开。'),
        s('b9c7', '双马护中成型，屏风马铜墙铁壁初具规模。'),
        s('c3c4', '挺七兵活马，同时暗伏过河车压马的计划。'),
        s('g6g5', '针锋相对挺7卒，同样给右马腾开河沿空间。'),
        s('h0h6', '红方主力车抢先过河！深入卒林线压迫黑马。'),
        s('h7i7', '经典名手“平炮兑车”！主动闪开8路邀兑红方过河车。'),
        s('h6g6', '红车不愿白兑，先平三路压住黑方7路马抢先！'),
        s('i7i8', '经典后续“炮9退1”！随时准备平7打车，令红方过河车进退两难。'),
        s('b0c2', '红方不贪吃，趁势把左正马跳出来支援两翼。'),
        s('d9e8', '黑方补士加固中路防线，化解红中炮隐患。'),
        s('a0a1', '红左车走横车，避免撞上黑2路炮的炮线，准备占肋！'),
        s('a9a8', '黑方同步出左横车，双方进入高水平中盘大战。')
      ]
    },
    {
      id: 'master-pawn-cannon',
      title: '仙人指路对卒底炮还中炮',
      tag: '散手名局',
      description: '学习先手仙人指路遭遇最凶狠的卒底炮反击时，如何果断还架中炮反夺主动权。',
      fen: START_FEN,
      steps: [
        s('c3c4', '兵七进一仙人指路，试探对手阵形。'),
        s('b7c7', '黑方卒底炮最强硬反击，直接针对七路线。'),
        s('b2e2', '还架中炮！一举反击中路，并彻底让开左车通道。'),
        s('h9g7', '黑方迅速跳马护中卒，不能让中路吃亏。'),
        s('b0c2', '红借七兵通道出左正马，左翼速度极快。'),
        s('b9a7', '黑跳边马避锋，为左车清路且防红车压马。'),
        s('a0b0', '红左直车率先亮出，抢占八路要害！'),
        s('a9b9', '黑方同样亮出左直车针锋相对。'),
        s('h0g2', '红补出右正马，双马护中阵形扎实。'),
        s('i9h9', '黑出右直车，双车全部投入战斗。'),
        s('h2i2', '红平边炮为右车腾路，防止被黑8路炮借架打车。'),
        s('d9e8', '黑方补士巩固中路，防止红中炮突袭。'),
        s('i0h0', '红右直车出动，双直车齐发！'),
        s('g6g5', '黑挺7卒活马，准备中盘对攻。'),
        s('b0b4', '红左车巡河占领河口要道，攻守兼备。'),
        s('c9e7', '黑飞中象厚实阵形，双方势均力敌。')
      ]
    },
    {
      id: 'master-same-cannon',
      title: '顺炮直车对横车经典对攻',
      tag: '激烈对攻',
      description: '顺炮大战寸土必争！感受红方双车疾进与黑方肋道横车的精彩攻防对决。',
      fen: START_FEN,
      steps: [
        s('h2e2', '架中炮，先手抢攻。'),
        s('h7e7', '顺手炮对攻，绝不退让。'),
        s('h0g2', '跳右正马护中并腾车路。'),
        s('h9g7', '黑方对跳右马。'),
        s('i0h0', '红方第一时间出右直车。'),
        s('i9i8', '黑方巧出右横车，准备占肋道展开奇袭。'),
        s('b0c2', '红跳左正马稳住中路。'),
        s('i8d8', '黑横车直插4路肋道，威慑红方六路要害！'),
        s('h0h6', '红方毫不示弱，车二进六过河压迫卒林。'),
        s('b9c7', '黑补左马形成双马护中，守住底线。'),
        s('a0a1', '红出左横车避开炮线，准备争抢肋道。'),
        s('d8d5', '黑车升至河口巡河，既守卒林又随时反扑。'),
        s('a1d1', '红横车占六路肋道，直接瞄准黑方巡河车！'),
        s('c6c5', '黑挺3卒既活马又顺带护住巡河车，一举两得！'),
        s('c3c4', '红挺七兵活马，为左马开辟前进道路。'),
        s('d9e8', '黑补士固守中路，双方阵形工整，进入中盘激战。')
      ]
    },
    {
      id: 'master-five-seven',
      title: '五六炮进三兵对屏风马',
      tag: '现代主流',
      description: '职业特级大师最常用的阵型之一：稳健推进三路兵配合五六炮，层层施压。',
      fen: START_FEN,
      steps: [
        s('h2e2', '中炮开局，瞄准中路。'),
        s('h9g7', '屏风马起手跳右正马。'),
        s('h0g2', '红出右正马。'),
        s('i9h9', '黑出右直车占8路。'),
        s('i0h0', '红出右直车占2路。'),
        s('b9c7', '黑双马护中成型。'),
        s('g3g4', '改挺三兵！先给右马腾路，走现代最流行的五六炮体系。'),
        s('c6c5', '黑针锋相对挺3卒，互相钳制。'),
        s('b2d2', '炮八平六摆成五六炮！既避开黑2路炮线，又为左车与左马腾出空间。'),
        s('c9e7', '黑飞3路象厚实中路防线。'),
        s('b0c2', '红出左正马均衡两翼。'),
        s('a9a8', '黑出左横车避开炮线。'),
        s('a0b0', '红出左直车成势。'),
        s('d9e8', '黑补士稳守九宫。'),
        s('h0h4', '红右车升至河口巡河，灵活机动。'),
        s('a8d8', '黑左横车占4路肋道，反击有序。')
      ]
    },
    {
      id: 'master-elephant-counter',
      title: '飞相局对左中炮反击战',
      tag: '稳中带杀',
      description: '红方稳健飞相遭遇黑方左中炮抢攻，看红方如何用双马连环反客为主。',
      fen: START_FEN,
      steps: [
        s('g0e2', '相三进五先固中路，以静制动。'),
        s('b7e7', '黑方架左中炮反客为主，同时打开左车通道。'),
        s('h0g2', '红出右正马护中，从容应对。'),
        s('b9c7', '黑出左马为左车清路。'),
        s('b0c2', '红双马护中成型，抗击打能力极强。'),
        s('a9b9', '黑抢先亮出左直车瞄准红八路炮。'),
        s('a0b0', '红立刻亮出左直车保炮反击，寸步不让！'),
        s('h9g7', '黑跳右正马完善两翼。'),
        s('c3c4', '红挺七兵活马，主动争取河沿空间。'),
        s('g6g5', '黑挺7卒对应活马。'),
        s('h2i2', '红平边炮为右车腾路，防止炮架隐患。'),
        s('h7i7', '黑同步平边炮准备出右车。'),
        s('i0h0', '红右直车出动，双直车阵形工整。'),
        s('i9h9', '黑右直车跟进，双车对峙。'),
        s('f0e1', '红补仕加固九宫，随时准备中盘反扑。'),
        s('d9e8', '黑补士对应稳守，局面均势精彩。')
      ]
    },
    {
      id: 'master-sandwiched-counter',
      title: '中炮对反宫马经典防反',
      tag: '后手利器',
      description: '学习反宫马如何顶住红方急进中兵的压力，借双车与士角炮打出犀利反击。',
      fen: START_FEN,
      steps: [
        s('h2e2', '中炮开局，先手抢攻。'),
        s('b9c7', '先跳左正马，保留反宫马变化。'),
        s('h0g2', '红出右正马。'),
        s('h7f7', '炮8平6！反宫马核心标志，护中兼腾右车通道。'),
        s('i0h0', '红出右直车。'),
        s('h9g7', '黑出右正马，反宫马阵形成型。'),
        s('e3e4', '红急进中兵直接向中路施压！'),
        s('i9h9', '黑沉着抢出右直车，绝不被压制。'),
        s('b0c2', '红出左马加速支援。'),
        s('d9e8', '黑及时补士加固中路，化解中炮急攻。'),
        s('h0h4', '红车巡河保中兵，准备继续推进。'),
        s('a9a8', '黑左车出横车避开炮线，双车全部参战！'),
        s('c3c4', '红挺七兵活马，扩大空间优势。'),
        s('a8d8', '黑横车抢占4路肋道，与6路炮形成强力反击阵。'),
        s('a0a1', '红左车也出横车，准备平肋对峙。'),
        s('g6g5', '黑挺7卒活马反扑，后手反击行云流水。')
      ]
    }
  ];

  function evaluateGuessMove(masterUci, guessedUci, beforeEval, afterEval, fen) {
    if (guessedUci === masterUci) {
      return { score: 100, verdict: 'perfect', label: '🎯 完美命中大师原招！（+100分）' };
    }
    if (beforeEval?.done && afterEval?.done && fen) {
      try {
        const g = new XiangqiRules(fen);
        const played = g.play(guessedUci);
        const assess = study.moveAssessment(played, beforeEval, afterEval);
        if (assess.kind === 'good' || (assess.loss !== null && assess.loss <= 50)) {
          return { score: 75, verdict: 'good', label: '👍 同样是好棋！（+75分）对比一下大师的选择' };
        }
        if (assess.loss !== null && assess.loss <= 130) {
          return { score: 45, verdict: 'ok', label: '👌 思路可行（+45分），大师这手更紧凑' };
        }
      } catch {}
    }
    return { score: 20, verdict: 'miss', label: '💡 思路与大师不同（+20分），看看大师为什么这样走' };
  }

  const api = { MASTER_GAMES, evaluateGuessMove };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
