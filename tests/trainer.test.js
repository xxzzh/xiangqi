const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const rules=require('../public/rules');
const study=require('../public/study');
const lessons=require('../public/lessons'),drills=require('../public/drills'),endgames=require('../public/endgames'),critical=require('../public/critical'),tree=require('../public/tree'),xqf=require('../public/xqf'),repertoire=require('../public/repertoire'),masters=require('../public/masters'),lab=require('../public/lab');
const testHints={checked:false};
const ctx={...rules,...study,...lessons,...drills,...endgames,...critical,...tree,...xqf,...repertoire,...masters,...lab,XiangqiBoard:class extends rules.XiangqiRules{},window:{addEventListener(){}},localStorage:{setItem(){},getItem(){return null;}},document:{getElementById(id){if(id==='mistake-dialog'||id==='drill-dialog'||id==='endgame-dialog'||id==='growth-dialog'||id==='editor-dialog'||id==='master-dialog'||id==='repertoire-dialog'||id==='lab-dialog')return {close(){},open:false};if(id==='show-hints')return testHints;if(id==='book-select'||id==='mode'||id==='side'||id==='engine-status')return {value:'',textContent:''};return null;}},clearTimeout,setTimeout,clearInterval,setInterval,WebSocket:{OPEN:1}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(require.resolve('../public/trainer.js'),'utf8')+'\nglobalThis.Trainer=XiangqiTrainer;globalThis.books=TRAINING_BOOKS;',ctx);
function game(){const g=Object.create(ctx.Trainer.prototype);g.parseFEN(rules.START_FEN);Object.assign(g,{rootFen:rules.START_FEN,history:[],cursor:0,evaluations:[],mode:'book',aiStrength:'casual',handicap:'none',customHandicap:{w:[],b:[]},humanSide:'w',ms:1500,soundEnabled:false,bookGuideArrow:true,demoSpeed:1000,demoMode:null,demoPlaying:false,demoTimer:null,blunderBrakeEnabled:true,blunderStop:null,blunderBypassedKey:null,drillFilter:'all',activeEndgameId:null,endgameTipShown:false,endgameSolvedThisRun:false,endgameProgress:{},gameRecords:[],dailyActivity:null,customPositions:[],moveNotes:{},timeControl:'none',clockMs:{w:0,b:0},clockTickTimer:null,clockLastTick:null,flaggedSide:null,sessionId:'test-session',gameTree:null,treeNodeIds:[],repertoire:[],activeRepertoire:null,rushState:null,rushStats:{bestScore:0,bestStreak:0,totalRuns:0},guessState:null,masterProgress:{},guessSideChoice:'w',exploreSession:null,lastExploreReport:null,arenaState:null,arenaTimer:null,physicalCameraActive:false,vision:null,book:ctx.books[0],books:[...ctx.books],mistakes:[],practiceReturn:null,activeMistakeId:null,mistakeFeedback:null,mistakeScoredPly:null,activeDrillId:null,drillStatus:null,drillMessage:'',drillHintShown:false,drillProgress:{},preview:null,batchReview:null,requestId:0,courseId:null,courseVariationId:null,courseFinished:false,courseProgress:{},thinkingEnabled:false,thinkStop:null,thinkingAcknowledged:[],render(){},renderCoach(){},renderChart(){},renderHistory(){},renderEvaluation(){},renderAnalysis(){},requestAnalysis(){},persist(){},populateBooks(){},drawBoard(){},clearSelection(){},describeBook(){},saveMistakes(){},saveDrillProgress(){},saveEndgameProgress(){},saveGrowthData(){},saveCustomPositions(){},saveV15Data(){},scheduleServerSync(){},renderMistakeSummary(){},renderGrowthBadge(){},renderRepertoireBadge(){},renderRepertoireDialog(){},renderRushPanel(){},renderExploreUI(){},renderArenaPanel(){},renderArenaHistory(){},playSound(){},toast(text){throw new Error(text);}});return g;}
test('book follows the exact line and engine takes over after deviation',()=>{
  const g=game();assert.equal(g.bookMove(),'h2e2');g.commit('h2e2','human');assert.equal(g.bookMove(),'h9g7');g.commit('h9g7','book');g.commit('c3c4','human');assert.equal(g.bookMove(),null);assert.match(g.bookMessage(),/偏离/);
});
test('a completed book remains marked complete after engine continuation',()=>{
  const g=game();for(const move of g.book.moves)g.commit(move,'book');g.commit(g.legalMoves()[0],'engine');assert.match(g.bookMessage(),/棋谱已练完/);assert.equal(g.bookMove(),null);
});
test('undo rewinds one complete human/AI round; history review does not discard future moves',()=>{
  const g=game();g.commit('h2e2','human');g.commit('h9g7','book');g.setPosition(1);assert.equal(g.history.length,2);assert.equal(g.turn,'b');g.setPosition(2);g.undoRound();assert.equal(g.cursor,0);assert.equal(g.history.length,0);assert.equal(g.toFEN(),rules.START_FEN);
});
test('undo for a human playing black returns to their own turn',()=>{
  const g=game();g.humanSide='b';g.commit('h2e2','book');g.commit('h9g7','human');g.commit('h0g2','book');g.undoRound();assert.equal(g.cursor,1);assert.equal(g.turn,'b');
});
test('stale engine responses cannot modify the board or evaluation',()=>{
  const g=game();g.requestId=9;g.currentEval=null;g.onAnalysis({id:8,fen:g.toFEN(),done:true,data:{bestmove:'h2e2'}});assert.equal(g.history.length,0);assert.equal(g.currentEval,null);
});
test('threefold repetition pauses practice without assigning a false loss',()=>{
  const g=game();for(const move of 'b0c2 b9c7 c2b0 c7b9 b0c2 b9c7 c2b0 c7b9'.split(' '))g.commit(move,'human');assert.match(g.outcome(),/重复局面/);assert.doesNotMatch(g.outcome(),/获胜/);
});
test('mistake practice preserves the original game, review cursor and return state',()=>{
  const g=game();for(const m of ['h2e2','h9g7','h0g2','i9h9'])g.commit(m,'human');
  const entry=study.createStudyEntry(g,2,true);g.mistakes=[entry];g.review(1);
  const original=g.toFEN();g.practiceMistake(entry.id);
  assert.equal(g.cursor,2);assert.equal(g.history.length,2);assert.equal(g.turn,'w');assert.equal(g.paused,false);assert(g.practiceReturn);
  g.commit(g.legalMoves()[0],'human');assert.equal(g.mistakes[0].attempts,1);
  g.returnToSession();assert.equal(g.cursor,1);assert.equal(g.history.length,4);assert.equal(g.toFEN(),original);assert.equal(g.paused,true);assert.equal(g.practiceReturn,null);assert.equal(g.activeMistakeId,null);
});
test('only sufficiently evaluated human errors are automatically collected, without duplicates',()=>{
  const g=game();g.commit('b0c2','human');
  g.evaluations=[{value:20,type:'cp',done:true,bestMove:'h2e2'},{value:-200,type:'cp',done:true}];
  g.captureMistakes();g.captureMistakes();assert.equal(g.mistakes.length,1);
  const engine=game();engine.commit('b0c2','engine');engine.evaluations=g.evaluations;engine.captureMistakes();assert.equal(engine.mistakes.length,0);
});
test('a course checkpoint locks moves until acknowledgement and does not repeat at the same position',()=>{
  const g=game();for(const m of g.book.moves.slice(0,4))g.commit(m,'book');g.courseId='cannon';g.thinkingEnabled=true;g.paused=false;
  assert.equal(g.considerCritical(),true);assert(g.thinkStop);assert.equal(testHints.checked,false);
  const before=g.toFEN();g.toast=()=>{};g.commit('i0h0','human');assert.equal(g.toFEN(),before);assert.equal(g.history.length,4);
  g.releaseThinking();assert.equal(g.thinkStop,null);assert.equal(g.considerCritical(),false);g.commit('i0h0','human');assert.equal(g.history.length,5);
});
test('thinking preferences and an active checkpoint survive session serialization',()=>{
  const g=game();for(const m of g.book.moves.slice(0,4))g.commit(m,'book');g.courseId='cannon';g.thinkingEnabled=true;g.paused=false;g.considerCritical();
  const restored=game();restored.applySession(JSON.parse(JSON.stringify(g.sessionData())));assert.equal(restored.courseId,'cannon');assert.equal(restored.thinkStop.key,g.thinkStop.key);assert.equal(restored.thinkingEnabled,true);
  restored.applySession({...g.sessionData(),thinkingEnabled:false});assert.equal(restored.thinkStop,null);
});
test('course completion pauses on the final position and counts each run once',()=>{
  const g=game();for(const m of g.book.moves)g.commit(m,'book');g.courseId='cannon';g.syncCourseCompletion();g.syncCourseCompletion();assert.equal(g.paused,true);assert.equal(g.courseProgress.cannon.completions,1);assert.equal(g.courseFinished,true);
});

