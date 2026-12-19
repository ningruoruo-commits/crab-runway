const managed=new WeakMap();

/// Apply a server-prepared event to the actual composer, not a gallery preview.
export function applyCrabToolEvent(pet, event) {
  if (!event || typeof event.state?.action!=='string') return false;
  const {state,asset}=event;
  const previous=managed.get(pet);
  const fallback=()=>pet.setState({action:'dad-kid',status:state.status});
  const sameOrigin=src=>{
    try {
      if(typeof src!=='string'||!src)return false;
      const u=new URL(src,document.baseURI);
      return u.origin===location.origin&&['https:','http:'].includes(u.protocol)&&!u.username&&!u.password;
    } catch {return false;}
  };
  if(asset && (asset.id!==state.action || !sameOrigin(asset.src) ||
      (asset.still!=null&&!sameOrigin(asset.still)))) return fallback();
  if(asset) {
    if(previous!==asset.id&&pet.actions.includes(asset.id)) return fallback();
    if(!pet.registerAction(asset.id,asset)) return fallback();
  }
  const applied=pet.setState(state);
  if(!applied)return fallback();
  if(previous&&previous!==asset?.id) pet.removeAction(previous);
  if(asset)managed.set(pet,asset.id);
  else managed.delete(pet);
  return true;
}
