import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm,unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {prepareCrabTurn} from '../gallery-node.js';

test('the next turn exposes added and removed files via both model tool formats',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'crab-turn-'));
  const file=join(dir,'Cloud_Wave.gif');
  try{
    const original=await prepareCrabTurn(dir);
    await writeFile(file,'GIF89a');
    const withFile=await prepareCrabTurn(dir);
    const openai=withFile.tools.openai.parameters, claude=withFile.tools.claude.input_schema;
    assert.deepEqual(openai,claude);
    assert.equal(openai.properties.action.enum.at(-1),'cloud-wave');
    assert.equal(openai.properties.action.enum.length,43);
    assert.doesNotMatch(JSON.stringify(withFile.tools),/Cloud_Wave.gif|\/pet-art\/|GIF89a/);
    assert.deepEqual(withFile.event({action:'cloud-wave',status:'打个招呼'}),{
      state:{action:'cloud-wave',status:'打个招呼'},
      asset:{id:'cloud-wave',label:'Cloud Wave',src:'/pet-art/Cloud_Wave.gif'},
    });
    assert.equal(original.event({action:'cloud-wave',status:''}),null);
    await unlink(file);
    const removed=await prepareCrabTurn(dir);
    assert.equal(removed.event({action:'cloud-wave',status:''}),null);
    assert.equal(removed.tools.openai.parameters.properties.action.enum.length,42);
    assert.deepEqual(removed.event({action:'sweep',status:'扫地'}),{state:{action:'sweep',status:'扫地'}});
  }finally{
    await rm(dir,{recursive:true,force:true});
  }
});

test('missing shared folder leaves built-in actions working',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'crab-turn-')), warnings=[];
  try{
    const snapshot=await prepareCrabTurn(join(dir,'not-created'),{onWarning:m=>warnings.push(m)});
    assert.equal(snapshot.tools.claude.input_schema.properties.action.enum.length,42);
    assert.ok(snapshot.event({action:'dad-kid',status:''}));
    assert.equal(warnings.length,1);
    await assert.rejects(prepareCrabTurn('.'),TypeError);
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('a shared action only carries a speed when the host sets one',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'crab-turn-'));
  try{
    await writeFile(join(dir,'cat.gif'),'GIF89a');await writeFile(join(dir,'dog.gif'),'GIF89a');
    const turn=await prepareCrabTurn(dir,{speeds:{cat:40}});
    assert.equal(turn.event({action:'cat',status:''}).asset.speed,40);
    assert.ok(!('speed' in turn.event({action:'dog',status:''}).asset));
  }finally{await rm(dir,{recursive:true,force:true});}
});
