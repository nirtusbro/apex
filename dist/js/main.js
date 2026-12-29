import {generate,METRES,dayKey,LAUNCH,fmt,gapText,bestOf,roundNumber,reserve,SESSION,usedOf,leftOf,clockText,shareText,medalFor,MEDALS,angle} from './course.js';
import {Run,tick,CHARGE,TOP_SPEED} from './physics.js';
import {search,medalsFrom} from './bot.js';
import {mapPack} from './maps.js';
import {Tape,snap,RULES} from './replay.js';
import {online,board,records,submit,rename,nameOf,newKey} from './online.js';
import {settingById} from './settings.js';
import {world} from './world.js';
import {GameAudio} from './Audio.js';
import {Sfx} from './sfx.js';

const $=selector=>document.querySelector(selector);
if(!document.fonts?.check('bold 14px Impact') || /Android|Linux|iPhone|iPad/.test(navigator.userAgent||'')){
  document.body.style.setProperty('--font','"Arial Black", Arial, sans-serif');
  for(const selector of ['#name','#prompt','#speed'])$(selector).style.fontWeight='1000';
}
// ?room=kitchen shows today's track in another place.
const day=dayKey(),daily=generate(day,settingById(new URLSearchParams(location.search).get('room')));
const {marker:apex,name:placeName}=daily.setting;
// Ranked laps use today's course. The map pack never changes. Each track keeps its own ghost and medal times.
// `board` is the track's leaderboard on the server. The daily track has two, each with a `tab` and a `heading` of its own.
const maps=mapPack(),tracks={race:{id:'race',course:daily,ghostKey:'apex.v3.ghost',pace:null,board:'daily',tab:'Five minutes',heading:'Best in five minutes'}};
// Once the five minutes are used, the daily track opens for free play: the same track and medal times, as many laps as you like.
// Those laps chase the best lap of the day, `ranked` or not, and count on a board of their own.
tracks.free={id:'free',course:daily,ghostKey:'apex.v3.free',ranked:tracks.race,paced:true,board:'free',tab:'All laps',heading:'Fastest laps today',get pace(){return tracks.race.pace}};
// The attic used to be the practice track, and keeps that name in storage so nobody loses their best lap.
// Medal times for the maps are known in advance. The ghosts that go with them are worked out in the background.
// `menu` is where a track that is not today's is picked from, and `back` what the button that goes there says.
for(const course of maps)tracks[course.id]={id:course.id,course,board:course.id,ghostKey:course.id==='attic'?'apex.v3.practice':'apex.v3.map.'+course.id,pace:medalsFrom({time:course.pace,frames:[],splits:[]}),menu:toMaps,back:'All maps'};
let track,course,point;
// Same order as the cars in toys.js.
const garage=[['Comet','#f0301f'],['Beetle','#ffc21a'],['Vintage racer','#1f9d57'],['Hot rod','#8a4df0']];
// mode: 'race' for a ranked lap on the daily track, 'free' for free play there, otherwise the id of a map or of a past day's track
// state: home, grid, starting, lights, driving, finished, paused
// tape: what the driver does on each tick of this run, so that a lap can be checked by the leaderboard server
let run,tape,state='home',mode='race',paint=0,game,prev=0,clock=0;
let rivals=[],pressedAt=null,touch=false,finishHold=0;
const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const dateOf=d=>new Date(d*86400000).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
$('#round').textContent='Daily #'+roundNumber(day);
$('#date').textContent=dateOf(day);
$('#name').textContent=daily.name;
$('#details').innerHTML=placeName+'<i></i>'+(daily.length*METRES).toFixed(1)+' m<i></i>'+daily.turns+' turns';
const pips=$('#pips');
// Switch to another track: course map, markers and scene.
function enter(kind){
  if(track!==tracks[kind]){track=tracks[kind];course=track.course;drawMap();pips.innerHTML='<i></i>'.repeat(course.corners.length)}
  game?.show(course);run=shown=new Run(course);tape=new Tape();last=null;
}
// Physics advances in whole ticks but frames land between them. Drawing the latest tick makes the car
// judder against the camera, which looks like blur at speed, so draw it part way from the tick before.
const SMOOTH=['x','y','z','vx','vz','d','time'];
let last=null,shown;
function between(){
  if(!last)return run;
  const u=Math.min(1,accum/tick),view=Object.create(run);
  for(const k of SMOOTH)view[k]=last[k]+(run[k]-last[k])*u;
  view.h=last.h+angle(run.h-last.h)*u;
  return view;
}
// A course as seen from above, fitted into 240 by 156.
function outline({path,bridges,at}){
  const xs=path.map(p=>p.x), zs=path.map(p=>p.z);
  const x0=Math.min(...xs),z0=Math.min(...zs),w=Math.max(...xs)-x0,h=Math.max(...zs)-z0,scale=Math.min(207/w,128/h);
  const point=({x,z})=>[120-(x-x0-w/2)*scale,78-(z-z0-h/2)*scale];
  const line=list=>'M'+list.map(p=>point(p).map(x=>x.toFixed(1)).join(',')).join(' L');
  const stroke=(d,color,width)=>'<path d="'+d+'" stroke="'+color+'" stroke-width="'+width+'"/>';
  const loop=line(path.filter((_,i)=>!(i%3)))+' Z';
  // Redraw the stretch that goes over a bridge, so it is clear which road is on top.
  const over=bridges.map(b=>line([at(b.d-8),at(b.d+8)])).map(d=>'<g stroke-linecap="butt">'+stroke(d,'#14243c',10)+stroke(d,'white',5)+'</g>').join('');
  return {point,svg:stroke(loop,'#14243c88',10)+stroke(loop,'white',5)+over};
}
function drawMap(){
  const drawn=outline(course),[sx,sy]=drawn.point(course.path[0]);point=drawn.point;
  $('#map').innerHTML=drawn.svg+course.corners.map(c=>{const [x,y]=point(c);return '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="2.6" fill="#ff8a26"/>'}).join('')+'<circle cx="'+sx+'" cy="'+sy+'" r="6.4" fill="#ff452b" stroke="white" stroke-width="2.8"/><circle id="pin" r="6" fill="#ffda39" stroke="#14243c" visibility="hidden"/>';
}
enter('race');
function fit(){
  const title=$('#name'); title.style.transform='';
  // A long title can stretch innerWidth on phones, so measure the page itself.
  const width=document.documentElement?.clientWidth||innerWidth,portrait=width<900&&width<innerHeight;
  const ratio=Math.min(1,(portrait?.84:.425)*width/title.scrollWidth);
  title.style.transform='skew(-10deg) scaleX('+ratio+')';
}
addEventListener('resize',fit);fit();
function countdown(){
  const t=Math.max(0,Math.ceil((day+1)*86400-Date.now()/1000));
  $('#reset b').textContent=new Date(t*1000).toISOString().slice(11,19);
  if(!t&&state==='home'&&!$('#dialog').open)location.reload();
}
setInterval(countdown,1000);countdown();
function choose(index){
  paint=index;
  [...$('#paint').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
}
garage.forEach(([name,c],i)=>{
  const b=document.createElement('button');b.style.setProperty('--paint',c);
  b.title=name;b.setAttribute('aria-label',name);
  b.onclick=()=>choose(i);$('#paint').append(b);
});
choose(0);
const modal=$('#dialog'),content=$('#content'),keys=new Set();
const storageKey='apex.v3.'+day,mutedKey='apex.muted',fovKey='apex.fov',mapKey='apex.map';
const memory={};
let persistent=true;
try{localStorage.setItem("apex.storageCheck","1");localStorage.removeItem("apex.storageCheck")}catch{persistent=false}
function load(key,fallback){
  if(!persistent&&key in memory)return memory[key];
  try{return JSON.parse(localStorage.getItem(key))??memory[key]??fallback}
  catch{return memory[key]??fallback}
}
function save(key,value){
  memory[key]=value;
  try{localStorage.setItem(key,JSON.stringify(value));return true}
  catch{persistent=false;return false}
}
let runs=load(storageKey,[]),activeId,muted=load(mutedKey,false),sound,sfx,accum=0;
// Vertical field of view of the racing camera, in degrees. The title screen keeps its own.
const FOV={min:30,max:60,usual:38};
const within=(value,{min,max,usual})=>Number.isFinite(value)?Math.min(max,Math.max(min,value)):usual;
let fov=within(load(fovKey,FOV.usual),FOV),preview=false;
const fovText=()=>fov+'°'+(fov===FOV.usual?' (default)':'');
const fovSlider=()=>'<label class="slider"><span>Field of view<output id="fovValue">'+fovText()+'</output></span><input type="range" id="fov" min="'+FOV.min+'" max="'+FOV.max+'" value="'+fov+'"><small>Wider shows more of the track. Narrower is closer to the car.</small></label>';
function bindFov(){
  const slider=$('#fov');
  slider.oninput=()=>{fov=Number(slider.value);$('#fovValue').textContent=fovText()};
  slider.onchange=()=>save(fovKey,fov);
}
// Android can hold the page in landscape, but only in full screen and only from a tap. iPhones cannot, so they are left alone.
let wide=false;
function goLandscape(){
  const root=document.documentElement,turn=window.screen?.orientation;
  if(!matchMedia('(pointer: coarse)').matches||!root?.requestFullscreen||!turn?.lock)return;
  (document.fullscreenElement?Promise.resolve():root.requestFullscreen({navigationUI:'hide'}).then(()=>{wide=true})).then(()=>turn.lock('landscape')).catch(()=>{});
}
function leaveLandscape(){if(wide&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});wide=false}
// The map's size, as a multiple of its usual width on this screen.
const MAP={min:.6,max:3,usual:1};
let mapScale;
function sizeMap(scale){mapScale=within(scale,MAP);$('#route').style.setProperty('--map',mapScale)}
sizeMap(load(mapKey,MAP.usual));
// The stylesheet has the last word on width, so ask it what a scale comes to and never store more than fits.
function mapWidth(scale){sizeMap(scale);return $('#map').getBoundingClientRect().width}
function fitMap(scale){const usual=mapWidth(1),width=mapWidth(scale);sizeMap(Math.min(mapScale,width/usual))}
const grip=$('#resize');
let drag=null;
grip.onmousedown=e=>e.preventDefault();   // no focus, or Space would press it while driving
grip.onpointerdown=e=>{
  if(e.button)return;
  const scale=mapScale,usual=mapWidth(1);
  drag={x:e.clientX,y:e.clientY,usual,width:mapWidth(scale)};
  grip.setPointerCapture(e.pointerId);document.body.classList.add('sizing');
};
grip.onpointermove=e=>{
  if(!drag)return;
  // The bottom right corner stays put. The map is 240 by 156.
  const grow=(drag.x-e.clientX+(drag.y-e.clientY)*240/156)/2;
  fitMap((drag.width+grow)/drag.usual);
};
grip.onlostpointercapture=()=>{if(!drag)return;drag=null;document.body.classList.remove('sizing');save(mapKey,mapScale)};
grip.ondblclick=()=>{sizeMap(MAP.usual);save(mapKey,mapScale)};
grip.onkeydown=e=>{
  const way={ArrowUp:1,ArrowLeft:1,ArrowDown:-1,ArrowRight:-1}[e.code];
  if(!way||state!=='home')return;
  e.preventDefault();fitMap(mapScale+way*.1);save(mapKey,mapScale);
};
let onClose=()=>{};
function show(html,close=()=>{},look=''){
  keys.clear();modal.className=look;content.innerHTML=html;onClose=close;
  if(!modal.open)modal.showModal();
  content.querySelector?.('.primary')?.focus({preventScroll:true});
}
function hide(){modal.close();const action=onClose;onClose=()=>{};action();if(state==='home')leaveLandscape()}
modal.oncancel=e=>{e.preventDefault();hide()};
$('#dismiss').onclick=hide;
const targetParams=new URLSearchParams(location.hash.slice(1));
const rival=Number(targetParams.get('beat')),linked=Number(targetParams.get('day')),sameDay=linked===day;
if(Number.isSafeInteger(rival)&&rival>0&&rival<86400000){
  $('#target').hidden=false;
  $('#target').textContent=sameDay?'Time to beat  '+fmt(rival):linked>=LAUNCH&&linked<day?'That challenge has ended. Its track is in the archive.':'That challenge has ended. Try today’s track.';
}
function homeUI(){
  runs=load(storageKey,[]);
  const left=leftOf(runs),b=bestOf(runs);
  // A pip for each minute of the clock, emptying from the right.
  $('#attempts').innerHTML=[0,1,2,3,4].map(i=>'<i style="--left:'+Math.round(Math.min(1,Math.max(0,left/60-i))*100)+'%"></i>').join('')+'<span>'+(left?clockText(left)+' left':'Time used')+'</span>';
  $('#start span').textContent=left?(left<SESSION?'Continue':'Start race'):'Free play';
  $('#record').hidden=!runs.length;$('#today').hidden=!online;
  $('#record').textContent=(b==null?'View results':'Best '+fmt(b))+'  ·  Share';
  $('#start').disabled=$('#pack').disabled=$('#past').disabled=!game;
  $('#past').hidden=day<=LAUNCH;
  medalUI();claimUI();
  if(!persistent){$('#target').hidden=false;$('#target').textContent='Storage unavailable. Runs last only in this tab.'}
}
// Your fastest lap on a track: today's ranked laps, or every lap so far on a map or on a past day's track.
function readGhost(from=track){
  const data=load(from.ghostKey,null),own=data?.day===from.course.day&&Array.isArray(data.frames)?data:null;
  const ranked=from.ranked?readGhost(from.ranked):from.past?rankedOn(from.course.day):null;
  return ranked&&!(own?.ms<=ranked.ms)?ranked:own;
}
// The laps of a day's five minutes, and the best of them as a lap with no ghost to show.
const lapsOn=d=>{const laps=load('apex.v3.'+d,[]);return Array.isArray(laps)?laps:[]};
function rankedOn(d){
  const laps=lapsOn(d),ms=bestOf(laps);
  return ms==null?null:{day:d,ms,cones:laps.find(r=>r.ms===ms).cones,frames:[],splits:[]};
}
// Fastest laps on the tracks of past days. Only the last few to be driven keep their ghost: the rest keep the time.
const pastKey=d=>'apex.v3.past.'+d,shelfKey='apex.v3.past',GHOSTS=8;
function shelve(lap){
  if(load(pastKey(lap.day),null)?.ms<=lap.ms)return;
  save(pastKey(lap.day),lap);
  const before=load(shelfKey,[]),kept=[lap.day,...(Array.isArray(before)?before:[]).filter(d=>d!==lap.day)];
  for(const d of kept.splice(GHOSTS)){const old=load(pastKey(d),null);if(old)save(pastKey(d),{...old,frames:[],splits:[]})}
  save(shelfKey,kept);
}
// The best laps of a day that is over, ranked and in free play, go on to its track in the archive.
for(const key of ['apex.v3.ghost','apex.v3.free']){
  const lap=load(key,null);
  if(!(lap?.day<day))continue;
  if(lap.day>=LAUNCH&&Number.isFinite(lap.ms)&&Array.isArray(lap.frames))shelve(lap);
  save(key,null);
}
function medalUI(){
  const {pace}=tracks.race;
  const won=pace?medalFor(bestOf(runs),pace.map(m=>m.ms)):-1;
  $('#medals').innerHTML=pace?[...pace].reverse().map((m,i)=>'<span class="'+(won>=0&&3-i>=won?'won':'')+'" style="--medal:'+m.color+'"><i></i>'+(won>=0&&3-i>=won||m.id!=='apex'?fmt(m.ms).slice(0,-2):'?')+'</span>').join(''):'<span>Setting medal times…</span>';
}
// The next medal you have not reached yet.
function nextMedal(ms,pace=track.pace){
  if(!pace)return null;
  const have=medalFor(ms,pace.map(m=>m.ms));
  return have<0?pace[3]:have>0?pace[have-1]:null;
}
function volume(){
  const on=!muted&&['driving','lights','finished'].includes(state);
  sound?.listener.setMasterVolume(on?.65:0);
  $('#audio use').setAttribute('href',muted?'#mute':'#sound');
  $('#audio').setAttribute('aria-label',muted?'Enable sound':'Mute sound');
}
function initSound(){
  if(!sound&&(window.AudioContext||window.webkitAudioContext)){
    try{
      sound=new GameAudio();sound.init(game.cam,game.cars[paint].container);sfx=new Sfx(sound.listener);
      sound.listener.context.resume();volume();
    }catch{sound=sfx=null}
  }
  if(sound){
    const player=game.cars[paint].container;
    if(sound.target!==player){
      for(const child of [...sound.target.children])if(child.isAudio||child.type==='Audio'||child.type==='PositionalAudio')player.add(child);
      sound.target=player;
    }
    sound.listener.context.resume();
  }
}
$('#audio').onclick=()=>{muted=!muted;save(mutedKey,muted);if(!muted&&game&&state!=='home')initSound();volume()};
volume();
// The menus between two maps keep the phone in landscape, so it does not turn twice.
function toHome(menu=false){
  keep();state='home';keys.clear();enter('race');game?.reset();
  document.body.classList.remove('driving');$('#race').hidden=true;if(!menu)leaveLandscape();
  homeUI();volume();countdown();
}
function setPip(i,name){if(pips.children[i])pips.children[i].className=name}
function setHud(){
  $('#time').textContent=fmt(Math.round(run.time*1000));
  if(mode==='race'&&state!=='home')$('#trial').textContent=clockLeft()>0?clockText(clockLeft())+' left':'Final lap';
  $('#speed b').textContent=Math.round(run.speed*10);
  $('#progress i').style.width=Math.max(0,run.d/course.length*100)+'%';
  const [x,y]=point(run);
  const pin=$('#pin');pin.setAttribute('cx',x);pin.setAttribute('cy',y);
  pin.setAttribute('visibility',state==='home'?'hidden':'visible');
}
function float(text,color){
  if(!game?.project)return;
  const [x,y]=game.project(run.x,run.y+1.5,run.z),b=document.createElement('b');
  b.textContent=text;b.style.color=color;b.style.left=x+'px';b.style.top=y+'px';
  b.onanimationend=()=>b.remove();$('#floats').append(b);
}
function chargeUI(){
  const el=$('#charge'),on=state==='driving'&&run.drifting;
  el.hidden=!on;if(!on||!game?.project)return;
  const [x,y]=game.project(shown.x,shown.y,shown.z);
  el.style.transform='translate('+(x-32).toFixed(1)+'px,'+(y+34).toFixed(1)+'px)';
  [...el.children].forEach((bar,i)=>{const lo=i?CHARGE[i-1]:0;bar.style.setProperty('--f',Math.max(0,Math.min(100,(run.charge-lo)/(CHARGE[i]-lo)*100))+'%')});
}
function grid(next=mode){
  keep();
  if(tracks[next].course===daily&&dayKey()!==day){location.reload();return}
  // Free play is for after the five minutes.
  if(next==='free'&&leftOf(load(storageKey,[])))next='race';
  mode=next;enter(mode);homeUI();sound?.quiet();
  if(mode==='race'&&!leftOf(runs))return results();
  state='grid';keys.clear();pressedAt=null;accum=0;game.reset();
  $('#race').hidden=false;document.body.classList.add('driving');
  $('#retryKey').hidden=false;
  $('#trial').textContent=mode==='race'?'':mode==='free'?'Free play':course.name;
  lineUp();
  $('#prompt').textContent=touch||matchMedia('(pointer: coarse)').matches?'Tap Drift to start':'Press ↑ or W';
  $('#prompt').classList.add('hint');
  $('#hint').textContent=mode==='race'?'The clock runs while you drive. Your best lap counts.':mode==='free'?'Free play. Your five minutes stand.':course.tip;
  $('#lights').hidden=true;$('#delta').className='';$('#floats').innerHTML='';
  for(let i=0;i<course.corners.length;i++)setPip(i,'');
  setHud();initSound();
}
function lineUp(){
  const own=readGhost(),goal=nextMedal(own?.ms??null);
  rivals=[own&&{...own,rate:1,color:0x6ff4ff,label:'your best'},goal&&{...goal,label:goal.label}];
  $('#best').textContent=[own&&'Best '+fmt(own.ms),goal&&goal.label+' '+fmt(goal.ms).slice(0,-2)].filter(Boolean).join('   ')||course.name;
}
function locked(callback){
  return navigator.locks?.request?navigator.locks.request(storageKey,callback):callback();
}
const LIGHTS=1.8;
function lights(){
  state='lights';clock=LIGHTS;accum=0;pressedAt=null;prev=performance.now();
  $('#prompt').classList.remove('hint');$('#prompt').textContent='';
  $('#hint').textContent=touch?'Tap Drift as the lights go green for a perfect launch':'Let go, then hit the gas as the lights go green';
  $('#lights').hidden=false;$('#lights').className='';[...$('#lights').children].forEach(l=>l.className='');
  volume();
}
function start(){
  if(state!=='grid')return;
  if(mode!=='race'){lights();return}
  state='starting';
  locked(()=>{
    if(state!=='starting')return;
    if(dayKey()!==day){location.reload();return}
    activeId=Date.now()+'-'+Math.random().toString(36).slice(2);
    const before=load(storageKey,[]),next=reserve(before,activeId);
    if(!next){activeId=null;toHome();results();return}
    runs=next;spent=usedOf(before);kept=0;flagged=null;save(storageKey,runs);
    lights();
  });
}
// Press the gas within a sixth of a second of green for a perfect launch.
function launch(offset){
  const miss=Math.abs(offset),grade=miss<=.16?2:miss<=.34?1:0;
  pressedAt='used';
  if(!grade)return;
  run.launch(grade);tape.launch(run.ticks,grade);sfx?.boost(grade);game.event({type:'boost',tier:grade===2?2:1},run);
  float(grade===2?'Perfect launch!':'Good launch',grade===2?'#ff9d2e':'#4cc3ff');
}
function gasPressed(){
  if(state==='lights')pressedAt=clock;
  else if(state==='driving'&&pressedAt!=='used'&&run.time<.34)launch(run.time);
}
function finish(){
  state='finished';last=null;keys.clear();finishHold=1.1;
  const ms=Math.round(run.time*1000),cones=run.cones.join(''),own=readGhost(),{pace}=track;
  const better=!own||ms<own.ms,medal=pace?medalFor(ms,pace.map(m=>m.ms)):-1;
  game.event({type:'finish'},run);sfx?.medal(better||medal>=0&&medal<3);
  $('#prompt').textContent=fmt(ms);$('#prompt').classList.add('hint');$('#hint').textContent='';
  if(better&&run.frames.length<4000){const lap={day:course.day,ms,cones,frames:run.frames,splits:run.splits};if(track.past)shelve(lap);else save(track.ghostKey,lap)}
  const done=()=>{sound?.quiet();volume();results(ms,own?.ms??null,cones)};
  // Keep the tape of a lap that would move the player up a board. The boards of a past day are closed.
  if(online&&track.board&&![track,track.ranked].some(t=>t&&taped(t)?.ms<=ms))save(tapeKey(track),{day:course.day,rules:RULES,ms,log:tape.log});
  keep({ms,cones});pending=done;
}
// The clock of the day's five minutes. It runs while a ranked lap is driven: `spent` is what the laps before this one used.
let spent=0,kept=0,flagged=null;
const clockLeft=()=>SESSION-(activeId?spent+run.time:usedOf(load(storageKey,[])));
// Writes down how much of the clock the ranked lap in progress has used. With `more`, or when the lap is over, that is the last word on it.
// It is written every second of driving, so closing the tab costs the time already driven and no more.
function keep(more,over=true){
  if(!activeId)return;
  runs=load(storageKey,[]);
  let item=runs.find(r=>r.id===activeId);
  if(!item)runs.push(item={id:activeId,ms:null});
  Object.assign(item,{t:Math.round(run.time*1000)/1000},more);
  save(storageKey,runs);
  if(over)activeId=null;
}
let pending=null;
const coneRow=cones=>'<div class="cones">'+[...cones].map(c=>'<i class="'+(c==='1'?'hit':'')+'"></i>').join('')+'<span>'+[...cones].filter(c=>c==='1').length+' / '+cones.length+' apexes</span></div>';
// score is set right after a lap. Without it this is the day's summary.
function results(score,previous,cones){
  runs=load(storageKey,[]);
  const {pace}=track;
  // A lap on a map, on a past day's track or in free play is `loose`: it shows by itself, not with the day's five minutes.
  const loose=score!=null&&mode!=='race',{menu}=track,onMap=loose&&!!menu,best=bestOf(runs),left=leftOf(runs),shown=score??best;
  const lines=[...(score!=null&&best!=null?[['Best lap',fmt(best),best===score]]:[]),['Laps finished',runs.filter(r=>r.ms!=null).length],['Time left',clockText(left)]];
  const medal=pace?medalFor(shown,pace.map(m=>m.ms)):-1,goal=nextMedal(shown);
  const headline=score!=null?(previous==null||score<previous?(previous==null?'Lap complete':'New best!'):'Lap complete'):left?'Your laps':'Daily results';
  const notes=[];
  if(score!=null&&previous!=null)notes.push(score===previous?'You matched your best.':(Math.abs(previous-score)/1000).toFixed(3)+' s '+(score<previous?'faster than':'behind')+' your best.');
  if(goal&&shown!=null)notes.push(((shown-goal.ms)/1000).toFixed(2)+' s to '+goal.label+'.');
  if(!loose&&sameDay&&rival>0&&best!=null)notes.push(best<rival?'You beat your friend by '+((rival-best)/1000).toFixed(3)+' s.':best===rival?'You tied your friend.':'Your friend is '+((best-rival)/1000).toFixed(3)+' s ahead.');
  const row=cones??runs.find(r=>r.ms!=null&&r.ms===best)?.cones;
  show('<h2>'+headline+'</h2><div>'+(onMap?course.name+' · '+course.idea:loose?course.name+' · Free play':course.name+' · #'+roundNumber(day))+'</div><div id="score">'+(shown==null?'No time':fmt(shown))+'</div>'+
    (medal>=0?'<div class="medal-line" style="--medal:'+pace[medal].color+'"><i class="disc"></i>'+pace[medal].label+' medal</div>':'')+
    (row?coneRow(row):'')+
    (notes.length?'<p>'+notes.join(' ')+'</p>':'')+(online?'<div id="join"></div>':'')+
    (loose?'':lines.map(([label,value,won])=>'<div class="row'+(won?' winner':'')+'"><span>'+label+'</span><b>'+value+'</b></div>').join(''))+
    (online?'<div id="board"></div>':'')+
    (loose?'<button class="primary" id="again">Again (R)</button>'+(onMap?'<button class="secondary" id="others">'+track.back+'</button>':'<button class="secondary" id="recap">Today’s results</button>'):
      (left?'<button class="primary" id="again">'+(score!=null?'Next lap (R)':'Continue')+'</button>':'<p>Your five minutes are used, so today’s track is open for free play. Laps there do not change your result. The next track opens somewhere else in the house at midnight UTC.</p><button class="primary" id="free">Free play</button>')+
      '<button class="secondary" id="share">Share result</button><div id="copy"></div>'+(left?'<button class="text" id="end">End the session early</button>':'')),()=>{toHome();setHud()});
  const go=next=>()=>{onClose=()=>{};modal.close();goLandscape();grid(next)};
  if($('#again'))$('#again').onclick=go(loose?mode:'race');
  if($('#free'))$('#free').onclick=go('free');
  if($('#recap'))$('#recap').onclick=()=>results();
  if($('#others'))$('#others').onclick=()=>{onClose=()=>{};menu()};
  if($('#share'))$('#share').onclick=share;
  // Giving up the rest of the clock opens free play.
  if(left&&$('#end'))$('#end').onclick=()=>{
    $('#end').textContent='Confirm · gives up the '+clockText(left)+' you have left';
    $('#end').onclick=()=>{const now=load(storageKey,[]);save(storageKey,[...now,{id:'end',ms:null,t:leftOf(now)}]);results()};
  };
  if(online)fillBoard(!loose?tracks.race:track.past?finals(course)[1]:track,5);
}
// Offline and local copies link to the public game.
const GAME_URL='https://nirtusbro.github.io/apex/';
async function share(){
  const best=bestOf(runs);
  const hosted=/^https?:$/.test(location.protocol)&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const url=(hosted?location.origin+location.pathname:GAME_URL)+'#day='+day+(best!=null?'&beat='+best:'');
  const text=shareText(daily,runs,tracks.race.pace?.map(m=>m.ms)??[],url);
  try{await navigator.clipboard.writeText(text);$('#share').textContent='Copied to clipboard'}
  catch{
    $('#copy').innerHTML='<textarea readonly aria-label="Copy your result"></textarea>';
    const area=$('#copy textarea');area.value=text;area.select();
  }
}
function pause(){
  if(state==='grid'||state==='starting'){if(track.menu)track.menu();else{toHome();setHud()}return}
  if(!['driving','lights'].includes(state))return;
  const before=state;state='paused';volume();
  // The clock of the five minutes stands still with the car. Once it has run out, the lap being driven is the last.
  const ranked=mode==='race',{menu,back}=track,packed=!!menu,last=ranked&&clockLeft()<=0;
  keep(null,false);
  show('<h2>Paused</h2><p>'+(last?'Final lap':ranked?clockText(clockLeft())+' left':packed?course.name:'Free play')+' · '+fmt(Math.round(run.time*1000))+'</p><button class="primary" id="resume">Resume</button>'+(last?'':'<button class="secondary" id="restart">Restart (R)</button>')+(packed?'<button class="secondary" id="others">'+back+'</button>':'')+'<button class="text" id="quit">'+(last?'Give up the final lap':'Back to the title screen')+'</button>'+fovSlider(),()=>{
    prev=performance.now();state=before;volume();
  });
  bindFov();
  $('#resume').onclick=hide;
  const leave=action=>{onClose=()=>{};modal.close();action()};
  if(!last)$('#restart').onclick=()=>leave(()=>grid(mode));
  if(packed)$('#others').onclick=()=>{onClose=()=>{};menu()};
  const quit=()=>leave(()=>{toHome();setHud()});
  $('#quit').onclick=last?()=>{$('#quit').textContent='Confirm · this lap will not count';$('#quit').onclick=quit}:quit;
}
$('#stop').onclick=pause;
$('#record').onclick=()=>results();
$('#today').onclick=()=>boards('race');
$('#start').onclick=()=>{goLandscape();grid(leftOf(runs)?'race':'free')};
// The map menu. A lap in progress on a map is dropped, since nothing there is ranked.
function toMaps(){
  toHome(true);setHud();
  show('<h2>Map pack</h2><p>Six rooms, one map each. Drive as often as you like. Your best laps are kept.</p><div class="maps">'+maps.map(m=>{
    const {pace}=tracks[m.id],own=readGhost(tracks[m.id]),won=medalFor(own?.ms??null,pace.map(p=>p.ms)),goal=nextMedal(own?.ms??null,pace);
    // Bronze, silver, gold. The Apex medal only appears once it is won.
    const discs=[3,2,1,0].filter(i=>i||won===0).map(i=>'<i class="disc'+(won>=0&&i>=won?'':' open')+'" style="--medal:'+pace[i].color+'"></i>').join('');
    return '<button class="map-card" id="map-'+m.id+'" style="--tint:'+m.tint+'"><svg viewBox="0 0 240 156" aria-hidden="true">'+outline(m).svg+'</svg><strong>'+m.name+'</strong><span>'+m.idea+'</span>'+
      '<span class="record"><b>'+(own?fmt(own.ms):'No time')+'</b><span class="discs" aria-label="'+(won<0?'No medal':pace[won].label+' medal')+'">'+discs+'</span></span>'+(online?'<span class="world" id="world-'+m.id+'">'+worldLine(glimpse[m.id])+'</span>':'')+'<small>'+(m.length*METRES).toFixed(1)+' m · '+m.turns+' turns · '+(goal?goal.label+' '+fmt(goal.ms).slice(0,-2):'All medals won')+'</small>'+'</button>';
  }).join('')+'</div>'+(online?'<button class="secondary" id="boards">Leaderboards</button>':''),()=>{},'wide');
  if(online){$('#boards').onclick=()=>boards();glance(maps.map(m=>({key:m.id,id:m.id,day:m.day})))}
  for(const m of maps)$('#map-'+m.id).onclick=()=>depart(m.id,$('#map-'+m.id+' strong'));
}
$('#pack').onclick=toMaps;
// Leave the menu for a track. A room is only built once someone goes there, so give the label a moment to show.
function depart(id,label){
  if(modal.className.includes('busy'))return;
  goLandscape();
  modal.className+=' busy';label.textContent='Loading…';
  setTimeout(()=>{modal.className='';if(!modal.open)return;onClose=()=>{};modal.close();grid(id)},40);
}

