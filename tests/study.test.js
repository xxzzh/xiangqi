const {test}=require('node:test');
const assert=require('node:assert/strict');
const {XiangqiRules,START_FEN}=require('../public/rules');
const {moveFacts,explainMoveRationale,analyzeMateRadar,moveAssessment,evaluateMistakeAttempt,pickSparringMove,summarizeGameReview,shouldTriggerBlunderBrake,detectWeakPhase,detectPositionMotifs,buildTrainingPlan,computeSkillProfile,createStudyEntry,validateStudyEntry,addStudyEntry}=require('../public/study');

test('move explanations identify a real capture and a legal recapture without claiming a free gain',()=>{
  const facts=moveFacts(START_FEN,'b2b9').join('');
  assert.match(facts,/吃掉黑方的馬/);assert.match(facts,/直接吃到刚走的子/);assert.match(facts,/后续交换/);
});
test('move explanations distinguish checking, escaping check, crossing the river and quiet moves',()=>{
  assert.match(moveFacts('4k4/9/9/9/4R4/9/9/9/9/4K4 w - - 0 1','e5e8').join(''),/向对方将军/);
  assert.match(moveFacts('3k5/9/9/9/9/9/9/9/4r4/4K4 w - - 0 1','e0f0').join(''),/解除了将军/);
  const g=new XiangqiRules();g.play('c3c4');g.play('h9g7');assert.match(moveFacts(g.toFEN(),'c4c5').join(''),/兵卒已过河/);
  assert.match(moveFacts(START_FEN,'h2e2').join(''),/没有直接吃子或将军/);
});
test('assessment uses the moving side and never grades incomplete searches as an error',()=>{
  const red={uci:'b0c2',piece:'N'},black={uci:'b9c7',piece:'n'};
  const before={value:20,type:'cp',done:true,bestMove:'h2e2'},after={value:-200,type:'cp',done:true};
  assert.equal(moveAssessment(red,before,after).loss,220);assert.equal(moveAssessment(red,before,{...after,done:false}).collect,false);
  assert.equal(moveAssessment(black,{...before,value:-20},{...after,value:200}).loss,220);
  assert.equal(moveAssessment(red,{...before,bestMove:red.uci},after).label,'引擎首选');
  const blundered=moveAssessment(red,before,{value:-4,type:'mate',done:true});
  assert.equal(blundered.label,'走出被杀');assert.equal(blundered.collect,true);assert.equal(blundered.reason,'blundered-mate');
  const missed=moveAssessment(red,{value:3,type:'mate',done:true,bestMove:'h2e2'},{value:120,type:'cp',done:true});
  assert.equal(missed.label,'漏看杀棋');assert.equal(missed.collect,true);assert.equal(missed.reason,'missed-mate');
  assert.equal(moveAssessment(red,{value:-3,type:'mate',done:true,bestMove:'h2e2'},{value:-2,type:'mate',done:true}).collect,false);
});
test('mistake attempt evaluator distinguishes passing retries from repeated blunders',()=>{
  const g=new XiangqiRules();const bad=g.play('b0c2');
  const entry=createStudyEntry({rootFen:START_FEN,history:[{...bad,source:'human'}],evaluations:[{value:20,type:'cp',done:true,bestMove:'h2e2'},{value:-200,type:'cp',done:true}]},0);
  assert.equal(evaluateMistakeAttempt(entry,'h2e2',null).passed,true);
  assert.equal(evaluateMistakeAttempt(entry,'b0c2',null).status,'retry');
  assert.equal(evaluateMistakeAttempt(entry,'c3c4',{value:5,type:'cp',done:true}).passed,true);
  assert.equal(evaluateMistakeAttempt(entry,'c3c4',{value:-180,type:'cp',done:true}).passed,false);
});
test('sparring move picker honors difficulty tiers without walking into instant mate',()=>{
  const lines=[
    {multipv:1,scoreType:'cp',score:120,pv:['h2e2']},
    {multipv:2,scoreType:'cp',score:90,pv:['b0c2']},
    {multipv:3,scoreType:'cp',score:10,pv:['c3c4']},
    {multipv:4,scoreType:'cp',score:-40,pv:['g0e2']},
    {multipv:5,scoreType:'mate',score:-2,pv:['a0a1']}
  ];
  assert.equal(pickSparringMove(lines,'h2e2','master',()=>0.5),'h2e2');
  const novicePick=pickSparringMove(lines,'h2e2','novice',()=>0.5);
  assert(['c3c4','g0e2'].includes(novicePick));assert.notEqual(novicePick,'a0a1');
  assert.equal(pickSparringMove(lines,'h2e2','casual',()=>0.1),'b0c2');
});
test('game review summary calculates accuracy and ranks turning points',()=>{
  const g=new XiangqiRules();
  const m1={...g.play('h2e2'),source:'human'}, m2={...g.play('h9g7'),source:'engine'}, m3={...g.play('b0c2'),source:'human'};
  const evals=[
    {value:20,type:'cp',done:true,bestMove:'h2e2'},
    {value:25,type:'cp',done:true,bestMove:'h9g7'},
    {value:30,type:'cp',done:true,bestMove:'h0g2'},
    {value:-210,type:'cp',done:true,bestMove:'a9a8'}
  ];
  const summary=summarizeGameReview([m1,m2,m3],evals);
  assert.equal(summary.analyzedCount,3);
  assert.equal(summary.stats.w.best,1);assert.equal(summary.stats.w.mistake,1);
  assert.equal(summary.turningPoints[0].ply,3);assert.equal(summary.turningPoints[0].loss,240);
});
test('blunder brake triggers only on severe human blunders or mate errors',()=>{
  const g=new XiangqiRules();const human={...g.play('b0c2'),source:'human'};const ai={...g.play('h9g7'),source:'engine'};
  assert.equal(shouldTriggerBlunderBrake(ai,{value:20,type:'cp',done:true,bestMove:'h2e2'},{value:-300,type:'cp',done:true}).trigger,false);
  assert.equal(shouldTriggerBlunderBrake(human,{value:20,type:'cp',done:true,bestMove:'h2e2'},{value:-100,type:'cp',done:true}).trigger,false);
  assert.equal(shouldTriggerBlunderBrake(human,{value:20,type:'cp',done:true,bestMove:'h2e2'},{value:-220,type:'cp',done:true}).trigger,true);
  assert.equal(shouldTriggerBlunderBrake(human,{value:20,type:'cp',done:true,bestMove:'h2e2'},{value:-3,type:'mate',done:true}).reason,'blundered-mate');
});
test('weak phase detection and training plan generate upgrade advice cleanly',()=>{
  const g=new XiangqiRules();const m1={...g.play('b0c2'),source:'human'};
  const phase=detectWeakPhase([m1],[{value:20,type:'cp',done:true,bestMove:'h2e2'},{value:-240,type:'cp',done:true}],'w');
  assert.equal(phase.weakest,'opening');
  const plan=buildTrainingPlan({
    mistakes:[],
    drillProgress:{'white-face':{solved:true}},
    endgameProgress:{'rook-vs-king':{solved:true}},
    gameRecords:[
      {id:'1',aiStrength:'novice',result:'win',accuracy:86,weakPhase:'middlegame'},
      {id:'2',aiStrength:'novice',result:'win',accuracy:84,weakPhase:'middlegame'}
    ],
    aiStrength:'novice',
    dailyActivity:{date:'2026-12-29',mistakesPracticed:0,drillsSolved:1,endgamesSolved:0,gamesPlayed:1},
    today:'2026-12-29'
  });
  assert.equal(plan.completedTasks,3);
  assert.equal(plan.strengthAdvice.type,'upgrade');
  assert.equal(plan.strengthAdvice.nextStrength,'casual');
  assert.equal(plan.summary.weakPhase,'middlegame');
});
test('position motif detector identifies key Xiangqi tactical concepts accurately',()=>{
  const hollow=detectPositionMotifs('4k4/9/9/9/9/9/9/1C7/9/3K5 w - - 0 1','b2e2');
  assert(hollow.some(m=>m.tag==='空头炮势'));
  const fork=detectPositionMotifs('3aka3/9/8r/7N1/9/9/9/9/R8/3K5 w - - 0 1','h6g8');
  assert(fork.some(m=>m.tag==='将军抽子') && fork.some(m=>m.tag==='卧槽马'));
  const river=detectPositionMotifs('3k5/9/9/9/9/9/9/1R7/9/4K4 w - - 0 1','b2b6');
  assert(river.some(m=>m.tag==='过河车压制'));
});
test('skill profile computes 6 axes and increases Elo as mastery grows',()=>{
  const rookie=computeSkillProfile({});
  const stronger=computeSkillProfile({
    courseProgress:{cannon:{completions:1},pawn:{completions:1},elephant:{completions:1},'same-cannon':{completions:1}},
    drillProgress:Object.fromEntries(Array.from({length:12},(_,i)=>[`d${i}`,{solved:true}])),
    endgameProgress:Object.fromEntries(Array.from({length:6},(_,i)=>[`e${i}`,{solved:true}])),
    gameRecords:[{result:'win',accuracy:86,aiStrength:'advanced'},{result:'win',accuracy:82,aiStrength:'advanced'}]
  });
  assert.equal(rookie.axes.length,6);
  assert(stronger.elo>rookie.elo+200);
});
test('manual bookmarks work without analysis; invalid saved histories are rejected',()=>{
  const g=new XiangqiRules();const session={rootFen:START_FEN,history:[{...g.play('h2e2'),source:'human'}],evaluations:[]};
  assert.equal(createStudyEntry(session,0),null);
  const saved=createStudyEntry(session,0,true,1234);assert.equal(validateStudyEntry(saved).name,'炮二平五');
  assert.throws(()=>validateStudyEntry({...saved,moves:['a0a9']}));
});
test('duplicate bookmarks keep practice history and the collection stays bounded',()=>{
  const g=new XiangqiRules();const saved=createStudyEntry({rootFen:START_FEN,history:[{...g.play('h2e2'),source:'human'}],evaluations:[]},0,true);
  const existing={...saved,manual:false,attempts:4};const merged=addStudyEntry([existing],saved);
  assert.equal(merged.length,1);assert.equal(merged[0].attempts,4);assert.equal(merged[0].manual,true);
  assert.equal(addStudyEntry(Array.from({length:100},(_,i)=>({...saved,id:String(i)})),saved).length,100);
});
test('explainMoveRationale explains why to play, why not to greedily capture, and concrete benefits',()=>{
  // From START_FEN, Red plays h2e2 instead of b2b9 (which captures protected Black knight and loses cannon to rook)
  const openRat=explainMoveRationale(START_FEN,'h2e2');
  assert.match(openRat.why,/中炮|中路/);
  assert.equal(openRat.hasSkippedCapture,true);
  assert.match(openRat.whyNotCapture,/马|有根|以大换小/);
  assert(openRat.benefits.length>=1);

  // When capturing a truly undefended rook
  const capRat=explainMoveRationale('3k4r/9/9/9/8R/9/9/9/9/4K4 w - - 0 1','i5i9');
  assert.equal(capRat.hasSkippedCapture,false);
  assert.match(capRat.why,/吃掉/);
  assert.match(capRat.whyNotCapture,/缺少保护|吃掉/);
});
test('analyzeMateRadar identifies sealed squares, escape gaps, kill signals and key attacker piece',()=>{
  // White-face mate position: Red king seals e9, Red pawn protects d8, rook i8d8 is mate in 1
  const radar=analyzeMateRadar('3k5/2P5R/9/p8/9/9/9/9/9/4K4 w - - 0 1','w','i8d8');
  assert.deepEqual(radar.enemyKing,[0,3]);
  assert(radar.sealedSquares.some(([r,c])=>r===0&&c===4)); // e9 sealed by flying general
  assert(radar.sealedSquares.some(([r,c])=>r===1&&c===3)); // d8 sealed by Red rook/pawn
  assert.equal(radar.escapeSquares.length,0);
  assert.equal(radar.keyPiece.piece,'R');
  assert(radar.signals.some(s=>s.includes('白脸将')));
});
