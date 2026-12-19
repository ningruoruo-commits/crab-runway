import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {ACTIONS,normalizeCrabState} from '../index.js';
test('动作表、素材和工具枚举一一对应', async ()=>{
  const schema=JSON.parse(await readFile(new URL('../tool-schema.json',import.meta.url)));
  assert.deepEqual(schema.parameters.properties.action.enum,ACTIONS);
  for(const a of ACTIONS) assert.ok((await stat(new URL('../assets/'+a+(a==='angry-run'||ACTIONS.indexOf(a)>=13?'.svg':'.webp'),import.meta.url))).size>0);
});
test('一次更新动作和短文字',()=>assert.deepEqual(normalizeCrabState({action:'sweep',status:'  在扫地 '}),{action:'sweep',status:'在扫地'}));
test('拒绝未知动作，不接受素材路径',()=>{assert.equal(normalizeCrabState({action:'../../x'}),null);assert.equal(normalizeCrabState(null),null)});
test('按可见字符截断，保留复合 emoji',()=>{
 const e='👩‍👩‍👧‍👧'; assert.equal(normalizeCrabState({action:'walk',status:e.repeat(11)}).status,e.repeat(9)+'…');
});

test('回复动作 16 秒有效；固定动作优先；无动作默认父子',async()=>{
 const {resolveAction}=await import('../index.js'); const now=20000;
 assert.equal(resolveAction({cue:'sweeping',cueAt:5000},now),'sweep');
 assert.equal(resolveAction({cue:'sweeping',cueAt:4000},now),'dad-kid');
 assert.equal(resolveAction({action:'cry',typing:true},now),'cry');
 assert.equal(resolveAction({typing:true},now),'watch');
 assert.equal(resolveAction({},now),'dad-kid');
});

test('回复的 typing 提示选实际打字；用户本地输入仍为围观', async()=>{
 const {resolveAction}=await import('../index.js');
 assert.equal(resolveAction({cue:'typing',cueAt:1000},1100),'type');
 assert.equal(resolveAction({typing:true},1100),'watch');
});
test('Claude 和 OpenAI 的 44 个动作定义一致',async()=>{
 const raw=async p=>JSON.parse(await readFile(new URL('../'+p,import.meta.url)));
 const a=await raw('tool-schema.json'),b=await raw('tool-schema.claude.json');
 assert.deepEqual(a.parameters,b.input_schema);
 assert.equal(Object.hasOwn(b,'parameters'),false);
});

test('可识别头像图片签名，不把 SVG 或 HTML 当图片',async()=>{
 const {rasterMime}=await import('../custom-action-picker.js');
 const by=(s)=>new Uint8Array(Buffer.from(s,'latin1'));
 assert.equal(rasterMime(by('GIF89a1234567')),'image/gif');
 assert.equal(rasterMime(by('RIFF1234WEBP1234')),'image/webp');
 assert.equal(rasterMime(by('\x89PNG\r\n\x1a\n')),'image/png');
 assert.equal(rasterMime(by('<svg onload=alert(1)>')),null);
});

test('共享目录新文件会加入，移走会消失，不列符号链接或预览图',async()=>{
 const {readCrabActionDirectory}=await import('../gallery-node.js');
 const fs=await import('node:fs/promises'),os=await import('node:os'),path=await import('node:path');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'crab-feed-'));
 try{
  const primary=path.join(dir,'crab-wave.gif');
  await fs.writeFile(primary,'fixture');
  await fs.writeFile(path.join(dir,'crab-wave-still.png'),'fixture');
  await fs.symlink(primary,path.join(dir,'link.gif'));
  assert.deepEqual(await readCrabActionDirectory(dir),[{id:'crab-wave',label:'wave',src:'/pet-art/crab-wave.gif'}]);
  await fs.unlink(primary);
  assert.deepEqual(await readCrabActionDirectory(dir),[]);
  await assert.rejects(readCrabActionDirectory(dir,{assetBase:'//evil.test/'}));
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});

test('folder IDs are registrable without renaming files and collisions warn',async()=>{
 const {readCrabActionDirectory}=await import('../gallery-node.js');
 const fs=await import('node:fs/promises'),os=await import('node:os'),path=await import('node:path');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'crab-feed-'));
 const warnings=[], opts={onWarning:message=>warnings.push(message)};
 try{
  for(const name of ['Cloud_Wave.gif','吃饭.gif','02 Hop.gif','wave.gif','Cloud_Wave_STILL.png','X'.repeat(50)+'.gif']){
   await fs.writeFile(path.join(dir,name),'fixture');
  }
  let rows=await readCrabActionDirectory(dir,opts);
  assert.equal(rows.length,5);
  assert.equal(rows.find(x=>x.id==='cloud-wave').src,'/pet-art/Cloud_Wave.gif');
  assert.ok(rows.some(x=>x.id==='pet-wave'));
  assert.ok(rows.some(x=>x.id==='pet-02-hop'));
  assert.ok(rows.every(x=>/^[a-z][a-z0-9-]{0,39}$/.test(x.id)&&!ACTIONS.includes(x.id)));
  assert.deepEqual(await readCrabActionDirectory(dir,opts),rows);
  await fs.writeFile(path.join(dir,'cloud-wave.webp'),'fixture');
  rows=await readCrabActionDirectory(dir,opts);
  assert.equal(rows.find(x=>x.id==='cloud-wave').src,'/pet-art/cloud-wave.webp');
  assert.equal(warnings.length,1);
  assert.match(warnings[0],/Cloud_Wave.gif.*cloud-wave.webp.*cloud-wave/);
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});

test('风景动作有动图和静帧，宽是高的 6 倍',async()=>{
 for(const id of ['rain','beach'])for(const tail of ['','-still']){
  const svg=await readFile(new URL(`../assets/${id}${tail}.svg`,import.meta.url),'utf8');
  const [w,h]=/viewBox="\S+ \S+ (\S+) (\S+)"/.exec(svg).slice(1).map(Number);
  assert.equal(w/h,6);
 }
});

test('only intentional travel actions move, including explicit custom speed',async()=>{
 const {runwaySpeed}=await import('../index.js');
 for(const pose of ['love','miss','laugh','sleep','read','tea','type','watch','dance','juggle','sweep','custom']) assert.equal(runwaySpeed(pose),0,pose);
 for(const pose of ['walk','run','dad-kid','chase','skate','cry','angry-run','scooter','cart','paperplane']) assert.ok(runwaySpeed(pose)>0,pose);
 assert.equal(runwaySpeed('custom',50),50);
 assert.equal(runwaySpeed('custom',0),0);
 assert.equal(runwaySpeed('custom',50,true),0);
 assert.equal(runwaySpeed('run',undefined,false,true),0);
});
