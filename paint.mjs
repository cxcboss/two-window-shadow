// 2.5D in ordinary Canvas 2D. All cabinet parts, shadow panels and tiles are drawn locally.
const C={
 night:'#182a2c',dark:'#142426',well:'#1e3333',edge:'#2a4040',soft:'#354d49',
 cedar:'#8b6350',wood:'#a17b5b',brown:'#5c4240',underside:'#372b2d',
 rail:'#c29e70',gold:'#ebc592',mint:'#a8cebb',mintDark:'#31594b',tint:'#e8d6b1',
 stone:'#dcc9a3',side:'#ad9471',face:'#bea47b',cream:'#f6e4ba',
 empty:'#2b3d39',bad:'#e8a47e',light:'#f8e8c7',stackInk:'#665440',
 ledge:'#273e36',recut:'#edc37a',nearby:'#c2d5ac',inlay:'#b8cea1',notch:'#d6a977',anchor:'#685449',woodBase:'#62463b',woodEnd:'#4c352f'
};
const capped=(n,a,b)=>Math.max(a,Math.min(n,b));
const phase= u=>1-Math.pow(1-capped(u,0,1),3);
const sum=(p,q)=>[p[0]+q[0],p[1]+q[1]];
function poly(c,points,fill,stroke,width=1){
 c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function line(c,a,b,stroke,width=1){
 c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=stroke;c.lineWidth=width;c.stroke()
}
function rect(c,x,y,w,h,k){c.fillStyle=k;c.fillRect(x,y,w,h)}
function circ(c,x,y,r,k,edge='',lw=1){
 c.beginPath();c.arc(x,y,Math.max(0.05,r),0,Math.PI*2);
 if(k){c.fillStyle=k;c.fill()}if(edge){c.strokeStyle=edge;c.lineWidth=lw;c.stroke()}
}
function bezel(c,x,y,w,h,s,k,edge='',lw=1){
 poly(c,[[x+s,y],[x+w-s,y],[x+w,y+s],[x+w,y+h-s],[x+w-s,y+h],[x+s,y+h],[x,y+h-s],[x,y+s]],k,edge,lw)
}
function arch(c,x,y,r,deep,k){
 const q=[[x-r,y+deep],[x-r,y]];
 for(let n=0;n<=18;n++){const a=Math.PI+n/18*Math.PI;q.push([x+Math.cos(a)*r,y+Math.sin(a)*r])}
 q.push([x+r,y+deep]);poly(c,q,k);
}
// The minimum headroom is chosen so a three-high stack cannot overlap a projection window.
export function layout(W,H,rule){
 const wide=W/H>1.24&&H<580,cap=rule.cap;
 let paneW,paneH,panesY,plateCenter,d,vy,lift,backY,paneX,gap;
 if(wide){
  gap=capped(W*.026,9,20);paneW=capped((W*.385-gap-20)/2,70,126);paneH=Math.min(H*.37,paneW*1.12);
  panesY=Math.max(68,(H-paneH)*.48-6);paneX=[Math.max(14,W*.047),Math.max(14,W*.047)+paneW+gap];
  d=capped(Math.min(W*.126,(H-126)/2.02),46,78);vy=d*.605;lift=capped(d*(cap===3?.105:.165),6,14);
  backY=Math.max(77+cap*lift,H*.39);plateCenter=.724*W;
 }else{
  gap=capped(W*.038,10,20);paneW=capped((W-32-gap)/2,110,161);
  paneH=capped(H*.186,91,132);
  panesY=capped(H*.148,69,123);
  paneX=[(W-2*paneW-gap)/2,(W+gap)/2];d=capped(Math.min((W-36)/3.67,(H-274)/3.1),43,82);
  vy=d*.640;lift=capped(d*(cap===3?.110:.169),6,15);
  backY=panesY+paneH+cap*lift+capped(H*.055,22,53);
  plateCenter=W*.5;
 }
 const sx=-d*.229;
 return {W,H,wide,paneW,paneH,panesY,paneX,d,vy,lift,backY,plateCenter,sx,
 x:plateCenter-(d+sx)*1.5,cap,
 plateFront:backY+3*vy+14};
}
function corners(L,x,z,u=1,v=1,h=0){
 const a=world(L,x,z,h),b=world(L,x+u,z,h),c=world(L,x+u,z+v,h),d=world(L,x,z+v,h);return [a,b,c,d]
}
export const world=(L,x,z,h=0)=>[L.x+x*L.d+z*L.sx,L.backY+z*L.vy-h*L.lift];
function pegCorners(L,i,h){
 return corners(L,i%3+.109,(i/3|0)+.096,.78,.81,h)
}
export function topCenter(L,i,height){
 const v=pegCorners(L,i,height);
 return [(v[0][0]+v[2][0])/2,(v[0][1]+v[2][1])/2];
}
function contains(px,py,p){
 let v=false;
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const a=p[i],b=p[j];
  if((a[1]>py)!==(b[1]>py)&&px<(b[0]-a[0])*(py-a[1])/(b[1]-a[1])+a[0])v=!v
 }
 return v;
}
function each(b,cb){for(let z=0;z<3;z++)for(let x=0;x<3;x++){const i=z*3+x;cb(i,x,z,b[i])}}
function sideFaces(p,q){return [[p[0],p[3],q[3],q[0]],[p[3],p[2],q[2],q[3]]]}
function edgeDistSq(x,y,ring){
 let best=Infinity;
 for(let j=0;j<ring.length;j++){
  const [a,b]=ring[j],[c,d]=ring[(j+1)%ring.length],u=c-a,v=d-b;
  const t=capped(((x-a)*u+(y-b)*v)/(u*u+v*v),0,1);
  best=Math.min(best,(x-a-t*u)**2+(y-b-t*v)**2)
 }
 return best;
}
export function hitTest(L,b,x,y,grabSlop=0){
 // Exact faces and empty pads always outrank a forgiving grab through unpainted air.
 const candidates=[],tall=[];
 each(b,(i,a,z,h)=>{
  if(h===0)candidates.push([i,corners(L,a+.028,z+.03,.94,.94)]);
  else{
   for(let k=0;k<h;k++){
    const p=pegCorners(L,i,k),q=pegCorners(L,i,k+1);
    for(const f of sideFaces(p,q))candidates.push([i,f]);candidates.push([i,q]);
    if(grabSlop>0&&h>1&&k===h-1)tall.push([i,q])
   }
  }
 });
 for(let i=candidates.length-1;i>=0;i--)if(contains(x,y,candidates[i][1]))return candidates[i][0];
 // The lower physical seams still belong to the original pedestal.
 for(let j=8;j>=0;j--)if(contains(x,y,corners(L,j%3,(j/3)|0)))return j;
 if(grabSlop<=0)return null;
 let best=grabSlop**2,pick=null;
 for(let j=tall.length-1;j>=0;j--){
  const [i,p]=tall[j],d=edgeDistSq(x,y,p);
  if(d<best){best=d;pick=i}
 }
 return pick;
}
function backdrop(c,L){
 const {W,H,plateCenter}=L;
 rect(c,0,0,W,H,C.night);
 const r=capped(W*.48,140,340),a=L.wide?W*.51:W*.5,y=L.wide?H*.46:H*.385;
 arch(c,a,y,r,H,C.dark);
 arch(c,a,y+8,r-15,H,C.well);
 // Fine joinery slats give the cabinet scale without adding text or visual noise.
 for(let x=22;x<W;x+=Math.max(39,W/11))line(c,[x,y+25],[x,H],'#2c4242',.58);
 rect(c,0,0,W,L.wide?58:60,C.night);
 line(c,[0,H-6],[W,H-6],'#435451',.85);
 const v=Math.min(W*.37,L.d*1.52),yy=L.plateFront+15,fall=W*.0055;
 poly(c,[[plateCenter-v,yy-15],[plateCenter+v,yy-15],[plateCenter+v-fall,yy+12],[plateCenter-v-fall,yy+12]],'#182a2b')
}
// The two light paths end in face-on paper panes on one physical sill.
const PAPER=[
 {sheet:'#bfceba',edge:'#839980',rule:'#a5b79f',ink:'#284c46',base:'#576f61',
  goal:'#344d42',casing:'#eef2dc',hatch:'#b7dec4',grow:'#235e4a',lift:'#ffcfab',rim:'#9ab59c',live:'#d1e1bc'},
 {sheet:'#dbc19b',edge:'#aa8c64',rule:'#bda684',ink:'#4c3628',base:'#806140',
  goal:'#55402d',casing:'#fae6c3',hatch:'#f4ca94',grow:'#714c2b',lift:'#ffcea6',rim:'#c6a373',live:'#efdaa7'}
];
function shadowPath(c,x,y,u,a){
 c.beginPath();
 const top=i=>y-u*a[i];
 for(let i=0;i<a.length;i++){
  if(i===0)c.moveTo(x,y);
  c.lineTo(x+i*u,top(i));
  if(a[i])c.lineTo(x+(i+1)*u,top(i));
  else c.moveTo(x+(i+1)*u,y);
 }
 if(a[a.length-1])c.lineTo(x+a.length*u,y);
}
function showPane(c,L,index,target,marks,preview,overall){
 const {paneX,panesY:y,paneW:w,paneH:h,cap}=L,x=paneX[index],tone=PAPER[index];
 const paper=[x+8,y+18,w-16,h-26];
 const by=Math.round(y+h-16)+.5,u=Math.min(paper[2]*.239,(paper[3]-16)/cap),sx=x+(w-u*3)/2;
 if(index===0)bezel(c,x+2,y+h+.6,paneX[1]+w-x-4,4.2,1.4,'#493f31','#6e5c47',.80);
 bezel(c,x+1.5,y+2.9,w,h,6,'#142627');
 bezel(c,x,y,w,h,6,'#4e392e',overall?tone.live:C.rail,overall?1.65:1.0);
 bezel(c,x+3.3,y+3.4,w-6.6,h-6.8,4,'#654938',tone.rim,.72);
 bezel(c,...paper,3.5,tone.sheet,tone.edge,.84);
 const iconX=x+w*.5,iconY=y+10.4;
 if(index===0){
  for(let i=-1;i<=1;i++)line(c,[iconX+i*4.3,iconY-2.65],[iconX+i*4.3,iconY+2.65],tone.live,1.34);
 }else poly(c,[[iconX,iconY-3.9],[iconX+4.3,iconY],[iconX,iconY+3.9],[iconX-4.3,iconY]],null,tone.live,1.21);
 for(const a of [x+5,x+w-5])circ(c,a,y+h*.52,1.45,'#4e392e',tone.rim,.70);
 for(let i=0;i<=3;i++){
  const px=sx+i*u;
  line(c,[px,by-cap*u-2],[px,by],tone.rule,.67);
  line(c,[px,by+2.3],[px,by+4.6],tone.base,.81);
 }
 for(let j=1;j<=cap;j++){
  const py=by-j*u;
  line(c,[sx-3,py],[sx+u*3+3,py],tone.rule,.62);
 }
 // A real opaque silhouette rests on the common baseline; the goal is a separate engraving.
 const solid=[[sx,by]];
 for(let i=0;i<3;i++){
  const py=by-marks[i]*u;
  solid.push([sx+i*u,py],[sx+(i+1)*u,py]);
 }
 solid.push([sx+3*u,by]);
 poly(c,solid,tone.ink);
 for(let i=0;i<3;i++)for(let j=target[i];j<marks[i];j++){
  const a=sx+i*u,b=by-(j+1)*u;
  line(c,[a+u*.24,b+u*.59],[a+u*.55,b+u*.28],tone.hatch,1.35);
  line(c,[a+u*.46,b+u*.74],[a+u*.76,b+u*.43],tone.hatch,1.35);
 }
 line(c,[x+13,by],[x+w-13,by],tone.base,1.27);
 if(!overall&&target.some(Boolean)){
  shadowPath(c,sx,by,u,target);
  c.setLineDash([3.5,2.75]);
  c.strokeStyle=tone.casing;c.lineWidth=3.2;c.stroke();
  c.strokeStyle=tone.goal;c.lineWidth=1.55;c.stroke();
  c.setLineDash([]);
 }
 if(preview!=null){
  for(let i=0;i<3;i++)for(let j=0;j<cap;j++){
   const filled=marks[i]>j,after=preview[i]>j;
   if(after===filled)continue;
   const a=sx+i*u,b=by-(j+1)*u,s=Math.max(2.8,u*.162);
   c.setLineDash([1.25,1.6]);c.strokeStyle=after?tone.grow:tone.lift;c.lineWidth=1.48;
   c.strokeRect(a+s,b+s,u-2*s,u-2*s);c.setLineDash([]);
  }
 }
 if(overall){
  const bx=x+w-13.2,cy=iconY;
  circ(c,bx,cy,5.18,tone.live);
  line(c,[bx-2.4,cy],[bx-.6,cy+1.8],tone.ink,1.26);
  line(c,[bx-.6,cy+1.8],[bx+2.5,cy-1.65],tone.ink,1.26);
 }
}
function grain(c,points,shade){
 const [a,b,d]=[points[0],points[1],points[3]];
 const at=(u,v)=>[a[0]+(b[0]-a[0])*u+(d[0]-a[0])*v,a[1]+(b[1]-a[1])*u+(d[1]-a[1])*v];
 line(c,at(.16,.27),at(.63,.27),shade,.56);
 line(c,at(.31,.74),at(.82,.74),shade,.54);
}
function ledgeMark(c,L,i,h,mode,pulse=0,cornerReject=false){
 const x=i%3,z=i/3|0;
 const p=corners(L,x+.196-pulse*.022,z+.176-pulse*.018,.608+pulse*.044,.648+pulse*.036,h);
 const mid=topCenter(L,i,h),s=capped(L.d*.060,2.65,4.75)+pulse*1.45;
 const arm=(p,q,k)=>[p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k];
 const ink=mode==='alternate'?C.recut:mode==='hover'?C.cream:C.nearby;
 if(mode==='invalid'){
  if(cornerReject){
   // Cut away the corners, leaving four straight stop rails inset in the target surface.
   const stop=corners(L,x+.132,z+.135,.736,.730,h);
   for(let j=0;j<4;j++){
    const a=arm(stop[j],stop[(j+1)%4],.17),b=arm(stop[j],stop[(j+1)%4],.83);
    line(c,a,b,C.ledge,3.55);line(c,a,b,C.bad,1.7);
   }
  }
  const slash=(u,v)=>{line(c,u,v,C.ledge,4.2);line(c,u,v,C.bad,2.1)};
  slash([mid[0]-s,mid[1]-s],[mid[0]+s,mid[1]+s]);
  slash([mid[0]+s,mid[1]-s],[mid[0]-s,mid[1]+s]);
  return;
 }
 for(let j=0;j<4;j++){
  const here=p[j],a=arm(here,p[(j+3)%4],.27),b=arm(here,p[(j+1)%4],.27);
  if(mode!=='hover'){line(c,a,here,C.ledge,3.45);line(c,here,b,C.ledge,3.45)}
  const weight=mode==='destination'?2.2:mode==='hover'?1.02:1.46+pulse*.80;
  line(c,a,here,ink,weight);line(c,here,b,ink,weight)
 }
 if(mode==='landing'||mode==='destination'){
  poly(c,[[mid[0],mid[1]-s],[mid[0]+s,mid[1]],[mid[0],mid[1]+s],[mid[0]-s,mid[1]]],
       mode==='destination'?C.cream:C.ledge,ink,1.15+pulse*.40)
 }
}
function stackMark(c,L,i,h){
 const [x,y]=world(L,i%3+.50,(i/3|0)+.705,h);
 const w=capped(L.d*.235,12,18),a=capped(L.d*.060,4.3,5.0),gap=2.7;
 const top=y-a-gap/2;
 // Two closed, offset tile outlines. No slash or crossed strokes on a legal stack.
 c.strokeStyle=C.stackInk;c.lineWidth=1.6;
 c.strokeRect(x-w/2+1.2,top,w,a);
 c.strokeRect(x-w/2-1.2,top+a+gap,w,a);
}
function staple(c,L,b,a,i,pulse){
 const x=a%3+.5,z=(a/3|0)+.5,dx=(i%3)-(a%3),dz=(i/3|0)-(a/3|0);
 if(Math.abs(dx)+Math.abs(dz)!==1)return;
 const on=(t,h)=>world(L,x+dx*t,z+dz*t,h);
 const stack=b[i]>0,seam=stack?.365:.31;
 const p=[on(seam,b[a]),on(.50,b[a]),on(.50,b[i]),on(1-seam,b[i])];
 const w=stack?1.02+pulse*.54:1.56+pulse*1.26;
 // A short inlaid join crosses the common edge even between two wooden tops.
 // The narrower occupied join leaves the empty rim and the stacking stamp distinct.
 for(let i=0;i<3;i++)line(c,p[i],p[i+1],C.ledge,w+(stack?1.75:2.4));
 for(let i=0;i<3;i++)line(c,p[i],p[i+1],C.inlay,w);
}
function cornerStop(c,L,b,[a,i]){
 const x=a%3,z=a/3|0,dx=i%3-x,dz=(i/3|0)-z;
 if(Math.abs(dx)!==1||Math.abs(dz)!==1)return;
 const [px,py]=world(L,x+(dx>0?1:0),z+(dz>0?1:0),(b[a]+b[i])*.5);
 const ux=L.d*dx+L.sx*dz,uy=L.vy*dz,r=Math.hypot(ux,uy);
 const len=capped(L.d*.078,3.25,6.4),vx=-uy/r*len,vy=ux/r*len;
 const p=[px-vx,py-vy],q=[px+vx,py+vy];
 // A blunt physical stop straddles the meeting corner, with no path to the other tile.
 line(c,p,q,C.ledge,4.6);line(c,p,q,C.bad,2.15);
}
function gripSeat(c,L,i,h){
 c.setLineDash([2.5,2.3]);
 poly(c,pegCorners(L,i,h),null,C.inlay,1.06);
 c.setLineDash([])
}
function dovetail(c,p){
 // A shallow walnut fascia with two exposed end-grain wedges. Only the extra bench uses it.
 const a=p[0],b=p[1],e=p[3],at=(u,v)=>[a[0]+(b[0]-a[0])*u+(e[0]-a[0])*v,a[1]+(b[1]-a[1])*u+(e[1]-a[1])*v];
 poly(c,p,C.woodBase,C.woodEnd,.94);
 line(c,at(.015,.12),at(.985,.12),'#9a7759',.9);
 line(c,at(.015,.88),at(.985,.88),C.woodEnd,.92);
 for(const p0 of [.16,.81]){
  poly(c,[at(p0-.040,.05),at(p0+.043,.05),at(p0+.021,.39),at(p0+.021,.68),at(p0+.047,.86),
   at(p0-.039,.86),at(p0-.015,.67),at(p0-.015,.38)],C.notch,C.woodEnd,.84);
  line(c,at(p0-.023,.77),at(p0+.026,.77),'#ebc795',.72)
 }
 for(const [a,b,v]of [[.037,.14,.60],[.24,.51,.45],[.39,.75,.73],[.86,.96,.63]])line(c,at(a,v),at(b,v),'#97745b',.61)
}
function fixedPeg(c,L,i,h,active){
 const x=i%3,z=i/3|0,seat=corners(L,x+.111,z+.102,.776,.795,h);
 const key=corners(L,x+.209,z+.181,.58,.63,h);
 poly(c,seat,C.anchor,C.woodEnd,1.11);
 poly(c,key,active?'#99775a':'#765947',active?C.cream:C.notch,active?2.03:1.24);
 const point=(x0,z0)=>world(L,x+x0,z+z0,h),s=point(.502,.46),k=capped(L.d*.061,2.65,4.72);
 // Two visible rivets and the recessed latch make the block read as part of the bench.
 for(const f of [.30,.70]){
  const p=point(f,.66);
  circ(c,...p,Math.max(1.55,k*.41),C.woodEnd,C.rail,.82);
  line(c,[p[0]-1.01,p[1]+.48],[p[0]+1.01,p[1]-.48],C.notch,.75)
 }
 const [a,b]=s;
 bezel(c,a-k*.92,b-k*.15,k*1.84,k*1.1,Math.max(.61,k*.22),C.woodEnd,active?C.cream:C.notch,1.0);
 c.beginPath();c.moveTo(a-k*.54,b-k*.12);c.lineTo(a-k*.54,b-k*.54);
 c.lineTo(a-k*.28,b-k*.85);c.lineTo(a+k*.28,b-k*.85);c.lineTo(a+k*.54,b-k*.54);c.lineTo(a+k*.54,b-k*.12);
 c.strokeStyle=active?C.cream:C.notch;c.lineWidth=1.10;c.stroke();
}
function bench(c,L,b,options){
 const q=corners(L,-.135,-.125,3.27,3.28),th=D=>D.map(v=>sum(v,[0,13]));
 const p=th(q);
 if(options.locked!=null)dovetail(c,[q[3],q[2],p[2],p[3]]);
 else poly(c,[q[3],q[2],p[2],p[3]],C.brown,'#3e352f',.85);
 poly(c,[q[0],q[3],p[3],p[0]],C.underside,C.brown,.9);
 poly(c,q,C.wood,C.rail,1.75);
 if(options.locked==null)line(c,sum(q[3],[0,3.7]),sum(q[2],[0,3.7]),'#a98063',1);
 for(const x of [0,1,2])for(const z of [-.07,3.06])line(c,world(L,x+.5,z),world(L,x+.5,z+.089),C.mint,1.75);
 for(const z of [0,1,2])for(const x of [-.081,3]){
  const p=world(L,x,z+.52);
  line(c,[p[0]-1.7,p[1]-1.8],[p[0]+2.25,p[1]+1.8],C.gold,1.2)
 }
 for(const [x,z]of [[-.052,-.045],[3.046,-.045],[-.052,3.058],[3.046,3.058]]){
  const p=world(L,x,z);circ(c,...p,2.8,C.underside,C.rail,.8)
 }
 each(b,(i,x,z,h)=>{
  const q=corners(L,x+.064,z+.055,.872,.887);
  const focus=i===options.focus;
  poly(c,q,'#63706a','#949083',1);
  if(h===0&&!options.legal?.includes(i)){
   const r=world(L,x+.50,z+.50);circ(c,...r,1.58,'#abb5a1')
  }
  if(focus&&options.keyboard)poly(c,q,null,C.gold,1.6)
 });
}
function tile(c,p,q,idx,level,mode='solid'){
 const jade=(idx+level*3)%6===2;
 const highlight=mode==='selected';
 const [left,front]=sideFaces(p,q);
 const up=jade?'#b3c1a0':C.stone,low=jade?'#71937e':C.side,side=jade?'#98b292':C.face;
 poly(c,left,highlight?'#91c9ae':low,C.brown,.77);
 poly(c,front,highlight?'#b5d8bb':side,C.brown,.82);
 poly(c,q,highlight?'#f7e6ba':up,highlight?C.cream:C.brown,highlight?1.71:.83);
 grain(c,q,highlight?'#b5a882':jade?'#9aae8b':'#c1b187');
 line(c,q[0],q[1],highlight?'#fff3c9':jade?'#d7dbb8':'#f2dfba',.84);
 line(c,front[0],front[1],jade?'#6b8472':'#8e775d',.71)
}
function tokens(c,L,left,max){
 const x=L.plateCenter,y=L.plateFront+13,k=max*16;
 const start=x-k/2+8;
 bezel(c,start-11,y-8,k+6,16,3,'#273d3a',C.edge,1);
 for(let i=0;i<max;i++){
  const u=start+i*16;
  poly(c,[[u,y-4.3],[u+3.5,y],[u,y+4.3],[u-3.5,y]],i<left?C.gold:'#52615a');
 }
}
export function render(c,L,board,opt={}){
 const {W,H}=L,b=board.b,fl=opt.flight,hand=opt.held,now=opt.now||0;
 const pr=board.projected,mt=board.windows,ghost=opt.preview;
 backdrop(c,L);
 showPane(c,L,0,board.rule.x,pr.x,ghost?.x,mt.x);
 showPane(c,L,1,board.rule.z,pr.z,ghost?.z,mt.z);
 const locked=board.rule.lock;
 bench(c,L,b,{...opt,locked});
 each(b,(i,x,z,h)=>{
  const skip=fl&&fl.b===i&&now-fl.at<fl.ms;
  for(let k=0;k<h;k++){
   if((skip||hand?.from===i)&&k===h-1)break;
   const sel=i===opt.sel&&k===h-1;
   tile(c,pegCorners(L,i,k),pegCorners(L,i,k+1),i,k,sel?'selected':'solid');
   if(locked===i&&k===h-1)fixedPeg(c,L,i,h,opt.anchorHot);
  }
  // Inset marks live on the existing surface, then obey the same occlusion as that tile.
  const mark=locked===i?null:opt.invalid===i?'invalid':opt.dest===i?'destination':opt.legal?.includes(i)?'landing':
   opt.alternate?.includes(i)?'alternate':opt.hover===i?'hover':null;
  if(mark&&!skip&&hand?.from!==i){
   // Keep stacking legal and visible, but reserve bright sockets for empty landings.
   if(h>0&&(mark==='landing'||mark==='destination'))stackMark(c,L,i,h);
   else ledgeMark(c,L,i,h,mark,mark==='landing'?opt.pulse:0,mark==='invalid'&&opt.corner?.[1]===i);
  }
 });
 if(hand)gripSeat(c,L,hand.from,b[hand.from]);
 if(opt.sel!=null&&opt.legal?.length)for(const i of opt.legal)staple(c,L,b,opt.sel,i,opt.pulse||0);
 if(opt.corner&&opt.invalid!==opt.corner[1])cornerStop(c,L,b,opt.corner);
 if(fl&&now-fl.at<fl.ms){
  const t=capped((now-fl.at)/fl.ms,0,1),v=phase(t),h=Math.sin(t*Math.PI)*Math.min(26,L.lift*1.81);
  const a=pegCorners(L,fl.a,fl.fromHeight).map(p=>sum(p,[fl.dx||0,fl.dy||0])),b=pegCorners(L,fl.b,fl.toHeight+1);
  const q=a.map((p,i)=>[p[0]+(b[i][0]-p[0])*v,p[1]+(b[i][1]-p[1])*v-h]);
  tile(c,q.map(p=>sum(p,[0,L.lift])),q,fl.b,fl.toHeight,'selected')
 }
 if(hand){
  const q=pegCorners(L,hand.from,b[hand.from]).map(p=>sum(p,[hand.dx,hand.dy]));
  tile(c,q.map(p=>sum(p,[0,L.lift])),q,hand.from,b[hand.from]-1,'selected')
 }
 tokens(c,L,board.left,board.rule.budget)
}

