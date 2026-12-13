// 两窗借影 | Standalone rules. Each move transfers one top block to an adjacent pedestal.
const frozen=s=>Object.freeze([...s]);
export const LEVELS=Object.freeze([
 {name:'初照',cap:2,budget:2,start:[0,0,0,0,1,1,0,1,1],x:[0,2,1],z:[0,2,1]},
 {name:'偏光',cap:2,budget:3,start:[0,0,1,1,2,0,0,1,0],x:[1,1,0],z:[1,1,1]},
 {name:'留白',cap:3,budget:5,start:[0,0,2,1,1,2,0,1,0],x:[1,1,3],z:[2,0,3]}
].map(s=>Object.freeze({...s,start:frozen(s.start),x:frozen(s.x),z:frozen(s.z)})));
export const BONUS_INDEX=LEVELS.length;
export const BONUS_LEVEL=Object.freeze({
 name:'封中垫',cap:2,budget:5,lock:4,
 start:frozen([1,0,1,1,1,1,0,1,0]),x:frozen([0,1,2]),z:frozen([1,2,1])
});
const cell=x=>Number.isInteger(x)&&x>=0&&x<9;
export const xy=i=>[i%3,(i/3)|0];
export const neighbors=(a,b)=>cell(a)&&cell(b)&&Math.abs(a%3-b%3)+Math.abs((a/3|0)-(b/3|0))===1;
export function silhouette(b){
 return {x:[Math.max(b[0],b[3],b[6]),Math.max(b[1],b[4],b[7]),Math.max(b[2],b[5],b[8])],
         z:[Math.max(b[0],b[1],b[2]),Math.max(b[3],b[4],b[5]),Math.max(b[6],b[7],b[8])]};
}
const same=(a,b)=>a.every((x,i)=>x===b[i]);
export const match=(b,rule)=>{const p=silhouette(b);return {x:same(p.x,rule.x),z:same(p.z,rule.z)}};
export function legal(b,a,k,max,lock=null){return a!==lock&&k!==lock&&neighbors(a,k)&&b[a]>0&&b[k]<max}
export function shifted(b,a,k,max,lock=null){
 if(!legal(b,a,k,max,lock))return null;
 const t=b.slice();t[a]--;t[k]++;return t;
}
export function nexts(b,max,lock=null){
 const out=[];
 for(let i=0;i<9;i++)if(b[i]>0)for(let j=0;j<9;j++)if(legal(b,i,j,max,lock))out.push([i,j,shifted(b,i,j,max,lock)]);
 return out;
}
export class Board{
 constructor(i=0){this.reset(i)}
 reset(i=this.index){
  this.index=i===BONUS_INDEX?BONUS_INDEX:Number.isInteger(i)?Math.max(0,Math.min(i,LEVELS.length-1)):0;
  this.rule=this.index===BONUS_INDEX?BONUS_LEVEL:LEVELS[this.index];this.b=this.rule.start.slice();this.moves=0;this.phase='play';this.last=null;
 }
 get left(){return this.rule.budget-this.moves}
 get projected(){return silhouette(this.b)}
 get windows(){return match(this.b,this.rule)}
 fixed(i){return i!=null&&i===this.rule.lock}
 preview(a,b){return this.phase==='play'?shifted(this.b,a,b,this.rule.cap,this.rule.lock):null}
 transfer(a,b){
  const w=this.preview(a,b);if(!w)return null;
  const before=this.windows,fromHeight=this.b[a],toHeight=this.b[b];
  this.b=w;this.moves++;
  const p=this.windows;
  if(p.x&&p.z)this.phase='won';
  else if(!this.left)this.phase='lost';
  this.last=Object.freeze({a,b,fromHeight,toHeight,before,after:p,phase:this.phase});
  return this.last;
 }
 advance(){if(this.phase==='won'&&this.index!==BONUS_INDEX)this.reset((this.index+1)%LEVELS.length);else this.reset(this.index)}
}

