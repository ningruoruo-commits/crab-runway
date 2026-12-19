import {readdir} from 'node:fs/promises';
import {basename, extname, isAbsolute} from 'node:path';
const priority={'.webp':0,'.gif':1,'.apng':2,'.svg':3,'.png':4};
export async function readCrabActionDirectory(directory,{assetBase='/pet-art/'}={}) {
  if(typeof directory!=='string'||!isAbsolute(directory))throw new TypeError('Use an absolute, dedicated asset directory.');
  if(typeof assetBase!=='string'||!/^\/(?:[a-zA-Z0-9_-]+\/)+$/.test(assetBase))throw new TypeError('Use a same-origin directory URL such as /pet-art/.');
  const assets=new Map(),files=await readdir(directory,{withFileTypes:true});
  for(const file of files.filter(f=>f.isFile()).sort((a,b)=>a.name.localeCompare(b.name,'en'))){
    const name=file.name,ext=extname(name).toLowerCase(),stem=basename(name,extname(name));
    if(!Object.hasOwn(priority,ext)||/^\.|[\x00-\x1f]/.test(name)||!stem||stem.length>80)continue;
    if(stem.endsWith('-still')||stem.endsWith('-thumb')||stem.endsWith('-preview'))continue;
    const prev=assets.get(stem);
    if(prev&&prev.rank<=priority[ext])continue;
    assets.set(stem,{rank:priority[ext],id:stem,label:stem.replace(/^crab-/,'').replaceAll('-',' '),src:assetBase+encodeURIComponent(name)});
  }
  return [...assets.values()].slice(0,160).map(({rank,...row})=>row);
}
