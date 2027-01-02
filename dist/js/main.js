import {installer,filler,keepOffline} from './install.js';
import {generate,METRES,dayKey,LAUNCH,fmt,gapText,bestOf,roundNumber,reserve,SESSION,usedOf,leftOf,clockText,shareText,medalFor,MEDALS,angle} from './course.js';
import {Run,tick,CHARGE,TOP_SPEED} from './physics.js';
import {search,medalsFrom} from './bot.js';
import {mapPack} from './maps.js';
import {Tape,snap,playback,RULES} from './replay.js';
import {online,board,records,submit,rename,whoIs,signIn,signOut,forget,sendProgress,nameOf,newKey,makeRoom,openRooms,GAME_URL} from './online.js';
import {rulesOf,codeOf,passwordOf,timed,worth,headway,DRIVERS,HEADWAY,LAPS,MINUTES,MODES,SECRET,RATE,SWITCHES} from './lobby.js';
import {Racer,Rival,pack,unpack} from './race.js';
import {Party} from './party.js';
import {WAYS,homeOf,leaveFor,arrival} from './account.js';
import {readProgress,mergeProgress,mergeRuns} from './progress.js';
import {challengeLink,readChallenge} from './challenge.js';
import {settingById} from './settings.js';
import {ACTIONS,DRIVING,PRESSES,KEYBOARD,PAD,readKeys,actionOf,rebind,keyName,raw,level,codesOf,padName,steerName} from './keys.js';
import {PACKS,CARS,PARTS,START,NOTHING,PRIZES,carById,partOf,readLook,writeLook,tidyLook,colorOf,oldNumber,fromNumber,isOpen,mostOf,readWon,newlyOpen,allowed} from './garage.js';
import {world} from './world.js';
import {GameAudio} from './Audio.js';
import {Sfx} from './sfx.js';
import {Music,tuneFor} from './music.js';

const $=selector=>document.querySelector(selector);
// ?room=kitchen shows today's track in another place.
const day=dayKey(),daily=generate(day,settingById(new URLSearchParams(location.search).get('room')));
const {marker:apex,name:placeName}=daily.setting;
// Ranked laps use today's course. The maps never change. Each track keeps its own ghost and medal times.
// `board` is the track's leaderboard on the server. The daily track has two, each with a `tab` of its own.
const maps=mapPack(),tracks={race:{id:'race',course:daily,ghostKey:'apex.v3.ghost',pace:null,board:'daily',tab:'Ranked laps'}};
// Once the five minutes are used, the daily track opens for practice: the same track and medal times, as many laps as you like.
// Those laps chase the best lap of the day, `ranked` or not, and count on a board of their own.
tracks.free={id:'free',course:daily,ghostKey:'apex.v3.free',ranked:tracks.race,paced:true,board:'free',tab:'All laps',get pace(){return tracks.race.pace}};
// The attic used to be the practice track, and keeps that name in storage so nobody loses their best lap.
// Medal times for the maps are known in advance, with their splits. A new map without those has them worked out in the background.
// `menu` opens the page of a track that is not today's, which is where its races start from and lead back to.
for(const course of maps)tracks[course.id]={id:course.id,course,board:course.id,ghostKey:course.id==='attic'?'apex.v3.practice':'apex.v3.map.'+course.id,paced:!!course.splits,pace:medalsFrom({time:course.pace,splits:course.splits??[]},course),menu:()=>trackPage(course.id)};
let track,course,point;
// mode: 'race' for a ranked lap on the daily track, 'free' for practice there, 'room' for a multiplayer race, otherwise the id of a map or of a past day's track
// state: home, grid, starting, lights, driving, finished, paused, replay, spectating
// tape: what the driver does on each tick of this run, so that a lap can be checked by the leaderboard server
let run,tape,state='home',mode='race',game,prev=0,clock=0;
let party=null,heat=null;   // multiplayer: see the rooms further down
// ghost: your best lap on this track, driven beside you. toBeat: what the gap at each split is to, your best lap or else the next medal.
let ghost=null,toBeat=null,pressedAt=null,touch=false,finishHold=0;
const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const dateOf=d=>new Date(d*86400000).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short'});
const sizeOf=c=>(c.length*METRES).toFixed(1)+' m, '+c.turns+' turns';
$('#round').textContent='Daily #'+roundNumber(day);
$('#name').textContent=daily.name;
$('#where').textContent=placeName;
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
  // On a phone held upright the car stands halfway between the stripe and the row of colours.
  const rem=parseFloat(getComputedStyle(document.documentElement).fontSize),stripe=title.getBoundingClientRect().bottom+2.4*rem;
  ASIDE.home[1][1]=.5-(stripe+$('#ride').getBoundingClientRect().top)/2/innerHeight;
}
addEventListener('resize',fit);
// Again once the typeface is there, which is wider or narrower than what stood in for it.
document.fonts?.ready.then(fit);document.fonts?.addEventListener?.('loadingdone',fit);
function countdown(){
  const t=Math.max(0,Math.ceil((day+1)*86400-Date.now()/1000));
  $('#reset b').textContent=new Date(t*1000).toISOString().slice(11,19);
  if(!t&&state==='home'&&!$('#dialog').open)location.reload();
}
setInterval(countdown,1000);countdown();
const modal=$('#dialog'),content=$('#content'),keys=new Set();
const storageKey='apex.v3.'+day,mutedKey='apex.muted',volumeKey='apex.volume',musicKey='apex.music',fovKey='apex.fov',mapKey='apex.map',chaseKey='apex.ghosts',shakeKey='apex.shake',fullKey='apex.full',looksKey='apex.graphics',swapKey='apex.swap',steeringKey='apex.steering',senseKey='apex.sense',liftKey='apex.lift',bindsKey='apex.keys',padKey='apex.pad';
const memory={};
let persistent=true;
try{localStorage.setItem("apex.storageCheck","1");localStorage.removeItem("apex.storageCheck")}catch{persistent=false}
const stored=kind=>(persistent?Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)):Object.keys(memory)).some(k=>kind.test(k));
// Nothing of the game is stored yet, so this is the first visit. Without storage every visit would look like it.
const newcomer=persistent&&!stored(/^apex\./);
function load(key,fallback){
  if(!persistent&&key in memory)return memory[key];
  try{return JSON.parse(localStorage.getItem(key))??memory[key]??fallback}
  catch{return memory[key]??fallback}
}
// `tied` is whether the player has an account, which then gets to know about new laps and cars. See `sync`.
let tied=false,syncing=null,taking=false;
const due=()=>{if(tied&&!taking)syncing??=setTimeout(()=>{syncing=null;sync()},15000)};
function save(key,value){
  memory[key]=value;
  if(/^apex\.(garage$|v3\.(?!tape))/.test(key))due();
  try{localStorage.setItem(key,JSON.stringify(value));return true}
  catch{persistent=false;return false}
}
// The garage: the car being driven, how each one was put together, the medals won so far, and which prizes have been looked at.
// The words and the rules are in garage.js. Cars only look different, so nothing of this reaches the physics.
// `at` is when the player last changed a car.
const garageKey='apex.garage',readGarage=data=>{
  const won=readWon(data?.won);
  return {won,ride:allowed(data?.ride,won),seen:Array.isArray(data?.seen)?data.seen:[],at:data?.at??0,
    looks:Object.fromEntries(Object.entries(data?.looks??{}).map(([id,text])=>[id,tidyLook(text)]).filter(([id,text])=>readLook(text).car===id))};
};
const garage=readGarage(load(garageKey,null));
const lookFor=id=>garage.looks[id]??tidyLook(id),fitted=(text,kind,id)=>writeLook({...readLook(text),[kind]:id});
const packOf=text=>carById(readLook(text).car).pack,nameOfCar=text=>carById(readLook(text).car).name;
const openPrizes=()=>PRIZES.filter(p=>isOpen(p.needs,garage.won)),unseen=()=>openPrizes().filter(p=>!garage.seen.includes(p.id));
// The other cars of the same pack wait by the grid.
let parked=[];
const park=()=>{parked=packOf(garage.ride).cars.filter(c=>c.id!==readLook(garage.ride).car).map(c=>lookFor(c.id))};
park();
function wear(text){
  garage.ride=text;garage.looks[readLook(text).car]=text;garage.at=Date.now();save(garageKey,garage);park();rideUI();tellRoom();
}
function tellRoom(){
  const look=garage.ride;
  if(party){Object.assign(party,{look,paint:oldNumber(look)});party.send({t:'paint',paint:party.paint,look})}
}
// On to the next car that is open, for the arrows on the title screen and in a room.
function flick(by){
  const open=CARS.filter(c=>isOpen(c.pack.needs,garage.won)),at=open.findIndex(c=>c.id===readLook(garage.ride).car);
  wear(lookFor(open[(at+by+open.length)%open.length].id));
}
const rideRow=at=>'<button class="secondary square" id="'+at+'-prev" aria-label="Previous car" title="Previous car">'+icon('back')+'</button><button class="secondary square" id="'+at+'-next" aria-label="Next car" title="Next car">'+icon('next')+'</button>'+
  '<button class="link" id="'+at+'-name" title="Cars and parts"><span>'+nameOfCar(garage.ride)+'</span><small>Customise</small>'+icon('next')+'</button>';
function bindRide(at,again=()=>{}){
  for(const [go,by] of [['prev',-1],['next',1]])$('#'+at+'-'+go).onclick=()=>{flick(by);again();$('#'+at+'-'+go).focus()};
  $('#'+at+'-name').onclick=()=>toCars('cars');
}
function rideUI(){$('#ride').innerHTML=rideRow('ride');bindRide('ride');for(const go of ['prev','next','name'])$('#ride-'+go).disabled=!game}
// Every medal the player has: up to three on each map and each day, and a fourth for beating the secret time.
function tally(){
  const sum={medals:0,golds:[],apex:0},all=load(paceKey,null),times=all?.rules===RULES?all.of:null;
  const add=(ms,pace,map)=>{
    const at=pace?medalFor(ms,pace.map(m=>m.ms)):-1;
    if(at<0)return;
    sum.medals+=4-at;if(!at)sum.apex++;if(map&&at<2)sum.golds.push(map);
  };
  for(const {id} of maps)add(bestOn(tracks[id]),tracks[id].pace,id);
  add(bestOn(tracks.free),tracks.race.pace);
  for(let d=LAUNCH;d<day;d++)if(Number.isFinite(times?.[d]))add(bestOf([load(pastKey(d),null),rankedOn(d),{ms:synced.times['day/'+d+'/'+RULES]}].filter(Boolean)),medalsFrom({time:times[d],splits:[]}));
  return sum;
}
// Counts the medals again, and gives back what the new ones open.
function earn(){
  const before=garage.won,after=mostOf(before,tally());
  if(JSON.stringify(after)===JSON.stringify(before))return [];
  garage.won=after;save(garageKey,garage);newsUI();
  return newlyOpen(before,after);
}
// A dot on the way to the cars while there is something new.
function newsUI(){const on=unseen().length?'add':'remove';for(const b of [$('#cars'),...document.querySelectorAll('[data-do=cars]')])b.classList[on]('news')}
let runs=load(storageKey,[]),activeId,muted=load(mutedKey,false),sound,sfx,band,accum=0;
// Vertical field of view of the racing camera, in degrees. The title screen keeps its own.
const FOV={min:30,max:60,usual:38};
const within=(value,{min,max,usual})=>Number.isFinite(value)?Math.min(max,Math.max(min,value)):usual;
let fov=within(load(fovKey,FOV.usual),FOV),preview=false;
const fovText=()=>fov+'°';
// How loud the game is, in percent. The mute button leaves it alone, so the sound comes back as it was.
const VOLUME={min:5,max:100,usual:100};
let loud=within(load(volumeKey,VOLUME.usual),VOLUME);
const volumeText=()=>muted?'Muted':loud+'%';
// The music next to the rest of the sound, in percent. The volume and the mute button go for both.
const MUSIC={min:0,max:100,usual:60};
let music=within(load(musicKey,MUSIC.usual),MUSIC);
const musicText=()=>music?music+'%':'Off';
const mapText=()=>Math.round(mapScale*100)+'%';
// Whether your best lap races you as a ghost. This was once a choice of ghosts: 'none' and 'medal' were the ones without your best lap.
let chase=![false,'none','medal'].includes(load(chaseKey,true));
const ghostShown=()=>chase&&state==='driving'?ghost:null;
// Camera shake starts off for those who ask their device for less motion.
let shake=load(shakeKey,motion);
if(typeof shake!=='boolean')shake=motion;
// The app fills the screen of a computer, unless the player turned that off. Whoever leaves full screen on purpose is left alone until the next
// time. Where the browser keeps Esc to itself, leaving is all a press of it did, so it pauses here.
let full=load(fullKey,true)!==false;
const filling=filler(()=>full,meant=>{if(meant)full=false;else if(['driving','lights'].includes(state)&&!modal.open)pause()});
// Full screen hides the button that closes the window.
$('#exit').hidden=!filling;
$('#exit').onclick=()=>filling.quit();
// Smoother graphics are a little blurry, for phones and laptops that cannot keep up.
const LOOKS={sharp:'Sharp',smooth:'Fast'};
let looks=load(looksKey,'sharp');
if(!Object.hasOwn(LOOKS,looks))looks='sharp';
// They also leave the glass of the menus clear, since blurring what moves behind it is work too.
const lookSharp=()=>{game?.detail(looks==='sharp');document.body.classList[looks==='sharp'?'remove':'add']('plain')};
lookSharp();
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
const felt=load(senseKey,{}),sense={arrows:within(felt.arrows,SENSE.arrows),drag:within(felt.drag,SENSE.drag)};
const senseText=()=>sense[steering]+'%';
const reach=()=>REACH*100/sense.drag;
const steerTouch=()=>{pull=null;document.body.classList[steering==='drag'?'add':'remove']('drag-steer');document.body.style.setProperty('--reach',reach()+'px')};
steerTouch();
// How far up the touch controls are, in percent of the way they can go.
const LIFT={min:0,max:100,usual:0};
let lift=within(load(liftKey,LIFT.usual),LIFT),placed;
const liftText=()=>lift+'%';
const liftTouch=()=>{document.body.style.setProperty('--raise',lift);document.body.classList[lift?'add':'remove']('raised');document.body.classList[lift>55?'add':'remove']('lifted')};
liftTouch();
// The menu makes way for the controls while they are being moved.
function placing(on){
  clearTimeout(placed);
  if(on)document.body.classList.add('placing');else placed=setTimeout(()=>document.body.classList.remove('placing'),700);
}
// A row of the settings: a slider, a switch, or a choice between a few things that are all in view. A room has its rules in the same rows.
const filled=(value,min,max)=>'--f:'+((value-min)/(max-min)*100).toFixed(1)+'%';
const slider=(id,label,text,{min,max,step=1},value,look='')=>'<label class="set slide'+look+'"><span>'+label+'</span><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'" style="'+filled(value,min,max)+'"><output id="'+id+'Value">'+text+'</output></label>';
const toggle=(id,label,on,about='')=>'<label class="set switch"'+(about?' title="'+about+'"':'')+'><span>'+label+'</span><input type="checkbox" role="switch" id="'+id+'"'+(on?' checked':'')+'></label>';
// Every button goes by the id of the choice and its own key, as in looks-smooth. `shut` says which ones cannot be picked.
const choice=(id,label,list,value,shut=()=>false)=>'<div class="seg" role="group" aria-label="'+label+'">'+list.map(([key,name])=>'<button id="'+id+'-'+key+'" aria-pressed="'+(key===value)+'"'+(shut(key)?' disabled':'')+'>'+name+'</button>').join('')+'</div>';
const picker=(id,label,list,value)=>'<div class="set"><span>'+label+'</span>'+choice(id,label,Object.entries(list),value)+'</div>';
const SIDES={left:'Left',right:'Right'};
const displayRows=()=>slider('volume','Volume',volumeText(),{min:0,max:100,step:5},muted?0:loud)+
  slider('music','Music',musicText(),{...MUSIC,step:5},music)+
  slider('mapSize','Mini-map size',mapText(),{min:MAP.min*100,max:MAP.max*100,step:5},Math.round(mapScale*100))+
  slider('fov','Field of view',fovText(),FOV,fov)+
  (filling?toggle('full','Full screen',full):'')+
  picker('looks','Graphics',LOOKS,looks)+
  toggle('chase','Ghost of your best lap',chase)+
  toggle('shake','Camera shake',shake);
