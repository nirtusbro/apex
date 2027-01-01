import './move.js';
import {generate,METRES,dayKey,LAUNCH,fmt,gapText,bestOf,roundNumber,reserve,SESSION,usedOf,leftOf,clockText,shareText,medalFor,MEDALS,angle} from './course.js';
import {Run,tick,CHARGE,TOP_SPEED} from './physics.js';
import {search,medalsFrom} from './bot.js';
import {mapPack} from './maps.js';
import {Tape,snap,playback,RULES} from './replay.js';
import {online,board,records,submit,rename,nameOf,newKey,makeRoom,openRooms,GAME_URL} from './online.js';
import {rulesOf,codeOf,passwordOf,timed,worth,headway,DRIVERS,HEADWAY,LAPS,MINUTES,MODES,SECRET,RATE,SWITCHES} from './lobby.js';
import {Racer,Rival,pack,unpack} from './race.js';
import {Party} from './party.js';
import {challengeLink,readChallenge} from './challenge.js';
import {settingById} from './settings.js';
import {world} from './world.js';
import {GameAudio} from './Audio.js';
import {Sfx} from './sfx.js';
import {Music,tuneFor} from './music.js';

const $=selector=>document.querySelector(selector);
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
// Medal times for the maps are known in advance. The splits that go with them are worked out in the background.
// `menu` is where a track that is not today's is picked from, and `back` what the button that goes there says.
for(const course of maps)tracks[course.id]={id:course.id,course,board:course.id,ghostKey:course.id==='attic'?'apex.v3.practice':'apex.v3.map.'+course.id,pace:medalsFrom({time:course.pace,splits:[]},course),menu:toMaps,back:'All maps'};
let track,course,point;
// Same order as the cars in toys.js.
const garage=[['Comet','#f0301f'],['Beetle','#ffc21a'],['Vintage racer','#1f9d57'],['Hot rod','#8a4df0']];
// mode: 'race' for a ranked lap on the daily track, 'free' for free play there, 'room' for a multiplayer race, otherwise the id of a map or of a past day's track
// state: home, grid, starting, lights, driving, finished, paused, replay, spectating
// tape: what the driver does on each tick of this run, so that a lap can be checked by the leaderboard server
let run,tape,state='home',mode='race',paint=0,game,prev=0,clock=0;
let party=null,heat=null;   // multiplayer: see the rooms further down
// ghost: your best lap on this track, driven beside you. toBeat: what the gap at each split is to, your best lap or else the next medal.
let ghost=null,toBeat=null,pressedAt=null,touch=false,finishHold=0;
const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const dateOf=d=>new Date(d*86400000).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
$('#round').textContent='Daily #'+roundNumber(day);
$('#date').textContent=dateOf(day);
$('#name').textContent=daily.name;
$('#where').textContent=placeName;
$('#facts').innerHTML='<span>'+(daily.length*METRES).toFixed(1)+' m</span><span>'+daily.turns+' turns</span>';
const pips=$('#pips');
// Switch to another track: course map, markers and scene. Each marker is a tick on the lap strip, where its corner is.
function enter(kind){
  if(track!==tracks[kind]){track=tracks[kind];course=track.course;drawMap();pips.innerHTML=course.corners.map(c=>'<i style="left:'+(c.d/course.length*100).toFixed(1)+'%"></i>').join('')}
  pips.hidden=false;game?.show(course);run=shown=new Run(course);tape=new Tape();last=null;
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
// A course as seen from above, fitted into 240 by 156. The stylesheet has its colours.
function outline({path,bridges,at}){
  const xs=path.map(p=>p.x), zs=path.map(p=>p.z);
  const x0=Math.min(...xs),z0=Math.min(...zs),w=Math.max(...xs)-x0,h=Math.max(...zs)-z0,scale=Math.min(207/w,128/h);
  const point=({x,z})=>[120-(x-x0-w/2)*scale,78-(z-z0-h/2)*scale];
  const line=list=>'M'+list.map(p=>point(p).map(x=>x.toFixed(1)).join(',')).join(' L');
  const stroke=(d,look)=>'<path d="'+d+'" class="'+look+'"/>';
  const loop=line(path.filter((_,i)=>!(i%3)))+' Z';
  // Redraw the stretch that goes over a bridge, so it is clear which road is on top.
  const over=bridges.map(b=>line([at(b.d-8),at(b.d+8)])).map(d=>stroke(d,'gap')+stroke(d,'road over')).join('');
  return {point,wide:w*scale,high:h*scale,svg:stroke(loop,'road')+over};
}
const picture=c=>'<svg class="course" viewBox="0 0 240 156" aria-hidden="true">'+outline(c).svg+'</svg>';
// In a race the map is trimmed to its track, so a narrow one stays in its corner whatever the size. `snug` is what is left of the 240 by 156,
// with room for the line and the dots. The stylesheet takes off the rest, given as a share of the width.
let snug;
function drawMap(more=''){
  const drawn=outline(course),[sx,sy]=drawn.point(course.path[0]);point=drawn.point;
  snug={wide:drawn.wide+20,high:drawn.high+20};
  $('#map').style.setProperty('--side',((240-snug.wide)/480).toFixed(4));$('#map').style.setProperty('--ends',((156-snug.high)/480).toFixed(4));
  $('#map').innerHTML=drawn.svg+course.corners.map(c=>{const [x,y]=point(c);return '<circle class="apex" cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="3.4"/>'}).join('')+'<circle class="line" cx="'+sx+'" cy="'+sy+'" r="5.4"/>'+more+'<circle id="pin" r="6.5" visibility="hidden"/>';
}
enter('race');
// Keep long names inside the left column, including after web fonts load.
function fit(){
  const home=$('#home'),title=$('#name');
  if(!home.clientWidth)return;
  title.style.fontSize='';
  const css=getComputedStyle(title),lines=Number(css.getPropertyValue('--lines'))||2;
  const max=parseFloat(css.fontSize);
  for(let size=max;size>=max*.35;size-=2){
    title.style.fontSize=size+'px';
    if(title.scrollWidth<=title.clientWidth+1 && title.clientHeight<=Math.ceil(lines*parseFloat(getComputedStyle(title).lineHeight))+1)break;
  }
}
addEventListener('resize',fit);fit();
// Again once the typeface is there, which is wider or narrower than what stood in for it.
document.fonts?.ready.then(fit);document.fonts?.addEventListener?.('loadingdone',fit);
function countdown(){
  const t=Math.max(0,Math.ceil((day+1)*86400-Date.now()/1000));
  $('#reset b').textContent=new Date(t*1000).toISOString().slice(11,19);
  if(!t&&state==='home'&&!$('#dialog').open)location.reload();
}
setInterval(countdown,1000);countdown();
function choose(index){
  paint=index;
  garage.forEach((_,i)=>$('#paint').children[i].setAttribute('aria-pressed',i===index));
  carName.textContent=garage[index][0];
  party?.send({t:'paint',paint});
}
const carName=document.createElement('span');carName.id='car';
garage.forEach(([name,c],i)=>{
  const b=document.createElement('button');b.style.setProperty('--paint',c);
  b.title=name;b.setAttribute('aria-label',name);
  b.onclick=()=>choose(i);$('#paint').append(b);
});
choose(0);$('#paint').append(carName);
const modal=$('#dialog'),content=$('#content'),keys=new Set();
const storageKey='apex.v3.'+day,mutedKey='apex.muted',volumeKey='apex.volume',musicKey='apex.music',fovKey='apex.fov',mapKey='apex.map',chaseKey='apex.ghosts',shakeKey='apex.shake',looksKey='apex.graphics',swapKey='apex.swap',steeringKey='apex.steering',senseKey='apex.sense',liftKey='apex.lift';
const memory={};
let persistent=true;
try{localStorage.setItem("apex.storageCheck","1");localStorage.removeItem("apex.storageCheck")}catch{persistent=false}
// Nothing of the game is stored yet, so this is the first visit. Without storage every visit would look like it.
const newcomer=persistent&&!Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).some(k=>k.startsWith('apex.'));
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
let runs=load(storageKey,[]),activeId,muted=load(mutedKey,false),sound,sfx,band,accum=0;
// Vertical field of view of the racing camera, in degrees. The title screen keeps its own.
const FOV={min:30,max:60,usual:38};
const within=(value,{min,max,usual})=>Number.isFinite(value)?Math.min(max,Math.max(min,value)):usual;
let fov=within(load(fovKey,FOV.usual),FOV),preview=false;
const fovText=()=>fov+'°'+(fov===FOV.usual?' (default)':'');
// How loud the game is, in percent. The mute button leaves it alone, so the sound comes back as it was.
const VOLUME={min:5,max:100,usual:100};
let loud=within(load(volumeKey,VOLUME.usual),VOLUME);
const volumeText=()=>muted?'Muted':loud+'%';
// The music next to the rest of the sound, in percent. The volume and the mute button go for both.
const MUSIC={min:0,max:100,usual:60};
let music=within(load(musicKey,MUSIC.usual),MUSIC);
const musicText=()=>music?music+'%'+(music===MUSIC.usual?' (default)':''):'Off';
const mapText=()=>Math.round(mapScale*100)+'%'+(mapScale===MAP.usual?' (default)':'');
// Whether your best lap races you as a ghost. This was once a choice of ghosts: 'none' and 'medal' were the ones without your best lap.
let chase=![false,'none','medal'].includes(load(chaseKey,true));
const ghostShown=()=>chase&&state==='driving'?ghost:null;
// Camera shake starts off for those who ask their device for less motion.
let shake=load(shakeKey,motion);
if(typeof shake!=='boolean')shake=motion;
// Smoother graphics are a little blurry, for phones and laptops that cannot keep up.
const LOOKS={sharp:'Sharp',smooth:'Smoother'};
let looks=load(looksKey,'sharp');
if(!Object.hasOwn(LOOKS,looks))looks='sharp';
// The touch buttons can change sides, with the steering on the right.
let swap=load(swapKey,false)===true;
const swapTouch=()=>document.body.classList[swap?'add':'remove']('swapped');
swapTouch();
// Touch steering: two arrows, or a thumb that drags. The further it goes from where it came down, the harder the car turns.
const STEERING={arrows:'Arrows',drag:'Drag'};
let steering=load(steeringKey,'arrows');
if(!Object.hasOwn(STEERING,steering))steering='arrows';
// How far the dragging thumb steers, from -1 to 1. Null while there is no such thumb.
let pull=null;
// How readily each of the two steers, in percent. Dragging: how short the way to full lock is, which is REACH pixels at 100%.
// The arrows: how much of the turn comes at once. The rest follows while the arrow is held, over up to EASE seconds.
const SENSE={arrows:{min:30,max:100,usual:100},drag:{min:50,max:200,usual:100}},REACH=50,EASE=.5;
const stored=load(senseKey,{}),sense={arrows:within(stored.arrows,SENSE.arrows),drag:within(stored.drag,SENSE.drag)};
const senseText=()=>sense[steering]+'%'+(sense[steering]===SENSE[steering].usual?' (default)':'');
const senseNote=()=>steering==='drag'?'Higher needs less thumb travel for a full turn.':'Lower eases into a turn while you hold the arrow.';
const reach=()=>REACH*100/sense.drag;
const steerTouch=()=>{pull=null;document.body.classList[steering==='drag'?'add':'remove']('drag-steer');document.body.style.setProperty('--reach',reach()+'px')};
steerTouch();
// How far up the touch controls are, in percent of the way they can go.
const LIFT={min:0,max:100,usual:0};
let lift=within(load(liftKey,LIFT.usual),LIFT),placed;
const liftText=()=>lift+'%'+(lift===LIFT.usual?' (default)':'');
const liftTouch=()=>{document.body.style.setProperty('--raise',lift);document.body.classList[lift?'add':'remove']('raised');document.body.classList[lift>55?'add':'remove']('lifted')};
liftTouch();
// The menu makes way for the controls while they are being moved.
function placing(on){
  clearTimeout(placed);
  if(on)document.body.classList.add('placing');else placed=setTimeout(()=>document.body.classList.remove('placing'),700);
}
const picker=(id,label,list,value,about,look='')=>'<label class="slider'+look+'"><span>'+label+'</span><select id="'+id+'">'+Object.entries(list).map(([key,name])=>'<option value="'+key+'"'+(key===value?' selected':'')+'>'+name+'</option>').join('')+'</select>'+note(about)+'</label>';
const toggle=(id,label,on,about,look='')=>'<label class="slider switch'+look+'"><span>'+label+'<input type="checkbox" role="switch" id="'+id+'"'+(on?' checked':'')+'></span>'+note(about)+'</label>';
// The controls of the settings and the pause menu. The pause menu is a long one, so there they go without their notes.
const slider=(id,label,text,{min,max,step=1},value,about,look='')=>'<label class="slider'+look+'"><span>'+label+'<output id="'+id+'Value">'+text+'</output></span><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'">'+note(about)+'</label>';
const note=text=>text?'<small>'+text+'</small>':'';
const controls=notes=>'<div class="knobs">'+slider('volume','Volume',volumeText(),{min:0,max:100,step:5},muted?0:loud,notes&&'All the way down is mute.')+
  slider('music','Music',musicText(),{...MUSIC,step:5},music,notes&&'All the way down turns it off.')+
  slider('mapSize','Map size',mapText(),{min:MAP.min*100,max:MAP.max*100,step:5},Math.round(mapScale*100),notes&&'You can also drag the top left corner of the map.')+
  slider('fov','Field of view',fovText(),FOV,fov,notes&&'Wider shows more track.')+
  toggle('chase','Ghost',chase,notes&&'Your best lap, as a car to race.')+
  picker('looks','Graphics',LOOKS,looks,notes&&'Smoother runs faster.')+
  toggle('shake','Camera shake',shake,notes&&'Hits and landings.')+
  picker('steering','Touch steering',STEERING,steering,notes&&'With Drag, put your thumb anywhere on that side and slide it. The further, the harder the turn.',' touch-only')+
  slider('sense','Steering sensitivity',senseText(),{...SENSE[steering],step:5},sense[steering],notes&&senseNote(),' touch-only')+
  slider('lift','Height of the controls',liftText(),{...LIFT,step:5},lift,notes&&'Moves the touch controls up the screen.',' touch-only')+
  toggle('swap','Steer on the right',swap,notes&&'Swaps the sides of the touch buttons.',' touch-only')+'</div>';