// The archive: every daily track so far, newest first. Each is there to drive again, with the best lap on it kept as on a map.
// Nothing driven here changes the result of its day, and the boards of that day stay as they ended.
const SHELF=12,pastId=d=>'day'+d,courses=new Map();
let shelf=0,wanted=null,opened=null;
function courseOn(d){
  if(!courses.has(d))courses.set(d,Object.assign(generate(d),{idea:'Daily #'+roundNumber(d),tip:'Daily #'+roundNumber(d)+', from the archive. The results of that day stand.'}));
  return courses.get(d);
}
// The bot's lap on each day's track, kept so that the archive has medals to show without driving every track again.
const paceKey='apex.v3.pace';
function paceOn(d){
  const all=load(paceKey,null),seconds=all?.rules===RULES?all.of?.[d]:null;
  return Number.isFinite(seconds)?medalsFrom({time:seconds,frames:[],splits:[]}):null;
}
function keepPace(d,seconds){
  const all=load(paceKey,null);
  save(paceKey,{rules:RULES,of:{...(all?.rules===RULES?all.of:null),[d]:seconds}});
}
// A medal as a disc, or nothing.
const discFor=(ms,pace)=>{const won=pace?medalFor(ms,pace.map(m=>m.ms)):-1;return won<0?'':'<i class="disc" style="--medal:'+pace[won].color+'" title="'+pace[won].label+' medal"></i>'};
// A past day's track, to drive. Its medal times are worked out when it is first looked at.
function pastTrack(d){
  const id=pastId(d);
  tracks[id]??={id,course:courseOn(d),past:true,ghostKey:pastKey(d),pace:paceOn(d),menu:toArchive,back:'Archive'};
  wanted=tracks[id];
  if(!pacing&&!wanted.paced)setPace(wanted);
  return wanted;
}
// The two boards of a past day's track, as they stood when the day ended.
const finals=course=>[{course,board:'daily',closed:true,tab:'Five minutes',heading:'Best in five minutes'},{course,board:'free',closed:true,tab:'All laps',heading:'Fastest laps that day'}];
function toArchive(){
  toHome(true);setHud();
  const count=day-LAUNCH,pages=Math.ceil(count/SHELF);
  shelf=Math.max(0,Math.min(shelf,pages-1));
  const days=Array.from({length:Math.min(SHELF,count-shelf*SHELF)},(_,i)=>day-1-shelf*SHELF-i);
  show('<h2>Archive</h2><p>Every daily track so far. Drive any of them again, as often as you like. The results of the day stand.</p><div class="maps'+(days.length<3?' few':'')+'">'+days.map(d=>{
    const c=courseOn(d),own=readGhost({course:c,ghostKey:pastKey(d),past:true}),pace=paceOn(d),won=pace?medalFor(own?.ms??null,pace.map(p=>p.ms)):-1;
    const discs=pace?[3,2,1,0].filter(i=>i||won===0).map(i=>'<i class="disc'+(won>=0&&i>=won?'':' open')+'" style="--medal:'+pace[i].color+'"></i>').join(''):'';
    return '<button class="map-card" id="'+pastId(d)+'" style="--tint:'+c.setting.tint+'"><svg viewBox="0 0 240 156" aria-hidden="true">'+outline(c).svg+'</svg><strong>'+c.name+'</strong><span>#'+roundNumber(d)+' · '+dateOf(d)+'</span>'+
      '<span class="record"><b>'+(own?fmt(own.ms):lapsOn(d).length?'No time':'Not driven')+'</b><span class="discs">'+discs+'</span></span>'+(online?'<span class="world" id="world-'+pastId(d)+'">'+worldLine(glimpse[pastId(d)],'Winner')+'</span>':'')+'<small>'+c.setting.name+' · '+(c.length*METRES).toFixed(1)+' m · '+c.turns+' turns</small></button>';
  }).join('')+'</div>'+
    (pages>1?'<div class="pager">'+(shelf?'<button class="secondary" id="newer">Newer days</button>':'')+(shelf<pages-1?'<button class="secondary" id="older">Older days</button>':'')+'</div>':''),()=>{},days.length<3?'':'wide');
  for(const d of days)$('#'+pastId(d)).onclick=()=>pastDay(d);
  if(shelf)$('#newer').onclick=()=>{shelf--;toArchive()};
  if(shelf<pages-1)$('#older').onclick=()=>{shelf++;toArchive()};
  if(online)glance(days.map(d=>({key:pastId(d),id:'daily',day:d})),'Winner');
}
$('#past').onclick=toArchive;
// One past day: how it went for this player, how it ended for everyone, and its track to drive again.
function pastDay(d,which='daily'){
  if(state!=='home'){toHome(true);setHud()}
  const from=opened=pastTrack(d),c=from.course,laps=lapsOn(d),five=bestOf(laps),own=readGhost(from),sides=finals(c);
  show('<h2>'+c.name+'</h2><p>Daily #'+roundNumber(d)+' · '+dateOf(d)+' · '+c.setting.name+'</p>'+
    '<div class="row"><span>Your five minutes</span><b id="five"></b></div>'+(own&&own.ms!==five?'<div class="row"><span>Your fastest lap</span><b id="fastest"></b></div>':'')+
    (online?'<div class="tabs">'+sides.map(s=>'<button id="tab-'+s.board+'" aria-pressed="'+(s.board===which)+'">'+s.tab+'</button>').join('')+'</div><div id="board"></div>':'')+
    '<button class="primary" id="drive">Drive this track</button><button class="secondary" id="others">Archive</button>');
  // The medals are filled in again once the medal times are known.
  from.medals=()=>{
    if(opened!==from||!modal.open||!$('#five'))return;
    $('#five').innerHTML=five!=null?discFor(five,from.pace)+fmt(five):laps.length?'No time':'Not raced';
    if(own&&own.ms!==five)$('#fastest').innerHTML=discFor(own.ms,from.pace)+fmt(own.ms);
  };
  from.medals();
  $('#drive').onclick=()=>depart(from.id,$('#drive'));
  $('#others').onclick=()=>{onClose=()=>{};toArchive()};
  if(!online)return;
  for(const s of sides)$('#tab-'+s.board).onclick=()=>pastDay(d,s.board);
  fillBoard(sides.find(s=>s.board===which)??sides[0],20);
}

