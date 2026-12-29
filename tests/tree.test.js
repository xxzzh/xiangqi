const { test } = require('node:test');
const assert = require('node:assert/strict');
const { START_FEN } = require('../public/rules');
const { GameTree } = require('../public/tree');
const { parseXQF, buildSimpleXQF, parsePGNTree } = require('../public/xqf');

test('GameTree supports multi-branch variations, active line switching, PGN export and serialization', () => {
  const tree = new GameTree(START_FEN, '中炮变着树');
  const m1 = tree.addMove(tree.rootId, 'h2e2', '中炮开局');
  const m2a = tree.addMove(m1.id, 'h9g7', '屏风马主线');
  const m3a = tree.addMove(m2a.id, 'h0g2');
  const m2b = tree.addMove(m1.id, 'h7e7', '顺手炮变着');
  const m3b = tree.addMove(m2b.id, 'h0g2');

  assert.equal(tree.countNodes(), 5);
  assert.equal(tree.countBranches(), 1);
  assert.equal(tree.getSiblings(m2b.id).length, 2);
  assert.equal(tree.getNextOptions(m1.id).length, 2);

  const mainLine = tree.getActiveLine(tree.rootId);
  assert.deepEqual(mainLine.map(n => n.uci), ['h2e2', 'h9g7', 'h0g2']);

  const altLine = tree.getActiveLine(m2b.id);
  assert.deepEqual(altLine.map(n => n.uci), ['h2e2', 'h7e7', 'h0g2']);

  const pgn = tree.toPGN();
  assert.match(pgn, /h2e2 \{中炮开局\}/);
  assert.match(pgn, /\(1\.\.\. h7e7 \{顺手炮变着\} 2\. h0g2\)/);

  const restored = GameTree.fromSerialized(JSON.parse(JSON.stringify(tree.serialize())));
  assert.equal(restored.countNodes(), 5);
  assert.equal(restored.countBranches(), 1);
  assert.deepEqual(restored.getActiveLine(restored.rootId).map(n => n.uci), ['h2e2', 'h9g7', 'h0g2']);
});

test('parsePGNTree parses nested variations, Chinese notation, and comments into GameTree', () => {
  const sample = `
    [Event "测试多变着"]
    1. 炮二平五 {先手架中炮} 马8进7 (1... 炮8平5 {顺炮变招} 2. 马二进三 (2. 马八进七)) 2. 马二进三 车9平8 *
  `;
  const tree = parsePGNTree(sample);
  assert.equal(tree.title, '测试多变着');
  assert.equal(tree.countBranches(), 2);
  const main = tree.getActiveLine(tree.rootId);
  assert.deepEqual(main.map(n => n.uci), ['h2e2', 'h9g7', 'h0g2', 'i9h9']);
  assert.equal(main[0].comment, '先手架中炮');

  // Roundtrip exported PGN back through parsePGNTree
  const roundtripped = parsePGNTree(tree.toPGN());
  assert.equal(roundtripped.countNodes(), tree.countNodes());
  assert.equal(roundtripped.countBranches(), tree.countBranches());
});

test('parseXQF parses v10 unencrypted XQF and v12 encrypted XQF with comments', () => {
  const buf10 = buildSimpleXQF('东萍测试谱', START_FEN, ['h2e2', 'h9g7', 'h0g2'], {
    0: '开局总评',
    1: '炮二平五'
  });
  const tree10 = parseXQF(buf10);
  assert.equal(tree10.countNodes(), 3);
  assert.deepEqual(tree10.getActiveLine(tree10.rootId).map(n => n.uci), ['h2e2', 'h9g7', 'h0g2']);
  assert.equal(tree10.nodes[tree10.rootId].comment, '开局总评');

  // Build synthetic v12 encrypted XQF buffer to verify key derivation & decryption
  const polyKey = (bKey, mult) => ((((((bKey * bKey * 3 + 9) * 3 + 8) * 2 + 1) * 3 + 8) & 0xFFFFFFFF) * mult) & 0xFF;
  const copyright = '[(C) Copyright Mr. Dong Shiwei.]';
  const header = new Uint8Array(1024);
  header[0] = 0x58; header[1] = 0x51; header[2] = 12;
  header[3] = 0x35;
  header[8] = 0x11; header[9] = 0x22; header[10] = 0x33; header[11] = 0x44;
  header[12] = 0x07; header[13] = 0x05; header[14] = 0x09; header[15] = 0x0B;

  const keyXY = polyKey(header[13], header[13]);
  const keyXYf = polyKey(header[14], keyXY);
  const keyXYt = polyKey(header[15], keyXYf);
  const keyRmkSize = ((((header[12] * 256 + header[13]) & 0xFFFF) % 32000) + 767) & 0xFFFF;
  const fKeyBytes = [
    (header[12] & header[3]) | header[8],
    (header[13] & header[3]) | header[9],
    (header[14] & header[3]) | header[10],
    (header[15] & header[3]) | header[11]
  ];
  const f32 = new Uint8Array(32);
  for (let i = 0; i < 32; i++) f32[i] = copyright.charCodeAt(i) & fKeyBytes[i % 4];

  // Root node (hasChild=0x80, no remark) + 1 move h2e2 (no child, hasRemark=0x20, remark=GBK '炮' [0xC5, 0xDA])
  const plainBody = new Uint8Array([
    0, 0, 0x80, 0,
    (7 * 10 + 2 + 24 + keyXYf) & 0xFF, (4 * 10 + 2 + 32 + keyXYt) & 0xFF, 0x20, 0,
    (2 + keyRmkSize) & 0xFF, ((2 + keyRmkSize) >> 8) & 0xFF, 0, 0,
    0xC5, 0xDA
  ]);
  const full = new Uint8Array(1024 + plainBody.length);
  full.set(header, 0);
  for (let i = 0; i < plainBody.length; i++) {
    full[1024 + i] = (plainBody[i] + f32[(1024 + i) % 32]) & 0xFF;
  }

  const tree12 = parseXQF(full);
  assert.equal(tree12.countNodes(), 1);
  const line12 = tree12.getActiveLine(tree12.rootId);
  assert.equal(line12[0].uci, 'h2e2');
  assert.equal(line12[0].comment, '炮');

  assert.throws(() => parseXQF(new Uint8Array([1, 2, 3])));
});
