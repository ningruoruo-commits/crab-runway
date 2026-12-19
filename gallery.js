import builtins from './gallery-labels.js';

export function mountCrabGallery(mount, {pet,heading='动图库',open=false,loadActions,intervalMs=8000}={}) {
  if(!(mount instanceof HTMLElement))throw new TypeError('需要一个放置图库的元素');
  const host=document.createElement('div');
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML=`<style>
:host{display:block;--border:color-mix(in srgb,currentColor 15%,transparent)}
summary{cursor:pointer;user-select:none;font-size:14px;font-weight:600}
h3{font-size:13px;margin:14px 0 7px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px}
figure{margin:0;min-width:0;text-align:center;border:1px solid var(--border);border-radius:12px;padding:6px 4px}
figure.wide{grid-column:1/-1}
.wide .sprite{height:auto}
.wide img{max-height:none;width:min(100%,490px)}
.sprite{display:grid;place-items:center;height:58px}
img{max-width:100%;max-height:55px;object-fit:contain;image-rendering:pixelated}
figcaption{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}
code{font-size:10px;opacity:.7}
p{margin:5px 0;font-size:12px}
</style><details><summary></summary><div class="sections"></div><p role="status" hidden></p></details>`;
  const panel=shadow.querySelector('details'), title=panel.querySelector('summary');
  const sections=panel.querySelector('.sections'), status=panel.querySelector('p');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const builtin=Object.entries(builtins).map(([id,[label,ext]])=>({
    id,label,src:new URL('./assets/'+id+ext,import.meta.url).href,
    still:new URL('./assets/'+id+(ext==='.svg'?'-still.svg':'.png'),import.meta.url).href
  }));
  let shared=[], last='',timer=null,pending=null,closed=false,failed=false;
  const cleaning=new AbortController();
  function siteImage(value){
    if(typeof value!=='string')return null;
    try{
      const u=new URL(value,document.baseURI);
      return u.origin===location.origin&&['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;
    }catch{return null;}
  }
  function validate(value){
    if(!Array.isArray(value))throw Error('invalid action feed');
    const actions=new Map();
    for(const v of value.slice(0,160)){
      if(typeof v?.id!=='string'||v.id.length>100||!v.id.trim())continue;
      const src=siteImage(v.src);
      if(!src)continue;
      actions.set(v.id,{id:v.id,label:typeof v.label==='string'?v.label.slice(0,80):v.id,src,still:siteImage(v.still)});
    }
    return [...actions.values()];
  }
  const element=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
  function draw(){
    const local=pet?.customActionPreviews??[];
    const groups=[['内置动作',builtin],['我的动作',local],['共享动作',shared]].filter(([,items])=>items.length);
    title.textContent=heading+' · '+groups.reduce((n,[,items])=>n+items.length,0);
    status.hidden=!failed;
    if(failed)status.textContent='共享图库暂时没连上，保留上次加载的动作。';
    if(!panel.open){sections.replaceChildren();last='';return;}
    const sig=JSON.stringify([groups,reduced.matches]);
    if(sig===last)return;
    last=sig;
    const fragment=document.createDocumentFragment();
    for(const [label,items] of groups){
      const grid=element('div');grid.className='grid';
      for(const a of items){
        const figure=element('figure'),box=element('div');box.className='sprite';
        figure.dataset.action=a.id;
        const src=reduced.matches?a.still:a.src;
        if(src){const im=element('img');im.alt=a.label;im.loading='lazy';im.decoding='async';im.addEventListener('load',()=>figure.classList.toggle('wide',im.naturalWidth>=im.naturalHeight*3));im.src=src;box.append(im);}
        const caption=element('figcaption',a.label);
        caption.title=a.label;
        figure.append(box,caption,element('code',a.id));
        grid.append(figure);
      }
      fragment.append(element('h3',label),grid);
    }
    sections.replaceChildren(fragment);
  }
  async function refresh(){
    if(closed||!panel.open||!loadActions||pending)return;
    const ctrl=new AbortController();pending=ctrl;
    try{
      const result=await loadActions({signal:ctrl.signal});
      if(closed||!panel.open||ctrl.signal.aborted)return;
      shared=validate(result);failed=false;draw();
    }catch{
      if(!closed&&panel.open&&!ctrl.signal.aborted){failed=true;draw();}
    }finally{if(pending===ctrl)pending=null;}
  }
  function stop(){
    clearInterval(timer);timer=null;
    pending?.abort();pending=null;
  }
  function toggle(){
    draw();stop();
    if(panel.open&&typeof loadActions==='function'){
      void refresh();
      const delay=Number.isFinite(intervalMs)?Math.max(1000,intervalMs):8000;
      timer=setInterval(()=>{if(!host.isConnected)stop();else void refresh();},delay);
    }
  }
  panel.addEventListener('toggle',toggle,{signal:cleaning.signal});
  pet?.addEventListener('crab-actions-change',draw,{signal:cleaning.signal});
  reduced.addEventListener('change',draw,{signal:cleaning.signal});
  panel.open=open;
  mount.append(host);
  draw();
  return {element:host,refresh,destroy(){closed=true;stop();cleaning.abort();host.remove();}};
}