// Leaderboards: one for each map, and two for the daily track. A player is a key made in this browser, and the name they chose.
const playerKey='apex.player',tapeKey=from=>'apex.v3.tape.'+from.board;
let player=load(playerKey,null);
if(typeof player?.key!=='string'||!nameOf(player.name))player=null;
const esc=text=>String(text).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// The fastest lap on a track that this browser has a tape of. It keeps its `log` until the server has the lap.
// Best laps from before the leaderboards have no tape, so this can be slower than the ghost.
function taped(from){
  const lap=load(tapeKey(from),null);
  return lap?.day===from.course.day&&lap.rules===RULES&&Number.isFinite(lap.ms)?lap:null;
}
// A taped lap that has yet to go to the server. A ranked lap goes as soon as it is driven: a faster one later takes its place.
function owed(from){
  const lap=taped(from);
  return lap?.log?lap:null;
}
// Posts it, once the player has a name. Gives back the board as `data` if the server took the lap, or a `note` if it turned the lap away.
async function send(from){
  const lap=owed(from);
  if(!player||!lap)return {};
  // A lap is only ever replaced by a faster one, so the same time means nobody has driven a better lap meanwhile.
  const settle=left=>{if(taped(from)?.ms===lap.ms)save(tapeKey(from),left)};
  try{
    const data=await(posting=submit(from.board,from.course,player,lap).finally(()=>posting=null));
    player.id=data.id;delete player.renamed;save(playerKey,player);
    settle({...lap,log:undefined});
    return {data};
  }catch(e){
    // 409: this copy of the game is out of date, so the lap waits. 410 and 422: the server will never take it, so forget it.
    if(e.status===409)return {note:'Reload the game to post your time.'};
    if(e.status===410){settle(null);return {note:'That day is over, so the lap was not posted.'}}
    if(e.status===422){settle(null);return {note:'That lap could not be checked, so it was not posted.'}}
    throw e;
  }
}
// Laps on the daily track that never reached the server: the tab was closed, or the server was away. Their boards close at midnight.
async function catchUp(){
  try{for(const from of [tracks.race,tracks.free])await send(from)}catch{}
}
// On the title screen, a reminder of a lap of the day that only lacks a name.
function claimUI(){
  const from=online&&!player?[tracks.race,tracks.free].filter(owed).sort((a,b)=>owed(a).ms-owed(b).ms)[0]:null,el=$('#claim');
  el.hidden=!from;
  if(from){el.textContent=fmt(owed(from).ms)+' not posted yet · Add your name';el.onclick=()=>boards(from.id)}
}
function setName(text){
  const name=nameOf(text);
  if(!name)return false;
  if(name!==player?.name){player={key:newKey(),...player,name,renamed:true};save(playerKey,player)}
  claimUI();
  return true;
}
// Tell the server about a new name. Posting a lap does that too.
async function sendName(){
  if(!player?.renamed)return;
  if(player.id)await rename(player);
  delete player.renamed;save(playerKey,player);
}
// The record on each map and where the player stands, for the cards in the map menu. Kept from the last look, so the menu opens with it.
const glimpse={};
let posting=null;
const worldLine=(w,word='Record')=>!w?'':!w.best?'<span>No times posted</span>':
  '<span class="top'+(w.best.you?' mine':'')+'">'+word+' <b>'+fmt(w.best.ms)+'</b><span class="who">'+esc(w.best.name)+'</span></span><span class="'+(w.me?'mine':'')+'">'+(w.me?'You #'+w.me.rank+' of '+w.total:w.total+(w.total===1?' driver':' drivers'))+'</span>';
