const MAX_BYTES=1024*1024, LIMIT=12;
export function rasterMime(bytes){
  const str=(i,n)=>String.fromCharCode(...bytes.slice(i,i+n));
  if(bytes.length>=8&&str(0,8)==='\x89PNG\r\n\x1a\n')return 'image/png';
  if(bytes.length>=13&&['GIF87a','GIF89a'].includes(str(0,6)))return 'image/gif';
  if(bytes.length>=16&&str(0,4)==='RIFF'&&str(8,4)==='WEBP')return 'image/webp';
  return null;
}
function toDataURL(blob){
  return new Promise((ok,fail)=>{
    const reader=new FileReader();
    reader.onload=()=>ok(reader.result);
    reader.onerror=()=>fail(reader.error);
    reader.readAsDataURL(blob);
  });
}
async function fromFile(file){
  if(file.size>MAX_BYTES)throw Error('每张图不要超过 1 MB。');
  const bytes=new Uint8Array(await file.arrayBuffer()), type=rasterMime(bytes);
  if(!type)throw Error('请选择 GIF、WebP 或 PNG/APNG 图片。');
  const blob=new Blob([bytes],{type}), url=URL.createObjectURL(blob);
  try{
    const im=new Image();
    im.src=url;await im.decode();
    if(!im.naturalWidth||im.naturalWidth>1024||im.naturalHeight>1024)throw Error('图片宽高请各不超过 1024 像素。');
    const c=document.createElement('canvas'), scale=Math.min(1,128/Math.max(im.naturalWidth,im.naturalHeight));
    c.width=Math.max(1,Math.round(im.naturalWidth*scale));c.height=Math.max(1,Math.round(im.naturalHeight*scale));
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);
    return {src:await toDataURL(blob),still:c.toDataURL('image/png')};
  } finally{URL.revokeObjectURL(url);}
}
/**
 * Adds an opt-in local gallery at the caller's chosen location.
 * No chat messages or image bytes are sent to a server.
 */
export function addCrabActionPicker(pet,mount,{storageKey='crab-runway-custom-actions-v1'}={}){
  if(!pet?.registerAction||!(mount instanceof HTMLElement))throw new TypeError('需要螃蟹组件和设置栏容器');
  const panel=document.createElement('details');
  panel.innerHTML=`<summary>专属动图</summary>
    <div>
      <label>动作名字 <input type="text" maxlength="20" placeholder="不填就用文件名"></label>
      <label>添加动图 <input type="file" accept="image/gif,image/webp,image/png,image/apng"></label>
      <label><input type="checkbox"> 让它走起来</label>
      <label>我的动作 <select></select></label>
      <button type="button">移除选中动作</button>
      <p role="status" aria-live="polite"></p>
    </div>`;
  const name=panel.querySelector('input[type=text]'), picker=panel.querySelector('input[type=file]'), walk=panel.querySelector('input[type=checkbox]');
  const list=panel.querySelector('select'), remove=panel.querySelector('button'), hint=panel.querySelector('p');
  const entries=new Map();
  let selected=null;
  const tell=s=>{hint.textContent=s;};
  function redraw(){
    list.replaceChildren(new Option('选择动作',''));
    for(const {id,label} of entries.values())list.add(new Option(label,id));
    list.value=selected??'';remove.disabled=!selected;
    if(selected)walk.checked=!!entries.get(selected)?.speed;
  }
  function persist(){
    localStorage.setItem(storageKey,JSON.stringify({entries:[...entries.values()],selected}));
  }
  function select(id){
    selected=entries.has(id)?id:null;
    if(selected){pet.setState({action:selected,status:''});tell('动作编号：'+selected);}
    redraw();
    try{persist();}catch{tell('已显示，这个浏览器未能保存选择。');}
  }
  try{
    const old=JSON.parse(localStorage.getItem(storageKey)??'null');
    if(Array.isArray(old?.entries)){
      for(const e of old.entries.slice(0,LIMIT)){
        if(e&&typeof e.label==='string'&&pet.registerAction(e.id,e))entries.set(e.id,e);
      }
      if(entries.has(old.selected))select(old.selected);
    }
  }catch{}
  picker.addEventListener('change',async()=>{
    const file=picker.files?.[0];
    if(!file)return;
    picker.disabled=true;
    try{
      if(entries.size>=LIMIT)throw Error('最多保存 12 个自制动作，先移除一个。');
      const asset=await fromFile(file);
      if(!panel.isConnected)return;
      const base=file.name.replace(/\.[^.]+$/u,'');
      const label=(name.value.trim()||base||'自制动作').slice(0,40);
      const stem=base.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,28)||'action';
      let n=1,id='custom-'+stem;
      while(pet.actions.includes(id))id='custom-'+stem+'-'+(++n);
      const entry={id,label,...asset,speed:walk.checked?40:0};
      if(!pet.registerAction(id,entry))throw Error('这张图片无法加入。');
      entries.set(id,entry);
      select(id);name.value='';
    }catch(e){tell(e instanceof Error?e.message:'图片无法打开。');}
    finally{picker.disabled=false;picker.value='';}
  });
  name.addEventListener('keydown',e=>{if(e.key==='Enter')e.preventDefault();});
  list.addEventListener('change',()=>select(list.value));
  walk.addEventListener('change',()=>{
    const e=entries.get(selected);
    if(!e)return;
    e.speed=walk.checked?40:0;pet.registerAction(e.id,e);select(e.id);
  });
  remove.addEventListener('click',()=>{
    if(!selected)return;
    pet.removeAction(selected);entries.delete(selected);selected=null;redraw();
    try{persist();tell('已移除。');}catch{tell('当前已移除，浏览器未能保存变更。');}
  });
  redraw();
  mount.append(panel);
  return {element:panel, destroy(){panel.remove();}};
}