function bindControls(){
  const bind=(id,text,input,change)=>{const el=$('#'+id);el.oninput=()=>{input(Number(el.value));$('#'+id+'Value').textContent=text()};el.onchange=change;return el};
  // All the way down is mute. Turning the sound on again goes back to how loud it was before.
  const before=loud;
  bind('volume',volumeText,v=>{muted=!v;loud=v||before;volume()},()=>{save(volumeKey,loud);save(mutedKey,muted);sample()});
  bind('music',musicText,v=>{music=v;if(v)initSound();volume()},()=>save(musicKey,music));
  const size=bind('mapSize',mapText,v=>fitMap(v/100),()=>save(mapKey,mapScale));
  // The slider ends where the map stops growing on this screen.
  size.max=Math.max(100,Math.floor(mostMap()*20)*5);size.value=Math.round(mapScale*100);
  bind('fov',fovText,v=>{fov=v},()=>save(fovKey,fov));
  $('#chase').onchange=()=>{chase=$('#chase').checked;save(chaseKey,chase)};
  $('#shake').onchange=()=>{shake=$('#shake').checked;save(shakeKey,shake)};
  $('#looks').onchange=()=>{looks=$('#looks').value;save(looksKey,looks);game?.detail(looks==='sharp')};
  const ease=bind('sense',senseText,v=>{sense[steering]=v;steerTouch()},()=>save(senseKey,sense));
  // Each way of steering has a sensitivity of its own.
  $('#steering').onchange=()=>{
    steering=$('#steering').value;save(steeringKey,steering);steerTouch();
    const {min,max}=SENSE[steering],about=ease.parentElement?.querySelector('small');
    ease.min=min;ease.max=max;ease.value=sense[steering];$('#senseValue').textContent=senseText();
    if(about)about.textContent=senseNote();
  };
  bind('lift',liftText,v=>{lift=v;liftTouch();placing(true)},()=>{save(liftKey,lift);placing(false)});
  $('#swap').onchange=()=>{swap=$('#swap').checked;save(swapKey,swap);swapTouch()};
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
// The largest scale that makes a difference on this screen.
function mostMap(){const now=mapScale,most=mapWidth(MAP.max)/mapWidth(MAP.usual);sizeMap(now);return most}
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
  // The bottom right corner stays put, and the top left one follows the pointer.
  const {wide,high}=state==='home'?{wide:240,high:156}:snug,grow=((drag.x-e.clientX)/wide+(drag.y-e.clientY)/high)*120;
  fitMap((drag.width+grow)/drag.usual);
};
grip.onlostpointercapture=()=>{if(!drag)return;drag=null;document.body.classList.remove('sizing');save(mapKey,mapScale)};
grip.ondblclick=()=>{sizeMap(MAP.usual);save(mapKey,mapScale)};
grip.onkeydown=e=>{
  const way={ArrowUp:1,ArrowLeft:1,ArrowDown:-1,ArrowRight:-1}[e.code];
  if(!way||state!=='home')return;
  e.preventDefault();fitMap(mapScale+way*.1);save(mapKey,mapScale);
};
// The dialog holds a small window, or with the look `page` a menu as big as the screen. `reopen` shows the menu that is open again.
let onClose=()=>{},reopen=null;
function show(html,close=()=>{},look=''){
  keys.clear();pull=null;modal.className=look;content.innerHTML=html;onClose=close;reopen=redraw=null;content.scrollTop=0;
  if(!modal.open)modal.showModal();
  content.querySelector?.('.primary')?.focus({preventScroll:true});
  volume();
}
function hide(){modal.close();const action=onClose;onClose=()=>{};action();if(state==='home'&&!modal.open)leaveLandscape()}
const icon=name=>'<svg><use href="#'+name+'"/></svg>';
const head=(title,sub='')=>'<div class="head"><h2>'+title+'</h2>'+(sub?'<p>'+sub+'</p>':'')+'</div>';
// A menu has the same bar across the top as the title screen. Its buttons say where they go in `data-do`.
function page(on,body,again){
  const place=(to,label)=>'<button data-do="'+to+'"'+(to===on?' aria-current="page"':'')+'>'+label+'</button>',tool=(to,label,look)=>'<button data-do="'+to+'" aria-label="'+label+'" title="'+label+'"'+(to==='audio'?' class="audio"':'')+'>'+icon(look)+'</button>';
  show('<header><svg class="logo" viewBox="0 0 300 40" aria-hidden="true"><use href="#logotype"/></svg><nav class="places" aria-label="Main">'+place('home','Today')+place('pack','Map pack')+(online?place('rooms',roomsLabel()):'')+(day>LAUNCH?place('past','Archive'):'')+(online?place('today','Leaderboards'):'')+'</nav>'+
    '<div class="tools">'+tool('audio',muted?'Enable sound':'Mute sound',muted?'mute':'sound')+tool('stats','Last 30 days','chart')+tool('options','Settings','sliders')+tool('how','How to play','help')+'</div></header>'+body,()=>{},'page');
  reopen=again;
}
content.onclick=e=>{
  const to=e.target.closest?.('[data-do]')?.dataset.do;
  if(!to)return;
  if(to==='home')hide();
  else if(to==='audio')$('#audio').onclick();
  else if(['pack','rooms','past','today'].includes(to)){onClose=()=>{};$('#'+to).onclick()}
  // A small window opened from a menu leads back to it.
  else{const back=reopen;$('#'+to).onclick();const close=onClose;onClose=()=>{close();back?.()}}
};
modal.oncancel=e=>{e.preventDefault();hide()};
modal.onclose=()=>volume();
$('#dismiss').onclick=hide;
const targetParams=new URLSearchParams(location.hash.slice(1));
const rival=Number(targetParams.get('beat')),linked=Number(targetParams.get('day')),sameDay=linked===day;
if(Number.isSafeInteger(rival)&&rival>0&&rival<86400000){
  $('#target').hidden=false;
  $('#target').textContent=sameDay?'Your friend’s time to beat: '+fmt(rival):linked>=LAUNCH&&linked<day?'That challenge has ended. Its track is in the archive.':'That challenge has ended. Try today’s track.';
}
// A challenge link: the lap to beat, on the track with the seed or the day `on`.
const dare=readChallenge(targetParams.get('challenge')??'',targetParams);
if(dare)dare.on=tracks[dare.id]?.course.day??dare.id;
// The five minutes: a bar for each, emptying from the right, or the same as a ring.
const minute=(left,i)=>Math.min(1,Math.max(0,left/60-i));
const bars=left=>'<div class="bars">'+[0,1,2,3,4].map(i=>'<i style="--left:'+Math.round(minute(left,i)*100)+'%"></i>').join('')+'</div>';
function ring(left){
  const round=2*Math.PI*27,full=round/5-4,arc=(i,size,look)=>size>0?'<circle class="'+look+'" cx="32" cy="32" r="27" stroke-dasharray="'+size.toFixed(1)+' '+(round-size).toFixed(1)+'" transform="rotate('+(i*72-88)+' 32 32)"/>':'';
  return '<svg class="ring" viewBox="0 0 64 64" aria-hidden="true">'+[0,1,2,3,4].map(i=>arc(i,full,'off')+arc(i,full*minute(left,i),'on')).join('')+'</svg>';
}
function homeUI(){
  runs=load(storageKey,[]);
  const left=leftOf(runs),b=bestOf(runs);
  $('#attempts').innerHTML=left?'<b>'+clockText(left)+'</b><span>'+(left<SESSION?'Time left':'Driving time')+'</span>'+bars(left):'<b>Time used</b><span>Free laps count on the All laps board</span>';
  $('#start span').textContent=left?(left<SESSION?'Continue':'Start race'):'Free play';
  $('#record').hidden=!runs.length;$('#today').hidden=$('#rooms').hidden=!online;
  $('#mine').innerHTML=b==null?(runs.length?'No time yet':'Times to beat'):'Your best <b>'+fmt(b)+'</b>';
  $('#start').disabled=$('#pack').disabled=$('#rooms').disabled=$('#past').disabled=$('#today').disabled=!game;
  $('#past').hidden=day<=LAUNCH;
  medalUI();claimUI();spotUI();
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
  for(const d of kept.splice(GHOSTS)){const old=load(pastKey(d),null);if(old)save(pastKey(d),{...old,frames:[],splits:[],log:undefined})}
  save(shelfKey,kept);
}
// The best laps of a day that is over, ranked and in free play, go on to its track in the archive.
for(const key of ['apex.v3.ghost','apex.v3.free']){
  const lap=load(key,null);
  if(!(lap?.day<day))continue;
  if(lap.day>=LAUNCH&&Number.isFinite(lap.ms)&&Array.isArray(lap.frames))shelve(lap);
  save(key,null);
}
// The ladder shows the targets. On map cards only earned medals are filled.
const disc=(m,won=true)=>'<i class="disc'+(won?'':' open')+'" style="--medal:'+m.color+'" role="img" aria-label="'+m.label+'" title="'+m.label+'"></i>';
// Bronze, silver, gold. The Apex medal only appears once it is won.
const discs=(won,pace)=>[3,2,1,0].filter(i=>i||won===0).map(i=>disc(pace[i],won>=0&&i>=won)).join('');
// The four medal times from slow to fast: those won, the one to go for, and the Apex time kept secret.
function ladder(ms,pace){
  const have=medalFor(ms,pace.map(m=>m.ms));
  return '<div class="ladder">'+[3,2,1,0].map(i=>{
    const won=have>=0&&i>=have;
    return '<div class="'+(won?'won':'')+'"><span>'+(i||won?disc(pace[i])+'<span>'+pace[i].label+(won?' <em aria-label="Won">✓</em>':'')+'</span>':'<i class="locked"></i>Hidden')+'</span><b>'+(i||won?brief(pace[i].ms):'?')+'</b></div>';
  }).join('')+'</div>';
}
const brief=ms=>fmt(ms).slice(0,-2);
function medalUI(){
  const {pace}=tracks.race;
  $('#medals').innerHTML=pace?ladder(bestOf(runs),pace):'Setting medal times…';
}
// The next medal you have not reached yet.
function nextMedal(ms,pace=track.pace){
  if(!pace)return null;
  const have=medalFor(ms,pace.map(m=>m.ms));
  return have<0?pace[3]:have>0?pace[have-1]:null;
}
// Above zero while the volume slider lets its new setting be heard. The menus have only the music otherwise.
let sampling=0;
function volume(){
  const on=!muted&&(sampling||['driving','lights','finished','replay','spectating'].includes(state));
  // Squared, because that is closer to how loud it sounds.
  sound?.listener.setMasterVolume(on?.65*(loud/100)**2:0);
  const level=muted?0:(loud/100*music/100)**2;
  if(level)band?.play(tuneFor(course.setting.id));
  // The drums come in as the lights go green, and wait while a menu is open.
  band?.mix(level,!modal.open&&!reel?.held&&['driving','finished','replay','spectating'].includes(state));
  for(const b of document.querySelectorAll('.audio')){b.innerHTML=icon(muted?'mute':'sound');b.title=muted?'Enable sound':'Mute sound';b.setAttribute('aria-label',b.title)}
}
// Whose car the camera is on: the player's own, or the one being watched after a knockout.
const carShown=()=>heat?.eye?.paint??paint;
function initSound(){
  if(!sound&&(window.AudioContext||window.webkitAudioContext)){
    try{
      sound=new GameAudio();sound.init(game.cam,game.cars[carShown()].container);sfx=new Sfx(sound.listener);band=new Music(sound.listener.context);
    }catch{sound=sfx=band=null}
  }
  if(sound){
    const player=game.cars[carShown()].container;
    if(sound.target!==player){
      for(const child of [...sound.target.children])if(child.isAudio||child.type==='Audio'||child.type==='PositionalAudio')player.add(child);
      sound.target=player;
    }
    sound.listener.context.resume();
  }
  volume();
}
// Browsers allow no sound before the first click or key, so the music of the title screen starts with that.
// Some keys do not count, Escape for one, so it goes on trying until there is sound.
function firstSound(){
  if(!game||muted||!music)return;
  if(sound?.listener.context.state!=='running')return initSound();
  for(const type of ['click','keydown'])document.removeEventListener(type,firstSound,true);
}
for(const type of ['click','keydown'])document.addEventListener(type,firstSound,true);
function sample(){
  if(muted||!game)return;
  sampling++;initSound();volume();sfx?.cone(1);
  setTimeout(()=>{sampling--;volume()},700);
}
$('#audio').onclick=()=>{muted=!muted;save(mutedKey,muted);if(!muted&&game)initSound();volume()};
volume();
// The menus between two maps keep the phone in landscape, so it does not turn twice.
function toHome(menu=false){
  keep();state='home';reel=null;keys.clear();enter('race');game?.reset();
  document.body.classList.remove('driving','moving','replay','spectating');$('#race').hidden=true;if(!menu)leaveLandscape();
  fit();homeUI();volume();countdown();
}
function setPip(i,name){if(pips.children[i])pips.children[i].className=name}
// The clock of the five minutes, or what is being driven where there is none. Written only when it changes.
let clockShown;
function clockUI(fresh=false){
  const ranked=mode==='race'&&!reel,left=ranked?clockLeft():0;
  const [title,note]=reel?['Replay','']:mode==='room'?[roomTitle(),'']:!ranked?[mode==='free'?'Free play':course.name,'']:left>0?[clockText(left),'left']:['Final lap',''],now=title+note;
  if(now===clockShown&&!fresh)return;
  clockShown=now;$('#clock').className=ranked&&left<=60||mode==='room'&&heat.limit-run.time<=15?'low':'';
  $('#trial').textContent=title;$('#left').textContent=note;
}
function setHud(){
  $('#time').textContent=racing()?roomTime():fmt(Math.round(run.time*1000));
  if(state!=='home')clockUI();
  $('#speed b').textContent=Math.round(run.speed*10);
  $('#progress i').style.width=Math.min(100,Math.max(0,run.d/course.length*100))+'%';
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
  const el=$('#charge'),on=['driving','replay'].includes(state)&&run.drifting&&run.rules?.boost!==false;
  el.hidden=!on;if(!on||!game?.project)return;
  const [x,y]=game.project(shown.x,shown.y,shown.z);
  el.style.transform='translate('+x.toFixed(1)+'px,'+(y+34).toFixed(1)+'px) translateX(-50%)';
  [...el.children].forEach((bar,i)=>{const lo=i?CHARGE[i-1]:0;bar.style.setProperty('--f',Math.max(0,Math.min(100,(run.charge-lo)/(CHARGE[i]-lo)*100))+'%')});
}
function grid(next=mode){
  keep();
  // Driving alone is leaving the room: the others would wait for a car that never comes.
  if(party){leaveRoom();toast('You left the room.')}
  if(tracks[next].course===daily&&dayKey()!==day){location.reload();return}
  // Free play is for after the five minutes.
  if(next==='free'&&leftOf(load(storageKey,[])))next='race';
  mode=next;enter(mode);homeUI();sound?.quiet();
  if(mode==='race'&&!leftOf(runs))return results();
  state='grid';keys.clear();pressedAt=null;accum=0;game.reset();
  $('#race').hidden=false;document.body.classList.add('driving');document.body.classList.remove('moving');
  // Show the controls on the grid, then clear them when the car starts moving.
  $('#retryKey').hidden=$('#retry').hidden=false;
  clockUI(true);lineUp();
  $('#prompt').textContent=touch||matchMedia('(pointer: coarse)').matches?'Tap Drift to start':'Press ↑ or W to start';
  $('#prompt').classList.add('hint');
  $('#hint').textContent=mode==='race'?'The clock runs while you drive. Your best lap counts.':mode==='free'?'Free play. Your five minutes stand.':course.tip;
  $('#lights').hidden=true;$('#delta').className='';$('#floats').innerHTML='';
  for(let i=0;i<course.corners.length;i++)setPip(i,'');
  setHud();initSound();
}
function lineUp(){
  const own=readGhost(),goal=nextMedal(own?.ms??null);
  ghost=own;toBeat=own?{...own,label:'your best'}:goal;
  const ref=(label,time)=>'<span>'+label+' <b>'+time+'</b></span>';
  $('#best').innerHTML=(dare?.on===course.day?ref(esc(dare.by??'Challenge'),fmt(dare.ms)):'')+(own?ref('Best',fmt(own.ms)):'')+(goal?ref(goal.label,brief(goal.ms)):'');
}
function locked(callback){
  return navigator.locks?.request?navigator.locks.request(storageKey,callback):callback();
}
const LIGHTS=1.8;   // seconds. The countdown of a room, in server/src/room.js, has to be longer
function lights(){
  state='lights';clock=LIGHTS;accum=0;pressedAt=null;prev=performance.now();
  $('#prompt').classList.remove('hint');$('#prompt').textContent='';
  $('#hint').textContent=run.rules?.launch===false?'':touch?'Tap Drift as the lights go green for a perfect launch':'Let go, then hit the gas as the lights go green';
  $('#lights').hidden=false;$('#lights').className='plate';[...$('#lights').children].forEach(l=>l.className='');
  volume();
}
function start(){
  if(state!=='grid'||mode==='room')return;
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
  if(!grade||run.rules?.launch===false)return;
  run.launch(grade);tape.launch(run.ticks,grade);launched(grade);
}
function launched(grade){
  sfx?.boost(grade);game.event({type:'boost',tier:grade===2?2:1},run);
  float(grade===2?'Perfect launch!':'Good launch',grade===2?'#ff9d2e':'#4cc3ff');
}
function gasPressed(){
  if(state==='lights')pressedAt=clock;
  else if(state==='driving'&&pressedAt!=='used'&&run.time<.34)launch(run.time);
}
function finish(){
  if(mode==='room')return crossed();
  state='finished';last=null;keys.clear();finishHold=1.1;
  const ms=Math.round(run.time*1000),cones=run.cones.join(''),own=readGhost(),{pace}=track;
  const better=!own||ms<own.ms,medal=pace?medalFor(ms,pace.map(m=>m.ms)):-1;
  game.event({type:'finish'},run);sfx?.medal(better||medal>=0&&medal<3);
  $('#prompt').textContent=fmt(ms);$('#prompt').classList.add('hint');$('#hint').textContent='';
  if(better&&run.frames.length<4000){const lap={day:course.day,ms,cones,frames:run.frames,splits:run.splits,rules:RULES,log:tape.log};if(track.past)shelve(lap);else save(track.ghostKey,lap)}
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
const coneRow=cones=>{const hit=[...cones].filter(c=>c==='1').length;return '<div class="apexes">'+[...cones].map(c=>'<i class="'+(c==='1'?'hit':'')+'"></i>').join('')+'<span>'+hit+' of '+cones.length+' apexes</span></div>'};
const leftRow=(left,more)=>'<div class="left">'+ring(left)+'<b>'+(left?clockText(left)+' left':'Time used')+'</b><span>'+more+'</span></div>';
// score is set right after a lap. Without it this is the day's summary.
function results(score,previous,cones){
  runs=load(storageKey,[]);
  const {pace}=track;
  // A lap on a map, on a past day's track or in free play is `loose`: it shows by itself, not with the day's five minutes.
  const loose=score!=null&&mode!=='race',{menu}=track,onMap=loose&&!!menu,best=bestOf(runs),left=leftOf(runs),shown=score??best;
  const done=runs.filter(r=>r.ms!=null).length,goal=nextMedal(shown);
  const headline=score!=null?(previous==null||score<previous?(previous==null?'Lap complete':'New best!'):'Lap complete'):left?'Your laps':'Daily results';
  // The player's best here is what a challenge asks a friend to beat, and what counts against one.
  const own=loose?Math.min(score,previous??Infinity):best,foe=dare?.on===course.day?dare:!loose&&sameDay&&rival>0?{ms:rival}:null;
  const notes=[];
  if(score!=null&&previous!=null)notes.push(score===previous?'You matched your best.':(Math.abs(previous-score)/1000).toFixed(3)+' s '+(score<previous?'faster than':'behind')+' your best.');
  if(goal&&shown!=null)notes.push(((shown-goal.ms)/1000).toFixed(2)+' s to '+goal.label+'.');
  if(foe&&own!=null){const who=foe.by?esc(foe.by):'your friend';notes.push(own<foe.ms?'You beat '+who+' by '+((foe.ms-own)/1000).toFixed(3)+' s.':own===foe.ms?'You tied '+who+'.':(foe.by?who:'Your friend')+' is '+((own-foe.ms)/1000).toFixed(3)+' s ahead.')}
  const row=cones??runs.find(r=>r.ms!=null&&r.ms===best)?.cones;
  // On a ranked lap that was not the best, the best is worth a word.
  if(!loose&&score!=null&&best!=null&&best<score)notes.push('Best today '+fmt(best)+'.');
  const from=loose?track:tracks.race;
  const challenge=(own==null?'':'<div class="acts">'+(watchable(from)?'<button class="secondary" id="watch">'+WATCH+'</button>':'')+'<button class="secondary" id="dare">Challenge a friend</button></div>')+'<div id="copy"></div>';
  const subtitle=onMap?course.name+', '+course.idea:loose?course.name+', Free play':'<span class="day-number">Daily #'+roundNumber(day)+'</span>'+course.name;
  show('<div class="head">'+subtitle+'</div><div class="lap"><div class="own">'+
    '<div><h2>'+headline+'</h2><div id="score">'+(shown==null?'No time':fmt(shown))+discFor(shown,pace)+'</div>'+(notes.length?'<p>'+notes.join(' ')+'</p>':'')+'</div>'+
    (pace?ladder(shown,pace):'')+(row?coneRow(row):'')+
    (loose?'':leftRow(left,done+(done===1?' lap finished':' laps finished')))+
    (loose?'<div class="acts"><button class="primary" id="again">'+icon('flag')+'Again (R)</button>'+(onMap?'<button class="secondary" id="others">'+track.back+'</button>':'<button class="secondary" id="recap">Today’s results</button>')+'</div>'+challenge:
      (left?'':'<p>Your five minutes are used, so today’s track is open for free play. Laps there do not change your result. The next track opens somewhere else in the house at midnight UTC.</p>')+
      '<div class="acts"><button class="primary" id="'+(left?'again':'free')+'">'+icon('flag')+(!left?'Free play':score!=null?'Next lap (R)':'Continue')+'</button><button class="secondary" id="share">Share result</button></div>'+challenge+(left?'<button class="text" id="end">End the session early</button>':''))+'</div>'+
    (online?'<div class="field"><div id="join"></div><div id="standing"></div><div id="board"></div></div>':'')+'</div>',()=>{toHome();setHud()},online?'result':'result solo');
  const go=next=>()=>{onClose=()=>{};modal.close();goLandscape();grid(next)};
  if($('#again'))$('#again').onclick=go(loose?mode:'race');
  if($('#free'))$('#free').onclick=go('free');
  if($('#recap'))$('#recap').onclick=()=>results();
  if($('#others'))$('#others').onclick=()=>{onClose=()=>{};menu()};
  if($('#share'))$('#share').onclick=share;
  if($('#watch'))$('#watch').onclick=()=>toReplay(from,()=>results(score,previous,cones));
  if($('#dare'))$('#dare').onclick=()=>copy(challengeLink({id:course.id??course.day,ms:own,by:player?.name}),$('#dare'),'Challenge link copied');
  // Giving up the rest of the clock opens free play.
  if(left&&$('#end'))$('#end').onclick=()=>{
    $('#end').textContent='Confirm: gives up the '+clockText(left)+' you have left';
    $('#end').onclick=()=>{const now=load(storageKey,[]);save(storageKey,[...now,{id:'end',ms:null,t:leftOf(now)}]);results()};
  };
  if(online)fillBoard(!loose?tracks.race:track.past?finals(course)[1]:track,5);
}
// Offline and local copies link to the public game.
function share(){
  const best=bestOf(runs);
  const hosted=/^https?:$/.test(location.protocol)&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const url=(hosted?location.origin+location.pathname:GAME_URL)+'#day='+day+(best!=null?'&beat='+best:'');
  return copy(shareText(daily,runs,tracks.race.pace?.map(m=>m.ms)??[],url),$('#share'),'Copied to clipboard');
}
async function copy(text,button,done){
  try{await navigator.clipboard.writeText(text);button.textContent=done}
  catch{
    $('#copy').innerHTML='<textarea readonly aria-label="Text to copy"></textarea>';
    const area=$('#copy textarea');area.value=text;area.select();
  }
}
function pause(){
  if(racing())return raceMenu();
  if(state==='grid'||state==='starting'){if(track.menu)track.menu();else{toHome();setHud()}return}
  if(!['driving','lights'].includes(state))return;
  const before=state;state='paused';sound?.quiet();volume();
  // The clock of the five minutes stands still with the car. Once it has run out, the lap being driven is the last.
  const ranked=mode==='race',{menu,back}=track,packed=!!menu,last=ranked&&clockLeft()<=0;
  keep(null,false);
  const time=fmt(Math.round(run.time*1000));
  show(head('Paused',course.name+', '+time+' into the lap')+'<div class="in">'+(ranked?'<div class="left">'+ring(clockLeft())+'<span><b>'+(last?'Final lap':clockText(clockLeft())+' left today')+'</b>'+(last?'Your time is up, but this lap still counts.':'The clock stands still while you are here.')+'</span></div>':'<div class="left"><span><b>'+(packed?course.idea:'Free play')+'</b>Drive as many laps as you like.</span></div>')+
    '<button class="primary" id="resume">Resume</button>'+(last?'':'<button class="secondary" id="restart">Restart the lap (R)</button>')+(packed?'<button class="secondary" id="others">'+back+'</button>':'')+'<button class="secondary" id="quit">'+(last?'Give up the final lap':'Back to the title screen')+'</button><div class="rule">'+controls(false)+'</div></div>',()=>{
    prev=performance.now();state=before;volume();
  });
  bindControls();
  $('#resume').onclick=hide;
  const leave=action=>{onClose=()=>{};modal.close();action()};
  if(!last)$('#restart').onclick=()=>leave(()=>grid(mode));
  if(packed)$('#others').onclick=()=>{onClose=()=>{};menu()};
  const quit=()=>leave(()=>{toHome();setHud()});
  $('#quit').onclick=last?()=>{$('#quit').textContent='Confirm: this lap will not count';$('#quit').onclick=quit}:quit;
}
$('#stop').onclick=pause;
$('#record').onclick=()=>results();
$('#today').onclick=$('#spot').onclick=()=>boards('race');
$('#start').onclick=()=>{goLandscape();grid(leftOf(runs)?'race':'free')};
// The map menu. A lap in progress on a map is dropped, since nothing there is ranked.
function toMaps(){
  toHome(true);setHud();
  page('pack','<div class="body pack"><div class="title"><div><h2>Map pack</h2><p>Six rooms. Unlimited laps.</p></div>'+(online?'<button class="secondary" id="boards">Map leaderboards</button>':'')+'</div><div class="maps">'+maps.map(m=>{
    const {pace}=tracks[m.id],own=readGhost(tracks[m.id]),won=medalFor(own?.ms??null,pace.map(p=>p.ms)),goal=nextMedal(own?.ms??null,pace);
    return '<button class="map-card sheet tinted map-'+m.id+'" id="map-'+m.id+'" style="--tint:'+m.tint+'"><span class="cap"><span><strong>'+m.name+'</strong><span>'+m.idea+'</span><small>'+(m.length*METRES).toFixed(1)+' m, '+m.turns+' turns</small></span>'+picture(m)+'</span>'+
      '<span class="facts"><span><span class="kv"><span>Your best</span><b>'+(own?fmt(own.ms):'No time')+'</b></span>'+(online?'<span class="kv" id="world-'+m.id+'"></span>':'')+'</span>'+
      '<span class="foot"><span class="discs" aria-label="'+(won<0?'No medal':pace[won].label+' medal')+'">'+discs(won,pace)+'</span><span>'+(goal?'Next: '+goal.label+' '+brief(goal.ms):'All medals won')+'</span>'+(online?'<b id="rank-'+m.id+'"></b>':'')+'</span></span></button>';
  }).join('')+'</div></div>',toMaps);
  // The record on each map, and where the player stands.
  const world=()=>{
    for(const {id} of maps){
      const w=glimpse[id],el=$('#world-'+id),spot=$('#rank-'+id);
      if(!w||!el||!spot)continue;
      el.innerHTML=w.best?'<span>Record, '+(w.best.you?'you':esc(w.best.name))+'</span><b>'+fmt(w.best.ms)+'</b>':'<span>Record</span><b>None yet</b>';
      spot.textContent=w.me?'#'+w.me.rank+' of '+w.total:drivers(w.total);
    }
  };
  if(online){$('#boards').onclick=()=>boards(maps[0].id);world();glance(maps.map(m=>m.id),world)}
  for(const m of maps)$('#map-'+m.id).onclick=()=>depart(m.id,$('#map-'+m.id+' strong'));
}
$('#pack').onclick=()=>toMaps();
// Leave the menu for a track. A room is only built once someone goes there, so give the label a moment to show.
function depart(id,label,go=()=>grid(id)){
  if(modal.className.includes('busy'))return;
  goLandscape();
  modal.className+=' busy';label.textContent='Loading…';
  setTimeout(()=>{modal.className='';if(!modal.open)return;onClose=()=>{};modal.close();go()},40);
}

// Watching the best lap on a track again, through the racing camera. `reel` is there meanwhile: the `lap`, the `play` that drives it,
// `back` to open the menu it was picked from, and `was` for how things stood there. Nothing in a replay is saved or sent.
const WATCH='Watch your best lap';
let reel=null;
const watchable=from=>{const lap=readGhost(from);return lap?.log||lap?.frames.length>1?lap:null};
const toReplay=(from,back)=>depart(from.id,$('#watch'),()=>watch(from,back));
function watch(from,back){
  const was={state,mode,id:track.id,run,tape};
  reel={lap:watchable(from),was,back};state='replay';mode=from.id;keys.clear();ghost=toBeat=null;enter(from.id);
  $('#race').hidden=false;document.body.classList.add('driving','moving','replay');
  $('#lights').hidden=true;$('#hint').textContent='';$('#delta').className='';
  $('#best').innerHTML='<span>Your best <b>'+fmt(reel.lap.ms)+'</b></span>';
  clockUI(true);initSound();spool();
}
// From the start.
function spool(){
  reel.play=playback(course,reel.lap);
  if(!reel.play)return unspool();
  run=shown=reel.play.run;last=null;accum=0;game.reset();
  $('#prompt').textContent=$('#floats').innerHTML='';
  for(let i=0;i<course.corners.length;i++)setPip(i,'');
  hold(false);setHud();
}
function hold(on=!reel.held){
  reel.held=on;$('#replay-hold span').textContent=on?'Play':'Pause';
  if(on)sound?.quiet();
  volume();
}
// Back to where it was picked, with everything as it was.
function unspool(){
  const {was,back}=reel;
  reel=null;sound?.quiet();$('#prompt').textContent=$('#floats').innerHTML='';
  if(was.state==='home')toHome(true);
  else{enter(was.id);({run,tape,state}=was);shown=run;game.reset();document.body.classList.remove('replay')}
  mode=was.mode;setHud();volume();back();
}
function turn(dt){
  if(reel.held)return;
  if(run.finished){if(coast(dt))unspool();return}
  accum+=dt;advance(()=>reel.play.step());
  sound?.update(Math.min(dt,.09),run.speed/TOP_SPEED,reel.play.input.z,run.air?0:game.cars?.[paint]?.driftIntensity??0);
  setHud();
  if(!run.finished)return;
  last=null;finishHold=1.6;game.event({type:'finish'},run);
  $('#prompt').textContent=fmt(reel.lap.ms);$('#prompt').classList.add('hint');
}
for(const [id,act] of [['hold',()=>hold()],['rewind',spool],['leave',unspool]]){
  const b=$('#replay-'+id);
  b.onmousedown=e=>e.preventDefault();   // no focus, or Space would press it as well
  b.onclick=act;
}

// Multiplayer rooms. A `party` is the connection to a room, and `heat` the race being driven there. The server says what happens next
// and everyone's browser follows: each time it speaks, `onRoom` gets the whole state of the room. Nothing driven here counts anywhere else.
const rulesKey='apex.room.rules',seatKey='apex.room',LOOK=8000;
const racing=()=>mode==='room'&&state!=='home';
// The seat belongs to this tab, so a reload gets it back while a second tab is another driver.
const seat={
  get(){try{return JSON.parse(sessionStorage.getItem(seatKey))}catch{return null}},
  set(value){try{if(value)sessionStorage.setItem(seatKey,JSON.stringify(value));else sessionStorage.removeItem(seatKey)}catch{}},
};
const ordinal=n=>n+(['th','st','nd','rd'][n]??'th');
const swatch=paint=>'<i class="swatch" style="--paint:'+garage[paint][1]+'"></i>';
let toasted;
function toast(text){
  clearTimeout(toasted);$('#toast').textContent=text;$('#toast').hidden=!text;
  if(text)toasted=setTimeout(()=>{$('#toast').hidden=true},5000);
}
const roomsLabel=()=>party?'Room '+party.code:'Rooms';
const roomsOpen=()=>modal.open&&reopen===toRooms;
let inside=false;
function toRooms(){
  if(state!=='home'||mode==='room'){toHome(true);mode='race';setHud()}
  if(party)drawRoom();else door();
}
$('#rooms').onclick=()=>toRooms();
// Outside: make a room, or go into one. `invite` is the code from a link.
function door(problem='',invite='',locked=false){
  inside=false;
  const back=seat.get()?.code,code=invite||(back??'');
  page('rooms','<div class="body rooms"><div class="title"><div><h2>Rooms</h2><p>Race others live, '+DRIVERS.min+' to '+DRIVERS.max+' drivers.</p></div></div><p class="notice" id="notice" role="status">'+esc(problem)+'</p>'+
    '<div class="outside'+(code?' asked':'')+'"><section class="sheet lounge"><h3>Open rooms</h3><div id="list"><p class="quiet">Looking for rooms…</p></div></section><section class="sheet doors"><label class="slider"><span>Your name</span><input type="text" id="nick" maxlength="16" value="'+esc(player?.name??'')+'" placeholder="Pick a name" autocomplete="nickname"><small id="nickNote" role="status"></small></label>'+
    '<div class="door"><h3>'+(locked?'Password needed':invite?'You’re invited':'Join a room')+'</h3><p>'+(locked?'Ask the host for it.':invite?'Your friend’s room is waiting.':'Type the five letters, if a friend gave you some.')+'</p><div class="name"><input type="text" id="code" maxlength="8" value="'+esc(code)+'" placeholder="Code" aria-label="Room code" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="'+(invite?'primary':'secondary')+'" id="enter">Join</button></div>'+(locked?'<input type="password" id="word" maxlength="'+SECRET+'" placeholder="Password" aria-label="Password of the room" autocomplete="off">':'')+'</div>'+
    '<div class="door"><h3>Make a room</h3><p>It shows under Open rooms, where anyone can join. With a password, only those who know it can.</p><input type="password" id="newWord" maxlength="'+SECRET+'" placeholder="Password (optional)" aria-label="Password for the room, optional" autocomplete="new-password"><button class="'+(invite?'secondary':'primary')+'" id="make">Create room</button></div></section></div></div>',toRooms);
  look(room=>{
    if(!named())return;
    if(room.locked)door('',room.code,true);else join(room.code);
  });
  const named=()=>setName($('#nick').value)||($('#nickNote').textContent='Names are 2 to 16 letters, digits or spaces.',$('#nick').focus(),false);
  $('#enter').onclick=()=>{
    const code=codeOf($('#code').value);
    if(!code){$('#notice').textContent='A code is five letters, such as KRTWB.';$('#code').focus();return}
    if(named())join(code,locked?passwordOf($('#word').value):null);
  };
  for(const box of [$('#code'),locked&&$('#word')])if(box)box.onkeydown=e=>{if(e.key==='Enter')$('#enter').onclick()};
  if(locked)$('#word').focus();
  $('#make').onclick=async()=>{
    if(!named())return;
    const button=$('#make'),password=passwordOf($('#newWord').value);button.disabled=true;button.textContent='Creating…';
    try{const {code}=await makeRoom({...rulesOf(load(rulesKey,null)),password});if(roomsOpen()&&!party)join(code,password)}
    catch(e){if(roomsOpen()&&!party)door(e.status===429?'Too many tries. Wait a minute.':'The room server is out of reach. Try again in a moment.')}
  };
}
// The list of open rooms, asked for again every few seconds for as long as it is on the screen.
let asking=0;
async function look(enter){
  const mine=++asking,here=()=>mine===asking&&roomsOpen()&&!party;
  let shown;
  const draw=html=>{
    if(html===shown)return;
    const focus=document.activeElement?.id;
    $('#list').innerHTML=shown=html;
    if(focus?.startsWith('join-'))$('#'+focus)?.focus?.({preventScroll:true});
  };
  while(here()){
    if(!document.hidden)try{
      const {rooms}=await openRooms();
      if(!here())return;
      draw(rooms.length?'<ul>'+rooms.map(roomRow).join('')+'</ul>':'<p class="quiet">Nobody has a room open right now. Make one and it shows up here.</p>');
      for(const r of rooms)$('#join-'+r.code).onclick=()=>enter(r);
    }catch{if(here())draw('<p class="quiet">The list of rooms is out of reach. Trying again…</p>')}
    await new Promise(done=>setTimeout(done,LOOK));
  }
}
function roomRow({code,host,mode,maps:ids,laps,minutes,size,here,racing,locked}){
  const names=ids.map(id=>maps.find(m=>m.id===id)?.name??id),full=here>=size;
  const rules=[MODES.find(m=>m[0]===mode)?.[1],timed(mode)?minutes+' min':mode==='race'&&laps+(laps===1?' lap':' laps'),names.length>3?names.length+' maps':names.join(', ')].filter(Boolean).join(' · ');
  return '<li><div><strong>'+esc(host)+'</strong><small>'+esc(rules)+'</small></div><div class="state"><b>'+here+' of '+size+'</b><small>'+(locked?'Password · ':'')+(racing?'Racing':'Lobby')+'</small></div><button class="secondary" id="join-'+code+'" aria-label="Join the room of '+esc(host)+'"'+(full?' disabled':'')+'>'+(full?'Full':'Join')+'</button></li>';
}
function join(code,password=null){
  leaveRoom();
  const kept=seat.get(),pass=kept?.code===code?kept.pass:newKey();
  seat.set({code,pass});
  party=new Party({code,pass,name:player.name,paint,password},{room:onRoom,move:onMove,
    lost:()=>{if(racing())toast('Connection lost. Trying again…');else if(roomsOpen())drawRoom()},
    over:(words,why)=>{
      // The first time that is news. After that it was the wrong one.
      const locked=why==='locked';if(locked&&password)words='That is not the password of this room.';
      party=heat=null;seat.set(null);navUI();if(racing()||roomsOpen()){if(racing())toHome(true);mode='race';door(words,locked?code:'',locked)}else toast(words)}});
  navUI();
  if(modal.open)toRooms();
}
function leaveRoom(){
  if(!party)return;
  party.leave();party=heat=null;seat.set(null);navUI();
}
// The tab says which room you are in, wherever you go from there.
function navUI(){for(const b of document.querySelectorAll('[data-do=rooms],#rooms'))b.textContent=roomsLabel()}
function onRoom(r){
  const me=r.racers[r.you],key=r.series+'.'+r.race,{rules}=r;
  if(r.host===r.you&&r.phase==='lobby')save(rulesKey,r.rules);
  r.next=r.wait?performance.now()+r.wait:null;
  if(r.phase==='loading'&&me&&!me.out&&heat?.key!==key)return raceUp(r,key);
  if(heat?.on&&heat.key===key&&racing()){
    if(party.tries===0&&!$('#toast').hidden)toast('');
    const out=[];
    for(const p of heat.rivals.values()){const now=r.racers[p.id],was=p.gone;p.gone=!now||!!now.out||!r.players.some(q=>q.id===p.id&&q.here);if(!was&&now?.out)out.push(p.name)}
    // Messages can get lost along with the connection, so say again what the server does not know yet.
    if(r.phase==='loading'&&heat.ready&&!me?.ready)party.send({t:'ready'});
    if(r.phase==='racing'&&me&&me.ms==null&&!me.out){
      for(const lap of heat.laps.slice(me.laps))party.send(lap);
      if(heat.ms!=null)party.send(result());
    }
    if(r.phase==='racing')heat.green??=party.local(r.green);
    gridUI();
    // So does a race for a car that gets nowhere.
    if(me?.out==='idle'&&!pending){
      if(state==='grid')return backToRoom();
      if(['lights','driving'].includes(state))done('Out','No headway for '+HEADWAY.time/1000+' seconds',false,rules.mode==='knockout'?spectate:backToRoom);
    }
    // A knockout ends for each driver when the server says so.
    if(rules.mode==='knockout'&&!pending&&['lights','driving'].includes(state)&&me){
      if(me.out==='last')done('Out','Last on lap '+me.on,false,spectate);
      else if(r.phase==='scores'&&!me.out)done('You win!','The last one left',true);
    }
    if(state==='spectating')spectated(r,out);
    // It is over. If the player has just crossed the line, that is shown first.
    if((r.phase==='scores'||r.phase==='lobby')&&!pending)backToRoom();
    return;
  }
  // The page was loaded again in the middle of a race, and the car is no longer there.
  if(r.phase==='racing'&&me&&me.ms==null&&!me.out)party.send({t:'out'});
  if(roomsOpen())drawRoom();
}
function onMove(data){const p=unpack(data);if(p)heat?.rivals.get(p.seat)?.take(p)}
// Leave whatever menu is open and go to the grid. A room is only built once someone goes there, so give the words a moment to show.
function raceUp(r,key){
  const {rules}=r,next=maps.find(m=>m.id===r.order[r.race]),mine=heat={key,rules,course:next,green:null,ms:null,best:null,sent:0,way:{d:null,at:0},nudge:'',ready:false,on:true,rivals:new Map(),laps:[],limit:timed(rules.mode)?rules.minutes*60:Infinity,of:r.order.length,race:r.race+1};
  for(let i=0;i<3&&modal.open;i++)hide();
  onClose=()=>{};modal.close();pending=null;goLandscape();
  if(state!=='home')toHome(true);
  // On a phone the gas is automatic, and here nobody has to tap to start.
  if(matchMedia('(pointer: coarse)').matches)touch=true;
  mode='room';state='grid';keys.clear();pressedAt=null;accum=0;ghost=toBeat=null;run=shown=new Run(course);last=null;
  $('#race').hidden=false;document.body.classList.add('driving');document.body.classList.remove('moving');
  $('#prompt').textContent=next.name;$('#prompt').classList.add('hint');$('#hint').textContent='Loading…';
  $('#lights').hidden=$('#retryKey').hidden=$('#retry').hidden=true;$('#delta').className='';$('#floats').innerHTML=$('#tags').innerHTML='';
  $('#best').innerHTML='<span>'+next.name+'</span>'+(rules.mode==='race'?'':'<span>'+modeName(rules.mode)+'</span>')+(mine.of>1?'<span>Race <b>'+mine.race+' of '+mine.of+'</b></span>':'');
  setTimeout(()=>{
    if(heat!==mine||!racing())return;
    tracks.room={id:'room',course:next,paced:true,pace:null};
    enter('room');
    run=shown=new Racer(next,{slot:r.racers[r.you].slot,laps:rules.laps,limit:mine.limit,rules});
    for(const p of r.players){
      const there=r.racers[p.id];
      if(!there||p.id===r.you)continue;
      const tag=document.createElement('b');tag.textContent=p.name;tag.style.setProperty('--paint',garage[p.paint][1]);$('#tags').append(tag);
      mine.rivals.set(p.seat,Object.assign(new Rival(next,there.slot),{id:p.id,name:p.name,paint:p.paint,seat:p.seat,faint:!rules.bumps,tag}));
    }
    run.others=[...mine.rivals.values()];
    drawMap(run.others.map(p=>'<circle class="pin" id="pin'+p.seat+'" style="--paint:'+garage[p.paint][1]+'" r="5.5" visibility="hidden"/>').join(''));
    pips.hidden=!rules.apexes;for(let i=0;i<next.corners.length;i++)setPip(i,'');
    game.reset(rules.apexes);$('#hint').textContent=next.tip;
    clockUI(true);setHud();initSound();
    party.sync().then(()=>{if(heat===mine&&party){mine.ready=true;party.send({t:'ready'});gridUI()}});
  },40);
}
// Under the tip on the grid: who everyone is waiting for. The lights stay off until they are all there.
function gridUI(){
  if(state!=='grid'||!heat?.ready)return;
  const r=party.room,late=r.players.filter(p=>p.here&&p.id!==r.you&&r.racers[p.id]&&!r.racers[p.id].ready&&!r.racers[p.id].out).map(p=>p.name);
  const news=r.phase==='racing'?'Get ready':late.length>2?'Waiting for '+late.length+' drivers…':late.length?'Waiting for '+late.join(' and ')+'…':'';
  $('#hint').textContent=[heat.course.tip,news].filter(Boolean).join('\n');
}
const modeName=id=>MODES.find(m=>m[0]===id)?.[1]??'';
// Where the player is, going by what has been heard from the others: on the track, on the best lap, or on points.
function placeNow(){
  const {mode}=heat.rules,mine=run.mark,ahead=mode==='attack'?p=>p.mark&&(!mine||p.mark<mine):mode==='drift'?p=>p.mark>mine:p=>!p.gone&&(p.done||p.progress>run.progress);
  return 1+[...heat.rivals.values()].filter(ahead).length;
}
// The line over the time, and the time itself. A time attack shows the lap being driven, and a drift contest the points.
function roomTitle(){
  const {rules,rivals,limit,eye}=heat,{mode}=rules;
  if(eye)return 'Watching '+eye.name+', '+ordinal(placeNow())+' of '+Math.max(1,inRace().length)+', lap '+run.lap;
  const others=[...rivals.values()].filter(p=>mode!=='knockout'||!p.gone).length,left=limit-run.time;
  const place=rivals.size?ordinal(heat.place??placeNow())+' of '+(others+1):heat.course.name;
  return place+(mode==='knockout'?', lap '+(run.lap??1):timed(mode)?left>0?', '+clockText(Math.ceil(left))+' left':mode==='attack'?', final lap':'':rules.laps>1?', lap '+(run.lap??1)+' of '+rules.laps:'');
}
function roomTime(){
  const {mode}=heat.rules;
  return mode==='drift'?(run.score??0)+' pts'+(run.pot>=1?' +'+Math.round(run.pot):''):fmt(Math.round((mode==='attack'?Math.max(0,shown.time-(run.began??0)):shown.time)*1000));
}
function lapped(e){
  const {mode}=heat.rules,lap={t:'lap',n:e.lap-1,at:e.at,best:run.best,score:run.score};
  heat.laps.push(lap);party?.send(lap);
  if(mode==='attack')float(fmt(e.ms)+(e.first&&e.lap>2?' Best!':''),e.first?'#7ff7cc':'#ffffff');
  else if(mode!=='drift')float(mode==='race'&&e.lap===run.laps?'Final lap':'Lap '+e.lap,'#ffffff');
}
const result=()=>({t:'finish',ms:heat.ms,best:run.best,score:run.score});
// The other cars at the moment that is being drawn. One that has finished rolls on for a second, and then makes way.
function others(){
  if(!racing()||!heat)return [];
  const t=state==='driving'?shown.time:heat.green==null?0:Math.max(0,(prev-heat.green)/1000);
  return [...heat.rivals.values()].filter(p=>p!==heat.eye&&!p.gone&&!(p.done&&t-p.last.t>1)).map(p=>p.at(t));
}
function othersUI(cars){
  if(!racing()||!heat)return;
  for(const p of heat.rivals.values()){
    const there=cars.includes(p),pin=$('#pin'+p.seat);p.tag.hidden=!there;
    pin?.setAttribute('visibility',there?'visible':'hidden');
    if(!there)continue;
    const [x,y]=game.project(p.x,p.y+1.25,p.z),[u,v]=point(p);
    p.tag.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate(-50%,-100%)';
    pin?.setAttribute('cx',u);pin?.setAttribute('cy',v);
  }
}
// A car that gets nowhere is taken out by the server. This warns of it.
function nudge(){
  const left=Math.ceil(headway(heat.way,run.progress,run.time*1000)/1000),text=left<=8?'Get moving, or you are out in '+Math.max(1,left)+' s':'';
  if(text===heat.nudge)return;
  heat.nudge=$('#hint').textContent=text;if(text)sfx?.light();
}
// Whoever was idle is back in for the next map as soon as they touch anything.
function imBack(){
  const me=party?.room?.players.find(p=>p.id===party.room.you);
  if(me?.idle){me.idle=false;party.send({t:'back'})}
}
document.addEventListener('click',imBack,true);
// Tell the others where the car is.
function report(){
  if(!heat.rivals.size||prev<heat.sent)return;
  heat.sent=prev-heat.sent>200?prev:heat.sent;heat.sent+=1000/RATE;
  party?.send(pack(run));
}
function crossed(){
  const place=heat.place=placeNow(),{mode}=heat.rules;
  heat.ms=Math.round(run.time*1000);
  party?.send(pack(run));party?.send(result());
  done(ordinal(place),mode==='attack'?'Best lap '+fmt(run.best):mode==='drift'?run.score+' points':fmt(heat.ms),place===1);
}
// The end of the race for this car, with a word about it before the scores.
function done(words,more,good,then=backToRoom){
  // Away from the line there are walls to roll into, so the car stops sooner.
  if(!run.finished||heat.rules.mode==='drift'){run.vx*=.25;run.vz*=.25}
  heat.place??=placeNow();run.finished=true;
  state='finished';last=null;keys.clear();finishHold=1.8;$('#lights').hidden=true;
  if(good)game.event({type:'finish'},run);sfx?.medal(good);
  $('#prompt').textContent=words;$('#prompt').classList.add('hint');$('#hint').textContent=more;
  pending=()=>then();
}
// Whoever is knocked out watches the rest of the race, starting with the leader. `heat.eye` is the car being watched. It takes the place
// of the player's own on the screen: `run` is that car as far as it is known here, and nothing about it is sent anywhere.
const inRace=()=>[...heat.rivals.values()].filter(p=>!p.gone);
function spectate(){
  if(modal.open)hide();
  if(party?.room?.phase!=='racing'||!inRace().length)return backToRoom();
  state='spectating';keys.clear();$('#prompt').textContent=$('#hint').textContent=$('#floats').innerHTML='';
  document.body.classList.add('replay','spectating');
  for(let i=0;i<course.corners.length;i++)setPip(i,'');
  lookAt(inRace().reduce((a,b)=>b.progress>a.progress?b:a));
}
function lookAt(p){
  heat.eye=p;follow();
  game.reset(heat.rules.apexes);clockUI(true);setHud();initSound();
}
// The next car, or the one before, always in the same order.
function switchCar(by){
  if(state!=='spectating')return;
  const all=inRace(),i=all.indexOf(heat.eye);
  if(all.length>1)lookAt(all[(i+by+all.length)%all.length]);
}
// The watched car as it is now.
function follow(){
  const p=heat.eye,t=Math.max(0,(prev-heat.green)/1000),{length}=course;
  for(const q of heat.rivals.values())q.at(t);
  const d=(p.progress%length+length)%length,next=course.corners.findIndex(c=>c.d>d);
  last=null;run=shown={...p,mark:p.mark,time:t,d,lap:Math.max(1,Math.floor(p.progress/length)+1),next:next<0?course.corners.length:next,cones:course.corners.map(()=>heat.rules.apexes?0:1),charge:0,rules:heat.rules,events:[]};
}
function watching(dt){
  follow();setHud();
  if(prev>heat.hush){heat.hush=Infinity;$('#hint').textContent=''}
  sound?.update(Math.min(dt,.09),run.speed/TOP_SPEED,run.speed>1?1:0,run.air?0:game.cars?.[carShown()]?.driftIntensity??0);
}
// The server said something while the player was watching: who else is `out`, or who has won.
function spectated(r,out){
  if(r.phase==='scores'){
    const winner=[...heat.rivals.values()].find(p=>r.racers[p.id]&&!r.racers[p.id].out);
    if(!winner)return;
    if(winner!==heat.eye)lookAt(winner);else follow();
    state='finished';finishHold=1.8;pending=backToRoom;game.event({type:'finish'},run);sfx?.medal(false);
    $('#prompt').textContent=winner.name+' wins!';$('#prompt').classList.add('hint');$('#hint').textContent='';
  }else if(r.phase==='racing'){
    if(out.length){$('#hint').textContent=out.join(' and ')+(out.length>1?' are out':' is out');heat.hush=prev+2500}
    if(heat.eye.gone&&inRace().length)lookAt(inRace().reduce((a,b)=>b.progress>a.progress?b:a));
  }
}
for(const [id,act] of [['prev',()=>switchCar(-1)],['next',()=>switchCar(1)],['leave',()=>backToRoom()]]){
  const b=$('#eye-'+id);
  b.onmousedown=e=>e.preventDefault();b.onclick=act;
}
function backToRoom(){if(heat){heat.on=false;heat.eye=null}pending=null;sound?.quiet();$('#tags').innerHTML='';toRooms()}
// The race does not wait for anyone, so this is not a pause.
function raceMenu(){
  if(state==='finished')return;
  keys.clear();
  show(head('Race menu','The race goes on while this is open.')+'<div class="in"><button class="primary" id="resume">Back to the race</button><button class="secondary" id="giveup">Give up this race</button><button class="text" id="quit">Leave the room</button><div class="rule">'+controls(false)+'</div></div>');
  bindControls();
  $('#resume').onclick=hide;
  $('#giveup').onclick=()=>{party?.send({t:'out'});backToRoom()};
  $('#quit').onclick=()=>{leaveRoom();toRooms()};
}
const invite=code=>(/^https?:$/.test(location.protocol)?location.origin+location.pathname:GAME_URL)+'#room='+code;
// The next map of a series starts by itself. This counts down to it under the scores.
const soon=r=>Math.max(0,Math.ceil((r.next-performance.now())/1000))+' s';
setInterval(()=>{const r=party?.room;if(r?.next&&roomsOpen()&&$('#soon'))$('#soon').textContent=soon(r)},250);
// Inside: the settings before a series, and the scores after each race. Drawn again whenever the server says something.
function drawRoom(){
  if(!inside||!roomsOpen()){page('rooms','<div class="body rooms" id="party" tabindex="-1"></div>',toRooms);inside=true;$('#party').focus({preventScroll:true})}
  // A password being typed stays, whatever else changes meanwhile.
  const r=party.room,focus=document.activeElement?.id,lost=!party.open,typed=$('#lockWord')?.value??'';
  if(!r){$('#party').innerHTML='<div class="title"><div><h2>Room '+party.code+'</h2><p>Connecting…</p></div><button class="secondary" id="leave">Cancel</button></div>';$('#leave').onclick=()=>{leaveRoom();door()};return}
  const {rules}=r,boss=r.host===r.you,host=r.players.find(p=>p.id===r.host),here=r.players.filter(p=>p.here),able=here.filter(p=>!p.idle),off=r.players.find(p=>p.id===r.you)?.idle,set=r.phase==='lobby',over=r.phase==='scores',more=r.race<r.order.length-1;
  const name=id=>maps.find(m=>m.id===id)?.name??id,waiting=text=>'<p class="wait">'+text+'</p>';
  const act=off?waiting('You were idle, so you sit out. Press any key or tap to get back in.'):
    set?(boss?able.length<DRIVERS.min?waiting(here.length<DRIVERS.min?'Waiting for another driver.':'Everyone else is idle.')+'<button class="primary" id="ask">Copy invite link</button>':'<button class="primary" id="go">'+icon('flag')+'Start</button>':waiting('Waiting for '+esc(host?.name??'the host')+' to start.')):
    over&&more&&r.next?waiting('Next: '+name(r.order[r.race+1])+' in <b id="soon">'+soon(r)+'</b>')+(boss?'<button class="primary" id="go">'+icon('flag')+'Start now</button><button class="text" id="again">End the series here</button>':''):
    over?(boss?(more?'<button class="primary" id="go">'+icon('flag')+'Next: '+name(r.order[r.race+1])+'</button><button class="text" id="again">End the series here</button>':'<button class="primary" id="again">Set up another</button>'):waiting(more?'Next: '+name(r.order[r.race+1])+'. Waiting for '+esc(host?.name??'the host')+'.':'That was the last race. Waiting for '+esc(host?.name??'the host')+'.')):
    waiting(r.racers[r.you]?'The others are still on the track.':'A race is on. You are in the next one.');
  $('#party').innerHTML='<div class="title"><div><h2>Room '+r.code+'</h2><p role="status">'+(lost?'Connection lost. Trying again…':set?(boss?'You are the host. Changes show for everyone at once.':esc(host?.name??'The host')+' picks the maps and the rules.'):r.order.length>1?'Race '+(r.race+1)+' of '+r.order.length:'')+'</p></div><div class="pager"><button class="secondary" id="invite">Copy invite link</button><button class="secondary" id="leave">Leave</button></div></div><div id="copy"></div>'+
    '<div class="party"><section class="sheet">'+(set?rulesForm(rules,boss,here.length):scoreTable(r))+'</section>'+
    '<section class="sheet crew"><h3>Drivers<small>'+here.length+' of '+rules.size+'</small></h3><ul>'+[...r.players].sort((a,b)=>set?0:b.points-a.points).map(p=>'<li class="'+(p.here?'':'off')+'">'+swatch(p.paint)+'<span>'+esc(p.name)+'</span><small>'+[p.id===r.you&&'You',p.id===r.host&&'Host',p.here?p.idle&&'Idle':'Away'].filter(Boolean).join(', ')+'</small>'+(set?'':'<b>'+p.points+'</b>')+'</li>').join('')+'</ul>'+lockForm(r,boss)+
      (r.phase==='loading'||r.phase==='racing'?'':'<div class="cars" role="group" aria-label="Your car">'+garage.map(([name,c],i)=>'<button id="car-'+i+'" style="--paint:'+c+'" aria-label="'+name+'" title="'+name+'" aria-pressed="'+(i===paint)+'"></button>').join('')+'<span>'+garage[paint][0]+'</span></div>')+'<div class="act">'+act+'</div></section></div>';
  for(const b of [$('#invite'),$('#ask')])if(b)b.onclick=()=>copy(invite(r.code),b,'Link copied');
  $('#leave').onclick=()=>{leaveRoom();door()};
  if($('#go'))$('#go').onclick=()=>party.send({t:'start'});
  if($('#again'))$('#again').onclick=()=>party.send({t:'lobby'});
  if(set||over)garage.forEach((_,i)=>{$('#car-'+i).onclick=()=>{choose(i);drawRoom()}});
  if(set&&boss)bindRules(rules);
  if(set&&boss){
    const lock=password=>party.send({t:'password',password});
    if(r.locked)$('#unlock').onclick=()=>lock('');
    else{
      $('#lockWord').value=typed;$('#lock').onclick=()=>{const word=passwordOf($('#lockWord').value);if(word)lock(word);else $('#lockWord').focus()};
      $('#lockWord').onkeydown=e=>{if(e.key==='Enter')$('#lock').onclick()};
    }
  }
  if(focus)$('#'+focus)?.focus?.({preventScroll:true});
}
// Only the host can set the password. The others are told that there is one. Whoever is in already stays in.
function lockForm({locked,phase},boss){
  if(!boss||phase!=='lobby')return locked?'<p class="lock">Protected by a password.</p>':'';
  return locked?'<div class="lock"><span>Password is on.</span><button class="text" id="unlock">Remove</button></div>':
    '<div class="name lock"><input type="password" id="lockWord" maxlength="'+SECRET+'" placeholder="Password (optional)" aria-label="Password for the room, optional" autocomplete="new-password"><button class="secondary" id="lock">Set</button></div>';
}
function rulesForm(rules,boss,present){
  const off=boss?'':' disabled';
  const choice=(id,label,{min,max},value,least=min)=>'<div class="choice"><span>'+label+'</span><div class="tabs" role="group" aria-label="'+label+'">'+Array.from({length:max-min+1},(_,i)=>i+min).map(n=>'<button id="'+id+'-'+n+'" aria-pressed="'+(n===value)+'"'+(n<least?' disabled':off)+'>'+n+'</button>').join('')+'</div></div>';
  return '<h3 class="mode"><span>Mode</span><small>'+MODES.find(m=>m[0]===rules.mode)[2]+'</small></h3><div class="tabs modes" role="group" aria-label="Mode">'+MODES.map(([id,name])=>'<button id="mode-'+id+'" aria-pressed="'+(id===rules.mode)+'"'+off+'>'+name+'</button>').join('')+'</div><h3>Maps<small>'+rules.maps.length+(rules.maps.length===1?' race':' races')+'</small></h3><div class="picks">'+maps.map(m=>{
      const n=rules.maps.indexOf(m.id)+1;
      return '<button class="pick map-'+m.id+'" id="pick-'+m.id+'" style="--tint:'+m.tint+'" aria-pressed="'+!!n+'"'+off+'>'+(n?'<b>'+(rules.shuffle?'✓':n)+'</b>':'')+picture(m)+'<strong>'+m.name+'</strong></button>';
    }).join('')+'</div><div class="choices2">'+(timed(rules.mode)?choice('minutes','Minutes',MINUTES,rules.minutes):rules.mode==='knockout'?'<div class="choice"><span>Laps</span><p class="about">One fewer than there are drivers.</p></div>':choice('laps','Laps in a race',LAPS,rules.laps))+choice('size','Most drivers',DRIVERS,rules.size,present)+'</div>'+
    '<div class="knobs">'+SWITCHES.map(([key,label,about])=>toggle('rule-'+key,label,rules[key],about).replace('<input ','<input'+off+' ')).join('')+'</div>';
}
function bindRules(rules){
  const change=more=>party.send({t:'rules',rules:{...rules,...more}});
  for(const m of maps)$('#pick-'+m.id).onclick=()=>{
    const list=rules.maps.includes(m.id)?rules.maps.filter(id=>id!==m.id):[...rules.maps,m.id];
    if(list.length)change({maps:list});
  };
  // Against the clock, cars in the way are only a nuisance. The host can still turn collisions back on.
  for(const [id] of MODES)$('#mode-'+id).onclick=()=>{if(id!==rules.mode)change({mode:id,...(id==='attack'?{bumps:false}:rules.mode==='attack'?{bumps:true}:null)})};
  for(const [key,{min,max}] of [['laps',LAPS],['minutes',MINUTES],['size',DRIVERS]])for(let n=min;n<=max;n++){const b=$('#'+key+'-'+n);if(b)b.onclick=()=>change({[key]:n})}
  for(const [key] of SWITCHES)$('#rule-'+key).onchange=()=>change({[key]:$('#rule-'+key).checked});
}
// The two columns of the score table that depend on the mode: a heading, and what a driver gets there. `x` is the driver and `lead` the best of them.
const lapOf=x=>x.best?fmt(x.best):'—',gapTo=ms=>'+'+(ms/1000).toFixed(3);
const COLUMNS={
  race:['Best lap',lapOf,'Time',(x,lead)=>x===lead?fmt(x.ms):gapTo(x.ms-lead.ms)],
  attack:['Laps',x=>x.laps+(x.ms!=null?1:0)||'—','Best lap',(x,lead)=>x===lead?fmt(x.best):gapTo(x.best-lead.best)],
  knockout:['Best lap',lapOf,'Result',(x,lead,over)=>!x.out?over?'Winner':'Still in':x.out==='last'?'Out, lap '+x.on:x.out==='idle'?'Idle':'Left'],
  drift:['Best lap',lapOf,'Score',x=>x.score],
};
function scoreTable(r){
  const {mode,laps,minutes}=r.rules,over=r.phase==='scores',value=x=>worth(mode,x);
  const list=Object.entries(r.racers).map(([id,x])=>({...x,...r.players.find(p=>p.id===id),id})).filter(x=>x.name).sort((a,b)=>(value(a)??1e9)-(value(b)??1e9));
  const last=over&&r.race===r.order.length-1,top=[...r.players].sort((a,b)=>b.points-a.points),tied=top.filter(p=>p.points===top[0]?.points),[middle,mid,right,end]=COLUMNS[mode];
  const title=last&&top[0]?.points?tied.length>1?'A tie at the top':top[0].id===r.you?'You win!':esc(top[0].name)+' wins':maps.find(m=>m.id===r.order[r.race])?.name??'';
  const what=mode==='race'?laps+(laps===1?' lap':' laps'):modeName(mode)+(timed(mode)?', '+minutes+' min':'');
  return '<h3>'+title+'<small>'+(last&&r.order.length>1?'After '+r.order.length+' races':what)+'</small></h3><div class="rows"><table><thead><tr><th class="n">Pos</th><th class="who">Driver</th><th class="g">'+middle+'</th><th class="t">'+right+'</th><th class="m">Points</th></tr></thead><tbody>'+
    list.map((x,i)=>{
      const none=value(x)===null;
      return '<tr class="'+(x.id===r.you?'you':'')+'"><td class="n">'+(none||!over&&mode==='knockout'&&!x.out?'–':i+1)+'</td><td class="who">'+swatch(x.paint)+esc(x.name)+'</td><td class="g">'+mid(x)+'</td><td class="t">'+(none?x.out||over?{race:'DNF',attack:'No lap',drift:'0'}[mode]:'Racing…':end(x,list[0],over))+'</td><td class="m">'+(over?'+'+(r.racers[x.id].points??0):'')+'</td></tr>';
    }).join('')+'</tbody></table></div>';
}
addEventListener('hashchange',()=>{const code=codeOf(new URLSearchParams(location.hash.slice(1)).get('room'));if(code&&game&&state==='home'&&online&&party?.code!==code)door('',code)});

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
  return Number.isFinite(seconds)?medalsFrom({time:seconds,splits:[]}):null;
}
function keepPace(d,seconds){
  const all=load(paceKey,null);
  save(paceKey,{rules:RULES,of:{...(all?.rules===RULES?all.of:null),[d]:seconds}});
}
// The medal a time is worth, or nothing.
const discFor=(ms,pace)=>{const won=pace?medalFor(ms,pace.map(m=>m.ms)):-1;return won<0?'':disc(pace[won])};
// A past day's track, to drive. Its medal times are worked out when it is first looked at.
function pastTrack(d){
  const id=pastId(d);
  tracks[id]??={id,course:courseOn(d),past:true,ghostKey:pastKey(d),pace:paceOn(d),menu:toArchive,back:'Archive'};
  wanted=tracks[id];
  if(!pacing&&!wanted.paced)setPace(wanted);
  return wanted;
}
// The two boards of a past day's track, as they stood when the day ended.
const finals=course=>[{board:'daily',tab:'Five minutes',heading:'Best in five minutes'},{board:'free',tab:'All laps',heading:'Fastest laps that day'}].map(side=>({...side,course,closed:true,get pace(){return paceOn(course.day)}}));
function toArchive(){
  shelf=Math.max(0,Math.min(shelf,Math.ceil((day-LAUNCH)/SHELF)-1));
  const first=day-1-shelf*SHELF,last=Math.max(LAUNCH,first-SHELF+1),d=opened?.course.day;
  archive(d>=last&&d<=first?d:first,'daily',false);
}
$('#past').onclick=()=>toArchive();
// The days on the left, and on the right the chosen one: how it went for this player, how it ended for everyone, and its track to drive again.
// Where there is no room for both, a day that was `picked` covers the rest.
const pastDay=(d,which)=>archive(d,which,true);
function archive(d,which='daily',picked=true){
  if(state!=='home'||!modal.open){toHome(true);setHud()}
  const count=day-LAUNCH,pages=Math.ceil(count/SHELF),scroll=content.scrollTop,same=reopen===toArchive;
  if(picked)shelf=Math.floor((day-1-d)/SHELF);
  const days=Array.from({length:Math.min(SHELF,count-shelf*SHELF)},(_,i)=>day-1-shelf*SHELF-i);
  const from=pastTrack(d),c=from.course,laps=lapsOn(d),five=bestOf(laps),own=readGhost(from),sides=finals(c);
  opened=from;
  const card=d=>{
    const c=courseOn(d),own=readGhost({course:c,ghostKey:pastKey(d),past:true});
    return '<button class="day-card sheet tinted" id="'+pastId(d)+'" aria-pressed="'+(d===from.course.day)+'" style="--tint:'+c.setting.tint+'"><span class="cap">'+picture(c)+'</span><span><span><strong>'+c.name+'</strong><small>#'+roundNumber(d)+', '+dateOf(d)+'</small></span>'+
      '<span class="record"><b>'+(own?fmt(own.ms):lapsOn(d).length?'No time':'Not driven')+'</b><span id="won-'+pastId(d)+'">'+discFor(own?.ms??null,paceOn(d))+'</span></span></span></button>';
  };
  page('past','<div class="body archive'+(picked?' picked':'')+'"><div><div class="title"><div><h2>Archive</h2><p>Replay a past track. The original standings stay locked.</p></div>'+
      (pages>1?'<div class="pager">'+(shelf?'<button class="secondary" id="newer">Newer days</button>':'')+(shelf<pages-1?'<button class="secondary" id="older">Older days</button>':'')+'</div>':'')+'</div><div class="days">'+days.map(card).join('')+'</div></div>'+
    '<section class="sheet day tinted daily-'+c.setting.id+'" style="--tint:'+c.setting.tint+'"><div class="cap"><h2>'+c.name+'</h2><p><b>Daily #'+roundNumber(d)+', '+dateOf(d)+'</b>'+c.setting.name+', '+(c.length*METRES).toFixed(1)+' m, '+c.turns+' turns</p></div><div>'+
      '<div class="halves"><div class="kv"><span>Your five minutes</span><b id="five"></b></div><div class="kv"><span>Your fastest lap</span><b id="fastest"></b>'+(watchable(from)?'<button class="text" id="watch">Watch it</button>':'')+'</div></div>'+
      (online?'<div class="tabs">'+sides.map(s=>'<button id="tab-'+s.board+'" aria-pressed="'+(s.board===which)+'">'+s.tab+'</button>').join('')+'</div><div id="board"></div>':'')+
      '<button class="primary" id="drive">'+icon('flag')+'<span>Drive this track</span></button><button class="secondary" id="others">Archive</button></div></section></div>',toArchive);
  if(same&&!picked)content.scrollTop=scroll;
  // The medals are filled in again once the medal times are known.
  from.medals=()=>{
    if(opened!==from||!modal.open||!$('#five'))return;
    $('#five').innerHTML=five!=null?fmt(five)+discFor(five,from.pace):laps.length?'No time':'Not raced';
    $('#fastest').innerHTML=own?fmt(own.ms)+discFor(own.ms,from.pace):'Not driven';
    $('#won-'+pastId(d)).innerHTML=discFor(own?.ms??null,from.pace);
  };
  from.medals();
  for(const d of days)$('#'+pastId(d)).onclick=()=>{pastDay(d);$('#'+pastId(d)).focus({preventScroll:true})};
  if(shelf)$('#newer').onclick=()=>{shelf--;toArchive()};
  if(shelf<pages-1)$('#older').onclick=()=>{shelf++;toArchive()};
  $('#drive').onclick=()=>depart(from.id,$('#drive span'));
  if($('#watch'))$('#watch').onclick=()=>toReplay(from,()=>pastDay(d,which));
  $('#others').onclick=()=>toArchive();
  if(!online)return;
  for(const s of sides)$('#tab-'+s.board).onclick=()=>{pastDay(d,s.board);$('#tab-'+s.board).focus()};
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
  if(from){el.innerHTML=fmt(owed(from).ms)+' is not posted yet. <u>Add your name</u>';el.onclick=()=>boards(from.id)}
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
// Each board as last seen, {total, best, me}, so a menu opens with what was there before. `glance` looks again, then calls `tell`.
const glimpse={};
let posting=null;
const drivers=n=>n+(n===1?' driver':' drivers');
async function glance(ids,tell){
  try{
    // A lap that is on its way to the server belongs in the picture.
    try{await posting}catch{}
    (await records(ids.map(id=>({id:tracks[id].board,day:tracks[id].course.day})),player?.id)).boards.forEach((w,i)=>{glimpse[ids[i]]=w});
  }catch{return}
  tell();
}
// On the title screen, the player's place on the board of the five minutes.
function spotUI(){
  const w=glimpse.race;
  $('#spot').hidden=!online||!game||!w;
  if(w)$('#spot').innerHTML=w.me?'#'+w.me.rank+' of '+w.total+'<i>today</i>':drivers(w.total)+'<i>on the board</i>';
}
// Asks a player without a name for one, in the #join of the open dialog, so that `lap` can be posted. With no lap it is emptied.
const askWhy='Add your name to join the leaderboard.';
function askName(lap,posted){
  $('#join').innerHTML=lap?'<h3 id="place">Your lap is not posted</h3><p>'+askWhy+'</p><div class="join"><input type="text" id="nick" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname"><button id="post">Post '+fmt(lap.ms)+'</button></div><small id="nickNote" role="status"></small>':'';
  if(lap)bindName($('#post'),posted);
}
// The button, or Enter in the name box, saves the name and goes on to `done`. A name that will not do gets a note.
function bindName(button,done){
  button.onclick=()=>{
    if(setName($('#nick').value))done();
    else{$('#nickNote').textContent='Names are 2 to 16 letters, digits or spaces.';$('#nick').focus()}
  };
  $('#nick').onkeydown=e=>{if(e.key==='Enter')button.onclick()};
}
// Asks for a name on the first visit, and only then. Whoever skips it is asked again after a lap.
function welcome(){
  // Another tab may have asked while this one was loading.
  if(player||load('apex.welcomed',false))return;
  save('apex.welcomed',true);
  show(head('What’s your name?','It goes next to your times on the leaderboards.')+'<div class="in"><label class="slider"><span>Your name</span><input type="text" id="nick" maxlength="16" placeholder="Pick a name" autocomplete="nickname"><small id="nickNote" role="status">You can change it later in the settings.</small></label><button class="primary" id="ok">Save name</button><button class="text" id="skip">Skip for now</button></div>');
  bindName($('#ok'),hide);$('#skip').onclick=hide;$('#nick').focus();
}
// Someone came by a challenge link: say who from, with the track behind it. The race waits for a tap, which sound and full screen need too.
function challenged(){
  const id=tracks[dare.id]?dare.id:dare.on===day?'race':pastTrack(dare.on).id,leave=()=>{preview=false;document.body.classList.remove('preview','driving')};
  enter(id);preview=true;document.body.classList.add('preview','driving');
  show(head(dare.by?esc(dare.by)+' challenges you':'You’ve been challenged',course.name+', '+(id==='race'?'Daily #'+roundNumber(day):course.idea))+
    '<div class="in"><div class="dare"><span>Time to beat</span><b>'+fmt(dare.ms)+'</b></div><button class="primary" id="accept">'+icon('flag')+'Race</button></div>',()=>{leave();toHome();setHud();if(online&&newcomer)welcome()});
  $('#accept').onclick=()=>{onClose=()=>{};modal.close();leave();goLandscape();grid(id==='race'&&!leftOf(load(storageKey,[]))?'free':id)};
}
// Use the same ranking and gap columns in the results and the full standings.
function boardRows(list,mine,pace){
  const lead=list[0]?.ms;
  const row=(r,apart)=>'<tr class="'+[r.rank<4&&'top',r.you&&'you',apart&&'apart'].filter(Boolean).join(' ')+'">'+
    '<td class="n">'+r.rank+'</td><td class="who">'+discFor(r.ms,pace)+esc(r.name)+'</td>'+
    '<td class="g">'+(r.ms>lead?'+'+((r.ms-lead)/1000).toFixed(3):'—')+'</td><td class="t">'+fmt(r.ms)+'</td></tr>';
  return '<div class="rows"><table><thead><tr><th class="n">Pos</th><th class="who">Driver</th><th class="g">Gap</th><th class="t">Time</th></tr></thead><tbody>'+
    list.map(r=>row(r)).join('')+(mine&&mine.rank>list.length?row({...mine,name:player.name,you:true},true):'')+'</tbody></table></div>';
}
// The player's own place, and what is ahead of it. `before` is the place they had until now.
function spotCard({me,top,total},before){
  const next=me.rank>1&&top[me.rank-2],gap=ms=>((me.ms-ms)/1000).toFixed(3)+' s ';
  return '<div class="spot"><b class="rank">#'+me.rank+'</b><span class="of">You<br>of '+drivers(total)+'</span><b class="time">'+fmt(me.ms)+'</b><span class="gapto">'+(before>me.rank?'Up from #'+before+'<br>':'')+
    (me.rank===1?'Fastest of '+drivers(total):next?(me.ms>next.ms?gap(next.ms)+'behind '+esc(next.name):'Level with '+esc(next.name)):top[0]?gap(top[0].ms)+'off the lead':'')+'</span></div>';
}
// Draws the open board again, for when its medal times arrive after it did.
let redraw=null;
// Fills #board in the open dialog with the fastest `rows` laps on a track, and #standing if there is one. The player's own best goes to the server first, if it is not there yet.
// `from` is a track, or one of the `finals` of a past day: those are `closed`, so nothing is sent.
async function fillBoard(from,rows,full=false){
  const el=$('#board'),there=()=>modal.open&&$('#board')===el;
  // The best ranked lap counts on both of the day's boards, so it goes ahead of a lap from free play.
  const queue=from.closed?[]:from.ranked?[from.ranked,from]:[from];
  const waiting=player?null:queue.map(owed).filter(Boolean).sort((a,b)=>a.ms-b.ms)[0];
  // Asked before the board is here, so that a slow or missing server does not get in the way of it.
  if(!from.closed){askName(waiting,()=>fillBoard(from,rows,full));$('#standing').innerHTML=''}
  el.innerHTML='<small>Loading the leaderboard…</small>';
  const before=glimpse[from.id]?.me?.rank;
  let data,note='';
  try{
    for(const q of queue){const sent=await send(q);if(q===from)data=sent.data;note||=sent.note??''}
    await sendName();
    data??=await board(from.board,from.course,player?.id);
  }catch{if(there())el.innerHTML='<small>The leaderboard is out of reach.'+(player&&queue.some(owed)?' Your lap is kept to post later.':'')+'</small>';return}
  if(!from.closed){glimpse[from.id]={total:data.total,best:data.top[0]??null,me:data.me};spotUI()}
  if(!there())return;
  const list=data.top.slice(0,rows),mine=data.me;
  // Where the lap would stand, if that is within the laps the server sent.
  if(waiting&&!player){
    const place=1+data.top.filter(r=>r.ms<=waiting.ms).length;
    if(place<=data.top.length||data.top.length===data.total)$('#place').innerHTML='You’d be <b>#'+place+'</b> '+(from.tab?'today':'on this map');
  }
  // What it takes to get on this board.
  const left=leftOf(load(storageKey,[])),name=player?'':', then pick a name';
  const way=from.closed?'':from===tracks.race?(left?'Finish a lap'+name+' to join the board.':''):
    from===tracks.free?'Finish a lap'+(left?'':' in free play')+name+' to join the board.':'Finish a lap here'+name+' to join the board.';
  const hint=waiting||mine||note?'':way;
  if(!from.closed){
    $('#standing').innerHTML=mine?spotCard(data,before):full&&!waiting?'<div class="none"><b>Not on this board yet</b>'+(hint?'<p>'+hint+'</p>':'')+'</div>':'';
    if(full){ranks();if(note)$('#standing').innerHTML+='<div class="none"><p>'+note+'</p></div>'}
  }
  // The daily track has a second board to look at, however short this one is.
  const more=rows<20&&(rows<data.total||from.tab);
  (redraw=()=>{
    if(!there())return;
    const body='<h3>'+(from.closed&&rows===20?'As it ended':from.heading??(rows<20?'Leaderboard':'Fastest laps'))+'<small>'+drivers(data.total)+'</small></h3>'+
      (list.length?boardRows(list,mine,from.pace):'<small>No times yet.</small>')+
      (full?'':(note?'<small>'+note+'</small>':'')+(hint?'<small>'+hint+'</small>':''));
    el.innerHTML=rows<20?'<div class="card">'+body+'</div>'+(more?'<button class="secondary" id="more">'+(from.tab?'Both leaderboards':'Full leaderboard')+'</button>':''):body;
    if(more)$('#more').onclick=()=>{onClose=()=>{};if(from.closed)pastDay(from.course.day,from.board);else boards(from.id)};
    if(full)goals(from);
  })();
}
// The medal times of a track, and how far off they are. The lap on the board can be faster than the one this browser kept.
function goals(from){
  const {pace}=from,ms=bestOf([readGhost(from),glimpse[from.id]?.me].filter(Boolean)),have=pace?medalFor(ms,pace.map(m=>m.ms)):-1;
  $('#goals').innerHTML=pace?'<h3>Medal times</h3>'+[0,1,2,3].filter(i=>i||have===0).map(i=>'<div class="goal">'+disc(pace[i])+'<b>'+pace[i].label+'</b><span>'+brief(pace[i].ms)+'</span><span>'+(have>=0&&i>=have?'Won':ms==null?'':((ms-pace[i].ms)/1000).toFixed(2)+' s to go')+'</span></div>').join(''):'';
}
// The player's place on every board, down the side of the leaderboards.
const ranks=()=>{for(const id of ['race','free',...maps.map(m=>m.id)]){const el=$('#place-'+id),me=glimpse[id]?.me;if(el)el.textContent=glimpse[id]?me?'#'+me.rank:'–':''}};
// All the leaderboards in one place: the two of the daily track, and one for each map.
function boards(id='race'){
  if(state!=='home'){toHome(true);setHud()}
  const from=tracks[id],c=from.course,today=!!from.tab,left=leftOf(load(storageKey,[]));
  const tab=i=>'<button id="tab-'+i+'" aria-pressed="'+(i===id)+'">'+(tracks[i].tab??tracks[i].course.name)+'<b id="place-'+i+'"></b></button>';
  const about=today?'<b>'+from.tab+'.</b> '+(id==='race'?'Best lap inside your five minutes. Today only.':'Fastest lap of the day, free play included.'):c.idea+'. Always open.';
  page('today','<div class="body boards"><h2 class="boards-title">Leaderboards</h2><aside class="rail plate" aria-label="Choose a board"><h3>Today</h3><small>'+daily.name+', Daily #'+roundNumber(day)+'</small><div class="choices">'+tab('race')+tab('free')+'</div><h3>Map pack</h3><small>Your place in each room</small><div class="choices">'+maps.map(m=>tab(m.id)).join('')+'</div>'+
      (day>LAUNCH?'<button data-do="past">Past days'+icon('right')+'</button>':'')+'</aside>'+
    '<section class="sheet tinted" style="--tint:'+(c.tint??c.setting.tint)+'"><div class="cap"><div><h2>'+c.name+'</h2><p>'+about+'</p></div>'+(watchable(from)?'<button class="secondary" id="watch">'+WATCH+'</button>':'')+picture(c)+'</div><div class="cols"><div id="board"></div>'+
      '<div class="side"><div id="join"></div><div id="standing"></div><div id="goals"></div><button class="primary" id="drive">'+icon('flag')+'<span>'+(!today?'Drive '+c.name:!left?'Free play':left<SESSION?'Continue':'Start race')+'</span>'+(today&&left?'<small>'+clockText(left)+' left</small>':'')+'</button></div></div></section></div>',()=>boards(id));
  const all=['race','free',...maps.map(m=>m.id)];
  for(const i of all)$('#tab-'+i).onclick=()=>boards(i);
  $('#drive').onclick=()=>depart(today?left?'race':'free':id,$('#drive span'));
  if($('#watch'))$('#watch').onclick=()=>toReplay(from,()=>boards(id));
  $('#tab-'+id).focus();
  goals(from);ranks();
  fillBoard(from,20,true);
  // Only the first look asks for every place. After that each board that opens brings its own.
  if(!all.every(i=>i===id||glimpse[i]))glance(all,()=>{ranks();spotUI()});
}
$('#how').onclick=()=>{
  const tip=(look,title,text)=>'<div class="tip"><div>'+look+'</div><div><b>'+title+'</b><p>'+text+'</p></div></div>',row=(label,...keys)=>'<div class="key">'+label+'<span>'+keys.map(k=>'<kbd>'+k+'</kbd>').join('')+'</span></div>';
  show(head('How to play','One new track a day, somewhere different around the house. Five minutes on it. Your fastest lap counts.')+'<div class="in"><div>'+
    tip('<div class="lamp"><span><i></i><i></i><i></i></span></div>','Time the launch','Hit the gas just as the lights go green.')+
    tip('<div class="strip plate"><div><i style="width:62%"></i><u class="hit" style="left:20%"></u><u class="hit" style="left:50%"></u><u style="left:85%"></u></div></div>','Clip the '+apex.many,'Each one marks an apex and nudges your speed up.')+
    tip('<div class="charge"><i style="--f:100%"></i><i style="--f:100%"></i><i style="--f:45%"></i></div>','Drift the tight corners','The longer the slide, the bigger the boost: blue, orange, purple. Let go when your nose points at the exit.')+
    tip(ring(168),'Watch the clock','It runs only while you drive. A lap begun in time still counts. After that the track stays open for free play.')+
    '<p class="fine"><b>The map pack</b> has six maps that never change, and <b>the archive</b> every daily track so far. Drive them as often as you like. Your laps are stored in this browser.</p></div><div>'+
    row('Gas','↑','W')+row('Brake','↓','S')+row('Steer','← →','A D')+row('Drift','Hold Space')+row('Restart the lap','R')+row('Pause','Esc')+
    '<p class="fine">Stay out of the '+daily.setting.slow+': it slows you down, and hitting the '+daily.setting.barrier+' hard loses your boost. Gamepads work too: triggers for gas and brake, A to drift. On touchscreens the gas is automatic, and Settings has a choice of arrows or dragging to steer.</p><button class="primary" id="ok">Got it</button></div></div>',()=>{},'guide');
  $('#ok').onclick=hide;
};
// Shows the grid through the racing camera, with the map where it is in a race, so the controls have something to change.
$('#options').onclick=()=>{
  const nameNote='Shown next to your times.';
  preview=true;document.body.classList.add('preview','driving');
  show(head('Settings','The track and the map behind this change as you go.')+'<div class="in">'+controls(true)+(online?'<div class="slider"><span><label for="nick">Leaderboard name</label></span><div class="name"><input type="text" id="nick" maxlength="16" value="'+esc(player?.name??'')+'" placeholder="Pick a name" autocomplete="nickname"><button class="secondary" id="saveName">Save</button></div><small id="nickNote" role="status">'+nameNote+'</small></div>':'')+'<button class="primary" id="ok">Done</button></div>',()=>{preview=false;document.body.classList.remove('preview','driving');fit();$('#options').focus();if(online&&nameOf($('#nick').value))takeName()});
  bindControls();$('#ok').onclick=hide;
  if(!online)return;
  // Save and Enter keep the name, and so does leaving the box or the settings. The server hears about each new one once.
  let told=player?.name;
  const keepName=()=>{
    $('#nickNote').textContent='Saved.';
    if(player.name!==told){told=player.name;sendName().then(catchUp).catch(()=>{})}
  };
  const takeName=()=>{if(setName($('#nick').value))keepName();else $('#nickNote').textContent='Names are 2 to 16 letters, digits or spaces.'};
  bindName($('#saveName'),keepName);
  $('#nick').onchange=takeName;
  $('#nick').oninput=()=>{$('#nickNote').textContent=nameNote};
  // Done does not close over a name that cannot be kept. An empty box is fine.
  $('#ok').onclick=()=>{if($('#nick').value?.trim()&&!nameOf($('#nick').value))$('#saveName').onclick();else hide()};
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
  const best=bestOf(runs),{pace}=tracks.race;
  show(head('Last 30 days','Saved in this browser')+'<div class="in"><div class="numbers">'+[['Days raced',played],['Tracks finished',finished],['Current streak',streak+(streak===1?' day':' days')],['Laps finished',total]].map(([label,n])=>'<div><b>'+n+'</b>'+label+'</div>').join('')+'</div>'+
    '<div class="today">Today’s best<span>'+(best==null?'':discFor(best,pace))+'<b>'+(best==null?'No time':fmt(best))+'</b></span></div>'+(runs.length?'<button class="secondary" id="view">Today’s results</button>':'')+'</div>');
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
// Back to the grid for another go. False when there is nothing to restart, or no time left to do it in.
function retry(){
  if(mode==='room'||mode==='race'&&clockLeft()<=0||!(modal.open?$('#again')||$('#restart'):['driving','lights','finished'].includes(state)))return false;
  // Going again before the results are up must not keep the lap just driven from the server.
  if(online&&pending)send(track).catch(()=>{});
  onClose=()=>{};if(modal.open)modal.close();pending=null;grid(mode);
  return true;
}
$('#retry').onclick=retry;
const drivingKeys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','Space'];
addEventListener('keydown',e=>{
  if(!e.repeat)imBack();
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  // Typing a name is not driving. R in a name must not restart the lap.
  if(e.target?.matches?.('input[type=text],input[type=password]'))return;
  if(state==='replay'){
    const act={Space:()=>hold(),KeyP:()=>hold(),KeyR:spool,Escape:unspool}[e.code];
    if(!act||e.code==='Space'&&e.target?.closest?.('button'))return;
    e.preventDefault();if(!e.repeat)act();
    return;
  }
  if(racing()&&heat?.eye){
    const act={ArrowLeft:()=>switchCar(-1),KeyA:()=>switchCar(-1),ArrowRight:()=>switchCar(1),KeyD:()=>switchCar(1),Escape:backToRoom,KeyP:backToRoom}[e.code];
    if(act){e.preventDefault();if(!e.repeat)act()}
    return;
  }
  if(e.code==='KeyR'&&!e.repeat&&retry())return;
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
// Dragging needs no arrows. Full lock is reach() pixels from the middle, which starts under the thumb and is towed along
// beyond that, so that turning back works at once. SLACK keeps a resting thumb straight.
const SLACK=5,middles=new Map(),mark=$('#thumb');
function tow(){
  const [id,x]=[...thumbs].at(-1)??[],held=id!=null;
  mark.classList.toggle('on',held);
  if(!held){pull=null;return}
  const far=reach();
  let {from,y}=middles.get(id);
  from=Math.min(x+far,Math.max(x-far,from));middles.set(id,{from,y});
  const off=x-from;
  pull=Math.sign(off)*Math.max(0,Math.abs(off)-SLACK)/(far-SLACK);touch=true;
  for(const [k,v] of [['--x',from],['--y',y],['--off',off]])mark.style.setProperty(k,v+'px');
}
function aim(){
  if(steering==='drag')return tow();
  const x=[...thumbs.values()].at(-1),{left,width}=pad.getBoundingClientRect(),way=x==null?null:x<left+width/2?'ArrowLeft':'ArrowRight';
  for(const arrow of pad.children){
    const k=arrow.dataset.key,on=k===way;
    arrow.classList.toggle('active',on);
    if(!on)keys.delete(k);else if(!keys.has(k))press(k,true);
  }
}
pad.onpointerdown=e=>{e.preventDefault();pad.setPointerCapture(e.pointerId);thumbs.set(e.pointerId,e.clientX);middles.set(e.pointerId,{from:e.clientX,y:e.clientY});aim()};
pad.onpointermove=e=>{if(thumbs.has(e.pointerId)){thumbs.set(e.pointerId,e.clientX);aim()}};
pad.onlostpointercapture=pad.onpointerup=pad.onpointercancel=e=>{middles.delete(e.pointerId);if(thumbs.delete(e.pointerId))aim()};
pad.oncontextmenu=e=>e.preventDefault();
for(const button of document.querySelectorAll('#touch [data-key]:not(#steer *)')){
  const k=button.dataset.key;
  button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);button.classList.add('active');press(k,true)};
  button.onlostpointercapture=button.onpointerup=button.onpointercancel=()=>{keys.delete(k);button.classList.remove('active')};
  button.oncontextmenu=e=>e.preventDefault();
}
// An iPhone zooms in on two quick touches, also when the second one is held, such as a tap on Drift and then a long slide. The
// controls cannot be reached after that, and the page lets nobody zoom out again. Safari does not always heed touch-action here,
// and preventDefault in the pointer events above does not stop it: only cancelling the touch itself does. That also takes
// away the click, so whatever needs one is left alone.
const CLICKED='button,a,input,select,textarea,label,dialog';
function noZoom(e){
  if(!document.body.classList.contains('driving')||!e.target.closest('#touch')&&e.target.closest(CLICKED))return;
  e.preventDefault();imBack();
}
document.addEventListener('touchstart',noZoom,{passive:false});
// Two thumbs can pass for a pinch. Only Safari has this event.
document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
// A race in a room goes on without whoever looks away.
const alone=()=>mode!=='room'&&(state==='driving'||state==='lights');
addEventListener('blur',()=>{keys.clear();pull=null;if(alone())pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&alone())pause();if(document.hidden&&reel)hold(true);if(!document.hidden)party?.wake()});
addEventListener('storage',e=>{if(state==='home'&&e.key===storageKey)homeUI()});
addEventListener('pagehide',()=>keep(null,false));
let padHeld=false;
// The arrow on screen that is held, as -1 or 1, and since when.
let leaning={way:0,since:0};
function readInput(){
  const has=(...k)=>k.some(x=>keys.has(x));
  let x=Number(has('ArrowRight','KeyD'))-Number(has('ArrowLeft','KeyA')),brake=Number(has('ArrowDown','KeyS')),gas=Number(has('ArrowUp','KeyW')),slide=has('Space');
  if(x!==leaning.way)leaning={way:x,since:prev};
  if(touch&&steering==='arrows')x*=Math.min(1,sense.arrows/100+(prev-leaning.since)*.001/EASE);
  if(pull!=null)x=pull;
  const pad=navigator.getGamepads?.()?.find?.(Boolean);
  if(pad){
    const axis=pad.axes[0]||0,rt=pad.buttons[7]?.value||0,lt=pad.buttons[6]?.value||0;
    if(Math.abs(axis)>.5||pad.buttons.some(b=>b.pressed))imBack();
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
  if(e.type==='launch')launched(e.grade);
  else if(e.type==='cone'){setPip(e.index,'hit');sfx?.cone(e.streak);float(e.streak>1?'Apex ×'+e.streak:'Apex','#ffd23c')}
  else if(e.type==='miss')setPip(e.index,'miss');
  else if(e.type==='charge')sfx?.charge(e.tier);
  else if(e.type==='boost'){sfx?.boost(e.tier);float(['Boost','Big boost','Mega boost'][e.tier-1],['#4cc3ff','#ff9d2e','#d993ff'][e.tier-1])}
  else if(e.type==='wall')sound?.playImpact(Math.min(6,e.force*.6));
  else if(e.type==='bump')sound?.playImpact(Math.min(6,e.force*.6));
  else if(e.type==='lap'){last=null;for(let i=0;i<course.corners.length;i++)setPip(i,'');sfx?.light();lapped(e)}
  else if(e.type==='bank'){sfx?.cone(Math.min(6,1+Math.floor(e.points/150)));float('+'+e.points,e.points>=600?'#d993ff':e.points>=250?'#ff9d2e':'#4cc3ff')}
  else if(e.type==='spill')float('Lost '+e.points,'#ff9a86');
  else if(e.type==='land')sfx?.land();
  else if(e.type==='split'){
    const theirs=toBeat?.splits?.[e.index];
    if(theirs==null||e.index%2===0&&course.corners.length>7)return;
    const gap=run.splits[e.index]-theirs,el=$('#delta');
    el.textContent=gapText(gap);
    el.setAttribute('aria-label',gapText(gap)+' seconds vs '+toBeat.label);
    el.className='';void el.offsetWidth;el.className='show '+(gap<=0?'ahead':'behind');
  }
}
// Moves the run on by as many ticks as have gone by, and shows what happens in them.
function advance(go){
  while(accum>=tick&&!run.finished){
    last={h:run.h};for(const k of SMOOTH)last[k]=run[k];
    go();accum-=tick;
    if(run.events.length)for(const e of run.events.splice(0))onEvent(e);
  }
}
// Lets the car roll through the line before what comes next. True once that is over.
function coast(dt){
  const ease=Math.exp(-dt*2.4);
  run.x+=run.vx*dt;run.z+=run.vz*dt;run.vx*=ease;run.vz*=ease;run.speed*=ease;
  sound?.update(Math.min(dt,.09),run.speed/TOP_SPEED,0,0);
  return (finishHold-=dt)<=0;
}
function step(dt){
  if(state==='replay')return turn(dt);
  if(state==='spectating')return watching(dt);
  const room=racing(),input=readInput();
  // The room says when it will be green. The lights come on in time for that, and until then the grid waits.
  if(room&&state==='grid'&&heat.green!=null&&heat.green-prev<=LIGHTS*1000)lights();
  if(state==='lights'){
    clock=room?(heat.green-prev)/1000:clock-dt;
    const lit=Math.min(3,Math.floor((LIGHTS-clock)/(LIGHTS/3))+1);
    [...$('#lights').children].forEach((l,i)=>{if(i<lit&&l.className!=='on'){l.className='on';sfx?.light()}});
    if(clock>0)return;
    state='driving';dt=-clock;clock=0;document.body.classList.add('moving');
    $('#lights').className='plate go';$('#prompt').textContent='Go!';$('#hint').textContent='';sfx?.go();volume();
    if(typeof pressedAt==='number'&&(input.z>0||touch))launch(pressedAt);
  }
  if(state==='finished'&&pending){
    if(coast(dt)){const done=pending;pending=null;done()}
    return;
  }
  if(state!=='driving')return;
  if(run.time>.7){$('#prompt').textContent='';$('#lights').hidden=true}
  // In a room the clock is the same for everyone, so a car that was held up catches up at once, with nobody at the wheel.
  accum=room?(prev-heat.green)/1000-run.ticks*tick:accum+dt;
  if(room&&accum>.5)Object.assign(input,{x:0,z:0,slide:false});
  advance(()=>{if(!room)tape.add(input);run.step(input)});
  sound?.update(Math.min(dt,.09),run.speed/TOP_SPEED,input.z,run.air?0:game.cars?.[paint]?.driftIntensity??0);
  if(activeId){
    if(Math.floor(run.time)>kept){kept=Math.floor(run.time);keep(null,false)}
    // The clock has run out. This lap may still be finished.
    if(flagged==null&&spent+run.time>=SESSION){flagged=run.time;$('#hint').textContent='Time is up. Finish this lap: it still counts.';$('#retryKey').hidden=$('#retry').hidden=true;sfx?.go()}
    else if(flagged!=null&&run.time>flagged+4){flagged=Infinity;$('#hint').textContent=''}
  }
  if(room&&!run.finished){report();nudge()}
  setHud();
  if(run.finished)finish();
}
function render(t){
  const dt=Math.min(.25,Math.max(0,(t-prev)*.001));prev=t;
  step(dt);shown=between();const cars=others();
  game.draw({run:shown,racing:state!=='home'||preview,fov,moving:state==='driving'||state==='spectating'||!!reel&&!reel.held&&!run.finished,t:motion?t*.001:0,dt:state==='paused'||reel?.held?0:dt,ghost:ghostShown(),cars,shaky:shake,paint:carShown()});
  chargeUI();othersUI(cars);
  requestAnimationFrame(render);
}
// Work out medal times in small slices so the title screen stays smooth.
let pacing=false;
function setPace(target){
  pacing=true;
  const job=search(target.course);
  (function slice(){
    if(['driving','lights','replay','spectating'].includes(state))return setTimeout(slice,400);
    const until=performance.now()+7;let step;
    do step=job.next();while(!step.done&&performance.now()<until);
    if(!step.done)return setTimeout(slice,4);
    target.paced=true;
    if(step.value){
      target.pace=medalsFrom(step.value,target.course);medalUI();
      if(target.course===course&&state==='grid'&&mode!=='room')lineUp();
      // Maps have their times written down, and have no days.
      if(target.course.day>=LAUNCH)keepPace(target.course.day,step.value.time);
      target.medals?.();redraw?.();
    }
    // The past day being looked at goes first, then the track being played, then the rest of the pack.
    const next=[wanted,track,...Object.values(tracks)].find(t=>t&&!t.paced);
    if(next)setPace(next);else pacing=false;
  })();
}
world($('#scene'),daily).then(value=>{
  game=value;game.detail(looks==='sharp');homeUI();$('#loader').hidden=true;requestAnimationFrame(render);setPace(tracks.race);
  if(online)catchUp().then(()=>glance(['race'],spotUI));
  // A window opened while the track was loading goes first.
  // So does an invitation to a room. Reloading the page in a room goes straight back in.
  const code=online&&codeOf(targetParams.get('room')),kept=online&&player&&seat.get()?.code;
  const first=dare?challenged:kept&&(!code||code===kept)?()=>{join(kept);toRooms()}:code?()=>door('',code):online&&newcomer?welcome:null;
  if(first){
    const close=onClose;
    if(modal.open)onClose=()=>{close();first()};else first();
  }
}).catch(err=>{console.error(err);$('#loader').hidden=true;$('#start span').textContent='3D unavailable';$('#target').hidden=false;$('#target').textContent='Open in a browser with WebGL 2 enabled.'});