test('mistake practice returns to the guided course with its active thinking stop',()=>{
  const g=game();for(const move of g.book.moves.slice(0,4))g.commit(move,'book');g.courseId='cannon';g.thinkingEnabled=true;g.paused=false;g.considerCritical();
  const key=g.thinkStop.key,entry=study.createStudyEntry(g,2,true);g.mistakes=[entry];g.practiceMistake(entry.id);
  assert.equal(g.courseId,null);assert.equal(g.thinkStop,null);g.returnToSession();
  assert.equal(g.courseId,'cannon');assert.equal(g.thinkStop.key,key);g.releaseThinking();assert.equal(g.paused,false);assert.equal(g.cursor,4);
});
test('mistake practice awards mastery after two passing retries and preserves preferences',()=>{
  const g=game();g.aiStrength='novice';g.handicap='knight';
  const entry=study.createStudyEntry({rootFen:rules.START_FEN,history:[{...new rules.XiangqiRules().play('b0c2'),source:'human'}],evaluations:[{value:20,type:'cp',done:true,bestMove:'h2e2'},{value:-200,type:'cp',done:true}]},0);
  g.mistakes=[entry];
  g.practiceMistake(entry.id);g.commit('h2e2','human');
  assert.equal(entry.streak,1);assert.equal(entry.mastered,false);assert.equal(g.mistakeFeedback.passed,true);
  g.practiceMistake(entry.id);g.commit('h2e2','human');
  assert.equal(entry.streak,2);assert.equal(entry.mastered,true);
  const restored=game();restored.applySession(JSON.parse(JSON.stringify(g.sessionData())));
  assert.equal(restored.aiStrength,'novice');assert.equal(restored.handicap,'knight');
});
test('tactical drill mode solves cleanly and restores original session',()=>{
  const g=game();g.commit('h2e2','human');const beforeFen=g.toFEN();
  g.startDrill('white-face');
  assert.equal(g.activeDrillId,'white-face');assert.equal(g.history.length,0);
  g.handleDrillMove('i8d8');
  assert.equal(g.drillStatus,'solved');assert.equal(g.drillProgress['white-face'].solved,true);
  g.returnToSession();
  assert.equal(g.activeDrillId,null);assert.equal(g.toFEN(),beforeFen);assert.equal(g.history.length,1);
});
test('variation preview steps without mutating game history',()=>{
  const g=game();g.commit('h2e2','human');
  g.startPreview(g.toFEN(),['h9g7','h0g2','i9h9'],'推荐变化');
  assert.equal(g.preview.step,1);g.stepPreview(1);assert.equal(g.preview.step,2);
  g.stepPreview(-5);assert.equal(g.preview.step,0);g.exitPreview();
  assert.equal(g.preview,null);assert.equal(g.history.length,1);
});
test('book auto-demo preloads mainline, steps both sides automatically and switches cleanly to practice',()=>{
  const g=game();g.toast=()=>{};
  g.startBookDemo(false);
  assert.equal(g.demoMode,'book');assert.equal(g.demoPlaying,true);assert.equal(g.cursor,0);assert.equal(g.history.length,12);
  g.advanceDemo();assert.equal(g.cursor,1);assert.equal(g.turn,'b');
  g.advanceDemo();assert.equal(g.cursor,2);assert.equal(g.turn,'w');
  g.toggleDemoPlay();assert.equal(g.demoPlaying,false);
  g.restartDemo();assert.equal(g.cursor,0);assert.equal(g.demoPlaying,true);
  for(let i=0;i<12;i++)g.advanceDemo();
  assert.equal(g.cursor,12);assert.equal(g.demoPlaying,false);assert.equal(g.courseProgress.cannon,undefined);
  g.switchDemoToPractice();
  assert.equal(g.demoMode,null);assert.equal(g.cursor,0);assert.equal(g.history.length,0);assert.equal(g.courseId,'cannon');
  g.stopDemo(false);
});
test('history auto-replay steps through recorded game and preserves speed preferences',()=>{
  const g=game();g.demoSpeed=2000;g.bookGuideArrow=false;
  g.commit('h2e2','human');g.commit('h9g7','book');
  g.toggleHistoryReplay();
  assert.equal(g.demoMode,'replay');assert.equal(g.demoPlaying,true);assert.equal(g.cursor,0);
  g.advanceDemo();assert.equal(g.cursor,1);
  g.advanceDemo();assert.equal(g.cursor,2);assert.equal(g.demoPlaying,false);
  const restored=game();restored.applySession(JSON.parse(JSON.stringify(g.sessionData())));
  assert.equal(restored.demoSpeed,2000);assert.equal(restored.bookGuideArrow,false);
  g.stopDemo(false);
});
test('variation demo, hands-on variation practice, and automatic variation detection work seamlessly',()=>{
  const g=game();g.toast=()=>{};g.courseId='cannon';
  g.demoVariation('cannon-black-horiz-rook');
  assert.equal(g.demoMode,'book');assert.equal(g.courseVariationId,'cannon-black-horiz-rook');assert.equal(g.cursor,3);
  g.advanceDemo();assert.equal(g.cursor,4);assert.equal(g.history[3].uci,'i9i8');
  g.stopDemo(false);

  // Playing Red against Black's ply-3 variation should auto-play ply 3 so Red immediately practices ply 4 response.
  g.humanSide='w';
  g.practiceVariation('cannon-black-horiz-rook');
  assert.equal(g.demoMode,null);assert.equal(g.cursor,4);assert.equal(g.turn,'w');assert.equal(g.bookMove(),'i0h0');

  // Auto-recognition when player diverges on ply 4 from i0h0 to a0a1 (cannon-red-left-rook).
  const g2=game();g2.toast=()=>{};g2.courseId='cannon';
  for(const m of g2.book.moves.slice(0,4))g2.commit(m,'book');
  g2.commit('a0a1','human');
  assert.equal(g2.courseVariationId,'cannon-red-left-rook');assert.equal(g2.bookMove(),'b9c7');
});
test('blunder brake pauses AI reply on human blunder and allows continuing or undoing',()=>{
  const g=game();g.mode='engine';g.blunderBrakeEnabled=true;
  g.evaluations=[{value:20,type:'cp',done:true,bestMove:'h2e2'}];
  g.commit('b0c2','human');
  const reqId=g.requestId;
  g.onAnalysis({id:reqId,fen:g.toFEN(),done:true,data:{bestmove:'h9g7',lines:[{multipv:1,scoreType:'cp',score:240,depth:12,pv:['h9g7']}]}});
  assert(g.blunderStop);assert.equal(g.blunderStop.index,0);
  g.continuePastBlunder();
  assert.equal(g.blunderStop,null);assert(g.blunderBypassedKey);
  clearTimeout(g.replyTimer);
});
test('practical endgame mode tracks completion and restores original game cleanly',()=>{
  const g=game();g.toast=()=>{};g.commit('h2e2','human');const savedFen=g.toFEN();
  g.startEndgame('rook-vs-king');
  assert.equal(g.activeEndgameId,'rook-vs-king');assert.equal(g.endgameProgress['rook-vs-king'].attempts,1);
  g.syncEndgameCompletion('红方获胜 · 黑方无合法着法');
  assert.equal(g.endgameProgress['rook-vs-king'].solved,true);
  g.returnToSession();
  assert.equal(g.activeEndgameId,null);assert.equal(g.toFEN(),savedFen);
});
test('custom position library, chess clock increment/flagging, and move notes work cleanly',()=>{
  const g=game();g.toast=()=>{};
  const customFen='4k4/9/9/9/9/9/9/1R7/9/3K5 w - - 0 1';
  const saved=g.addCustomPosition({title:'我的单车残局',fen:customFen,note:'借帅力'});
  assert(saved);assert.equal(g.customPositions.length,1);
  g.startCustomPosition(customFen,'engine','我的单车残局');
  assert.equal(g.rootFen,customFen);assert.equal(g.mode,'engine');

  g.timeControl='300+3';g.resetClock();
  assert.equal(g.clockMs.w,300000);
  g.commit('b2b9','human');
  assert.equal(g.clockMs.w,303000);
  g.moveNotes[1]='底线先手将军';
  const restored=game();restored.applySession(JSON.parse(JSON.stringify(g.sessionData())));
  assert.equal(restored.timeControl,'300+3');assert.equal(restored.moveNotes[1],'底线先手将军');
  g.flaggedSide='w';
  assert.match(g.outcome(),/超时判负/);
  g.removeCustomPosition(saved.id);
  assert.equal(g.customPositions.length,0);
});
test('v1.5.0 multi-branch tree import, Guess-the-Master, SM-2 repertoire, and Puzzle Rush work cleanly',()=>{
  const g=game();g.toast=()=>{};
  // 1. Multi-branch tree import & branch switching
  const imported=xqf.parsePGNTree('1. 炮二平五 {开局} 马8进7 (1... 炮8平5 {顺炮变着} 2. 马二进三) 2. 马二进三 *');
  g.loadImportedTree(imported);
  assert.equal(g.gameTree.countBranches(),1);assert.equal(g.history.length,3);assert.equal(g.moveNotes[1],'开局');
  const altNode=g.gameTree.getNextOptions(g.treeNodeIds[1])[1];
  g.switchTreeBranch(altNode.id);
  assert.equal(g.history[1].uci,'h7e7');assert.equal(g.moveNotes[2],'顺炮变着');
  g.stopDemo(false);

  // 2. Guess-the-Master scoring & completion
  g.startGuessMaster('master-cannon-river','w');
  assert.equal(g.guessState.id,'master-cannon-river');
  g.handleGuessMove('h2e2');
  assert.equal(g.guessState.hits,1);assert.equal(g.guessAverageScore(),100);
  g.finishGuessMaster();
  assert.equal(g.masterProgress['master-cannon-river'].bestScore,100);
  clearTimeout(g.replyTimer);

  // 3. Personal Repertoire SM-2 drill & scheduling
  const card=repertoire.createRepertoireCard({title:'测试武器',side:'w',moves:['h2e2','h9g7','h0g2']});
  g.repertoire=[card];
  g.startRepertoireDrill(card.id);
  g.handleRepertoireMove('b0c2'); // wrong move increments slips
  assert.equal(g.activeRepertoire.slips,1);
  g.handleRepertoireMove('h2e2'); // right move advances
  assert.equal(g.activeRepertoire.ply,1);
  g.finishRepertoireDrill();
  assert.equal(g.repertoire[0].reps,1);assert.equal(g.repertoire[0].intervalDays,1);
  clearTimeout(g.replyTimer);

  // 4. 3-Minute Puzzle Rush scoring, lives, and high-score tracking
  g.startRush();
  assert(g.rushState);assert.equal(g.rushState.lives,3);
  g.rushState.queue=['white-face','horse-cannon'];
  g.rushState.index=0;
  g.loadRushPuzzle();
  g.handleRushMove('i8d8'); // solves white-face
  assert.equal(g.rushState.score,1);assert.equal(g.rushState.streak,1);
  g.finishRush('测试结束');
  assert.equal(g.rushStats.bestScore,1);assert.equal(g.rushStats.totalRuns,1);
  clearTimeout(g.replyTimer);
});
test('v1.6.0 exhaustive tree exploration and local AI arena work cleanly',()=>{
  const g=game();g.toast=()=>{};
  const sent=[];
  g.engineReady=true;
  g.ws={readyState:1,send(raw){sent.push(JSON.parse(raw));}};
  g.startExploreTree({width:2,depth:1,maxDropCp:0,ms:300});
  const req=sent.find(m=>m.type==='analyze');
  assert(g.exploreSession);assert(req);
  g.onAnalysis({id:req.id,fen:req.fen,done:true,data:{bestmove:'h2e2',lines:[
    {multipv:1,scoreType:'cp',score:40,depth:10,pv:['h2e2']},
    {multipv:2,scoreType:'cp',score:20,depth:10,pv:['c3c4']}
  ]}});
  assert(g.lastExploreReport);
  assert.equal(g.lastExploreReport.stats.totalNodes,2);
  assert.equal(g.lastExploreReport.stats.totalBranches,1);
  g.loadExploreIntoReader();
  assert.equal(g.gameTree.countBranches(),1);
  g.stopDemo(false);

  // AI vs AI Arena & human takeover
  g.startArena({redStrength:'advanced',blackStrength:'casual',totalGames:2,paceMs:300,fromCurrent:false});
  assert(g.arenaState);assert.equal(g.arenaState.totalGames,2);
  g.onArenaGameFinished('红方获胜 · 黑方无合法着法');
  assert.equal(g.arenaState.games.length,1);assert.equal(g.arenaState.games[0].result,'red');
  g.takeoverFromArena();
  assert.equal(g.arenaState,null);assert.equal(g.mode,'engine');
  clearTimeout(g.arenaTimer);

  // Flexible single-side & both-sides custom handicap opening
  g.mode='engine';g.handicap='custom';g.customHandicap={w:['r_left'],b:['n_left','c_right']};
  g.startNew(false,false,true);
  assert.equal(g.board[9][0],null);assert.equal(g.board[0][1],null);assert.equal(g.board[2][7],null);
  const restored=game();restored.applySession(JSON.parse(JSON.stringify(g.sessionData())));
  assert.equal(restored.handicap,'custom');
  assert.equal(JSON.stringify(restored.customHandicap),JSON.stringify({w:['r_left'],b:['n_left','c_right']}));

  // Mate Radar auto-activates in live games when Pikafish reports forced mate for mover
  g.startCustomPosition('3k5/2P5R/9/p8/9/9/9/9/9/4K4 w - - 0 1','engine','白脸将测试');
  g.currentEval={value:1,type:'mate',done:true,bestMove:'i8d8',pv:['i8d8']};
  const radarCtx=g.currentMateRadarContext();
  assert(radarCtx);
  assert.equal(radarCtx.mode,'live');
  assert.equal(radarCtx.hintMove,'i8d8');
  assert.match(radarCtx.title,/1 步绝杀/);
});
