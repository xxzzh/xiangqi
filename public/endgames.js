// Foundational winning Xiangqi practical endgames for sparring against Pikafish defense.
(function (root) {
  const PRACTICAL_ENDGAMES = [
    {
      id: 'rook-vs-king',
      title: '单车胜孤将',
      category: '基础残局',
      difficulty: '入门',
      targetRounds: 10,
      fen: '9/4k4/9/9/9/9/9/1R7/9/3K5 w - - 0 1',
      goal: '红方先行，借助帅力在 10 回合内将死黑方孤将。',
      tip: '让红帅占住四路或六路封锁一路，再用红车把黑将逼到底线或边肋，形成“白脸将”绝杀。'
    },
    {
      id: 'rook-vs-advisor',
      title: '单车必胜单士',
      category: '基础残局',
      difficulty: '初级',
      targetRounds: 16,
      fen: '3ak4/9/9/9/9/9/9/1R7/9/3K5 w - - 0 1',
      goal: '红方先行，攻破黑方单士并最终将死黑将。',
      tip: '红帅占中牵制黑将，红车抢占对方肋道或花心二线，逼迫黑士离开中心后捉死单士，或直接借帅力绝杀。'
    },
    {
      id: 'rook-vs-bishop',
      title: '单车必胜单象',
      category: '基础残局',
      difficulty: '初级',
      targetRounds: 16,
      fen: '4k4/9/4b4/9/9/9/9/1R7/9/5K3 w - - 0 1',
      goal: '红方先行，利用牵制捉死黑方单象并取胜。',
      tip: '红帅抢占中路与黑将照面，让中象动弹不得，再用红车抓象眼或趁黑将移开时吃掉无根单象。'
    },
    {
      id: 'pawn-vs-king',
      title: '高兵必胜孤将',
      category: '兵种残局',
      difficulty: '入门',
      targetRounds: 14,
      fen: '4k4/9/9/3P5/9/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，保持高兵不沉底，借帅力将死黑方孤将。',
      tip: '口诀“老兵不沉底”！高兵稳步挺进至九宫花心或宫顶，配合红帅占中或占肋，把黑将逼入角落形成绝杀。'
    },
    {
      id: 'rook-vs-two-advisors',
      title: '单车必胜双士',
      category: '实用残局',
      difficulty: '中级',
      targetRounds: 20,
      fen: '3aka3/9/9/9/9/9/9/1R7/9/3K5 w - - 0 1',
      goal: '红方先行，运用“车破羊角士”定式击破黑方双士。',
      tip: '红帅占中牵制黑将，红车抢占对方肋道，先逼黑方摆出羊角士，再借帅力上下抽逼破掉一士即胜。'
    },
    {
      id: 'rook-vs-two-bishops',
      title: '单车必胜双象',
      category: '实用残局',
      difficulty: '中级',
      targetRounds: 20,
      fen: '2b1k4/9/4b4/9/9/9/9/1R7/9/5K3 w - - 0 1',
      goal: '红方先行，打破黑方双象联防并最终将死。',
      tip: '红车先切入对方中路或象眼打断双象呼应，红帅站肋助攻，趁黑方将象互相妨碍时先捉死一象。'
    },
    {
      id: 'two-pawns-vs-advisors',
      title: '双高兵必胜双士',
      category: '兵种残局',
      difficulty: '中级',
      targetRounds: 22,
      fen: '3aka3/9/9/2P3P2/9/9/9/9/9/3K5 w - - 0 1',
      goal: '红方先行，保持双兵互相掩护，攻破黑方双士。',
      tip: '切忌双兵同时沉底！让两兵保持高低配合、一步步向中路靠拢挤进花心，先换破一士，再转入高兵胜单士。'
    },
    {
      id: 'horse-cannon-vs-ad-bi',
      title: '马炮必胜单士象',
      category: '实用残局',
      difficulty: '中级',
      targetRounds: 22,
      fen: '3ak4/9/4b4/9/2N3C2/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，发挥马炮协同威力击破单士象防线。',
      tip: '实战高频残局！红帅占中或肋道助攻，红炮远距离牵制士象，红马占据钓鱼位或卧槽位，先破一子或直接马后炮绝杀。'
    },
    {
      id: 'horse-vs-advisor',
      title: '单马必胜单士',
      category: '进阶残局',
      difficulty: '进阶',
      targetRounds: 24,
      fen: '3k5/4a4/9/4N4/9/9/9/9/9/5K3 w - - 0 1',
      goal: '红方先行，用“帅占中、马控点”巧擒黑方单士。',
      tip: '口诀“马擒单士，先占中帅”！红帅抢占中路限制黑将，红马先跳到钓鱼马或宫角位置锁死黑士退路，逼其丢士或绝杀。'
    },
    {
      id: 'cannon-vs-advisor',
      title: '单炮仕相全胜单士',
      category: '进阶残局',
      difficulty: '进阶',
      targetRounds: 24,
      fen: '3k5/4a4/9/9/9/4C4/9/4B4/4A4/4KAB2 w - - 0 1',
      goal: '红方先行，借仕相与红帅作炮架，困死黑方单士。',
      tip: '单炮无架难成杀：先让红帅稳占中路或肋道，用己方中仕/相充当炮架把黑将逼到边肋，再借停着逼黑士离开中心。'
    }
  ];

  const api = { PRACTICAL_ENDGAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
