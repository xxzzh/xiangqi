// Multi-branch variation tree engine for Xiangqi manuals (XQF & multi-variation PGN).
(function (root) {
  const rules = typeof module !== 'undefined' && module.exports ? require('./rules') : root;
  const { XiangqiRules, START_FEN, isRed } = rules;

  class GameTree {
    constructor(rootFen = START_FEN, title = '棋谱变着树') {
      const g = new XiangqiRules(rootFen);
      this.rootFen = g.toFEN();
      this.title = title;
      this.seq = 0;
      this.nodes = {};
      const rootNode = {
        id: 'n0',
        parentId: null,
        uci: null,
        name: '初始局面',
        piece: null,
        from: null,
        to: null,
        captured: null,
        fen: this.rootFen,
        prevFen: null,
        comment: '',
        ply: 0,
        children: []
      };
      this.rootId = rootNode.id;
      this.currentId = rootNode.id;
      this.nodes[rootNode.id] = rootNode;
    }

    getNode(id = this.currentId) {
      return this.nodes[id] || this.nodes[this.rootId];
    }

    addMove(parentId, uci, comment = '') {
      const parent = this.nodes[parentId];
      if (!parent) throw new Error('父节点不存在');
      const existing = parent.children.map(cid => this.nodes[cid]).find(n => n.uci === uci);
      if (existing) {
        if (comment && !existing.comment) existing.comment = comment.slice(0, 500);
        return existing;
      }
      const g = new XiangqiRules(parent.fen);
      const played = g.play(uci);
      const id = `n${++this.seq}`;
      const node = {
        id,
        parentId,
        uci: played.uci,
        name: played.name,
        piece: played.piece,
        from: played.from,
        to: played.to,
        captured: played.captured,
        fen: g.toFEN(),
        prevFen: parent.fen,
        comment: String(comment || '').trim().slice(0, 500),
        ply: parent.ply + 1,
        children: []
      };
      this.nodes[id] = node;
      parent.children.push(id);
      return node;
    }

    goTo(nodeId) {
      if (!this.nodes[nodeId]) return this.getNode();
      this.currentId = nodeId;
      return this.nodes[nodeId];
    }

    getPath(nodeId = this.currentId) {
      const path = [];
      let cur = this.nodes[nodeId];
      while (cur) {
        path.push(cur);
        cur = cur.parentId ? this.nodes[cur.parentId] : null;
      }
      return path.reverse();
    }

    getMainLineFrom(nodeId = this.rootId) {
      const result = [];
      let cur = this.nodes[nodeId];
      while (cur && cur.children.length) {
        cur = this.nodes[cur.children[0]];
        result.push(cur);
      }
      return result;
    }

    // Returns full linear move sequence passing through `nodeId` and continuing along first-child mainline.
    getActiveLine(nodeId = this.currentId) {
      const prefix = this.getPath(nodeId).slice(1); // exclude root
      const suffix = this.getMainLineFrom(nodeId);
      return [...prefix, ...suffix];
    }

    getSiblings(nodeId = this.currentId) {
      const node = this.nodes[nodeId];
      if (!node || !node.parentId) return [];
      const parent = this.nodes[node.parentId];
      return parent.children.map(cid => this.nodes[cid]);
    }

    getNextOptions(nodeId = this.currentId) {
      const node = this.nodes[nodeId];
      return node ? node.children.map(cid => this.nodes[cid]) : [];
    }

    countNodes() {
      return Object.keys(this.nodes).length - 1;
    }

    countBranches() {
      let branches = 0;
      for (const n of Object.values(this.nodes)) {
        if (n.children.length > 1) branches += n.children.length - 1;
      }
      return branches;
    }

    toPGN() {
      const offset = this.rootFen.split(' ')[1] === 'b' ? 1 : 0;
      const renderFrom = (parentId, forceBlackNum = false) => {
        const parent = this.nodes[parentId];
        if (!parent || !parent.children.length) return '';
        const parts = [];
        const main = this.nodes[parent.children[0]];
        const round = Math.floor((main.ply - 1 + offset) / 2) + 1;
        const red = isRed(main.piece);
        let token = `${red ? `${round}. ` : (forceBlackNum || main.ply === 1) ? `${round}... ` : ''}${main.uci}`;
        if (main.comment) token += ` {${main.comment.replace(/[{}]/g, '')}}`;
        parts.push(token);

        for (const altId of parent.children.slice(1)) {
          const alt = this.nodes[altId];
          const altRound = Math.floor((alt.ply - 1 + offset) / 2) + 1;
          const altRed = isRed(alt.piece);
          let altToken = `${altRed ? `${altRound}. ` : `${altRound}... `}${alt.uci}`;
          if (alt.comment) altToken += ` {${alt.comment.replace(/[{}]/g, '')}}`;
          const altRest = renderFrom(altId, false);
          parts.push(`(${altRest ? `${altToken} ${altRest}` : altToken})`);
        }

        const nextPart = renderFrom(main.id, parent.children.length > 1 && !isRed(this.nodes[main.children[0]]?.piece || 'K'));
        if (nextPart) parts.push(nextPart);
        return parts.join(' ');
      };

      const movetext = renderFrom(this.rootId, true);
      const rows = [
        `[Event "${this.title.replace(/"/g, '')}"]`,
        `[FEN "${this.rootFen}"]`,
        '[Result "*"]',
        '',
        (movetext ? movetext + ' ' : '') + '*'
      ];
      return rows.join('\n');
    }

    serialize() {
      return {
        rootFen: this.rootFen,
        title: this.title,
        seq: this.seq,
        rootId: this.rootId,
        currentId: this.currentId,
        nodes: this.nodes
      };
    }

    static fromSerialized(data) {
      if (!data || typeof data !== 'object' || !data.nodes || !data.rootId) return null;
      const tree = new GameTree(data.rootFen, data.title || '棋谱变着树');
      const replay = (srcId, targetParentId) => {
        const src = data.nodes[srcId];
        if (!src || !Array.isArray(src.children)) return;
        for (const childId of src.children) {
          const child = data.nodes[childId];
          if (!child?.uci) continue;
          const created = tree.addMove(targetParentId, child.uci, child.comment || '');
          if (childId === data.currentId) tree.currentId = created.id;
          replay(childId, created.id);
        }
      };
      if (data.nodes[data.rootId]?.comment) tree.nodes[tree.rootId].comment = String(data.nodes[data.rootId].comment).slice(0, 500);
      replay(data.rootId, tree.rootId);
      return tree;
    }
  }

  const api = { GameTree };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