const touchRows=()=>picker('steering','Steer with',STEERING,steering)+
  picker('swap','Steer on the',SIDES,swap?'right':'left')+
  slider('sense','Sensitivity',senseText(),{...SENSE[steering],step:5},sense[steering])+
  slider('lift','Button height',liftText(),{...LIFT,step:5},lift);
// The keys, and what is printed on the ones that were picked. W is not in the same place on every keyboard: Chrome can tell
// what each key says, and elsewhere it is what the key typed when it was picked. The touch buttons go by the action itself.
const keptKeys=load(bindsKey,null),PLANS={keys:KEYBOARD,pad:PAD};
const binds={keys:readKeys(keptKeys?.of,KEYBOARD),pad:readKeys(load(padKey,null),PAD)},caps={...keptKeys?.caps};
// The controller that was used last, as the browser sees it now, and whether the player drives with that or with the keys.
let printed=null,joy=null,device='keys';
const keyCap=code=>{const cap=/^(Numpad|Space)/.test(code)?null:printed?.get(code)??caps[code];return typeof cap==='string'&&cap.trim()?cap.toUpperCase():keyName(code)};
const capOf=(code,on=device)=>on==='pad'?padName(code,joy):keyCap(code);
const capFor=action=>capOf(binds[device][action].find(Boolean)),kbd=action=>'<kbd data-for="'+action+'">'+esc(capFor(action))+'</kbd>';
const saveKeys=on=>{if(on==='pad')save(padKey,binds.pad);else save(bindsKey,{of:binds.keys,caps});keysUI()};
// The hints at the bottom of the screen and in the menus.
function keysUI(){
  for(const action of ['gas','brake','slide','restart'])$('#cap-'+action).textContent=capFor(action);
  const [left,right]=['left','right'].map(way=>binds[device][way].find(Boolean));
  $('#cap-steer').textContent=device==='pad'?steerName(left,right,joy):capOf(left)+' '+capOf(right);
  for(const el of document.querySelectorAll('kbd[data-for]'))el.textContent=capFor(el.dataset.for);
}
function promptUI(){
  $('#prompt').textContent=device==='keys'&&(touch||matchMedia('(pointer: coarse)').matches)?'Tap Drift to start':'Press '+binds[device].gas.filter(Boolean).map(code=>capOf(code)).join(' or ')+' to start';
}
// The hints follow what the player drives with, and so does the list in the settings.
function using(next){
  if(device===next)return;
  device=listed=next;if(next==='pad')touch=false;
  keysUI();if(state==='grid'&&mode!=='room')promptUI();listUI();
}
// The list shown in the settings, and the key or button being changed, which is one of the slots. `taken` is the key just picked, until it is let go.
let listed='keys',asked=null,taken=null;
const LISTS=['keys','pad'],THING={keys:'key',pad:'button'};
const noteFor=on=>on==='keys'?'Click a key to change it.':joy?'Click a button to change it. Sticks and triggers are analog.':'No controller found yet. Connect one and press a button on it.';
const bindRows=on=>Object.entries(ACTIONS).map(([action,label])=>'<div class="set"><span>'+label+'</span><span class="keys">'+(on==='keys'&&action==='pause'?'<kbd>Esc</kbd>':'')+PLANS[on].slots.filter(s=>s.action===action).map(({slot})=>'<button id="'+on+'-'+action+'-'+slot+'"></button>').join('')+'</span></div>').join('');
function bindUI(on,note=noteFor(on)){
  for(const place of PLANS[on].slots){
    const {action,slot}=place,b=$('#'+on+'-'+action+'-'+slot),code=binds[on][action][slot],now=place===asked;
    b.textContent=now?'Press a '+THING[on]:code?capOf(code,on):'+';
    b.className=now?'asking':code?'':'none';
    b.setAttribute('aria-label',ACTIONS[action]+(now?', press a '+THING[on]:code?', '+capOf(code,on)+', change':', add a second '+THING[on]));
  }
  $('#'+on+'-note').textContent=note;
}
// Only while the settings are open, which is when there is a preview.
function listUI(){
  if(!preview||!modal.open)return;
  for(const on of LISTS){$('#on-'+on).hidden=on!==listed;$('#device-'+on).setAttribute('aria-pressed',on===listed)}
  if(!asked)bindUI('pad');
}
function bindKeys(){
  asked=null;
  for(const on of LISTS){
    bindUI(on);
    $('#device-'+on).onclick=()=>{listed=on;listUI()};
    for(const place of PLANS[on].slots){
      const b=$('#'+on+'-'+place.action+'-'+place.slot),leave=()=>{asked=null;bindUI(on)};
      // Safari gives a clicked button no focus, and losing it is how this knows that the player went on to something else.
      b.onclick=()=>{
        if(asked===place)return leave();
        b.focus();asked=place;bindUI(on,on==='keys'?'Press the new key for '+ACTIONS[place.action]+', or Esc to leave it.':(joy?'Press':'No controller found yet. Connect one, then press')+' the new button for '+ACTIONS[place.action]+', or move a stick.');
      };
      b.onblur=()=>{if(asked===place)leave()};
    }
  }
  listUI();
}
// The answer: what the slot that was asked about gets.
function give(code){
  const {on,action,slot}=asked,{other,got,refused}=rebind(binds[on],action,slot,code),cap=capOf(code,on);
  asked=null;saveKeys(on);
  bindUI(on,refused?cap+' is the only '+THING[on]+' for '+ACTIONS[other]+'. Give that another one first.':other?ACTIONS[other]+(got?' is now '+capOf(got,on)+'.':' no longer uses '+cap+'.'):undefined);
}
// A key pressed while one is asked for. Tab moves on, and shortcuts are left to the browser.
function pickKey(e){
  const {code}=e,{on}=asked;
  if(code==='Tab'||(e.ctrlKey||e.altKey||e.metaKey)&&!/^(Control|Alt|Meta)/.test(code))return;
  e.preventDefault();
  if(e.repeat)return;
  if(code==='Escape'){asked=null;bindUI(on);return}
  if(on==='pad')return;
  if(!KEYBOARD.can(code)){bindUI(on,'That key cannot be used. Press another, or Esc to leave it.');return}
  if(e.key?.length===1)caps[code]=e.key;
  taken=code;give(code);
}
function bindControls(){
  const bind=(id,text,input,change)=>{const el=$('#'+id);el.oninput=()=>{input(Number(el.value));el.style.setProperty('--f',filled(el.value,el.min,el.max).slice(4));$('#'+id+'Value').textContent=text()};el.onchange=change;return el};
  const pick=(id,list,done)=>{for(const key of Object.keys(list))$('#'+id+'-'+key).onclick=()=>{for(const k of Object.keys(list))$('#'+id+'-'+k).setAttribute('aria-pressed',k===key);done(key)}};
  // All the way down is mute. Turning the sound on again goes back to how loud it was before.
  const before=loud;
  bind('volume',volumeText,v=>{muted=!v;loud=v||before;volume()},()=>{save(volumeKey,loud);save(mutedKey,muted);sample()});
  bind('music',musicText,v=>{music=v;if(v)initSound();volume()},()=>save(musicKey,music));
  const size=bind('mapSize',mapText,v=>fitMap(v/100),()=>save(mapKey,mapScale));
  // The slider ends where the map stops growing on this screen.
  size.max=Math.max(100,Math.floor(mostMap()*20)*5);size.value=Math.round(mapScale*100);size.style.setProperty('--f',filled(size.value,MAP.min*100,size.max).slice(4));
  bind('fov',fovText,v=>{fov=v},()=>save(fovKey,fov));
  $('#chase').onchange=()=>{chase=$('#chase').checked;save(chaseKey,chase)};
  $('#shake').onchange=()=>{shake=$('#shake').checked;save(shakeKey,shake)};
  if(filling)$('#full').onchange=()=>{full=$('#full').checked;save(fullKey,full);if(full)filling.fill();else filling.leave()};
  pick('looks',LOOKS,key=>{looks=key;save(looksKey,looks);lookSharp()});
  const ease=bind('sense',senseText,v=>{sense[steering]=v;steerTouch()},()=>save(senseKey,sense));
  // Each way of steering has a sensitivity of its own.
  pick('steering',STEERING,key=>{
    steering=key;save(steeringKey,steering);steerTouch();
    const {min,max}=SENSE[steering];
    ease.min=min;ease.max=max;ease.value=sense[steering];$('#senseValue').textContent=senseText();ease.style.setProperty('--f',filled(sense[steering],min,max).slice(4));
  });
  bind('lift',liftText,v=>{lift=v;liftTouch();placing(true)},()=>{save(liftKey,lift);placing(false)});
  pick('swap',SIDES,key=>{swap=key==='right';save(swapKey,swap);swapTouch()});
}
// Back to how the game comes, for the settings on one tab.
function defaults(tab){
  if(tab==='display'){
    muted=false;loud=VOLUME.usual;music=MUSIC.usual;fov=FOV.usual;looks='sharp';chase=true;shake=motion;sizeMap(MAP.usual);lookSharp();volume();
    for(const [key,value] of [[mutedKey,muted],[volumeKey,loud],[musicKey,music],[fovKey,fov],[looksKey,looks],[chaseKey,chase],[shakeKey,shake],[mapKey,mapScale]])save(key,value);
    if(filling){full=true;save(fullKey,full);filling.fill()}
  }else if(tab==='pad'){binds.pad=PAD.usual();saveKeys('pad')}
  else{
    steering='arrows';swap=false;lift=LIFT.usual;for(const way of Object.keys(SENSE))sense[way]=SENSE[way].usual;steerTouch();swapTouch();liftTouch();
    for(const [key,value] of [[steeringKey,steering],[swapKey,swap],[liftKey,lift],[senseKey,sense]])save(key,value);
    binds.keys=KEYBOARD.usual();saveKeys('keys');
  }
}
// Android can hold the page in landscape, but only in full screen and only from a tap. iPhones cannot, so they are left alone.
let wide=false;
function goLandscape(){
  const root=document.documentElement,turn=window.screen?.orientation;
  if(!matchMedia('(pointer: coarse)').matches||!root?.requestFullscreen||!turn?.lock)return;
  (document.fullscreenElement?Promise.resolve():root.requestFullscreen({navigationUI:'hide'}).then(()=>{wide=true})).then(()=>turn.lock('landscape')).catch(()=>{});
}
function leaveLandscape(){if(wide&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});wide=false}
// A race in a room starts by itself, perhaps long after the last tap. Then the first touch before the green light turns the phone.
document.addEventListener('pointerup',()=>{if(mode==='room'&&['grid','lights'].includes(state)&&!document.fullscreenElement)goLandscape()},true);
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
  const {wide,high}=snug,grow=((drag.x-e.clientX)/wide+(drag.y-e.clientY)/high)*120;
  fitMap((drag.width+grow)/drag.usual);
};
grip.onlostpointercapture=()=>{if(!drag)return;drag=null;document.body.classList.remove('sizing');save(mapKey,mapScale)};
grip.ondblclick=()=>{sizeMap(MAP.usual);save(mapKey,mapScale)};
// The menus open in the dialog. Its class says what kind it is: a `page` of the game, which has `all` of the screen or is `split` with the room
// beside it, a `side` of the screen next to what is going on, or a `result`. `above` has the room seen as in a race.
// `reopen` shows the page that is open again.
let onClose=()=>{},reopen=null;
function show(html,close=()=>{},look='side'){
  keys.clear();pull=asked=null;modal.className=look;content.innerHTML=html;onClose=close;reopen=redraw=null;content.scrollTop=0;
  if(!modal.open)modal.showModal();
  content.querySelector?.('.primary')?.focus({preventScroll:true});
  volume();
}
function hide(){modal.close();const action=onClose;onClose=()=>{};action();if(state==='home'&&!modal.open){behind();leaveLandscape()}}
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const primary=(id,label,more='')=>'<button class="primary" id="'+id+'">'+icon('flag')+'<span>'+label+'</span>'+more+'</button>';
const secondary=(id,label,look='')=>'<button class="secondary" id="'+id+'">'+(look?icon(look):'')+'<span>'+label+'</span></button>';
const link=(id,label,look='next')=>'<button class="link" id="'+id+'">'+label+(look?icon(look):'')+'</button>';
// The same bar across the top as on the title screen. Its buttons say where they go in `data-do`.
function page(on,body,again,look='split'){
  const place=(to,label)=>'<button data-do="'+to+'"'+(to===on?' aria-current="page"':'')+'>'+label+'</button>',tool=(to,label,look)=>'<button data-do="'+to+'" aria-label="'+label+'" title="'+label+'"'+(to==='audio'?' class="audio"':'')+'>'+icon(look)+'</button>';
  show('<header><button class="home" data-do="home" aria-label="Apex Drifters, home"><svg class="logo" viewBox="0 0 490.3 100" aria-hidden="true"><use href="#logotype"/></svg></button><nav class="places" aria-label="Main">'+place('home','Daily')+place('pack','Maps')+place('cars','Cars')+(online?place('rooms',roomsLabel()):'')+'</nav>'+
    '<div class="tools">'+tool('audio',muted?'Enable sound':'Mute sound',muted?'mute':'sound')+tool('options','Settings','sliders')+'<button data-do="driver" class="who" title="Driver">'+icon('helmet')+'<span>'+whoLabel()+'</span></button></div></header>'+body,()=>{},'page '+look);
  reopen=again;newsUI();
}
content.onclick=e=>{
  const to=e.target.closest?.('[data-do]')?.dataset.do;
  if(!to)return;
  if(to==='home')hide();
  else if(to==='audio')$('#audio').onclick();
  else if(['pack','cars','rooms'].includes(to)){onClose=()=>{};$('#'+to).onclick()}
  else over($('#'+to).onclick,reopen);
};
// Opens a menu on top of another, which comes back when it closes.
function over(open,back){open();const close=onClose;onClose=()=>{close();back?.()}}
// The room behind a menu is the one its track is in. Building one takes a moment, so the menu goes first.
let scenery=null,wantedRoom=daily;
function behind(c=daily){
  if(c===wantedRoom)return;
  wantedRoom=c;
  const go=()=>{if(wantedRoom!==c||state!=='home'||!game)return;game.show(c);scenery=c===daily?null:{course:c,run:new Run(c)}};
  if(c===daily)go();else setTimeout(go,60);
}
// How far to the side the camera looks while a menu is open, on a wide screen and on a phone held upright. It glides there.
const ASIDE={home:[[-.212,-.016],[0,-.016]],split:[[-.385,-.016],[0,-.016]],bay:[[-.28,-.03],[0,.26]],side:[[-.27,-.016],[0,.3]],set:[[-.13,0],[0,.27]],stop:[[-.1,0],[0,.24]]};
let aside=null,wasAbove;
function glide(dt,above){
  const way=innerWidth<900&&innerHeight>innerWidth?1:0,look=modal.open?modal.className??'':'';
  const to=ASIDE[preview?'set':state!=='home'?look.includes('side')?'stop':'':look.includes('split')?'split':look.includes('bay')?'bay':look.includes('side')?'side':'home']?.[way]??[0,0];
  const at=look.includes('above')?[0,0]:to;
  if(!aside||above!==wasAbove||!motion)aside=[...at];
  else aside=aside.map((v,i)=>{const next=v+(at[i]-v)*(1-Math.exp(-dt*9));return Math.abs(next-at[i])<.0005?at[i]:next});
  wasAbove=above;
  return aside;
}
modal.oncancel=e=>{e.preventDefault();hide()};
modal.onclose=()=>volume();
$('#dismiss').onclick=hide;
const targetParams=new URLSearchParams(location.hash.slice(1));
const rival=Number(targetParams.get('beat')),linked=Number(targetParams.get('day')),sameDay=linked===day;
if(Number.isSafeInteger(rival)&&rival>0&&rival<86400000){
  $('#target').hidden=false;
  $('#target').textContent=sameDay?'Your friend’s time to beat: '+fmt(rival):linked>=LAUNCH&&linked<day?'That challenge has ended. It is under Past tracks.':'That challenge has ended. Try today’s track.';
}
// A challenge link: the lap to beat, on the track with the seed or the day `on`.
const dare=readChallenge(targetParams.get('challenge')??'',targetParams);
if(dare)dare.on=tracks[dare.id]?.course.day??dare.id;
// The five minutes: a bar for each, emptying from the right.
const minute=(left,i)=>Math.min(1,Math.max(0,left/60-i));
const bars=left=>'<span class="bars" aria-hidden="true">'+[0,1,2,3,4].map(i=>'<i style="--left:'+Math.round(minute(left,i)*100)+'%"></i>').join('')+'</span>';
const clockOf=(left,more='ranked time left')=>bars(left)+'<span class="two"><b>'+clockText(left)+'</b><span>'+more+'</span></span>';
const USED='<span class="two"><b class="words">Ranked time used</b><span>Practice has its own leaderboard</span></span>';
function homeUI(){
  runs=load(storageKey,[]);
  const left=leftOf(runs),fresh=!runs.length&&!stored(/^apex\.v3\.(?!pace)/);
  $('#attempts').innerHTML=fresh?'<span class="two"><b class="words">Your best lap in five minutes counts</b>'+link('how','How to play')+'</span>':left?clockOf(left):USED;
  if($('#how'))$('#how').onclick=()=>settings('how');
  $('#start span').textContent=left?'Race':'Practice';
  $('#today').hidden=$('#rooms').hidden=!online;
  $('#start').disabled=$('#pack').disabled=$('#cars').disabled=$('#rooms').disabled=$('#past').disabled=$('#today').disabled=!game;
  $('#past').hidden=day<=LAUNCH;
  medalUI();claimUI();spotUI();rideUI();newsUI();
  if(!persistent){$('#target').hidden=false;$('#target').textContent='Storage unavailable. Runs last only in this tab.'}
  fit();
}
// Your fastest lap on a track: today's ranked laps, or every lap so far on a map or on a past day's track.
function readGhost(from=track){
  const data=load(from.ghostKey,null),own=data?.day===from.course.day&&Array.isArray(data.frames)?data:null;
  const ranked=from.ranked?readGhost(from.ranked):from.past?rankedOn(from.course.day):null;
  return ranked&&!(own?.ms<=ranked.ms)?ranked:own;
}
// What the account has from other browsers: whose it is, and the best time on each track, which comes without a ghost.
const syncedKey='apex.synced',synced=(data=>({owner:data?.owner??null,times:data?.times??{}}))(load(syncedKey,null));
const timeKey=from=>(from.past||from===tracks.free?'day':from.id)+'/'+from.course.day+'/'+RULES;
// The player's best time on a track: the best lap kept here, or the one on the leaderboard or from another browser where that is faster.
const bestOn=from=>bestOf([readGhost(from),from===tracks.race?null:{ms:synced.times[timeKey(from)]},from===tracks.race||from===tracks.free?{ms:bestOf(load(storageKey,[]))}:null,from.past?null:glimpse[from.id]?.me].filter(Boolean));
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
// The best laps of a day that is over, ranked and in practice, go on to its page under Past tracks.
for(const key of ['apex.v3.ghost','apex.v3.free']){
  const lap=load(key,null);
  if(!(lap?.day<day))continue;
  if(lap.day>=LAUNCH&&Number.isFinite(lap.ms)&&Array.isArray(lap.frames))shelve(lap);
  save(key,null);
}
const disc=(m,won=true)=>'<i class="disc'+(won?'':' open')+'" style="--medal:'+m.color+'" role="img" aria-label="'+m.label+(won?'':', not won')+'" title="'+m.label+'"></i>';
// Bronze, silver, gold. The Apex medal only appears once it is won.
const discs=(won,pace)=>'<span class="discs">'+[3,2,1,0].filter(i=>i||won===0).map(i=>disc(pace[i],won>=0&&i>=won)).join('')+'</span>';
const brief=ms=>fmt(ms).slice(0,-2);
// The four medal times from slow to fast, with what is left to the next one. The Apex time is a secret until it is beaten.
function goalRows(ms,pace){
  if(!pace)return '<p class="quiet">Working out the medal times…</p>';
  const have=medalFor(ms,pace.map(m=>m.ms)),next=have<0?3:have-1;
  return [3,2,1,0].map(i=>{
    const won=have>=0&&i>=have;
    if(!i&&!won)return '<div class="goal">'+icon('padlock')+'<b>Apex</b><small>Secret until you beat it</small></div>';
    return '<div class="goal">'+disc(pace[i],won)+'<b>'+pace[i].label+'</b><span>'+brief(pace[i].ms)+'</span>'+(won?'<small class="won">Won</small>':'<small>'+(i===next&&ms!=null?'−'+((ms-pace[i].ms)/1000).toFixed(2)+' s':'')+'</small>')+'</div>';
  }).join('');
}
// The medals of a track in short: those won, and the next one to go for.
function medalLine(ms,pace){
  if(!pace)return '';
  const won=medalFor(ms,pace.map(m=>m.ms)),next=won<0?pace[3]:pace[won-1];
  return discs(won,pace)+'<small>'+(!won?'All medals won':won===1?'Apex is a secret':next.label+' at '+brief(next.ms))+'</small>';
}
function medalUI(){
  const {pace}=tracks.race,ms=bestOn(tracks.race),next=nextMedal(ms,pace),none=ms==null;
  $('#mine').innerHTML=none?'No time yet':discFor(ms,pace)+fmt(ms);$('#mine').className=none?'words':'';
  $('#aimed').textContent=!pace||next?pace&&medalFor(ms,pace.map(m=>m.ms))<0?'First medal':'Next medal':'Medals';
  $('#goal').innerHTML=!pace?'…':!next?'All won':next===pace[0]?icon('padlock')+'Secret':disc(next)+brief(next.ms);$('#goal').className=!pace||next&&next!==pace[0]?'':'words';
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
// Whose car the camera is on: the player's own, the one being tried on, or the one being watched after a knockout.
const carShown=()=>heat?.eye?.look??(bayOpen()&&trying||garage.ride);
function initSound(){
  if(!sound&&(window.AudioContext||window.webkitAudioContext)){
    try{
      sound=new GameAudio();sound.init(game.cam,game.car.container);sfx=new Sfx(sound.listener);band=new Music(sound.listener.context);
    }catch{sound=sfx=band=null}
  }
  sound?.listener.context.resume();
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
  keep();state='home';scenery=null;wantedRoom=daily;reel=null;keys.clear();enter('race');game?.reset();
  document.body.classList.remove('driving','moving','replay','spectating');$('#race').hidden=true;if(!menu)leaveLandscape();
  homeUI();volume();countdown();
}
function setPip(i,name){if(pips.children[i])pips.children[i].className=name}
// The clock of the five minutes, or what is being driven where there is none. Written only when it changes.
let clockShown;
function clockUI(fresh=false){
  const ranked=mode==='race'&&!reel,left=ranked?clockLeft():0;
  const [title,note]=reel?['Replay','']:mode==='room'?[roomTitle(),'']:!ranked?[mode==='free'?'Practice':course.name,'']:left>0?[clockText(left),'left']:['Final lap',''],now=title+note;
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
  // Practice is for after the five minutes.
  if(next==='free'&&leftOf(load(storageKey,[])))next='race';
  mode=next;enter(mode);homeUI();sound?.quiet();
  if(mode==='race'&&!leftOf(runs))return trackPage('race');
  state='grid';keys.clear();pressedAt=null;accum=0;game.reset();
  $('#race').hidden=false;document.body.classList.add('driving');document.body.classList.remove('moving');
  // Show the controls on the grid, then clear them when the car starts moving.
  $('#retryKey').hidden=$('#retry').hidden=false;
  clockUI(true);lineUp();
  promptUI();
  $('#prompt').classList.add('hint');
  $('#hint').textContent=mode==='race'?'The clock runs while you drive. Your best lap counts.':mode==='free'?'Practice. Your ranked time stands.':course.tip;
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
    if(!next){activeId=null;trackPage('race');return}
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
  const done=()=>{sound?.quiet();volume();spoils=earn();results(ms,own?.ms??null,cones)};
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
// After a lap: how it went, and where it stands.
function results(ms,previous,cones){
  runs=load(storageKey,[]);
  const {pace,menu}=track,ranked=mode==='race',left=leftOf(runs),next=nextMedal(ms),won=pace?medalFor(ms,pace.map(m=>m.ms)):-1,better=previous==null||ms<previous;
  // The player's best here is what a challenge asks a friend to beat, and what counts against one.
  const own=Math.min(ms,previous??Infinity),foe=dare?.on===course.day?dare:ranked&&sameDay&&rival>0?{ms:rival}:null,who=foe?.by?esc(foe.by):'your friend';
  const note=!foe?'':own<foe.ms?'You beat '+who+' by '+((foe.ms-own)/1000).toFixed(3)+' s.':own===foe.ms?'You tied '+who+'.':(foe.by?who:'Your friend')+' is '+((own-foe.ms)/1000).toFixed(3)+' s ahead.';
  const figure=(label,value)=>'<div><span>'+label+'</span><b>'+value+'</b></div>',gap=previous==null?0:ms-previous;
  show('<div class="lap"><section class="own"><p class="where">'+course.name+(ranked?', Daily #'+roundNumber(day):mode==='free'?', Practice':track.past?', '+course.idea:'')+'</p><h2>'+(better&&previous!=null?'New best!':'Lap complete')+'</h2><div id="score">'+fmt(ms)+discFor(ms,pace)+'</div>'+
    (note?'<p class="note">'+note+'</p>':'')+spoilsLine()+
    '<div class="figures">'+(previous==null?'':figure(better?'Against old best':'Against your best',(gap<0?'−':gap?'+':'')+(Math.abs(gap)/1000).toFixed(3)))+
      (!pace?'':!next?figure('Medals','All won'):next===pace[0]?figure('Medal',pace[won].label):figure('To '+next.label,((ms-next.ms)/1000).toFixed(3)))+
      figure('Apexes',[...cones].filter(c=>c==='1').length+' of '+cones.length)+'</div>'+
    '<div class="cta">'+(ranked&&!left?primary('free','Practice'):primary('again','Race again',kbd('restart')))+(ranked?'<div class="time">'+(left?clockOf(left):USED)+'</div>':'')+'</div>'+
    '<div class="acts">'+(watchable(track)?secondary('watch','Watch lap','play'):'')+(ranked?secondary('share','Share','send'):'')+secondary('dare','Challenge a friend')+'</div><div id="copy"></div></section>'+
    (online?'<section class="field"><div id="standing"></div><div id="join"></div><div id="board"></div>'+link('more','Full leaderboard')+'</section>':'')+'</div>',menu??(()=>{toHome();setHud()}),online?'result':'result solo');
  const go=next=>()=>{onClose=()=>{};modal.close();goLandscape();grid(next)};
  if($('#again'))$('#again').onclick=go(mode);
  if($('#free'))$('#free').onclick=go('free');
  if($('#share'))$('#share').onclick=share;
  if($('#spoils'))$('#spoils').onclick=()=>{onClose=()=>{};toCars(spoils[0].kind??'cars')};
  if($('#watch'))$('#watch').onclick=()=>toReplay(track,()=>results(ms,previous,cones));
  $('#dare').onclick=()=>dareWith(track,own);
  if(!online)return;
  // Practice and laps on a past track count with all the laps of that day.
  const side=sidesOf(track).at(ranked?0:-1);
  $('#more').onclick=()=>{onClose=()=>{};trackPage(track.id,side.board)};
  fillBoard(side,true);
}
// The preview of a link shows the time, the name and the car.
const linkTo=(id,ms)=>challengeLink({id,ms,by:player?.name,car:garage.ride});
const dareWith=(from,ms)=>copy(linkTo(from.course.id??from.course.day,ms),$('#dare'),'Link copied');
// Without a lap there is only the game to link to. Offline and local copies link to the public one.
function share(){
  const best=bestOf(runs);
  const hosted=/^https?:$/.test(location.protocol)&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const url=best!=null?linkTo(day,best):(hosted?location.origin+location.pathname:GAME_URL)+'#day='+day;
  return copy(shareText(daily,runs,tracks.race.pace?.map(m=>m.ms)??[],url),$('#share'),'Result copied');
}
async function copy(text,button,done){
  try{
    await navigator.clipboard.writeText(text);
    // There is no room for words on a button that is only a picture.
    if(button.className?.includes('square'))toast(done,2000);else button.textContent=done;
  }catch{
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
  const ranked=mode==='race',{menu}=track,last=ranked&&clockLeft()<=0;
  keep(null,false);
  const leave=action=>{onClose=()=>{};modal.close();action()},quit=()=>leave(menu??(()=>{toHome();setHud()}));
  // Settings opens over this, so it can be drawn again.
  (function draw(){
    show('<h2>Paused</h2>'+(!ranked?'<p class="sub">'+course.name+'</p>':last?'<p class="sub">Final lap. Your ranked time is up, but this lap still counts.</p>':'<div class="time">'+clockOf(clockLeft(),'ranked time left, the clock has stopped')+'</div>')+
      primary('resume','Resume')+'<div class="list">'+(last?'':'<button id="restart">Restart lap'+kbd('restart')+'</button>')+'<button id="tune">Settings'+icon('next')+'</button><button id="quit"><span>'+(last?'Give up the final lap':'Quit to menu')+'</span>'+icon('next')+'</button></div>',()=>{
      prev=performance.now();state=before;volume();
    },'side stop');
    $('#resume').onclick=hide;
    if(!last)$('#restart').onclick=()=>leave(()=>grid(mode));
    $('#tune').onclick=()=>over(settings,draw);
    $('#quit').onclick=last?()=>{$('#quit span').textContent='Confirm: this lap will not count';$('#quit').onclick=quit}:quit;
  })();
}
$('#stop').onclick=pause;
$('#today').onclick=()=>trackPage('race');
$('#start').onclick=()=>{goLandscape();grid(leftOf(runs)?'race':'free')};
// A track in a list: who leads, where the player stands, the medals, and the room with the outline of the track.
// `w` is its leaderboard as last seen, and `ms` the best lap kept here for when the player is not on it.
function duo(w,ms){
  const row=(pos,name,time,look='')=>'<span class="'+look+'"><b>'+pos+'</b><span>'+name+'</span><b>'+time+'</b></span>',me=w?.me;
  const you=row(me?.rank??'','You',me||ms!=null?fmt(me?.ms??ms):'No time yet','you');
  if(!online)return you;
  return me?.rank===1?you+row('','fastest of '+drivers(w.total),''):(!w?row('','…',''):w.best?row(1,esc(w.best.name),fmt(w.best.ms)):row('','No laps yet',''))+you;
}
const card=({id,course:c,pace},title,line,ms,look)=>'<button class="card '+look+'" id="map-'+id+'"><span class="shot" aria-hidden="true">'+picture(c)+'</span><strong>'+title+'</strong><span class="about">'+line+'</span><small>'+sizeOf(c)+'</small>'+
  '<span class="duo" id="duo-'+id+'">'+duo(glimpse[id],ms)+'</span><span class="medals" id="won-'+id+'">'+medalLine(ms,pace)+'</span></button>';
function toMaps(){
  if(state!=='home'){toHome(true);setHud()}
  behind();
  page('pack','<div class="body tracks"><div class="title"><h2>Maps</h2><p>Always open, race as much as you like</p></div><div class="grid">'+maps.map(m=>card(tracks[m.id],m.name,m.idea,bestOn(tracks[m.id]),'map-'+m.id)).join('')+'</div></div>',toMaps,'all');
  for(const m of maps)$('#map-'+m.id).onclick=()=>trackPage(m.id);
  if(online)glance(maps.map(m=>m.id),()=>{for(const {id} of maps)if($('#duo-'+id))$('#duo-'+id).innerHTML=duo(glimpse[id],bestOn(tracks[id]))});
}
$('#pack').onclick=()=>toMaps();
// The leaderboards of a track: one for a map, and two for the track of a day. Those of a past day are `closed`, as they stood when it ended.
const sidesOf=from=>from.course===daily?[tracks.race,tracks.free]:from.past?[['daily','Ranked laps'],['free','All laps']].map(([board,tab])=>({id:from.id,board,tab,course:from.course,closed:true,get pace(){return from.pace}})):[from];
// The page of a track: the player's best and the medals, the leaderboard, and the way into a race. `which` is the leaderboard to show.
let opened=null;
function trackPage(id='race',which){
  if(state!=='home'){toHome(true);setHud()}
  const from=/^day/.test(id)?pastTrack(Number(id.slice(3))):tracks[id],{course:c,past}=from,today=c===daily,sides=sidesOf(from),side=sides.find(s=>s.board===which)??(today?from:sides[0]);
  // A past track has one best lap, whichever leaderboard is open. Today's has one for each.
  const mine=today?side:from,left=leftOf(load(storageKey,[])),at=maps.indexOf(c),again=()=>trackPage(id,side.board),ms=bestOn(mine),watch=watchable(mine);
  opened=mine;behind(c);
  page(today||past?'home':'pack','<div class="body track'+(ms==null?' new':'')+'"><div class="way"><button class="link" id="others">'+icon('back')+(today?'Home':past?'Past tracks':'All maps')+'</button>'+(at<0?'':'<span><button class="secondary square" id="before" aria-label="Previous map" title="Previous map">'+icon('back')+'</button><button class="secondary square" id="after" aria-label="Next map" title="Next map">'+icon('next')+'</button></span>')+'</div>'+
    '<div class="title"><div><h2>'+c.name+'</h2><p>'+(today?'Daily #'+roundNumber(day)+', '+placeName:past?'Daily #'+roundNumber(c.day)+', '+dateOf(c.day)+', '+c.setting.name:c.idea)+', '+sizeOf(c)+'</p></div>'+picture(c)+'</div>'+
    '<div class="scroll"><section class="mine"><div class="best"><div><span>Your best</span><b id="own"></b></div><div class="medals" id="won"></div>'+(ms==null?'':'<div class="acts">'+(watch?secondary('watch','Watch','play'):'')+'<button class="secondary square" id="'+(today?'share':'dare')+'" aria-label="Share" title="Share">'+icon('send')+'<span>Share</span></button></div>')+'</div><div id="copy"></div><div id="goals"></div></section>'+
    (online?'<section class="list"><div class="tabs">'+(sides.length>1?sides.map(s=>'<button id="tab-'+s.board+'" aria-pressed="'+(s===side)+'">'+s.tab+'</button>').join(''):'<h3>Leaderboard</h3>')+'<small id="count"></small></div><div id="join"></div><div id="board"></div></section>':'')+'</div>'+
    '<div class="go">'+primary('drive',!today||left?'Race':'Practice')+'<div class="foot">'+(!today?'<span>'+(past?'You can still improve your best.':'Race as often as you like.')+'</span>':!left?'<span>Ranked time used. Practice has its own leaderboard.</span>':'<span>'+clockText(left)+' of ranked time left</span>'+(left<SESSION?'<button class="link" id="end">End it now</button>':''))+'</div></div></div>',again);
  // Drawn again once the medal times are known, or the leaderboard has a faster lap than the one kept here.
  from.medals=mine.medals=()=>{
    if(opened!==mine||!modal.open||!$('#own'))return;
    const ms=bestOn(mine),pace=mine.pace;
    $('#own').textContent=ms==null?'No time yet':fmt(ms);$('#own').className=ms==null?'words':'';
    $('#goals').innerHTML=goalRows(ms,pace);$('#won').innerHTML=medalLine(ms,pace);
  };
  mine.medals();
  $('#others').onclick=today?hide:past?toPast:toMaps;
  if(at>=0)for(const [go,by] of [['before',-1],['after',1]])$('#'+go).onclick=()=>{trackPage(maps[(at+by+maps.length)%maps.length].id);$('#'+go).focus()};
  if(watch)$('#watch').onclick=()=>toReplay(mine,again);
  if(ms!=null&&today)$('#share').onclick=share;else if(ms!=null)$('#dare').onclick=()=>dareWith(from,ms);
  $('#drive').onclick=()=>depart(today?left?'race':'free':from.id,$('#drive span'));
  // Giving up the rest of the ranked time opens practice.
  if(today&&left&&left<SESSION)$('#end').onclick=()=>{
    $('#end').textContent='Sure? You lose '+clockText(left);
    $('#end').onclick=()=>{const now=load(storageKey,[]);save(storageKey,[...now,{id:'end',ms:null,t:leftOf(now)}]);homeUI();again()};
  };
  if(!online)return;
  if(sides.length>1)for(const s of sides)$('#tab-'+s.board).onclick=()=>{trackPage(id,s.board);$('#tab-'+s.board).focus()};
  fillBoard(side);
}
// Leave the menu for a track. A room is only built once someone goes there, so give the label a moment to show.
function depart(id,label,go=()=>grid(id)){
  if(modal.className.includes('busy'))return;
  goLandscape();
  const look=modal.className;
  modal.className+=' busy';label.textContent='Loading…';
  setTimeout(()=>{modal.className=look;if(!modal.open)return;onClose=()=>{};modal.close();go()},40);
}

// Watching the best lap on a track again, through the racing camera. `reel` is there meanwhile: the `lap`, the `play` that drives it,
// `back` to open the menu it was picked from, and `was` for how things stood there. Nothing in a replay is saved or sent.
let reel=null;
const watchable=from=>{const lap=readGhost(from);return lap?.log||lap?.frames.length>1?lap:null};
const toReplay=(from,back)=>depart(from.id,$('#watch span'),()=>watch(from,back));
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
  sound?.update(Math.min(dt,.09),run.speed/TOP_SPEED,reel.play.input.z,run.air?0:game.car?.driftIntensity??0);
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

// The cars: every pack, and the parts that go on the car in front. Whatever is open goes on the car at once. Something locked can be
// tried on to see what it looks like, and comes off again when the page closes: that is `trying`.
let bay='cars',trying=null,news=new Set(),turning=0,turned=0;
// How far round the car stands, to have what is being picked in view.
const TURNS={cars:0,paint:0,wheels:-.4,wing:-1.6,hat:.1,key:-1.5};
const bayOpen=()=>modal.open&&reopen===toCars;
const places=id=>maps.find(m=>m.id===id)?.name??id,many=n=>n+(n===1?' medal':' medals');
// The price in short: the medal it takes and where, or how many of any kind.
const priceOf=needs=>needs.gold?disc(MEDALS[1])+places(needs.gold):needs.apex?disc(MEDALS[0])+'Any track':icon('padlock')+many(needs.medals);
function lockWords(text){
  const {won}=garage,look=readLook(text),pack=packOf(text),kind=Object.keys(PARTS).find(k=>!isOpen(partOf(k,look[k]).needs,won));
  const count=(n,what)=>many(n)+' to unlock '+what+'. You have '+won.medals+'.';
  if(!isOpen(pack.needs,won))return count(pack.needs.medals,pack.name);
  if(!kind)return '';
  const {needs,name}=partOf(kind,look[kind]);
  return needs.gold?'Win gold on '+places(needs.gold)+' to unlock this.':needs.apex?'Beat the secret Apex time on any track to unlock this.':count(needs.medals,name);
}
function toCars(tab=bay){
  if(state!=='home'){toHome(true);setHud()}
  behind();earn();bay=tab;trying=null;turned=0;
  // What is new says so for as long as this page is open.
  news=new Set(unseen().map(p=>p.id));garage.seen=openPrizes().map(p=>p.id);if(news.size)save(garageKey,garage);
  page('cars','<div class="body garage"><div class="title"><div><h2>Cars</h2><p>They look different and drive the same</p></div><div class="tally" title="Bronze, silver and gold each count, on every map and every daily track"><b>'+garage.won.medals+'</b><span>'+(garage.won.medals===1?'medal':'medals')+'</span></div></div>'+
    '<div class="tabs" role="group" aria-label="What to change">'+[['cars','Cars'],...Object.entries(PARTS).map(([kind,{name}])=>[kind,name])].map(([id,name])=>'<button id="bay-'+id+'">'+name+'</button>').join('')+'</div>'+
    '<div class="scroll" id="shelf"></div><div class="go" id="fitted"></div></div>',toCars,'bay');
  for(const id of ['cars',...Object.keys(PARTS)])$('#bay-'+id).onclick=()=>{bay=id;stock();$('#shelf').scrollTop=0};
  stock();
}
$('#cars').onclick=()=>toCars('cars');
const tile=(id,name,look,{color,lock,fresh})=>'<button class="tile'+(lock?' locked':'')+'" id="'+id+'">'+(color?'<i class="dab" style="--paint:'+color+'"></i>':'<img id="'+id+'-shot" data-look="'+look+'" alt="">')+
  '<span>'+name+'</span>'+(lock?'<small>'+lock+'</small>':fresh?'<small class="won">New</small>':'')+'</button>';
// What the open tab has to choose from.
function stock(){
  const {won}=garage,base=trying??garage.ride;
  turning=TURNS[bay];
  if(bay==='cars'){
    $('#shelf').innerHTML=PACKS.map(p=>{
      const open=isOpen(p.needs,won),need=p.needs?.medals;
      return '<section class="pack'+(open?'':' shut')+'"><h3><span>'+p.name+'</span><small>'+(open?news.has(p.id)?'<b class="won">New</b>':p.about:icon('padlock')+won.medals+' of '+many(need))+'</small></h3>'+(open?'':'<i class="meter" style="--f:'+Math.round(won.medals/need*100)+'%"></i>')+
        '<div class="tiles">'+p.cars.map(c=>tile('car-'+c.id,c.name,lookFor(c.id),{})).join('')+'</div></section>';
    }).join('');
    for(const c of CARS){$('#car-'+c.id).onclick=()=>pickCar(c.id);shoot('car-'+c.id,lookFor(c.id))}
  }else{
    const {list}=PARTS[bay],plain=bay==='paint'||bay==='key';
    $('#shelf').innerHTML='<div class="tiles'+(plain?' dabs':'')+'">'+list.map(p=>tile('part-'+p.id,p.name,fitted(base,bay,p.id),{color:plain&&(p.color??carById(readLook(base).car).paint),lock:!isOpen(p.needs,won)&&priceOf(p.needs),fresh:news.has(bay+'-'+p.id)})).join('')+'</div>';
    for(const p of list){$('#part-'+p.id).onclick=()=>pickPart(bay,p.id);if(!plain)shoot('part-'+p.id,fitted(base,bay,p.id))}
  }
  bayUI();
}
function pickCar(id){
  trying=null;
  if(isOpen(carById(id).pack.needs,garage.won))wear(lookFor(id));else trying=lookFor(id);
  bayUI();
}
// A part that is open stays on a car that is open, whatever else is only being tried on.
function pickPart(kind,id){
  const next=fitted(trying??garage.ride,kind,id);
  if(isOpen(partOf(kind,id).needs,garage.won)&&isOpen(packOf(next).needs,garage.won))wear(fitted(garage.ride,kind,id));
  trying=next===garage.ride?null:next;
  bayUI();
}
// Marks what is on the car, and says what it is or what it takes.
function bayUI(){
  const text=trying??garage.ride,look=readLook(text),{name,about}=carById(look.car),lock=lockWords(text),changed=text!==tidyLook(look.car);
  for(const id of ['cars',...Object.keys(PARTS)]){const b=$('#bay-'+id);b.setAttribute('aria-pressed',id===bay);b.classList[[...news].some(n=>n.startsWith(id+'-'))?'add':'remove']('news')}
  if(bay==='cars')for(const c of CARS)$('#car-'+c.id).setAttribute('aria-pressed',c.id===look.car);
  else for(const p of PARTS[bay].list)$('#part-'+p.id).setAttribute('aria-pressed',p.id===look[bay]);
  $('#fitted').innerHTML='<div><strong>'+name+'</strong><span>'+(bay==='cars'?about:PARTS[bay].name+': '+partOf(bay,look[bay]).name)+'</span></div>'+
    (lock?'<p class="needs" role="status">'+icon('padlock')+'<span>'+lock+'</span></p>':changed?link('strip','Back to original',''):'');
  if($('#strip'))$('#strip').onclick=()=>{wear(tidyLook(look.car));trying=null;stock()};
}
// Pictures for the tiles, taken of the cars themselves. They are kept, so a page that was open before has them at once.
const prints=new Map();
// Wings and keys are seen from behind.
function shoot(id,look){
  if(!game?.portrait)return;
  const back=bay==='wing'||bay==='key',key=look+back;
  if(prints.size>200)prints.clear();
  if(!prints.has(key))prints.set(key,game.portrait(look,back?-1.75:0));
  prints.get(key).then(url=>{const el=$('#'+id+'-shot');if(el?.dataset.look===look){el.src=url;el.className='in'}});
}
// The car turns by hand, by dragging the empty side of the page.
content.onpointerdown=e=>{
  if(!bayOpen()||e.target!==content&&!e.target.classList?.contains('garage'))return;
  let x=e.clientX;content.setPointerCapture(e.pointerId);
  content.onpointermove=m=>{turned+=(m.clientX-x)*.012;x=m.clientX};
  content.onlostpointercapture=content.onpointerup=content.onpointercancel=()=>{content.onpointermove=null};
};
let facing=0,away=1;
function spin(dt){
  const open=bayOpen(),to=open?turning+turned:0;
  away+=((open?1.2:1)-away)*(motion?1-Math.exp(-dt*7):1);
  // The short way round.
  facing=motion?facing+angle(to-facing)*(1-Math.exp(-dt*7)):to;
  return facing;
}
// What the last lap opened, for its results.
let spoils=[];
function spoilsLine(){
  if(!spoils.length)return '';
  const [first,...more]=spoils,what=p=>p.pack?'the '+p.name+' car pack':p.name.toLowerCase();
  return '<button class="unlock" id="spoils">'+icon('unlocked')+'<span>Unlocked '+what(first)+(more.length===1?' and '+what(more[0]):more.length?' and '+more.length+' more':'')+'</span>'+icon('next')+'</button>';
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
// A driver's car. Games from before the packs only say which of the first four it is.
const lookOf=p=>p.look?tidyLook(p.look):fromNumber(p.paint);
const swatch=p=>'<i class="swatch" style="--paint:'+colorOf(lookOf(p))+'"></i>';
let toasted;
function toast(text,time=5000){
  clearTimeout(toasted);$('#toast').textContent=text;$('#toast').hidden=!text;
  if(!text)return;
  // As a popover it lies over an open menu as well.
  $('#toast').hidePopover?.();$('#toast').showPopover?.();
  toasted=setTimeout(()=>{$('#toast').hidden=true},time);
}
const roomsLabel=()=>party?'Room '+party.code:'Multiplayer';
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
  behind();
  // Whoever has a name already is not asked for it.
  const ask=player?'':'<label class="ask"><span>Driver name</span><input type="text" id="nick" maxlength="16" placeholder="Pick a name" autocomplete="nickname"><small id="nickNote" role="status"></small></label>';
  const enter='<div class="door"><label class="ask"><span>'+(invite?'Room code':'Have a room code?')+'</span><input type="text" id="code" maxlength="8" value="'+esc(code)+'" placeholder="Five letters" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>'+
    (locked?'<label class="ask"><span>Password</span><input type="password" id="word" maxlength="'+SECRET+'" autocomplete="off"></label>':'')+(invite?primary('enter','Join room'):secondary('enter','Join room'))+'</div>';
  const host='<div class="door host"><h3>'+(invite?'Or host a race':'Host a race')+'</h3><p>Pick the maps and rules next, then invite friends with a link.</p>'+(invite?secondary('make','Create room'):primary('make','Create room'))+'</div>';
  page('rooms','<div class="body rooms"><div class="title"><div><h2>'+(locked?'Password needed':invite?'You’re invited':'Multiplayer')+'</h2><p>'+(locked?'Ask the host for it.':invite?'Your friend’s room is waiting.':'Race live with up to six drivers')+'</p></div></div>'+
    '<div class="scroll"><section class="mine"><p class="notice" id="notice" role="status">'+esc(problem)+'</p>'+ask+(invite?enter+host:host+enter)+'</section>'+
    '<section class="list"><h3>Open rooms<small id="count"></small></h3><div id="list"><p class="quiet">Looking for rooms…</p></div></section></div></div>',toRooms,'split above');
  look(room=>{
    if(!named())return;
    if(room.locked)door('',room.code,true);else join(room.code);
  });
  const named=()=>!!player||setName($('#nick').value)||($('#nickNote').textContent='Names are 2 to 16 letters, digits or spaces.',$('#nick').focus(),false);
  $('#enter').onclick=()=>{
    const code=codeOf($('#code').value);
    if(!code){$('#notice').textContent='A code is five letters, such as KRTWB.';$('#code').focus();return}
    if(named())join(code,locked?passwordOf($('#word').value):null);
  };
  for(const box of [$('#code'),locked&&$('#word')])if(box)box.onkeydown=e=>{if(e.key==='Enter')$('#enter').onclick()};
  if(locked)$('#word').focus();
  $('#make').onclick=async()=>{
    if(!named())return;
    const button=$('#make'),label=$('#make span');button.disabled=true;label.textContent='Creating…';
    try{const {code}=await makeRoom(rulesOf(load(rulesKey,null)));if(roomsOpen()&&!party)join(code)}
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
      $('#count').textContent=rooms.length?rooms.length+(rooms.length===1?' room':' rooms'):'';
      draw(rooms.length?'<ul>'+rooms.map(roomRow).join('')+'</ul>':'<p class="quiet">Nobody has a room open right now. Create one and it shows up here.</p>');
      for(const r of rooms){const b=$('#join-'+r.code);if(b)b.onclick=()=>enter(r)}
    }catch{if(here())draw('<p class="quiet">The list of rooms is out of reach. Trying again…</p>')}
    await new Promise(done=>setTimeout(done,LOOK));
  }
}
function roomRow({code,host,mode,maps:ids,laps,minutes,size,here,racing,locked}){
  const names=ids.map(id=>maps.find(m=>m.id===id)?.name??id),full=here>=size;
  const rules=[MODES.find(m=>m[0]===mode)?.[1],timed(mode)?minutes+(minutes===1?' minute':' minutes'):mode==='race'&&laps+(laps===1?' lap':' laps')].filter(Boolean).join(', ');
  return '<li><span class="slices" aria-hidden="true">'+ids.slice(0,3).map(id=>'<i class="map-'+id+'"></i>').join('')+'</span><div><strong>'+esc(host)+'’s room'+(locked?'<span class="locked" role="img" aria-label="Needs a password" title="Needs a password">'+icon('padlock')+'</span>':'')+'</strong><span>'+rules+'</span><small title="'+names.join(', ')+'"><b>'+here+' of '+size+'</b> '+(racing?'racing':'in the lobby')+'</small></div>'+
    (full?'<span class="full">Full</span>':'<button class="secondary" id="join-'+code+'" aria-label="Join '+esc(host)+'’s room">Join</button>')+'</li>';
}
function join(code,password=null){
  leaveRoom();
  const kept=seat.get(),pass=kept?.code===code?kept.pass:newKey();
  seat.set({code,pass});
  party=new Party({code,pass,name:player.name,paint:oldNumber(garage.ride),look:garage.ride,password},{room:onRoom,move:onMove,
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
  // Closing the menus would leave full screen, and without a tap the browser does not let the page back in.
  const was=wide;wide=false;
  for(let i=0;i<3&&modal.open;i++)hide();
  onClose=()=>{};modal.close();pending=null;wide=was;goLandscape();
  if(state!=='home')toHome(true);
  // On a phone the gas is automatic, and here nobody has to tap to start.
  if(matchMedia('(pointer: coarse)').matches)touch=true;
  mode='room';state='grid';keys.clear();pressedAt=null;accum=0;ghost=toBeat=null;run=shown=new Run(course);last=null;
  $('#race').hidden=false;document.body.classList.add('driving');document.body.classList.remove('moving');
  $('#prompt').textContent=next.name;$('#prompt').classList.add('hint');$('#hint').textContent='Loading…';
  $('#lights').hidden=$('#retryKey').hidden=$('#retry').hidden=true;$('#delta').className='';$('#floats').innerHTML=$('#tags').innerHTML='';
  $('#best').innerHTML='<span>'+next.name+'</span><span id="ping" hidden></span>'+(rules.mode==='race'?'':'<span>'+modeName(rules.mode)+'</span>')+(mine.of>1?'<span>Race <b>'+mine.race+' of '+mine.of+'</b></span>':'');
  setTimeout(()=>{
    if(heat!==mine||!racing())return;
    tracks.room={id:'room',course:next,paced:true,pace:null};
    enter('room');
    run=shown=new Racer(next,{slot:r.racers[r.you].slot,laps:rules.laps,limit:mine.limit,rules});
    for(const p of r.players){
      const there=r.racers[p.id];
      if(!there||p.id===r.you)continue;
      const tag=document.createElement('b');tag.textContent=p.name;tag.style.setProperty('--paint',colorOf(lookOf(p)));$('#tags').append(tag);
      mine.rivals.set(p.seat,Object.assign(new Rival(next,there.slot,rules),{id:p.id,name:p.name,ping:p.ping,look:lookOf(p),seat:p.seat,faint:!rules.bumps,tag}));
    }
    run.others=[...mine.rivals.values()];
    drawMap(run.others.map(p=>'<circle class="pin" id="pin'+p.seat+'" style="--paint:'+colorOf(p.look)+'" r="5.5" visibility="hidden"/>').join(''));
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
// The player's own ping is in the corner. Someone else's is only on their name when it is so slow that it explains how their car moves.
const SLOW=120;
function pingUI(){
  if(!racing()||!heat||!party)return;
  const mine=$('#ping');
  if(mine){mine.hidden=party.ping==null;mine.textContent='Ping '+party.ping+' ms'}
  for(const p of heat.rivals.values()){const ping=p.last.ping||p.ping,text=p.name+(ping>=SLOW?' '+Math.round(ping)+' ms':'');if(p.tag.textContent!==text)p.tag.textContent=text}
}
setInterval(pingUI,1000);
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
  party?.send(pack(run,party.ping));
}
function crossed(){
  const place=heat.place=placeNow(),{mode}=heat.rules;
  heat.ms=Math.round(run.time*1000);
  party?.send(pack(run,party.ping));party?.send(result());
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
  sound?.update(Math.min(dt,.09),run.speed/TOP_SPEED,run.speed>1?1:0,run.air?0:game.car?.driftIntensity??0);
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
  (function draw(){
    show('<h2>Race menu</h2><p class="sub">The race goes on while this is open.</p>'+primary('resume','Back to the race')+'<div class="list"><button id="tune">Settings'+icon('next')+'</button><button id="giveup">Give up this race'+icon('next')+'</button><button id="quit">Leave the room'+icon('next')+'</button></div>',()=>{},'side stop');
    $('#resume').onclick=hide;
    $('#tune').onclick=()=>over(settings,draw);
    $('#giveup').onclick=()=>{party?.send({t:'out'});backToRoom()};
    $('#quit').onclick=()=>{leaveRoom();toRooms()};
  })();
}
const invite=code=>(/^https?:$/.test(location.protocol)?location.origin+location.pathname:GAME_URL)+'#room='+code;
// The next map of a series starts by itself. This counts down to it under the scores.
const soon=r=>clockText((r.next-performance.now())/1000);
setInterval(()=>{const r=party?.room;if(r?.next&&roomsOpen()&&$('#soon'))$('#soon').textContent=soon(r)},250);
// Inside: the settings before a series, and the scores after each race. Drawn again whenever the server says something.
let lockOpen=false,moreRules=false;
function drawRoom(){
  if(!inside||!roomsOpen()){lockOpen=false;page('rooms','<div class="body rooms party" id="party" tabindex="-1"></div>',toRooms);inside=true;$('#party').focus({preventScroll:true})}
  // A password being typed stays, whatever else changes meanwhile.
  const r=party.room,focus=document.activeElement?.id,lost=!party.open,typed=$('#lockWord')?.value??'',rolled=$('#party .scroll')?.scrollTop??0;
  if(!r){$('#party').innerHTML='<div class="title"><div><h2>Room '+party.code+'</h2><p>Connecting…</p></div></div><div class="go"><div class="foot"><button class="link" id="leave">Cancel</button></div></div>';$('#leave').onclick=()=>{leaveRoom();door()};return}
  const {rules}=r,boss=r.host===r.you,host=r.players.find(p=>p.id===r.host),here=r.players.filter(p=>p.here),able=here.filter(p=>!p.idle),off=r.players.find(p=>p.id===r.you)?.idle,set=r.phase==='lobby',over=r.phase==='scores',more=r.race<r.order.length-1;
  const name=id=>maps.find(m=>m.id===id)?.name??id,waiting=text=>'<p class="wait">'+text+'</p>',leader=esc(host?.name??'the host');
  const act=off?waiting('You were idle, so you sit out. Press any key or tap to get back in.'):
    set?(boss?able.length<DRIVERS.min?waiting(here.length<DRIVERS.min?'Waiting for another driver. Send a friend the invite.':'Everyone else is idle.'):primary('go','Start'):waiting('Waiting for '+leader+' to start.')):
    over&&more?(boss?primary('go','Start now'):waiting('Next: '+name(r.order[r.race+1])+(r.next?'.':'. Waiting for '+leader+'.'))):
    over?(boss?primary('again','New series'):waiting('That was the last race. Waiting for '+leader+'.')):
    waiting(r.racers[r.you]?'The others are still on the track.':'A race is on. You are in the next one.');
  const status=lost?'Connection lost. Trying again…':set?(boss?'You are the host':esc(host?.name??'The host')+' picks the maps and the rules'):(r.race+(over?1:0))+' of '+r.order.length+(r.order.length===1?' race done':' races done');
  // The room the next race is in, built ahead of it.
  behind(maps.find(m=>m.id===(set?rules.maps[0]:r.order[Math.min(r.race+(over&&more?1:0),r.order.length-1)]))??daily);
  $('#party').innerHTML='<div class="title"><div><h2>Room '+r.code+'</h2><p role="status">'+status+'</p></div></div><div class="scroll"><section class="mine crew">'+
      (set?'<div class="two-up">'+secondary('invite','Copy invite','send')+(boss?'<button class="secondary" id="secret" aria-expanded="'+lockOpen+'">'+icon('padlock')+'<span>'+(r.locked?'Password on':'Password')+'</span></button>':'')+'</div>'+lockForm(r,boss):'')+'<div id="copy"></div>'+
      '<h3>'+(set?'Drivers<small>'+here.length+' of '+rules.size+'</small>':'Standings<small>Points</small>')+'</h3><ul>'+[...r.players].sort((a,b)=>set?0:b.points-a.points).map(p=>'<li class="'+(p.here?'':'off')+'">'+swatch(p)+whose(p.id===r.you,p.name)+'<small>'+[p.id===r.host&&'Host',p.here?p.idle&&'Idle':'Away',p.here&&p.ping&&p.ping+' ms'].filter(Boolean).join(', ')+'</small>'+(set?'':'<b>'+p.points+'</b>')+'</li>').join('')+'</ul></section>'+
    '<section class="list">'+(set?rulesForm(rules,boss,here.length):scoreTable(r)+legs(r))+'</section></div>'+
    '<div class="go">'+(r.phase==='loading'||r.phase==='racing'?'':'<div class="ride" role="group" aria-label="Your car">'+rideRow('mine')+'</div>')+act+
      '<div class="foot">'+(over&&more&&boss?'<button class="link" id="again">End the series</button>':set?'':link('invite','Copy invite',''))+'<button class="link" id="leave">Leave room</button></div></div>';
  if($('#invite'))$('#invite').onclick=()=>copy(invite(r.code),$('#invite'),'Link copied');
  $('#leave').onclick=()=>{leaveRoom();door()};
  if($('#go'))$('#go').onclick=()=>party.send({t:'start'});
  if($('#again'))$('#again').onclick=()=>party.send({t:'lobby'});
  if(set||over)bindRide('mine',drawRoom);
  if(set){
    $('#more-rules').onclick=()=>{moreRules=!moreRules;drawRoom();$('#more-rules').focus({preventScroll:true})};
    if(boss)bindRules(rules);
  }
  if(set&&boss){
    const lock=password=>{lockOpen=false;party.send({t:'password',password});drawRoom()};
    $('#secret').onclick=()=>{lockOpen=!lockOpen;drawRoom();$('#lockWord')?.focus?.({preventScroll:true})};
    if($('#unlock'))$('#unlock').onclick=()=>lock('');
    if($('#lockWord')){
      $('#lockWord').value=typed;$('#lock').onclick=()=>{const word=passwordOf($('#lockWord').value);if(word)lock(word);else $('#lockWord').focus()};
      $('#lockWord').onkeydown=e=>{if(e.key==='Enter')$('#lock').onclick()};
    }
  }
  if($('#party .scroll'))$('#party .scroll').scrollTop=rolled;
  if(focus)$('#'+focus)?.focus?.({preventScroll:true});
}
// The player goes by "You", with the name they chose for whoever wonders.
const whose=(me,name)=>me?'<span title="'+esc(name)+'">You</span>':'<span>'+esc(name)+'</span>';
// Only the host can set the password. The others are told that there is one. Whoever is in already stays in.
function lockForm({locked},boss){
  if(!boss)return locked?'<p class="lock">Protected by a password.</p>':'';
  if(!lockOpen)return '';
  return locked?'<div class="lock"><span>Only those who know it can join.</span><button class="link" id="unlock">Remove</button></div>':
    '<div class="lock"><input type="password" id="lockWord" maxlength="'+SECRET+'" placeholder="Pick a password" aria-label="Password for the room" autocomplete="new-password"><button class="secondary" id="lock">Set</button></div>';
}
function rulesForm(rules,boss,present){
  const numbers=({min,max})=>Array.from({length:max-min+1},(_,i)=>[i+min,i+min]),usual=SWITCHES.every(([key])=>rules[key]===(key!=='shuffle'));
  const block=(label,about,body)=>'<div class="block"><h3>'+label+(about?'<small>'+about+'</small>':'')+'</h3>'+body+'</div>',few=rules.maps.length;
  return block('Mode',MODES.find(m=>m[0]===rules.mode)[2],choice('mode','Mode',MODES,rules.mode,()=>!boss))+
    block('Maps',few===1?'1 race':few+' races, '+(rules.shuffle?'shuffled':'in the order you pick'),'<div class="picks">'+maps.map(m=>{
      const n=rules.maps.indexOf(m.id)+1;
      return '<button class="pick map-'+m.id+'" id="pick-'+m.id+'" aria-pressed="'+!!n+'"'+(boss?'':' disabled')+'><strong>'+m.name+'</strong>'+(n?'<b>'+(rules.shuffle?'✓':n)+'</b>':'')+'</button>';
    }).join('')+'</div>')+
    '<div class="halves">'+(timed(rules.mode)?block('Minutes','',choice('minutes','Minutes',numbers(MINUTES),rules.minutes,()=>!boss)):rules.mode==='knockout'?block('Laps','','<p class="quiet">One fewer than there are drivers.</p>'):block('Laps','',choice('laps','Laps',numbers(LAPS),rules.laps,()=>!boss)))+
      block('Most drivers','',choice('size','Most drivers',numbers(DRIVERS),rules.size,n=>!boss||n<present))+'</div>'+
    '<button class="fold" id="more-rules" aria-expanded="'+moreRules+'">More rules<small>'+(usual?'Standard':'Changed')+'</small>'+icon('down')+'</button>'+
    (moreRules?'<div class="switches">'+SWITCHES.map(([key,label,about])=>toggle('rule-'+key,label,rules[key],about).replace('<input ','<input'+(boss?' ':' disabled '))).join('')+'</div>':'');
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
  for(const [key] of SWITCHES){const box=$('#rule-'+key);if(box)box.onchange=()=>change({[key]:box.checked})}
}
// The maps of a series, and the time left to the next one.
function legs(r){
  const over=r.phase==='scores',more=over&&r.race<r.order.length-1,now=r.race+(over?1:0),last=r.order.length-1;
  if(!last)return '';
  return '<div class="legs">'+(more&&r.next?'<p>Next race in<b id="soon">'+soon(r)+'</b></p>':'')+'<ul>'+r.order.map((id,i)=>'<li class="pick map-'+id+(i===now?' on':'')+'"><small>'+(i<now?'Done':i===now?(over?'Next':'Now'):i===last?'Last':'Then')+'</small><strong>'+(maps.find(m=>m.id===id)?.name??id)+'</strong></li>').join('')+'</ul></div>';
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
  const title=last&&top[0]?.points?tied.length>1?'A tie at the top':top[0].id===r.you?'You win!':esc(top[0].name)+' wins':'';
  const place=maps.find(m=>m.id===r.order[r.race])?.name??'',what=(r.order.length>1?'Race '+(r.race+1)+' of '+r.order.length+', ':'')+(mode==='race'?laps+(laps===1?' lap':' laps'):modeName(mode)+(timed(mode)?', '+minutes+' min':''));
  return '<div class="heading"><h2>'+(title||place)+'</h2><p>'+(title?place+', '+what[0].toLowerCase()+what.slice(1):what)+'</p></div><div class="rows five"><table><thead><tr><th class="n">Pos</th><th class="who">Driver</th><th class="g">'+middle+'</th><th class="t">'+right+'</th><th class="m">Points</th></tr></thead><tbody>'+
    list.map((x,i)=>{
      const none=value(x)===null;
      return '<tr class="'+(x.id===r.you?'you':'')+'"><td class="n">'+(none||!over&&mode==='knockout'&&!x.out?'–':i+1)+'</td><td class="who">'+swatch(x)+whose(x.id===r.you,x.name)+'</td><td class="g">'+mid(x)+'</td><td class="t">'+(none?x.out||over?{race:'DNF',attack:'No lap',drift:'0'}[mode]:'Racing…':end(x,list[0],over))+'</td><td class="m">'+(over?'+'+(r.racers[x.id].points??0):'')+'</td></tr>';
    }).join('')+'</tbody></table></div>';
}
addEventListener('hashchange',()=>{const code=codeOf(new URLSearchParams(location.hash.slice(1)).get('room'));if(code&&game&&state==='home'&&online&&party?.code!==code)door('',code)});

// Past tracks: every daily track so far, newest first. Each is there to drive again, with the best lap on it kept as on a map.
// Nothing driven here changes the result of its day, and the boards of that day stay as they ended.
const SHELF=12,pastId=d=>'day'+d,courses=new Map();
let shelf=0,wanted=null;
function courseOn(d){
  if(!courses.has(d))courses.set(d,Object.assign(generate(d),{idea:'Daily #'+roundNumber(d),tip:'Daily #'+roundNumber(d)+', a past track. The results of that day stand.'}));
  return courses.get(d);
}
// The bot's lap on each day's track, kept so that past tracks have medals to show without driving every track again.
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
// A past day's track, to drive. Its medal times are worked out once it is on the screen.
function pastTrack(d){
  const id=pastId(d);
  tracks[id]??={id,course:courseOn(d),past:true,ghostKey:pastKey(d),pace:paceOn(d),menu:()=>trackPage(id)};
  wanted=tracks[id];
  if(!pacing&&!wanted.paced)setPace(wanted);
  return wanted;
}
function toPast(){
  if(state!=='home'){toHome(true);setHud()}
  behind();
  const count=day-LAUNCH,pages=Math.ceil(count/SHELF);
  shelf=Math.max(0,Math.min(shelf,pages-1));
  const shown=Array.from({length:Math.min(SHELF,count-shelf*SHELF)},(_,i)=>pastTrack(day-1-shelf*SHELF-i));
  page('home','<div class="body tracks"><div class="title"><h2>Past tracks</h2><p>Leaderboards are final, but you can still improve your best</p>'+(pages>1?'<span>'+(shelf?secondary('newer','Newer'):'')+(shelf<pages-1?secondary('older','Older'):'')+'</span>':'')+'</div>'+
    '<div class="grid">'+shown.map(t=>card(t,t.course.name,'Daily #'+roundNumber(t.course.day)+', '+dateOf(t.course.day),bestOn(t),'daily-'+t.course.setting.id)).join('')+'</div></div>',toPast,'all');
  for(const t of shown){
    $('#map-'+t.id).onclick=()=>trackPage(t.id);
    // The medals are filled in again once the medal times are known.
    t.medals=()=>{if($('#won-'+t.id))$('#won-'+t.id).innerHTML=medalLine(bestOn(t),t.pace)};
  }
  if(shelf)$('#newer').onclick=()=>{shelf--;toPast()};
  if(shelf<pages-1)$('#older').onclick=()=>{shelf++;toPast()};
  if(online)glance(shown.map(t=>t.id),()=>{for(const t of shown)if($('#duo-'+t.id))$('#duo-'+t.id).innerHTML=duo(glimpse[t.id],bestOn(t))});
}
$('#past').onclick=()=>toPast();

// Leaderboards: one for each map, and two for the daily track. A player is a key made in this browser, and the name they chose.
// Signing in lets other browsers be the same player, each with a key of its own. `logins` is what this one signed in with.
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
  // Whoever is signing in is about to be someone else.
  if(arriving)await arriving;
  if(player?.id&&player.renamed)await sendName();
  const lap=owed(from);
  if(!player||!lap)return {};
  // A lap is only ever replaced by a faster one, so the same time means nobody has driven a better lap meanwhile.
  const settle=left=>{if(taped(from)?.ms===lap.ms)save(tapeKey(from),left)};
  try{
    const data=await(posting=submit(from.board,from.course,player,lap).finally(()=>posting=null));
    goBy({id:data.id,name:data.name});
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
  if(from){el.innerHTML=fmt(owed(from).ms)+' is not on the leaderboard yet. <u>Add your name</u>';el.onclick=()=>trackPage('race',from.board)}
}
function setName(text){
  const name=nameOf(text);
  if(!name)return false;
  if(name!==player?.name){player={key:newKey(),...player,name,renamed:true};save(playerKey,player)}
  claimUI();whoUI();fit();
  return true;
}
// The player's name leads to the page about them, from the top of every menu.
const whoLabel=()=>esc(player?.name??'Driver');
function whoUI(){for(const el of document.querySelectorAll('.who span'))el.textContent=player?.name??'Driver'}
whoUI();
// Tell the server about a new name. Posting a lap does that too.
async function sendName(){
  if(!player?.renamed)return;
  // Without an id the name goes along with the first lap.
  if(!player.id){delete player.renamed;save(playerKey,player);return}
  const {name,key}=player,said=await rename(player);
  // They may have thought of yet another one meanwhile.
  if(player?.key===key&&player.name===name)goBy({name:said.name});
}
// What the server says about the player. It gives a name to one account only, so it can be another one than was asked for.
function goBy({id=player.id,name=player.name,logins=player.logins}){
  if(name!==player.name&&!logins?.length)toast('“'+player.name+'” is taken, so you are “'+name+'” for now.');
  player={key:player.key,name,id,logins};tied=!!logins?.length;save(playerKey,player);
  claimUI();whoUI();fit();
}
tied=!!player?.logins?.length;
// Medals, cars and laps go to the account and come back with what other browsers sent. Never during a race, where it could cost a frame.
let syncedAt=0;
function progressHere(){
  const runs={},times={...synced.times},best=(key,ms)=>{if(Number.isFinite(ms))times[key]=Math.min(ms,times[key]??Infinity)},all=load(paceKey,null);
  for(let d=LAUNCH;d<=day;d++){const laps=lapsOn(d);if(laps.length)runs[d]=laps;if(d<day)best('day/'+d+'/'+RULES,bestOf([load(pastKey(d),null),rankedOn(d)].filter(Boolean)))}
  for(const from of [tracks.free,...maps.map(m=>tracks[m.id])])best(timeKey(from),readGhost(from)?.ms);
  return readProgress({...garage,runs,times,paces:all?.rules===RULES?Object.fromEntries(Object.entries(all.of).map(([d,s])=>[d+'/'+RULES,s])):{}},day);
}
async function sync(){
  clearTimeout(syncing);syncing=null;
  if(!tied||!player?.id)return;
  if(['starting','lights','driving'].includes(state))return due();
  const {id}=player;
  // What is here came from another account, which has it. This one starts with its own.
  if(synced.owner&&synced.owner!==id)clearOut();
  syncedAt=Date.now();
  let said;
  try{said=(await sendProgress(player,progressHere())).progress}catch(e){
    // 403: the account was deleted in another browser. Otherwise it is tried again later.
    if(e.status===403&&player?.id===id){goBy({logins:[]});disown()}
    else if(!e.status)due();
    return;
  }
  // A lap may have begun, or the player signed out, while the server was thinking.
  if(player?.id!==id||!tied)return;
  if(['starting','lights','driving'].includes(state))return due();
  takeIn(said,id);
}
function takeIn(said,owner){
  const here=progressHere(),all=mergeProgress(readProgress(said,day),here,day),before=garage.ride;
  Object.assign(synced,{owner,times:all.times});
  taking=true;
  try{
    save(syncedKey,synced);
    if(JSON.stringify(all)===JSON.stringify(here))return;
    Object.assign(garage,readGarage(all));save(garageKey,garage);
    // Of older days the account only has the best lap. Whatever more there is here stays.
    for(const [d,laps] of Object.entries(all.runs)){const mine=lapsOn(d),both=mergeRuns(mine,laps);if(JSON.stringify(both)!==JSON.stringify(mine))save('apex.v3.'+d,both)}
    const mine=load(paceKey,null),paces=Object.entries(all.paces).map(([k,s])=>[...k.split('/'),s]).filter(([,rules])=>+rules===RULES).map(([d,,s])=>[d,s]);
    save(paceKey,{rules:RULES,of:{...Object.fromEntries(paces),...(mine?.rules===RULES?mine.of:null)}});
  }finally{taking=false}
  earn();
  if(garage.ride!==before){park();tellRoom()}
  if(state==='home'&&game)homeUI();
}
// Without an owner, what is here goes along to whichever account signs in next.
function disown(){synced.owner=null;save(syncedKey,synced)}
function clearOut(){
  const old=persistent?Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)):Object.keys(memory);
  for(const key of old)if(/^apex\.(garage$|v3\.(?!pace$))/.test(key)){delete memory[key];try{localStorage.removeItem(key)}catch{}}
  Object.assign(garage,readGarage(null));Object.assign(synced,{owner:null,times:{}});runs=[];park();
}
// Back from signing in. Everything that goes to the server waits for `arriving`, which never fails. `arrived` is how it went, in words.
let arrived='',arriving=null;
async function settleIn(trip){
  const way=WAYS[trip.provider];
  if(trip.refused){arrived='You did not sign in with '+way+'.';return}
  // The key stays as it is, and from now on stands for the account. Someone without a name has no key yet.
  const before=player??{key:newKey()};
  try{
    const {known,...who}=await signIn(before,trip);
    player={...before,name:who.name};
    goBy(who);forgetBoards();await sync();
    arrived=known?'Welcome back, '+who.name+'.':before.name&&before.name!==who.name?'You are signed in. “'+before.name+'” is taken, so you are “'+who.name+'”.':'Your name, times, medals and cars are in your account now.';
  }catch(e){arrived=e.status?e.message:'The server is out of reach. Try again.'}
}
// This browser goes back to being nobody. The laps and cars kept in it stay, until another account signs in.
// Laps that are on the boards are not this player's any more, so they no longer keep slower ones off.
function nobody(){
  for(const from of Object.values(tracks))if(from.board&&taped(from)&&!owed(from))save(tapeKey(from),null);
  player=null;tied=false;save(playerKey,null);forgetBoards();claimUI();whoUI();fit()}
// Each board as last seen, {total, best, me}, so a menu opens with what was there before. `glance` looks again, then calls `tell`.
const glimpse={};
// They say where the player stands, which is different for someone else.
function forgetBoards(){for(const id of Object.keys(glimpse))delete glimpse[id];if(state==='home'&&game){spotUI();glance(['race'],()=>{spotUI();medalUI()})}}
let posting=null;
const drivers=n=>n+(n===1?' driver':' drivers');
async function glance(ids,tell){
  try{
    // A lap that is on its way to the server belongs in the picture.
    try{await posting}catch{}
    (await records(ids.map(id=>({id:tracks[id].board??'daily',day:tracks[id].course.day})),player?.id)).boards.forEach((w,i)=>{glimpse[ids[i]]=w});
  }catch{return}
  tell();
}
// On the title screen, the player's place on the board of the five minutes.
function spotUI(){
  const w=glimpse.race;
  $('#spot').innerHTML=(!w?'<i>Open</i>':w.me?'#'+w.me.rank+'<i>of '+w.total+'</i>':w.total+'<i>'+(w.total===1?'driver':'drivers')+'</i>')+icon('next');
}
// Asks a player without a name for one, in the #join of the open dialog, so that `lap` can be posted. With no lap it is emptied.
function askName(lap,posted){
  $('#join').innerHTML=lap?'<p id="place">Your lap is not on the leaderboard yet.</p><div class="join"><input type="text" id="nick" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname"><button id="post">Post '+fmt(lap.ms)+'</button></div><small id="nickNote" role="status"></small>':'';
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
  show('<h2>What’s your name?</h2><p class="sub">It goes next to your times on the leaderboards. You can change it later.</p><label class="ask"><span>Driver name</span><input type="text" id="nick" maxlength="16" placeholder="Pick a name" autocomplete="nickname"><small id="nickNote" role="status"></small></label><button class="primary" id="ok"><span>Save</span></button><button class="link" id="skip">Skip for now</button><button class="link" id="known" hidden>Played before? Sign in</button>',()=>{},'side word');
  bindName($('#ok'),hide);$('#skip').onclick=hide;$('#nick').focus();
  const known=$('#known');known.onclick=()=>driverPage();
  if(homeOf(location))whoIs(null).then(({offers})=>{known.hidden=!Object.keys(offers).length}).catch(()=>{});
}
// Tells whoever has no account about it. Once, and only on a title screen with nothing open. A browser without times may well be
// the second one of somebody who has them elsewhere. The first visit asks for a name instead, and has a link to sign in.
async function offerAccount(){
  if(player?.logins?.length||!homeOf(location)||load('apex.offered',false))return;
  let who;
  try{who=await whoIs(player)}catch{return}
  const ways=Object.keys(WAYS).filter(w=>who.offers[w]);
  // Another tab may have asked meanwhile.
  if(!ways.length||who.logins.length||state!=='home'||modal.open||load('apex.offered',false))return;
  save('apex.offered',true);
  show((player?.id?'<h2>Keep your times</h2><p class="sub" id="offer" role="status">Sign in to be '+esc(player.name)+' on all your devices, with the same times, medals and cars. Nobody else can take your name then.</p>':
    '<h2>Sign in</h2><p class="sub" id="offer" role="status">Have the same name, times, medals and cars on all your devices. If you already signed in on another one, this brings everything here.</p>')+'<div class="signs">'+
    ways.map(w=>'<button class="secondary" id="with-'+w+'">'+WAYS[w]+'</button>').join('')+'</div><button class="link" id="skip">Not now</button><p class="quiet">You can also do this later, from the helmet at the top.</p>',()=>{},'side word');
  for(const w of ways)$('#with-'+w).onclick=()=>leaveFor(w,who.offers[w]).catch(()=>{$('#offer').textContent='This browser cannot sign in.'});
  $('#skip').onclick=hide;
}
// For the browsers that leave it to the player to install the game from a menu.
installer($('#install'),({steps,apart})=>{
  show('<h2>Get the app</h2><p class="sub">It opens without the browser around it, and works offline.</p><ol class="steps">'+steps.map(s=>'<li>'+s+'</li>').join('')+'</ol>'+(apart?'<p class="sub">The app starts fresh. Your laps and name stay in this browser.</p>':'')+'<button class="primary" id="ok"><span>Got it</span></button>',()=>{},'side word');
  $('#ok').onclick=hide;
});
// Someone came by a challenge link: say who from, with the track behind it. The race waits for a tap, which sound and full screen need too.
function challenged(){
  const id=tracks[dare.id]?dare.id:dare.on===day?'race':pastTrack(dare.on).id;
  enter(id);
  show('<h2>'+(dare.by?esc(dare.by)+' challenges you':'You’ve been challenged')+'</h2><div class="dare"><div><span>Time to beat</span><b>'+fmt(dare.ms)+'</b></div><div><strong>'+course.name+'</strong><span>'+(id==='race'?'Daily #'+roundNumber(day)+', ':course.day>=LAUNCH?course.idea+', ':'')+sizeOf(course)+'</span></div></div>'+primary('accept','Race')+'<button class="link" id="skip">Not now</button>',()=>{toHome();setHud();if(online&&newcomer)welcome()},'side word');
  $('#skip').onclick=hide;
  $('#accept').onclick=()=>{onClose=()=>{};modal.close();goLandscape();grid(id==='race'&&!leftOf(load(storageKey,[]))?'free':id)};
}
// The fastest laps with the gap to the first. `apart` is the player's own, from further down.
function boardRows(list,lead,pace,name,apart){
  const row=(r,far)=>'<tr class="'+[r.rank<4&&'top',r.you&&'you',far&&'apart'].filter(Boolean).join(' ')+'">'+
    '<td class="n">'+r.rank+'</td><td class="who">'+discFor(r.ms,pace)+whose(r.you,r.name)+'</td>'+
    '<td class="g">'+(r.ms>lead?'+'+((r.ms-lead)/1000).toFixed(3):'')+'</td><td class="t">'+fmt(r.ms)+'</td></tr>';
  return '<div class="rows"><table aria-label="'+name+'"><thead><tr><th class="n">Pos</th><th class="who">Driver</th><th class="g">Gap</th><th class="t">Time</th></tr></thead><tbody>'+
    list.map(r=>row(r)).join('')+(apart?row({...apart,name:player.name,you:true},true):'')+'</tbody></table></div>';
}
// Draws the open board again, for when its medal times arrive after it did.
let redraw=null;
// Fills #board in the open menu with the fastest laps on a track, or with the ones `around` the player after a lap. The player's own best goes to the server first,
// if it is not there yet. `from` is one of the leaderboards of a track: those of a past day are `closed`, so nothing is sent.
async function fillBoard(from,around=false){
  const el=$('#board'),there=()=>modal.open&&$('#board')===el;
  // The best ranked lap counts on both of the day's boards, so it goes ahead of a lap from practice.
  const queue=from.closed?[]:from.ranked?[from.ranked,from]:[from];
  const waiting=player?null:queue.map(owed).filter(Boolean).sort((a,b)=>a.ms-b.ms)[0];
  // Asked before the board is here, so that a slow or missing server does not get in the way of it.
  if(!from.closed)askName(waiting,()=>fillBoard(from,around));
  el.innerHTML='<p class="quiet">Loading the leaderboard…</p>';
  const before=glimpse[from.id]?.me?.rank;
  let data,note='';
  try{
    for(const q of queue){const sent=await send(q);if(q===from)data=sent.data;note||=sent.note??''}
    await sendName();
    data??=await board(from.board,from.course,player?.id);
  }catch{if(there())el.innerHTML='<p class="quiet">The leaderboard is out of reach.'+(player&&queue.some(owed)?' Your lap is kept to post later.':'')+'</p>';return}
  // A past day goes by its ranked laps in the list of tracks.
  if(!from.closed||from.board==='daily')glimpse[from.id]={total:data.total,best:data.top[0]??null,me:data.me};
  if(from===tracks.race)spotUI();
  if(!there())return;
  const {top,total,me}=data;
  // Where the lap would stand, if that is within the laps the server sent.
  if(waiting&&!player){
    const place=1+top.filter(r=>r.ms<=waiting.ms).length;
    if(place<=top.length||top.length===total)$('#place').innerHTML='You’d be <b>#'+place+'</b> '+(from.tab?'today':'on this map')+'.';
  }
  // What it takes to get on this board.
  const left=leftOf(load(storageKey,[])),name=player?'':', then pick a name,',race=from===tracks.race;
  if(!note&&!waiting&&!me&&!from.closed&&!(race&&!left))note='Finish a lap'+(race?'':from===tracks.free?left?'':' in practice':' here')+name+' to join the leaderboard.';
  const most=6,start=around?Math.max(0,Math.min((me?.rank??1)-4,top.length-most)):0,far=me&&me.rank>top.length;
  const list=around?far?top.slice(0,most-1):top.slice(start,start+most):top;
  if(around)$('#standing').innerHTML='<b>'+(me?'#'+me.rank:total)+'</b><span>'+(me?'of '+total:total===1?'driver':'drivers')+(before>me?.rank?', up from #'+before:'')+(from.tab&&!race?', all laps':'')+'</span>';
  else $('#count').textContent=(from.closed?'Final, ':'')+drivers(total);
  (redraw=()=>{
    if(!there())return;
    el.innerHTML=(list.length?boardRows(list,top[0].ms,from.pace,from.tab??'Leaderboard',far?me:null):'<p class="quiet">No laps yet.</p>')+(note?'<p class="quiet">'+note+'</p>':'');
    // Down to the player, where the list scrolls by itself.
    const rows=el.querySelector?.('tbody'),you=rows?.querySelector('.you');
    if(you&&!around)rows.scrollTop+=Math.max(0,you.getBoundingClientRect().bottom-rows.getBoundingClientRect().bottom);
  })();
  opened?.medals?.();
}
// The settings, with the keys and how to play on tabs of their own. The track and the mini-map beside them change along.
const TABS={display:'Sound, display',keys:'Controls',how:'How to play'};
function settings(tab='display'){
  const home=state==='home';
  preview=true;if(home)document.body.classList.add('preview','driving');
  const tip=(look,title,text)=>'<div class="tip"><div>'+look+'</div><div><b>'+title+'</b><p>'+text+'</p></div></div>',panel=(id,body)=>'<section id="set-'+id+'"'+(id===tab?'':' hidden')+'>'+body+'</section>';
  show('<h2>Settings</h2><div class="tabs">'+Object.entries(TABS).map(([id,name])=>'<button id="to-'+id+'" aria-pressed="'+(id===tab)+'">'+name+'</button>').join('')+'</div>'+
    panel('display',displayRows()+'<button class="link" id="reset-display">Reset to defaults</button>')+
    panel('keys',choice('device','Controls of',[['keys','<span class="touch-only">Touch</span><span class="keys-only">Keyboard</span>'],['pad','Controller']],listed)+
      '<div id="on-keys"><div class="touch-only">'+touchRows()+'</div><div class="keys-only">'+bindRows('keys')+'</div><p class="quiet touch-only">Gas is automatic on a touchscreen. Hold Drift to slide.</p><p class="quiet keys-only" id="keys-note" role="status"></p></div>'+
      '<div id="on-pad">'+bindRows('pad')+'<p class="quiet" id="pad-note" role="status"></p></div><button class="link" id="reset-keys">Reset to defaults</button>')+
    panel('how',tip('<span class="lamp"><i></i><i></i><i></i></span>','Time the launch','Let go, then hit the gas as the lights go green.')+
      tip('<span class="charge"><i style="--f:100%"></i><i style="--f:100%"></i><i style="--f:45%"></i></span>','Drift the tight corners','The longer the slide, the bigger the boost. Let go when your nose points at the exit.')+
      tip('<span class="marks"><i></i><i></i><i></i></span>','Clip the '+apex.many,'Each one marks an apex and speeds you up a little. Stay out of the '+daily.setting.slow+', which slows you down.')+
      '<p class="quiet">There is a new daily track every day, with five minutes of ranked time. The clock only runs while you drive, and your best lap counts. Maps are always open.</p>'),()=>{
    preview=false;if(home)document.body.classList.remove('preview','driving');fit();
  },'side settings');
  bindControls();bindKeys();
  for(const id of Object.keys(TABS))$('#to-'+id).onclick=()=>{for(const k of Object.keys(TABS)){$('#set-'+k).hidden=k!==id;$('#to-'+k).setAttribute('aria-pressed',k===id)}};
  // Drawn again, with whatever is to happen when it closes as it was.
  for(const id of ['display','keys'])$('#reset-'+id).onclick=()=>{defaults(id==='keys'?listed:id);const close=onClose;onClose=()=>{};settings(id);onClose=close};
}
$('#options').onclick=()=>settings();
// The player: their name, and how the last 30 days went.
$('#driver').onclick=()=>driverPage();
function driverPage(said=''){
  let played=0,streak=0,keep=true,total=0;
  for(let i=0;i<30;i++){
    const entries=load('apex.v3.'+(day-i),i?load('apex.v2.'+(day-i),[]):[]);
    if(entries.length)played++;
    total+=entries.filter(e=>e.ms!=null).length;
    if(bestOf(entries)!=null){if(keep)streak++}
    else if(i>0)keep=false;
  }
  const nameNote='Shown on leaderboards and in multiplayer.';
  // The ways to sign in go where a phone shows them without scrolling. Once that is done, the numbers matter more.
  const has=!!player?.logins?.length,account='<section id="account" hidden></section>';
  show('<h2>Driver</h2>'+(online?'<label class="ask"><span>Driver name</span><input type="text" id="nick" maxlength="16" value="'+esc(player?.name??'')+'" placeholder="Pick a name" autocomplete="nickname"><small id="nickNote" role="status">'+nameNote+'</small></label>':'')+
    (has?'':account)+'<section class="numbers"><h3>Your last 30 days</h3>'+[[streak,streak===1?'day in a row':'days in a row'],[played,played===1?'day raced':'days raced'],[total,total===1?'lap finished':'laps finished']].map(([n,label])=>'<div><b>'+n+'</b>'+label+'</div>').join('')+'</section>'+(has?account:'')+'<p class="quiet end">'+(has?'Your times, medals, cars and streaks are in your account. Settings and ghosts are saved in this browser only.':'Your times are saved in this browser only.')+'</p>',()=>{if(online&&nameOf($('#nick').value))takeName()},'side');
  if(!online)return;
  // Enter keeps the name, and so does leaving the box or closing this. The server hears about each new one once.
  let told=player?.name;
  const takeName=()=>{
    if(!setName($('#nick').value)){$('#nickNote').textContent='Names are 2 to 16 letters, digits or spaces.';return}
    $('#nickNote').textContent='Saved.';
    if(player.name===told)return;
    const asked=told=player.name,box=$('#nick');
    sendName().then(()=>{
      if(player&&player.name!==asked&&told===asked){told=player.name;if($('#nick')===box){box.value=told;$('#nickNote').textContent='“'+asked+'” is taken.'}}
      return catchUp();
    }).catch(()=>{})
  };
  $('#nick').onkeydown=e=>{if(e.key==='Enter')takeName()};
  $('#nick').onchange=takeName;
  $('#nick').oninput=()=>{$('#nickNote').textContent=nameNote};
  accountUI(said);
}
// On the page of the driver: the ways to sign in, or what comes with being signed in. `said` is how signing in just went.
// Without a connection, or where nobody can sign in, there is nothing to show.
async function accountUI(said){
  const el=$('#account'),there=()=>modal.open&&$('#account')===el,note=text=>{$('#accountNote').textContent=text};
  if(said){el.hidden=false;el.innerHTML='<p role="status">'+esc(said)+'</p>'}
  if(!homeOf(location))return;
  let who;
  try{who=await whoIs(player)}catch{return}
  // Another browser of the same account may have changed the name, or deleted the account.
  if(player?.logins?.length&&!player.renamed&&!$('#nick').matches?.(':focus')){
    goBy({id:who.id,name:who.name??player.name,logins:who.logins});
    if(!tied)disown();
    if(there())$('#nick').value=player.name;
  }
  if(!there())return;
  const has=who.logins,more=Object.keys(WAYS).filter(w=>who.offers[w]&&!has.includes(w));
  if(!has.length&&!more.length)return;
  el.hidden=false;
  el.innerHTML='<h3>'+(has.length?'Signed in with '+has.map(w=>WAYS[w]).join(' and '):'Be the same driver anywhere')+'</h3><p class="quiet" id="accountNote" role="status">'+
    (said?esc(said):has.length?'Your name is yours alone on the leaderboards.':'Sign in to keep your name, times, medals and cars on all your devices.')+'</p>'+
    (more.length?'<div class="signs">'+more.map(w=>'<button class="secondary" id="with-'+w+'">'+(has.length?'Add ':'')+WAYS[w]+'</button>').join('')+'</div>':'')+
    '<div class="signs">'+(has.length?'<button class="link" id="signout">Sign out</button><button class="link" id="forget">Delete account</button>':'')+'<a class="link" href="./privacy.html" target="_blank">Privacy</a></div>';
  for(const w of more)$('#with-'+w).onclick=()=>leaveFor(w,who.offers[w]).catch(()=>note('This browser cannot sign in.'));
  if(!has.length)return;
  $('#signout').onclick=async()=>{
    // The account gets what is new here first. Without a connection it stays here, for when they sign in again.
    $('#signout').disabled=true;await sync();
    if(player)signOut(player).catch(()=>{});
    nobody();driverPage('You are signed out.');
  };
  let sure=false;
  $('#forget').onclick=async()=>{
    if(!sure){sure=true;$('#forget').textContent='Yes, delete it';note('This deletes your name and all your leaderboard times, on every device. Medals and cars stay in this browser. It cannot be undone.');return}
    try{await forget(player)}catch{note('The server is out of reach. Try again.');return}
    nobody();disown();driverPage('Your account is deleted.');
  };
}
function press(k,button=false){
  if(modal.open)return;
  const fresh=!keys.has(k);keys.add(k);
  if(button){using('keys');touch=true}
  const gas=button?k==='slide'||k==='brake':actionOf(binds.keys,k)==='gas';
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
// What an action does in a replay, and while watching the others finish.
const viewing=action=>(state==='replay'?{pause:()=>hold(),restart:spool}:{left:()=>switchCar(-1),right:()=>switchCar(1),pause:backToRoom})[action];
addEventListener('keydown',e=>{
  if(!e.repeat)imBack();
  if(asked&&modal.open)return pickKey(e);
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  // Typing a name is not driving. R in a name must not restart the lap.
  if(e.target?.matches?.('input[type=text],input[type=password]'))return;
  const action=actionOf(binds.keys,e.code),presses=PRESSES.includes(e.code);
  if(action)using('keys');
  // The buttons of a replay name their keys, so those stay. The player's own keys work as well, where they are free.
  if(state==='replay'){
    const act={Space:()=>hold(),KeyR:spool,Escape:unspool}[e.code]??viewing(action);
    if(!act||presses&&e.target?.closest?.('button'))return;
    e.preventDefault();if(!e.repeat)act();
    return;
  }
  if(racing()&&heat?.eye){
    const act={ArrowLeft:()=>switchCar(-1),ArrowRight:()=>switchCar(1)}[e.code]??viewing(action);
    if(!act||presses&&e.target?.closest?.('button'))return;
    e.preventDefault();if(!e.repeat)act();
    return;
  }
  if(action==='restart'&&!e.repeat&&!(modal.open&&presses)&&retry()){e.preventDefault();return}
  // A key still held from driving must not press the button that just took focus.
  if(modal.open){if(e.repeat&&presses)e.preventDefault();return}
  if(state==='home'||!action)return;
  // Without preventDefault the same Escape press goes on to close the menu it just opened.
  e.preventDefault();
  if(e.repeat)return;
  if(action==='pause')pause();else if(DRIVING.includes(action)){touch=false;press(e.code)}
});
addEventListener('keyup',e=>{
  keys.delete(e.code);
  // Letting go of Space must not press the button it was just picked for.
  if(e.code===taken){taken=null;e.preventDefault()}
});
keysUI();
navigator.keyboard?.getLayoutMap?.().then(map=>{printed=map;keysUI()}).catch(()=>{});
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
  pull=Math.sign(off)*Math.max(0,Math.abs(off)-SLACK)/(far-SLACK);using('keys');touch=true;
  for(const [k,v] of [['--x',from],['--y',y],['--off',off]])mark.style.setProperty(k,v+'px');
}
function aim(){
  if(steering==='drag')return tow();
  const x=[...thumbs.values()].at(-1),{left,width}=pad.getBoundingClientRect(),way=x==null?null:x<left+width/2?'left':'right';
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
// An iPhone takes quick taps for gestures of its own, such as tapping the arrows while the other thumb holds Drift. It zooms in, and
// the page lets nobody zoom out again, or it selects text. No browser there always heeds touch-action and user-select, and
// preventDefault in the pointer events above does not stop it: only cancelling the touch itself does. That also takes away the
// click, so whatever needs one is left alone.
const CLICKED='button,a,input,select,textarea,label,dialog';
function noZoom(e){
  if(!document.body.classList.contains('driving')||!e.target.closest('#touch')&&e.target.closest(CLICKED))return;
  e.preventDefault();imBack();
}
document.addEventListener('touchstart',noZoom,{passive:false});
// Two thumbs can pass for a pinch. Only WebKit has this event.
document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
// A race in a room goes on without whoever looks away.
const alone=()=>mode!=='room'&&(state==='driving'||state==='lights');
addEventListener('blur',()=>{keys.clear();pull=null;if(alone())pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&alone())pause();if(document.hidden&&reel)hold(true);if(!document.hidden)party?.wake();
  // Someone may go on with another device now, or come back from one.
  if(document.hidden?syncing:tied&&state==='home'&&Date.now()-syncedAt>60000)sync()});
addEventListener('storage',e=>{if(state==='home'&&e.key===storageKey)homeUI()});
addEventListener('pagehide',()=>keep(null,false));
// Controllers, by their number, with the buttons that are held on each. A stick counts as a button once it is pushed a little.
// Browsers say nothing when a button goes down, so this looks at them once a frame.
const joys=new Map(),DOWN=.3,UP=.15;
function pollJoys(){
  const list=Array.from(navigator.getGamepads?.()??[]).filter(Boolean),was=joy,fresh=[];
  for(const n of joys.keys())if(!list.some(p=>p.index===n))joys.delete(n);
  for(const p of list){
    const first=!joys.has(p.index),held=joys.get(p.index)??new Set();
    joys.set(p.index,held);
    for(const code of codesOf(p)){
      const v=raw(p,code);
      // The pedals of a wheel can rest at the far end, which is not a press.
      if(first&&p.mapping!=='standard'&&code[0]==='a'&&v>.9)held.add(code);
      else if(v>DOWN&&!held.has(code)){held.add(code);fresh.push({p,code,v})}
      else if(v<UP)held.delete(code);
    }
  }
  // The one pressed hardest goes first: a stick pushed to the left goes up or down a little as well.
  fresh.sort((a,b)=>b.v-a.v);
  joy=fresh[0]?.p??list.find(p=>p.index===was?.index)??list[0]??null;
  if(joy?.id!==was?.id){keysUI();listUI();if(asked?.on==='pad')bindUI('pad','Press the new button for '+ACTIONS[asked.action]+', or move a stick.')}
  if(!fresh.length)return;
  imBack();using('pad');
  if(asked?.on==='pad'&&modal.open)return give(fresh[0].code);
  for(const {p,code} of fresh)if(p===joy)joyDown(actionOf(binds.pad,code));
}
function joyDown(action){
  if(!action)return;
  if(state==='replay'||racing()&&heat?.eye){viewing(action)?.();return}
  if(action==='restart'){retry();return}
  // Pause closes its own menu as well. On the grid it would leave the race, which is too much for a button called Start.
  if(action==='pause'){if(modal.open){if(modal.className==='side stop')hide()}else if(racing()||['driving','lights'].includes(state))pause();return}
  if(action!=='gas'||modal.open)return;
  if(state==='grid')start();else gasPressed();
}
// Out of battery, or out of reach.
addEventListener('gamepaddisconnected',e=>{if(device==='pad'&&e.gamepad?.index===joy?.index&&alone())pause()});
// The arrow on screen that is held, as -1 or 1, and since when.
let leaning={way:0,since:0};
function readInput(){
  const has=action=>keys.has(action)||binds.keys[action].some(code=>keys.has(code));
  let x=Number(has('right'))-Number(has('left')),brake=Number(has('brake')),gas=Number(has('gas')),slide=has('slide');
  if(x!==leaning.way)leaning={way:x,since:prev};
  if(touch&&steering==='arrows')x*=Math.min(1,sense.arrows/100+(prev-leaning.since)*.001/EASE);
  if(pull!=null)x=pull;
  if(joy){
    const far=action=>Math.max(...binds.pad[action].map(code=>code?level(joy,code):0)),turn=far('right')-far('left');
    if(turn)x=turn;
    gas=Math.max(gas,far('gas'));brake=Math.max(brake,far('brake'));
    slide||=binds.pad.slide.some(code=>joys.get(joy.index)?.has(code));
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
  pollJoys();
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
  sound?.update(Math.min(dt,.09),run.speed/TOP_SPEED,input.z,run.air?0:game.car?.driftIntensity??0);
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
  // Behind a menu is the room of its track, and a car on the grid there.
  const above=state!=='home'||preview||modal.open&&!!modal.className?.includes('above'),side=glide(dt,above);
  game.draw({run:state==='home'&&scenery?scenery.run:shown,racing:above,aside:side,fov,moving:state==='driving'||state==='spectating'||!!reel&&!reel.held&&!run.finished,t:motion?t*.001:0,dt:state==='paused'||reel?.held?0:dt,ghost:ghostShown(),cars,shaky:shake,look:carShown(),parked,turn:spin(dt),away});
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
      target.medals?.();redraw?.();if(state==='home')earn();
    }
    // The past day being looked at goes first, then the track being played, then the rest of the pack.
    const next=[wanted,track,...Object.values(tracks)].find(t=>t&&!t.paced);
    if(next)setPace(next);else pacing=false;
  })();
}
const trip=online?arrival():null;
if(trip)arriving=settleIn(trip).finally(()=>arriving=null);
const landed=arriving;
world($('#scene'),daily).then(value=>{
  game=value;lookSharp();homeUI();$('#loader').hidden=true;requestAnimationFrame(render);setPace(tracks.race);
  // Only now, so that the copy for offline play does not hold up the game itself.
  keepOffline();
  if(online)catchUp().then(async()=>{await arriving;if(!landed)await sync()}).then(()=>glance(['race'],()=>{spotUI();medalUI()}));
  // A window opened while the track was loading goes first.
  // So does an invitation to a room. Reloading the page in a room goes straight back in.
  const code=online&&codeOf(targetParams.get('room')),kept=online&&player&&seat.get()?.code;
  const first=dare?challenged:kept&&(!code||code===kept)?()=>{join(kept);toRooms()}:code?()=>door('',code):online&&newcomer?welcome:null;
  if(first){
    const close=onClose;
    if(modal.open)onClose=()=>{close();first()};else first();
  }
  // Nothing that is open makes way for how signing in went.
  landed?.then(()=>{if(state==='home'&&!modal.open)driverPage(arrived);else toast(arrived)});
  if(online&&!first&&!landed)offerAccount();
}).catch(err=>{console.error(err);$('#loader').hidden=true;$('#start span').textContent='3D unavailable';$('#target').hidden=false;$('#target').textContent='Open in a browser with WebGL 2 enabled.'});
