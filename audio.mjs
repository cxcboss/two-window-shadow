// Procedural notes only; UI, progress and outcome never consume audio state.
export class CabinetSound{
 constructor(muted=false){this.muted=muted;this.audio=null}
 set(value){this.muted=value;if(this.master)this.master.gain.setValueAtTime(value?0:.33,this.audio.currentTime)}
 arm(){
  if(this.muted)return;
  try{
   if(!this.audio){
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Audio)return;
    this.audio=new Audio();
    this.master=this.audio.createGain();
    this.master.gain.setValueAtTime(.33,this.audio.currentTime);
    this.master.connect(this.audio.destination);
   }
   if(this.audio.state==='suspended')this.audio.resume()?.catch(()=>{});
  }catch{this.audio=null;this.master=null}
 }
 tone(freq,after,secs,gain,type='triangle',end=freq){
  const a=this.audio;if(!a||this.muted)return;
  const t=a.currentTime+.005+after,v=a.createOscillator(),g=a.createGain();
  v.type=type;
  v.frequency.setValueAtTime(freq,t);v.frequency.exponentialRampToValueAtTime(end,t+secs);
  g.gain.setValueAtTime(.0001,t);
  g.gain.linearRampToValueAtTime(gain,t+Math.min(.012,secs*.3));
  g.gain.exponentialRampToValueAtTime(.0001,t+secs);
  v.connect(g);g.connect(this.master);
  v.start(t);v.stop(t+secs+.008);
  v.onended=()=>{v.disconnect();g.disconnect()};
 }
 play(kind,pair={}){
  if(this.muted)return;
  this.arm();if(!this.audio||!this.master)return;
  if(kind==='bump'){this.tone(157,0,.061,.081,'triangle',108);return}
  if(kind==='lift'){this.tone(310,0,.085,.058,'sine',235);return}
  if(kind==='drop'||kind==='won'||kind==='lost'){
   this.tone(195,0,.109,.22,'triangle',94);
   this.tone(912,.005,.031,.022,'sine',721);
  }
  if(kind==='won'){[392,587.33,659.26].forEach((f,i)=>this.tone(f,.073+i*.052,.25,.115,'sine'));return}
  if(kind==='lost'){this.tone(238,.075,.19,.092,'sine',127);return}
  if(pair.x)this.tone(523.25,.067,.184,.09,'sine',523.25);
  if(pair.z)this.tone(659.25,pair.x?.131:.068,.21,.086,'sine',659.25);
 }
}

