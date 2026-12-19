import {readdir} from 'node:fs/promises';
import {basename, extname, isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
import builtins from './gallery-labels.js';

const priority={'.webp':0,'.gif':1,'.apng':2,'.svg':3,'.png':4};

function actionId(stem) {
  let id=stem.normalize('NFKD').replace(/\p{Mark}/gu,'').toLowerCase()
    .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
  if (!id || id.length>40) {
    const suffix=createHash('sha256').update(stem).digest('hex').slice(0,12);
    id=id ? id.slice(0,22).replace(/-+$/,'')+'-'+suffix : 'pet-'+suffix;
  }
  if (!/^[a-z]/.test(id) || Object.hasOwn(builtins,id)) id='pet-'+id;
  if (id.length>40) {
    id=id.slice(0,27).replace(/-+$/,'')+'-'+createHash('sha256').update(stem).digest('hex').slice(0,12);
  }
  return id;
}

export async function readCrabActionDirectory(directory,{
  assetBase='/pet-art/',
  speeds={},
  onWarning=message=>console.warn(message)
}={}) {
  if(typeof directory!=='string'||!isAbsolute(directory))throw new TypeError('Use an absolute, dedicated asset directory.');
  if(typeof assetBase!=='string'||!/^\/(?:[a-zA-Z0-9_-]+\/)+$/.test(assetBase))throw new TypeError('Use a same-origin directory URL such as /pet-art/.');
  const assets=new Map(), files=await readdir(directory,{withFileTypes:true});
  for(const file of files.filter(f=>f.isFile()).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
    const name=file.name,ext=extname(name).toLowerCase(),stem=basename(name,extname(name));
    if(!Object.hasOwn(priority,ext)||/^\.|[\x00-\x1f]/.test(name)||!stem)continue;
    if(/[-_](?:still|thumb|preview)$/i.test(stem))continue;
    const prev=assets.get(stem);
    if(prev&&prev.rank<=priority[ext])continue;
    assets.set(stem,{stem,name,rank:priority[ext],id:actionId(stem),
      label:stem.replace(/^crab-/,'').replace(/[-_]+/g,' '),src:assetBase+encodeURIComponent(name)});
  }
  const result=new Map();
  const rows=[...assets.values()].sort((a,b)=>Number(b.stem===b.id)-Number(a.stem===a.id));
  for(const {id,label,src,name} of rows){
    if(result.has(id)){
      onWarning(`[crab-runway] ${JSON.stringify(name)} and ${JSON.stringify(result.get(id).name)} share action ID "${id}"; rename one file.`);
      continue;
    }
    result.set(id,{id,label,src,name});
  }
  return [...result.values()].slice(0,160).map(({id,label,src})=>
    Object.hasOwn(speeds,id)?{id,label,src,speed:speeds[id]}:{id,label,src});
}

export { prepareCrabTurn } from './turn-node.js';
