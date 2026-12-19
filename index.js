// [速度, 宽, 高]：高按每张图自己的比例算，统一写成 60 会让高的图沉进输入框
const SVG = {"love":[0,60,60],"miss":[0,68,76],"hug":[60,70,60],"shy":[0,60,60],"excited":[100,60,60],"laugh":[0,65,60],"proud":[24,60,60],"comfort":[0,73,60],"wronged":[0,60,60],"gloomy":[14,60,68],"jealous":[0,60,60],"sulk":[0,60,60],"guilty":[30,60,60],"puzzled":[0,60,68],"startled":[0,65,68],"wave":[0,60,60],"type":[0,60,60],"read":[0,60,60],"tea":[0,60,60],"hop":[55,60,65],"cartwheel":[70,65,60],"scooter":[75,76,60],"cart":[45,89,60],"umbrella":[32,65,65],"snowball":[30,89,60],"balloon":[26,60,73],"paperplane":[80,91,60],"butterfly":[85,89,60],"chick":[34,76,60],"angry-run":[130,60,60]};
// 头顶有东西的动作，短句要抬到它上面
const TALL = new Set(["love","miss","hug","excited","laugh","gloomy","sulk","jealous","puzzled","startled","hop","cartwheel","scooter","umbrella","balloon","butterfly","paperplane"]);
// 整条跑道的风景：铺满宽度，自己不平移。数字是宽÷高
const SCENE = {rain:6,beach:6};
const WIDE = 3;
export const ACTIONS = Object.freeze([
  'walk', 'run', 'watch', 'sleep', 'dance', 'sweep', 'carry', 'dad-kid',
  'chase', 'skate', 'angry-run', 'juggle', 'cry',
  ...["love","miss","hug","shy","excited","laugh","proud","comfort","wronged","gloomy","jealous","sulk","guilty","puzzled","startled","wave","type","read","tea","hop","cartwheel","scooter","cart","umbrella","snowball","balloon","paperplane","butterfly","chick"],
  'rain', 'beach',
]);
const accepted = new Set(ACTIONS);
const graphemes = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, {granularity:'grapheme'}) : null;
export function normalizeCrabState(value = {}, custom=[]) {
  const {action, status = ''} = value ?? {};
  if (!accepted.has(action) && !custom.includes(action)) return null;
  const s = typeof status === 'string' ? status.replace(/\s+/gu, ' ').trim() : '';
  const parts = graphemes ? Array.from(graphemes.segment(s), x => x.segment) : Array.from(s);
  return {action, status: parts.length > 10 ? parts.slice(0, 9).join('') + '…' : s};
}
const pace = { 'angry-run':3500, chase:5200, skate:5200, cry:5200, 'dad-kid':8000, walk:8000, run:8000 };
const ground = { chase:81, skate:86, 'angry-run':87, juggle:84, cry:83 };
const aliases = Object.freeze({
  walking:'walk', running:'run', watching:'watch', typing:'type', 'idle-reading':'watch',
  sleeping:'sleep', sweeping:'sweep', groove:'dance', happy:'dance',
  'headphones-groove':'dance', carrying:'carry', building:'carry'
});
export function resolveAction({action,typing=false,cue,cueAt}={}, now=Date.now()) {
  if (accepted.has(action)) return action;
  if (typing) return 'watch';
  const elapsed = now - cueAt;
  if (typeof cueAt==='number' && elapsed>=-5000 && elapsed<16000) {
    const normalized = Object.hasOwn(aliases,cue) ? aliases[cue] : cue;
    if (accepted.has(normalized)) return normalized;
  }
  return 'dad-kid';
}
const Host = globalThis.HTMLElement ?? class {};
export class CrabRunway extends Host {
  #custom=new Map();
  #status=''; #typing=false; #action=null; #cue=null; #cueAt=null; #runtime=null;
  #sprite; #shot; #anim; #label; #tap;
  #motion; #lap; #lastPace; #pose; #cueTimer; #hopTimer; #reduced;
  #mediaListener=()=>this.#render();
  constructor(){
    super();
    const root=this.attachShadow({mode:'open'});
    root.innerHTML=`<style>
:host{position:absolute;display:block;right:var(--crab-inset,10px);bottom:calc(100% - 1px);width:min(var(--crab-width,490px),calc(100% - var(--crab-inset,10px)));height:68px;z-index:var(--crab-z,2);pointer-events:none}
.track{position:absolute;inset:0;container-type:inline-size}
.group{position:absolute;inset:0 auto 0 0;width:min(132px,100%);transform:translateX(calc(100cqw - 100%));pointer-events:none}
.sprite{position:absolute;right:1px;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:stretch;isolation:isolate}
img{grid-area:1/1;width:100%;height:100%;object-fit:contain;image-rendering:pixelated}
.sprite.own img{object-position:center bottom}
.group.scene{width:100%;transform:none}
.scene .sprite{right:0;width:100%!important;height:auto!important}
.scene .label{left:0;right:0;max-width:none;text-align:center}
.sprite.hop{transform:translateY(-17%);transition:transform .18s ease-out}
.label{position:absolute;right:4px;bottom:39px;max-width:124px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right;font:400 10.5px/1.22 system-ui,sans-serif;color:var(--crab-status-color,#553f62);text-shadow:0 0 4px #ffffffef,0 1px 1px #fffc}
.tap{position:absolute;right:8px;bottom:0;border:none;background:transparent;width:62px;height:32px;pointer-events:auto;cursor:pointer;padding:0}
[hidden]{display:none!important}
</style><div class="track"><div class="group"><div class="sprite"><img class="still" draggable="false" alt=""><img class="animated" draggable="false" alt="" hidden></div><span class="label" role="status"></span><button class="tap" type="button" aria-label="让小螃蟹跳一下" hidden></button></div></div>`;
    this.#lap=root.querySelector('.group');this.#sprite=root.querySelector('.sprite');
    this.#shot=root.querySelector('.still');this.#anim=root.querySelector('.animated');
    this.#label=root.querySelector('.label');this.#tap=root.querySelector('.tap');
    for(const img of [this.#shot,this.#anim])img.addEventListener('load',()=>{
      const asset=this.#custom.get(this.#pose);
      if(!asset||asset.ratio||!img.naturalHeight||![asset.src,asset.still].includes(img.getAttribute('src')))return;
      asset.ratio=img.naturalWidth/img.naturalHeight;
      if(asset.ratio>=WIDE)this.#render();
    });
    this.#anim.addEventListener('load',()=>{if(!this.#reduced?.matches){this.#anim.hidden=false;this.#shot.style.visibility='hidden';}});
    this.#anim.addEventListener('error',()=>{
      this.#anim.hidden=true;this.#shot.style.visibility='visible';
      const asset=this.#custom.get(this.#pose);
      if(asset && !asset.still && this.#action===this.#pose) {
        this.#action='dad-kid';this.#render();
      }
    });
    this.#tap.addEventListener('click',()=>{
      this.#sprite.classList.add('hop');clearTimeout(this.#hopTimer);
      this.#hopTimer=setTimeout(()=>this.#sprite.classList.remove('hop'),180);
    });
  }
  connectedCallback(){
    this.#reduced=matchMedia('(prefers-reduced-motion: reduce)');
    this.#reduced.addEventListener('change',this.#mediaListener);
    this.#render();
  }
  disconnectedCallback(){
    this.#reduced?.removeEventListener('change',this.#mediaListener);
    this.#motion?.cancel();this.#motion=undefined;this.#lastPace=undefined;
    clearTimeout(this.#cueTimer);clearTimeout(this.#hopTimer);
  }
  get state(){return {action:this.#pose??'dad-kid',status:this.#label.textContent};}
  setState(value){
    const state=normalizeCrabState(value,[...this.#custom.keys()]);
    if(!state)return false;
    this.#action=state.action;this.#status=state.status;
    this.#render();return true;
  }
  registerAction(id, {src,still,label,speed}={}) {
    if(typeof id!=='string'||!/^[a-z][a-z0-9-]{0,39}$/.test(id)||accepted.has(id))return false;
    const imageURL=value=>{
      if(typeof value!=='string')return null;
      if(/^data:image\/(gif|webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)&&value.length<1500000)return value;
      try {
        const u=new URL(value,document.baseURI);
        return (u.origin===location.origin && ['http:','https:'].includes(u.protocol) && !u.username && !u.password) ? u.href : null;
      } catch {return null;}
    };
    const safeSrc=imageURL(src),safeStill=still?imageURL(still):null;
    if(!safeSrc||(still&&!safeStill))return false;
    const previous=this.#custom.get(id);
    // The server may reaffirm the same asset every turn. Reuse its measured
    // shape rather than waiting for a load event that will not fire again.
    const ratio=previous?.src===safeSrc&&previous?.still===safeStill?previous.ratio:undefined;
    this.#custom.set(id,{src:safeSrc,still:safeStill,ratio,label:typeof label==='string'?label.trim().slice(0,60):id,
      speed:Number.isFinite(speed)&&speed>0?Math.max(1,Math.min(speed,400)):0});
    if(this.isConnected&&id===this.#action)this.#render();
    this.dispatchEvent(new Event('crab-actions-change'));
    return true;
  }
  removeAction(id){
    if(!this.#custom.delete(id))return false;
    if(this.#action===id){this.#action=null;this.#status='';this.#render();}
    this.dispatchEvent(new Event('crab-actions-change'));
    return true;
  }
  get customActionPreviews(){return Array.from(this.#custom,([id,a])=>({id,...a}));}
  get customActions(){return Array.from(this.#custom,([id,a])=>({id,label:a.label}));}
  get actions(){return [...ACTIONS,...this.#custom.keys()];}
  update({action,typing,status,runtime,cue,cueAt}={}){
    if(action===null||accepted.has(action)||this.#custom.has(action))this.#action=action;
    if(typeof typing==='boolean')this.#typing=typing;
    if(typeof status==='string')this.#status=status;
    if(runtime===null||typeof runtime==='string')this.#runtime=runtime;
    if(cue===null||typeof cue==='string')this.#cue=cue;
    if(cueAt===null||Number.isFinite(cueAt))this.#cueAt=cueAt;
    this.#render();
  }
  #render(){
    const now=Date.now(), still=this.#reduced?.matches??false;
    const pose=this.#custom.has(this.#action)?this.#action:resolveAction({action:this.#action,typing:this.#typing,cue:this.#cue,cueAt:this.#cueAt},now);
    clearTimeout(this.#cueTimer);
    if(this.isConnected&&Number.isFinite(this.#cueAt)){
      const age=now-this.#cueAt;
      const next=age<-5000?-5000-age:16000-age;
      if(next>0&&next<=21000)this.#cueTimer=setTimeout(()=>this.#render(),next+4);
    }
    const status=normalizeCrabState({action:pose,status:this.#runtime??this.#status},[...this.#custom.keys()]).status;
    if(this.#label.textContent!==status)this.#label.textContent=status;
    this.#label.hidden=!status;
    const custom=this.#custom.get(pose);
    if(custom&&!custom.ratio){
      const loaded=[this.#anim,this.#shot].find(img=>img.complete&&img.naturalHeight&&[custom.src,custom.still].includes(img.getAttribute('src')));
      if(loaded)custom.ratio=loaded.naturalWidth/loaded.naturalHeight;
    }
    const ratio=custom?custom.ratio:SCENE[pose], scene=ratio>=WIDE;
    this.#lap.classList.toggle('scene',scene);
    this.#sprite.style.aspectRatio=scene?String(ratio):'';
    const duo=pose==='dad-kid', row=ground[pose], svg=Object.hasOwn(SVG,pose)||Object.hasOwn(SCENE,pose);
    this.#sprite.classList.toggle('own',!!custom);
    this.#sprite.style.width=(custom||scene?84:svg ? SVG[pose][1] : row?102:duo?80:60)+'px';
    const high=scene?60:svg?SVG[pose][2]:duo?56:60;
    this.#sprite.style.height=high+'px';
    this.#label.style.bottom=scene?`calc(100cqw / ${ratio} + 2px)`:(custom?high+2:TALL.has(pose)?high-4:pose==='juggle'?56:39)+'px';
    this.#sprite.style.bottom=(custom||scene?0:row?1-(92-row)*60/92:-3)+'px';
    this.#tap.hidden=!duo||still;
    const png=custom ? custom.still : new URL(svg?`./assets/${pose}-still.svg`:`./assets/${pose}.png`,import.meta.url).href, webp=custom ? custom.src : new URL(svg?`./assets/${pose}.svg`:`./assets/${pose}.webp`,import.meta.url).href;
    if(png&&this.#shot.getAttribute('src')!==png){this.#shot.style.visibility='visible';this.#shot.src=png;}
    this.#shot.hidden=!png;
    if(!png)this.#shot.removeAttribute('src');
    if(still){this.#shot.style.visibility='visible';this.#anim.hidden=true;this.#anim.removeAttribute('src');}
    else if(this.#anim.getAttribute('src')!==webp){this.#anim.hidden=true;this.#anim.src=webp;}
    this.#pose=pose;
    const speed=still||scene?null:custom?(custom.speed?Math.round(270000/custom.speed):null):pace[pose]??(svg&&SVG[pose]?.[0]>0 ? Math.round(270000/SVG[pose][0]) : null);
    if(speed!==this.#lastPace && this.isConnected){
      this.#lastPace=speed;this.#motion?.cancel();
      this.#motion=speed?this.#lap.animate([
        {transform:'translateX(0)',offset:0},
        {transform:'translateX(calc(100cqw - 100%))',offset:speed/(speed+1400)},
        {transform:'translateX(calc(100cqw - 100%))',offset:1}
      ],{duration:speed+1400,iterations:Infinity,easing:'linear'}):undefined;
    }
  }
}
if(globalThis.customElements&&!customElements.get('crab-runway'))customElements.define('crab-runway',CrabRunway);
export function mountCrabRunway(composer){
  if(!(composer instanceof HTMLElement))throw new TypeError('传入原有输入框外层容器');
  let el=Array.from(composer.children).find(child=>child instanceof CrabRunway);
  if(el)return el;
  if(getComputedStyle(composer).position==='static')composer.style.position='relative';
  el=document.createElement('crab-runway');composer.append(el);return el;
}

export { addCrabActionPicker } from "./custom-action-picker.js";

export { mountCrabGallery } from './gallery.js';

export { applyCrabToolEvent } from './turn-browser.js';