// `spots` are the cards on show: {key, id, day}, where `key` names the card and the rest the board it is about.
async function glance(spots,word){
  try{
    // A lap that is on its way to the server belongs in the picture.
    try{await posting}catch{}
    (await records(spots,player?.id)).boards.forEach((w,i)=>{glimpse[spots[i].key]=w});
  }catch{return}
  for(const {key} of spots){const el=$('#world-'+key);if(el)el.innerHTML=worldLine(glimpse[key],word)}
}
const boardRow=(rank,name,ms,mine,apart)=>'<div class="row'+(mine?' winner':'')+(apart?' apart':'')+'"><span><i>'+rank+'</i>'+esc(name)+'</span><b>'+fmt(ms)+'</b></div>';
// Asks a player without a name for one, in the #join of the open dialog, so that `lap` can be posted. With no lap it is emptied.
const askWhy='Add your name to join the leaderboard.';
function askName(lap,posted){
  $('#join').innerHTML=lap?'<p id="place">'+askWhy+'</p><div class="join"><input type="text" id="nick" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname"><button class="secondary" id="post">Post '+fmt(lap.ms)+'</button></div><small id="nickNote" role="status"></small>':'';
  if(!lap)return;
  $('#post').onclick=()=>{
    if(setName($('#nick').value))posted();
    else{$('#nickNote').textContent='Names are 2 to 16 letters, digits or spaces.';$('#nick').focus()}
  };
  $('#nick').onkeydown=e=>{if(e.key==='Enter')$('#post').onclick()};
}
// Fills #board in the open dialog with the fastest `rows` laps on a track. The player's own best goes to the server first, if it is not there yet.
// `from` is a track, or one of the `finals` of a past day: those are `closed`, so nothing is sent.
async function fillBoard(from,rows){
  const el=$('#board'),there=()=>modal.open&&$('#board')===el;
  // The best ranked lap counts on both of the day's boards, so it goes ahead of a lap from free play.
  const queue=from.closed?[]:from.ranked?[from.ranked,from]:[from];
  const waiting=player?null:queue.map(owed).filter(Boolean).sort((a,b)=>a.ms-b.ms)[0];
  // Asked before the board is here, so that a slow or missing server does not get in the way of it.
  if(!from.closed)askName(waiting,()=>fillBoard(from,rows));
  el.innerHTML='<small>Loading the leaderboard…</small>';
  let data,note='';
  try{
    for(const q of queue){const sent=await send(q);if(q===from)data=sent.data;note||=sent.note??''}
    await sendName();
    data??=await board(from.board,from.course,player?.id);
  }catch{if(there())el.innerHTML='<small>The leaderboard is out of reach.'+(player&&queue.some(owed)?' Your lap is kept to post later.':'')+'</small>';return}
  if(!there())return;
  const list=data.top.slice(0,rows),mine=data.me;
  // Where the lap would stand, if that is within the laps the server sent.
  if(waiting&&!player){
    const place=1+data.top.filter(r=>r.ms<=waiting.ms).length;
    if(place<=data.top.length||data.top.length===data.total)$('#place').innerHTML='You’d be <b>#'+place+'</b> '+(from.tab?'today':'on this map')+'. '+askWhy;
  }
  // What it takes to get on this board.
  const left=leftOf(load(storageKey,[])),name=player?'':', then pick a name';
  const way=from.closed?'':from===tracks.race?(left?'Finish a lap'+name+' to join the board.':''):
    from===tracks.free?'Finish a lap'+(left?'':' in free play')+name+' to join the board.':'Finish a lap here'+name+' to join the board.';
  // The daily track has a second board to look at, however short this one is.
  const more=rows<20&&(rows<data.total||from.tab);
  el.innerHTML='<h3>'+(from.heading??(rows<20?'Leaderboard':'Fastest laps'))+'<small>'+data.total+(data.total===1?' driver':' drivers')+'</small></h3>'+
    (list.length?list.map(r=>boardRow(r.rank,r.name,r.ms,r.you)).join(''):'<small>No times yet.</small>')+
    (mine&&mine.rank>list.length?boardRow(mine.rank,player.name,mine.ms,true,true):'')+
    (note?'<small>'+note+'</small>':'')+
    (waiting||mine||note||!way?'':'<small>'+way+'</small>')+
    (more?'<button class="text" id="more">'+(from.tab?'Both leaderboards':'Full leaderboard')+'</button>':'');
  if(more)$('#more').onclick=()=>{onClose=()=>{};if(from.closed)pastDay(from.course.day,from.board);else boards(from.id)};
}
// Leaderboards in full, a tab for each: the two of the daily track, or every map's.
function boards(id=maps[0].id){
  if(state!=='home'){toHome(true);setHud()}
  const today=!!tracks[id].tab,ids=today?['race','free']:maps.map(m=>m.id);
  show('<h2>'+(today?'Today’s leaderboards':'Leaderboards')+'</h2>'+(today?'<p>'+daily.name+' · #'+roundNumber(day)+'</p>':'')+
    '<div class="tabs">'+ids.map(i=>'<button id="tab-'+i+'" aria-pressed="'+(i===id)+'">'+(tracks[i].tab??tracks[i].course.name)+'</button>').join('')+'</div><div id="join"></div><div id="board"></div>'+
    (today?(runs.length?'<button class="secondary" id="recap">Today’s results</button>':''):'<button class="secondary" id="others">All maps</button>'));
  for(const i of ids)$('#tab-'+i).onclick=()=>boards(i);
  $('#tab-'+id).focus();
  if(today){if(runs.length)$('#recap').onclick=()=>results()}
  else $('#others').onclick=()=>{onClose=()=>{};toMaps()};
  fillBoard(tracks[id],20);
}
$('#how').onclick=()=>{
  show('<h2>How to play</h2><p>Toy cars, one new track a day, laid out somewhere different around the house. Everyone gets the same one. You have five minutes on it, and your fastest lap counts. After that the track stays open for free play.</p><p><b>The map pack</b> has six maps that never change, one for each room. Learn them, race your own ghost and collect the medals.</p><p><b>The archive</b> has every daily track so far, to drive again. The results of those days stand.</p><div class="row">Accelerate <b>↑ / W</b></div><div class="row">Steer <b>← → / A D</b></div><div class="row">Brake <b>↓ / S</b></div><div class="row">Drift <b>Hold Space</b></div><div class="row">Restart the lap <b>R</b></div><div class="row">Pause <b>Esc</b></div>'+
  '<p><b>Launch.</b> Hit the gas just as the lights go green.</p><p><b>Clip the '+apex.many+'.</b> Each one marks an apex and gives you a nudge of speed.</p><p><b>Drift the tight corners.</b> The longer you hold a slide, the bigger the boost: blue, orange, purple. Let go when your nose points at the exit.</p><p><b>Stay out of the '+daily.setting.slow+'.</b> It slows you down, and hitting the '+daily.setting.barrier+' hard loses your boost.</p><p>On touchscreens the gas is automatic. Gamepads work too: right trigger, left trigger, and A to drift.</p><p>The five minutes run only while you drive. A lap begun before they run out can be finished, and still counts. Your laps are stored in this browser.</p><button class="primary" id="ok">Got it</button>');
  $('#ok').onclick=hide;
};
// Shows the grid through the racing camera, so the slider has something to change.
$('#options').onclick=()=>{
  preview=true;document.body.classList.add('preview');
  show('<h2>Settings</h2>'+fovSlider()+(online?'<label class="slider"><span>Leaderboard name</span><input type="text" id="nick" maxlength="16" value="'+esc(player?.name??'')+'" placeholder="Pick a name" autocomplete="nickname"><small id="nickNote">Shown next to your times on the leaderboards.</small></label>':'')+'<button class="primary" id="ok">Done</button>',()=>{preview=false;document.body.classList.remove('preview')});
  bindFov();$('#ok').onclick=hide;
  if(online)$('#nick').onchange=()=>{
    const fine=setName($('#nick').value);
    $('#nickNote').textContent=fine?'Saved.':'Names are 2 to 16 letters, digits or spaces.';
    if(fine)sendName().then(catchUp).catch(()=>{});
  };
};
$('#stats').onclick=()=>{
  let played=0,finished=0,streak=0,keep=true,total=0;
  for(let i=0;i<30;i++){
    const entries=load('apex.v3.'+(day-i),i?load('apex.v2.'+(day-i),[]):[]);
    if(entries.length)played++;
    total+=entries.filter(e=>e.ms!=null).length;
    if(bestOf(entries)!=null){finished++;if(keep)streak++}
    else if(i>0)keep=false;
  }
  show('<h2>Last 30 days</h2>'+[['Days raced',played],['Tracks finished',finished],['Current streak',streak+' days'],['Laps finished',total],['Today’s best',bestOf(runs)==null?'—':fmt(bestOf(runs))]].map(([a,b])=>'<div class="row">'+a+'<b>'+b+'</b></div>').join('')+'<p>Saved in this browser.</p>'+(runs.length?'<button class="secondary" id="view">Today’s results</button>':''));
  if(runs.length)$('#view').onclick=()=>results();
};
function press(k,button=false){
  if(modal.open)return;
  const fresh=!keys.has(k);keys.add(k);
  if(button)touch=true;
  const gas=k==='ArrowUp'||k==='KeyW'||button&&(k==='Space'||k==='ArrowDown');
  if(!gas||!fresh)return;
  if(state==='grid')start();else gasPressed();
}
const drivingKeys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','Space'];
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  // Typing a name is not driving. R in a name must not restart the lap.
  if(e.target?.matches?.('input[type=text]'))return;
  if(e.code==='KeyR'&&!e.repeat&&(mode!=='race'||clockLeft()>0)&&(modal.open?$('#again')||$('#restart'):['driving','lights','finished'].includes(state))){
    // Going again before the results are up must not keep the lap just driven from the server.
    if(online&&pending)send(track).catch(()=>{});
    onClose=()=>{};if(modal.open)modal.close();pending=null;grid(mode);return;
  }
  // A key still held from driving must not press the button that just took focus.
  if(modal.open){if(e.repeat&&(e.code==='Space'||e.code==='Enter'))e.preventDefault();return}
  // Without preventDefault the same Escape press goes on to close the menu it just opened.
  if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(!e.repeat)pause();return}
  if(state==='home')return;
  if(drivingKeys.includes(e.code)){e.preventDefault();if(!e.repeat){touch=false;press(e.code)}}
});
addEventListener('keyup',e=>keys.delete(e.code));
// The two arrows are one pad, so a thumb can slide between them or land just beside them. The newest finger steers.
const pad=$('#steer'),thumbs=new Map();
function aim(){
  const x=[...thumbs.values()].at(-1),{left,width}=pad.getBoundingClientRect(),way=x==null?null:x<left+width/2?'ArrowLeft':'ArrowRight';
  for(const arrow of pad.children){
    const k=arrow.dataset.key,on=k===way;
    arrow.classList.toggle('active',on);
    if(!on)keys.delete(k);else if(!keys.has(k))press(k,true);
  }
}
pad.onpointerdown=e=>{e.preventDefault();pad.setPointerCapture(e.pointerId);thumbs.set(e.pointerId,e.clientX);aim()};
pad.onpointermove=e=>{if(thumbs.has(e.pointerId)){thumbs.set(e.pointerId,e.clientX);aim()}};
pad.onlostpointercapture=pad.onpointerup=pad.onpointercancel=e=>{if(thumbs.delete(e.pointerId))aim()};
pad.oncontextmenu=e=>e.preventDefault();
for(const button of document.querySelectorAll('#touch [data-key]:not(#steer *)')){
  const k=button.dataset.key;
  button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);button.classList.add('active');press(k,true)};
  button.onlostpointercapture=button.onpointerup=button.onpointercancel=()=>{keys.delete(k);button.classList.remove('active')};
  button.oncontextmenu=e=>e.preventDefault();
}
addEventListener('blur',()=>{keys.clear();if(state==='driving'||state==='lights')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(state==='driving'||state==='lights'))pause()});
addEventListener('storage',e=>{if(state==='home'&&e.key===storageKey)homeUI()});
addEventListener('pagehide',()=>keep(null,false));
let padHeld=false;
function readInput(){
  const has=(...k)=>k.some(x=>keys.has(x));
  let x=Number(has('ArrowRight','KeyD'))-Number(has('ArrowLeft','KeyA')),brake=Number(has('ArrowDown','KeyS')),gas=Number(has('ArrowUp','KeyW')),slide=has('Space');
  const pad=navigator.getGamepads?.()?.find?.(Boolean);
  if(pad){
    const axis=pad.axes[0]||0,rt=pad.buttons[7]?.value||0,lt=pad.buttons[6]?.value||0;
    if(Math.abs(axis)>.12)x=axis;
    if(rt>.1)gas=rt;if(lt>.1)brake=lt;
    slide||=!!(pad.buttons[0]?.pressed||pad.buttons[5]?.pressed);
    if(rt>.3&&!padHeld&&!modal.open){padHeld=true;touch=false;if(state==='grid')start();else gasPressed()}
    if(rt<.15)padHeld=false;
  }
  if(touch&&!brake)gas=1;
  // Rounded to hundredths, which is what a tape of the lap holds.
  return {x:snap(x),z:snap(brake?-brake:gas),slide};
}
function onEvent(e){
  game.event(e,run);
  if(e.type==='cone'){setPip(e.index,'hit');sfx?.cone(e.streak);float(e.streak>1?'Apex ×'+e.streak:'Apex','#ffd23c')}
  else if(e.type==='miss')setPip(e.index,'miss');
  else if(e.type==='charge')sfx?.charge(e.tier);
  else if(e.type==='boost'){sfx?.boost(e.tier);float(['Boost','Big boost','Mega boost'][e.tier-1],['#4cc3ff','#ff9d2e','#d993ff'][e.tier-1])}
  else if(e.type==='wall')sound?.playImpact(Math.min(6,e.force*.6));
  else if(e.type==='land')sfx?.land();
  else if(e.type==='split'){
    const rival=rivals.find(Boolean),theirs=rival?.splits?.[e.index];
    if(theirs==null||e.index%2===0&&course.corners.length>7)return;
    const gap=run.splits[e.index]-theirs,el=$('#delta');
    el.innerHTML=gapText(gap)+'<small>vs '+rival.label+'</small>';
    el.className='';void el.offsetWidth;el.className='show '+(gap<=0?'ahead':'behind');
  }
}
function step(dt){
  const input=readInput();
  if(state==='lights'){
    const before=clock,gap=LIGHTS/3,lit=Math.min(3,Math.floor((LIGHTS-clock)/gap)+1);
    clock-=dt;
    [...$('#lights').children].forEach((l,i)=>{if(i<lit&&l.className!=='on'){l.className='on';sfx?.light()}});
    if(clock>0)return;
    state='driving';dt=-clock;clock=0;
    $('#lights').className='go';$('#prompt').textContent='Go!';$('#hint').textContent='';sfx?.go();
    if(typeof pressedAt==='number'&&(input.z>0||touch))launch(pressedAt);
  }
  if(state==='finished'&&pending){
    // Let the car roll through the line before the results appear.
    const ease=Math.exp(-dt*2.4);
    run.x+=run.vx*dt;run.z+=run.vz*dt;run.vx*=ease;run.vz*=ease;run.speed*=ease;
    sound?.update(Math.min(dt,.09),run.speed/TOP_SPEED,0,0);
    finishHold-=dt;if(finishHold<=0){const done=pending;pending=null;done()}
    return;
  }
  if(state!=='driving')return;
  if(run.time>.7){$('#prompt').textContent='';$('#lights').hidden=true}
  accum+=dt;
  while(accum>=tick&&!run.finished){
    last={h:run.h};for(const k of SMOOTH)last[k]=run[k];
    tape.add(input);run.step(input);accum-=tick;
    if(run.events.length)for(const e of run.events.splice(0))onEvent(e);
  }
  sound?.update(Math.min(dt,.09),run.speed/TOP_SPEED,input.z,run.air?0:game.cars?.[paint]?.driftIntensity??0);
  if(activeId){
    if(Math.floor(run.time)>kept){kept=Math.floor(run.time);keep(null,false)}
    // The clock has run out. This lap may still be finished.
    if(flagged==null&&spent+run.time>=SESSION){flagged=run.time;$('#hint').textContent='Time is up. Finish this lap: it still counts.';$('#retryKey').hidden=true;sfx?.go()}
    else if(flagged!=null&&run.time>flagged+4){flagged=Infinity;$('#hint').textContent=''}
  }
  setHud();
  if(run.finished)finish();
}
function render(t){
  const dt=Math.min(.25,Math.max(0,(t-prev)*.001));prev=t;
  step(dt);shown=between();
  game.draw({run:shown,racing:state!=='home'||preview,fov,moving:state==='driving',t:motion?t*.001:0,dt:state==='paused'?0:dt,rivals:state==='driving'?rivals:[],paint});
  chargeUI();
  requestAnimationFrame(render);
}
// Work out medal times in small slices so the title screen stays smooth.
let pacing=false;
function setPace(target){
  pacing=true;
  const job=search(target.course);
  (function slice(){
    if(state==='driving'||state==='lights')return setTimeout(slice,400);
    const until=performance.now()+7;let step;
    do step=job.next();while(!step.done&&performance.now()<until);
    if(!step.done)return setTimeout(slice,4);
    target.paced=true;
    if(step.value){
      target.pace=medalsFrom(step.value,target.course.pace);medalUI();
      if(target.course===course&&state==='grid')lineUp();
      // Maps have their times written down, and have no days.
      if(target.course.day>=LAUNCH)keepPace(target.course.day,step.value.time);
      target.medals?.();
    }
    // The past day being looked at goes first, then the track being played, then the rest of the pack.
    const next=[wanted,track,...Object.values(tracks)].find(t=>t&&!t.paced);
    if(next)setPace(next);else pacing=false;
  })();
}
world($('#scene'),daily).then(value=>{
  game=value;homeUI();requestAnimationFrame(render);setPace(tracks.race);
  if(online)catchUp();
}).catch(err=>{console.error(err);$('#start span').textContent='3D unavailable';$('#target').hidden=false;$('#target').textContent='Open in a browser with WebGL 2 enabled.'});


