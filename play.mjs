import {Board,LEVELS,BONUS_INDEX,legal,silhouette} from './engine.mjs';
import {layout,render,hitTest} from './paint.mjs';
import {CabinetSound} from './audio.mjs';

const get=k=>document.getElementById(k),room=get('room'),stage=get('stage'),cue=get('cue');
const bNext=get('next'),bBonus=get('newPuzzle'),bMute=get('mute'),bReset=get('reset'),round=get('round');
function canvasContext(){
 try{return stage.getContext('2d',{alpha:false})}catch{return null}
}
const ctx=canvasContext(),board=new Board();
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
function load(){try{return localStorage.getItem('twin-lanterns.mute')==='1'}catch{return false}}
function store(x){try{localStorage.setItem('twin-lanterns.mute',x?'1':'0')}catch{}}
const sound=new CabinetSound(load());
const on='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h4l4-4v14l-4-4H5zM16 8c2 2 2 6 0 8m2-10c3 3 3 9 0 12"/></svg>',
      off='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h4l4-4v14l-4-4H5zM17 10l4 4m0-4-4 4"/></svg>';
let L=null,dpr=1,selection=null,focus=4,keyFocus=false,gesture=null,flight=null,raf=0,canHint=true;
let hovered=null,feedback=null,settling=null,firstEnding=null,repeating=false,changed=null;
let savedMain=null,anchorUntil=0,anchorTimer=0;
const LIFT_MS=112,RETURN_MS=304,TEACH_MS=690,CROSS_MS=430;
const one=u=>Math.max(0,Math.min(1,u));
const ease=u=>1-(1-one(u))**3;
function muteLabel(){
 bMute.setAttribute('aria-pressed',String(sound.muted));
 bMute.setAttribute('aria-label',sound.muted?'开启声音':'静音');
 bMute.innerHTML=sound.muted?off:on;
}
function at(x,y,grabSlop=0){
 if(!L)return null;
 const p=stage.getBoundingClientRect();
 return hitTest(L,board.b,x-p.left,y-p.top,grabSlop)
}
const movable=i=>i!=null&&!board.fixed(i)&&board.b[i]>0;
const nc=(a,b)=>a!=null&&b!=null&&board.phase==='play'&&legal(board.b,a,b,board.rule.cap,board.rule.lock);
const acrossCorner=(a,b)=>a!=null&&b!=null&&Math.abs(a%3-b%3)===1&&Math.abs((a/3|0)-(b/3|0))===1;
const bonusMode=()=>board.index===BONUS_INDEX;
const endRound=()=>board.index===LEVELS.length-1;
const grab=(e)=>e.pointerType==='touch'?6:3;
const draggingFrom=g=>g&&board.fixed(g.start)?null:g&&movable(g.start)?g.start:selection;
function setLabel(){
 const bonus=bonusMode();
 round.textContent=bonus?board.rule.name:board.index+1+' / '+LEVELS.length;
 room.toggleAttribute('data-bonus',bonus);
 bBonus.hidden=!bonus&&!(endRound()&&board.phase==='won');
 bBonus.textContent=bonus?'返回':'新题';
 room.dataset.phase=board.phase;room.dataset.level=String(board.index+1);room.dataset.left=String(board.left);
 const m=board.windows;
 room.toggleAttribute('data-left-lit',m.x);room.toggleAttribute('data-right-lit',m.z);
 stage.setAttribute('aria-label',(bonus?'封中垫。中央固定，余':'借影台。第'+(board.index+1)+'关，余')+board.left+'步。方向键定位，回车搬砖。');
 if(board.phase==='won'){
  cue.textContent=endRound()&&repeating?(changed?.length?'同影，新摆法':'同一摆法'):'两窗对齐';
  bNext.hidden=false;
  bNext.firstElementChild.textContent=bonus?'再摆':!endRound()?'下一关':repeating?'再拼':'换个摆法';
 }else if(board.phase==='lost'){
  cue.textContent='步数用完';
  bNext.hidden=false;bNext.firstElementChild.textContent='重来';
 }else{
  bNext.hidden=true;
  cue.textContent=canHint?'搬一块，让两窗对上':'';
 }
}
function ask(){
 if(!raf)raf=requestAnimationFrame(t=>{raf=0;paint(t)})
}
function liftPose(g,t){
 if(!g||reduce.matches)return null;
 const from=g.drag?draggingFrom(g):movable(g.start)&&(selection==null||selection===g.start)?g.start:null;
 if(from==null)return null;
 const x=g.drag?(g.cx-g.x)*.82:0,y=g.drag?(g.cy-g.y)*.82:0;
 const cap=Math.max(1,Math.hypot(x/(L.d*.82),y/(L.vy*.86)));
 const rise=Math.max(5,L.lift*.77),k=ease((t-g.at)/LIFT_MS);
 const dx=x/cap,dy=y/cap-rise;
 return {from,dx:g.inherited?g.inherited.dx+(dx-g.inherited.dx)*k:dx,
  dy:g.inherited?g.inherited.dy+(dy-g.inherited.dy)*k:y/cap-rise*k};
}
function atRest(t){
 if(!settling||reduce.matches)return null;
 const u=one((t-settling.at)/RETURN_MS),k=(1-u)**2.25;
 return u<1?{from:settling.from,dx:settling.dx*k,dy:settling.dy*k}:null;
}
function teaching(t){
 if(!feedback)return 0;
 if(reduce.matches)return .80;
 const u=one((t-feedback.at)/TEACH_MS);
 if(u<.23)return .45+.55*ease(u/.23);
 if(u<.56)return 1;
 return 1-ease((u-.56)/.44);
}
function paint(t=performance.now()){
 if(!ctx||!L)return;
 if(flight&&t-flight.at>=flight.ms)flight=null;
 if(feedback&&t-feedback.at>=TEACH_MS)feedback=null;
 if(settling&&t-settling.at>=RETURN_MS)settling=null;
 const virtual=gesture?.drag?draggingFrom(gesture):selection??draggingFrom(gesture);
 const legalCells=virtual==null?[]:board.b.flatMap((_,i)=>nc(virtual,i)?[i]:[]);
 const over=gesture?.over;
 const dest=nc(virtual,over)?over:null;
 const invalidDrag=gesture?.drag&&virtual!=null&&over!=null&&over!==virtual&&dest==null;
 // Keep the static stop readable in reduced motion, inside the existing feedback timers.
 const hold=reduce.matches&&feedback?.corner&&!feedback.switched?TEACH_MS:CROSS_MS;
 const warn=feedback&&t-feedback.at<hold?feedback:null;
 const invalid=invalidDrag?over:warn&&!warn.switched?warn.i:null;
 const corner=invalidDrag?(!board.fixed(over)&&acrossCorner(virtual,over)?[virtual,over]:null):
  warn?.corner?[warn.from,warn.i]:null;
 const pred=dest!=null?silhouette(board.preview(virtual,dest)):null;
 const hover=board.phase==='play'&&virtual==null&&movable(hovered)?hovered:null;
 const held=liftPose(gesture,t)??(!gesture?atRest(t):null);
 if(gesture)gesture.shown=held;
 ctx.setTransform(dpr,0,0,dpr,0,0);
 render(ctx,L,board,{now:t,sel:virtual,focus,keyboard:keyFocus,legal:legalCells,dest,preview:pred,flight,
   invalid,corner,hover,held,pulse:feedback?.from===virtual?teaching(t):0,alternate:changed,
   anchorHot:board.fixed(invalid)||board.fixed(gesture?.start)||t<anchorUntil});
 if(flight||(!reduce.matches&&(settling||feedback&&!feedback.switched||held&&gesture&&t-gesture.at<LIFT_MS)))ask();
}
function fit(){
 if(!ctx)return;
 const b=stage.getBoundingClientRect(),nextDpr=Math.min(window.devicePixelRatio||1,2.75);
 if(!b.width||!b.height){interrupt();return}
 // Same-size observer notifications must not erase an already captured first grab.
 if(L&&(b.width!==L.W||b.height!==L.H||dpr!==nextDpr))interrupt();
 hovered=null;dpr=nextDpr;
 const W=Math.round(b.width*dpr),H=Math.round(b.height*dpr);
 if(stage.width!==W||stage.height!==H){stage.width=W;stage.height=H}
 L=layout(b.width,b.height,board.rule);
 room.style.setProperty('--reply-y',Math.round(Math.min(b.height-58,L.wide?b.height-54:L.plateFront+44))+'px');
 paint();
}
function endFocus(){if(!bNext.hidden&&keyFocus)bNext.focus({preventScroll:true})}
function transfer(a,b,pose=null){
 const v=board.transfer(a,b);
 if(!v)return false;
 selection=null;hovered=null;focus=b;canHint=false;clearReject();
 if(v.phase==='won'&&endRound()){
  if(!repeating)firstEnding=board.b.slice();
  else changed=board.b.flatMap((h,i)=>h===firstEnding[i]?[]:[i]);
 }
 if(!reduce.matches)flight={...v,at:performance.now(),ms:222,dx:pose?.dx||0,dy:pose?.dy||0};
 const win1=v.after.x&&!v.before.x,win2=v.after.z&&!v.before.z;
 sound.play(v.phase==='won'?'won':v.phase==='lost'?'lost':'drop',{x:win1,z:win2});
 setLabel();ask();endFocus();return true;
}
let staticTimer=0;
function clearReject(){
 if(staticTimer)clearTimeout(staticTimer);
 staticTimer=0;feedback=null;settling=null;
}
function beginRest(pose,t){
 if(pose&&!reduce.matches)settling={...pose,at:t};
}
function reject(a,i,pose=null,corner=false){
 if(a==null||i==null||a===i||board.phase!=='play')return;
 clearReject();
 const t=performance.now();
 selection=a;focus=a;feedback={from:a,i,at:t,corner};
 beginRest(pose,t);
 // The same adjacent group stays marked; rejection never spends a step.
 sound.play('bump');
 const owner=feedback;
 staticTimer=setTimeout(()=>{
  if(feedback!==owner)return;
  ask();
  staticTimer=setTimeout(()=>{staticTimer=0;if(feedback===owner)ask()},TEACH_MS-CROSS_MS);
 },CROSS_MS);
 setLabel();ask();
}
function clearAnchor(){
 if(anchorTimer)clearTimeout(anchorTimer);
 anchorTimer=anchorUntil=0;
}
function tapAnchor(){
 clearAnchor();
 anchorUntil=performance.now()+420;
 anchorTimer=setTimeout(()=>{anchorTimer=0;ask()},420);
 sound.play('bump');ask();
}
function markCornerSwitch(from,i){
 // One tap still selects the other block. Mark only the joint, never a failed destination at its centre.
 const mark={from,i,at:performance.now(),corner:true,switched:true};
 feedback=mark;
 staticTimer=setTimeout(()=>{
  if(feedback===mark){staticTimer=0;feedback=null;ask()}
 },CROSS_MS);
}
function act(i,tap=false){
 if(board.phase!=='play'||i==null)return;
 if(board.fixed(i)){
  if(selection!=null)reject(selection,i);else tapAnchor();
  return;
 }
 if(selection===i){selection=null;clearReject();setLabel();ask();return;}
 if(nc(selection,i)){transfer(selection,i);return;}
 const corner=tap&&acrossCorner(selection,i);
 if(movable(i)){
  const from=selection;
  clearReject();selection=i;focus=i;
  if(corner)markCornerSwitch(from,i);
  sound.play('lift');setLabel();ask();
 }
 else if(selection!=null)reject(selection,i,null,corner);
}
function release(){
 if(!gesture)return;
 const id=gesture.id;gesture=null;
 try{if(stage.hasPointerCapture(id))stage.releasePointerCapture(id)}catch{}
 ask();
}
function interrupt(){
 const changed=!!(gesture||settling||feedback||anchorTimer);
 release();clearReject();clearAnchor();
 if(changed)ask();
}
stage.addEventListener('pointerdown',e=>{
 if(gesture||board.phase!=='play'||e.button!==0||e.isPrimary===false)return;
 const slop=grab(e),start=at(e.clientX,e.clientY,slop);
 if(start==null)return;
 const t=performance.now(),last=atRest(t),inherited=last?.from===start?last:null;
 e.preventDefault();clearReject();clearAnchor();flight=null;keyFocus=false;focus=start;hovered=null;
 sound.arm();
 stage.toggleAttribute('data-pointer-focus',true);
 stage.focus({preventScroll:true});
 gesture={id:e.pointerId,x:e.clientX,y:e.clientY,cx:e.clientX,cy:e.clientY,over:start,start,drag:false,slop,at:t,inherited};
 try{stage.setPointerCapture(e.pointerId)}catch{}
 ask();
});
stage.addEventListener('pointermove',e=>{
 if(!gesture){
  if(e.pointerType==='mouse'&&board.phase==='play'&&selection==null){
   const i=at(e.clientX,e.clientY,3);
   if(i!==hovered){hovered=i;ask()}
  }
  return;
 }
 if(e.pointerId!==gesture.id)return;
 const g=gesture;
 g.cx=e.clientX;g.cy=e.clientY;
 if(Math.hypot(g.cx-g.x,g.cy-g.y)>7&&!g.drag){g.drag=true;if(movable(g.start))sound.play('lift')}
 g.over=at(g.cx,g.cy);ask();
});
stage.addEventListener('pointerup',e=>{
 if(!gesture||e.pointerId!==gesture.id)return;
 const g=gesture;
 // Fast releases still use exact landing geometry, never the forgiving grab radius.
 g.cx=e.clientX;g.cy=e.clientY;
 if(!g.drag&&Math.hypot(g.cx-g.x,g.cy-g.y)>7)g.drag=true;
 const i=at(g.cx,g.cy,g.drag?0:g.slop),t=performance.now();
 if(g.drag){
  const a=draggingFrom(g),pose=g.shown?.from===a?g.shown:liftPose(g,t);
  release();
  if(nc(a,i))transfer(a,i,pose);
  else if(a!=null&&i!=null&&i!==a)reject(a,i,pose,!board.fixed(i)&&acrossCorner(a,i));
  else if(board.fixed(g.start))tapAnchor();
  else beginRest(pose,t);
 }else{
  release();
  if(i===g.start)act(i,true);
 }
});
stage.addEventListener('pointerleave',()=>{if(hovered!=null){hovered=null;ask()}});
for(const name of ['pointercancel','lostpointercapture'])stage.addEventListener(name,e=>{
 if(gesture?.id===e.pointerId&&!(e.type==='lostpointercapture'&&stage.hasPointerCapture(e.pointerId)))interrupt();
});
stage.addEventListener('focusout',()=>{
 stage.toggleAttribute('data-pointer-focus',false);
 if(gesture)interrupt();
});
stage.addEventListener('keydown',e=>{
 if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='Escape'){
  if(!bonusMode()){selection=null;interrupt();setLabel();ask()}
  return;
 }
 if(board.phase!=='play')return;
 const v={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key];
 if(v){
  e.preventDefault();keyFocus=true;stage.toggleAttribute('data-pointer-focus',false);
  const clamp=i=>Math.min(2,Math.max(0,i));
  focus=clamp(focus%3+v[0])+3*clamp((focus/3|0)+v[1]);ask();
 }
 if(e.key==='Enter'||e.key===' '){
  e.preventDefault();keyFocus=true;stage.toggleAttribute('data-pointer-focus',false);if(!e.repeat)act(focus)
 }
});
function clearMove(){
 release();flight=null;selection=null;hovered=null;focus=4;canHint=false;changed=null;clearReject();clearAnchor();
}
function redrawFocus(target=stage){
 setLabel();fit();stage.toggleAttribute('data-pointer-focus',!keyFocus);target.focus({preventScroll:true});
}
function again(next){
 clearMove();
 if(bonusMode())board.reset();
 else if(next&&board.phase==='won'){
  if(endRound()&&!repeating&&firstEnding){
   repeating=true;board.reset();
  }else{
   repeating=false;firstEnding=null;board.advance();
  }
 }else board.reset();
 redrawFocus();
}
function branch(){
 const returning=bonusMode();
 if(returning){
  if(!savedMain)return;
  const s=savedMain;clearMove();board.reset(s.index);
  board.b=s.b;board.moves=s.moves;board.phase=s.phase;board.last=s.last;
  firstEnding=s.firstEnding;repeating=s.repeating;changed=s.changed;focus=s.focus;keyFocus=s.keyFocus;savedMain=null;
 }else{
  if(!endRound()||board.phase!=='won')return;
  savedMain={index:board.index,b:board.b.slice(),moves:board.moves,phase:board.phase,last:board.last,
   firstEnding:firstEnding?.slice(),repeating,changed:changed?.slice(),focus,keyFocus};
  clearMove();board.reset(BONUS_INDEX);
 }
 redrawFocus(returning?bBonus:stage);
}
function escapeBlocked(e){
 if(e.defaultPrevented||e.isComposing||e.keyCode===229||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return true;
 const t=e.target;
 if(t?.isContentEditable||t?.closest?.('input,textarea,select,[role="textbox"],dialog,[role="dialog"],[role="menu"],[role="listbox"],[popover]'))return true;
 if(document.querySelector('dialog[open]'))return true;
 if(Array.from(document.querySelectorAll('[aria-modal="true"]')).some(n=>n.getClientRects().length))return true;
 try{return !!document.querySelector(':popover-open')}catch{return false}
}
room.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||!bonusMode()||!savedMain||escapeBlocked(e))return;
 e.preventDefault();
 if(e.repeat)return;
 if(!gesture&&selection==null){branch();return}
 selection=null;interrupt();setLabel();ask();
});
bNext.addEventListener('click',()=>again(true));
bBonus.addEventListener('click',branch);
bReset.addEventListener('click',()=>again(false));
bMute.addEventListener('click',()=>{sound.set(!sound.muted);muteLabel();store(sound.muted)});
window.addEventListener('blur',interrupt);window.addEventListener('resize',fit);
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()});
muteLabel();
if(ctx){
 setLabel();
 if(typeof ResizeObserver==='function')new ResizeObserver(fit).observe(stage);
 fit();
}else{
 stage.hidden=true;
 bReset.disabled=bMute.disabled=true;
 cue.textContent='画布不可用';
}

