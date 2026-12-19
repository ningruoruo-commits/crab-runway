import {readFileSync} from 'node:fs';
import {readCrabActionDirectory} from './gallery-node.js';
import {normalizeCrabState} from './index.js';

const base=JSON.parse(readFileSync(new URL('./tool-schema.json',import.meta.url),'utf8'));

/// Take one snapshot at the start of the host's own model turn.
export async function prepareCrabTurn(directory, options={}) {
  let rows=[];
  try {
    rows=await readCrabActionDirectory(directory,options);
  } catch(error) {
    if (!['ENOENT','EACCES','EPERM','EIO','ENOTDIR'].includes(error?.code)) throw error;
    (options.onWarning??console.warn)('[crab-runway] Action folder unavailable; using built-ins for this turn.');
  }
  const byId=new Map(rows.map(row=>[row.id,Object.freeze({...row})]));
  const ids=[...byId.keys()];
  const parameters=structuredClone(base.parameters);
  parameters.properties.action.enum.push(...ids);
  const labels=rows.map(({id,label})=>[id,label.replace(/[^\p{L}\p{N} -]/gu,' ').trim().slice(0,36)])
    .filter(([id,label])=>label&&label!==id);
  if(labels.length) {
    parameters.properties.action.description+='。共享动作（编号=名称）：'+
      labels.map(([id,label])=>id+'='+JSON.stringify(label)).join('、');
  }
  return {
    tools:{
      claude:{name:base.name,description:base.description,input_schema:structuredClone(parameters)},
      openai:{name:base.name,description:base.description,parameters},
    },
    event(args) {
      const state=normalizeCrabState(args,ids);
      if (!state) return null;
      const asset=byId.get(state.action);
      return {state, ...(asset ? {asset:{...asset}} : {})};
    },
  };
}
