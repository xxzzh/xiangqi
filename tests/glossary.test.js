const { test } = require('node:test');
const assert = require('node:assert/strict');
const { XiangqiRules, validateCustomPosition } = require('../public/rules');
const { OPENING_COURSES } = require('../public/lessons');
const { TACTICAL_DRILLS } = require('../public/drills');
const { renderMiniBoardSVG } = require('../public/lab');
const { GLOSSARY_CATEGORIES, XIANGQI_GLOSSARY } = require('../public/glossary');

test('all glossary entries have valid categories, legal FEN diagrams, legal demo moves, and valid links', () => {
  assert(GLOSSARY_CATEGORIES.length >= 7);
  assert(XIANGQI_GLOSSARY.length >= 50);
  const pieceEntries = XIANGQI_GLOSSARY.filter(item => item.category === 'pieces');
  assert(pieceEntries.length >= 8);
  for (const pe of pieceEntries) {
    assert(pe.moveRule && pe.callExample, `${pe.id} should document allowed movement rules and both-sides naming`);
  }
  for (const item of XIANGQI_GLOSSARY) {
    assert.doesNotMatch(`${item.summary} ${item.tip}`, /本研习室|本软件/, `${item.id} should stay a universal Xiangqi glossary entry`);
  }
  const catIds = new Set(GLOSSARY_CATEGORIES.map(c => c.id));
  const courseIds = new Set(OPENING_COURSES.map(c => c.id));
  const drillIds = new Set(TACTICAL_DRILLS.map(d => d.id));
  const seenIds = new Set();

  for (const item of XIANGQI_GLOSSARY) {
    assert(!seenIds.has(item.id), `duplicate glossary id: ${item.id}`);
    seenIds.add(item.id);
    assert(catIds.has(item.category) && item.category !== 'all', `invalid category on ${item.id}`);
    assert(item.term && item.summary && item.tip, `missing text fields on ${item.id}`);

    if (item.demoFen) {
      const check = validateCustomPosition(item.demoFen);
      assert.equal(check.ok, true, `${item.id} invalid FEN: ${check.error}`);
      const g = new XiangqiRules(item.demoFen);
      if (item.demoMove) {
        assert(g.legalMoves().includes(item.demoMove), `${item.id} illegal demoMove: ${item.demoMove}`);
      }
      const svg = renderMiniBoardSVG(item.demoFen, item.demoMove);
      assert.match(svg, /^<svg /);
    }
    if (item.courseId) assert(courseIds.has(item.courseId), `${item.id} unknown courseId: ${item.courseId}`);
    if (item.drillId) assert(drillIds.has(item.drillId), `${item.id} unknown drillId: ${item.drillId}`);
  }
});
