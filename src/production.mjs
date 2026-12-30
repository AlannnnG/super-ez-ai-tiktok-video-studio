import {randomUUID} from 'node:crypto';
import {basename,resolve} from 'node:path';
import {check,text,optional,find,hashFile,timestamp} from './store.mjs';
import {parts} from './characters.mjs';
import {contactSheet,detectCuts,extractFrames,inspect,muxAudio} from './media.mjs';
import {selectAssets,checkShots} from './prompts.mjs';
import {checkPromptText} from './outbound.mjs';

export function summarize(j) {
  const next=j.order?.state||({analysis:'plan',frames:'pack',confirm:'confirm',video:'pack',post:'finish',done:'deliver'})[j.status];
  return {id:j.id,title:j.title,character:j.character,status:j.status,next,brief:j.brief,
    redoOf:j.redoOf,sourceWork:j.sourceWork,
    source:j.source.file,folder:j.base,shots:j.shots?.length,imagesRequired:j.originals.length,
    imagesReceived:j.frames.length,delivery:j.final?.file,audio:j.audio};
}

const styleKeys=['outfit','scene'];
const styleFields=k=>[k,k+'Id',k+'File'];
const changedStyle=(d,k)=>styleFields(k).some(key=>Object.hasOwn(d,key));
const briefText=v=>checkPromptText(optional(v));

// Match by content as well as folder. A renamed delivery is still a delivery.
function outputOwners(s,hash) {
  return s.works.filter(w=>w.generated?.hash===hash || w.final?.hash===hash ||
    w.history.some(h=>h.stage==='video' && h.received.some(a=>a.hash===hash)));
}
function checkInput(s,hash) {
  const owners=outputOwners(s,hash);
  check(!owners.length,'不能把生成回件或最终成片当原视频。重做请用 redo 和原作品编号 '+owners.map(w=>w.id).join('、'));
}
function checkSource(s,j) {
  check(j.source?.key==='source' && j.source.meta.kind==='video' &&
    j.source.file.startsWith(j.base+'/01_原视频/'),'找不到已核实的用户原视频，请恢复原件');
  checkInput(s,j.source.hash);
  if(j.redoOf) {
    const root=find(s.works,j.sourceWork);
    check(root.character===j.character && root.source.hash===j.source.hash,'重做的原视频或人物与原作不一致');
  }
}

// A pre-fix work may itself have been built from a previous delivery.
// Recover only an unambiguous, earlier work for the same character.
function originalWork(s,job) {
  let current=job;
  while(true) {
    const owners=outputOwners(s,current.source.hash);
    if(!owners.length)break;
    const parent=owners[0];
    check(owners.length===1 && s.works.indexOf(parent)<s.works.indexOf(current) &&
      parent.status==='done' && parent.character===job.character,
      '旧作的原片来源或人物不明确，请核对用户最初提供的原视频');
    current=parent;
  }
  checkSource(s,current);
  return current;
}

function validateChanges(changes) {
  const allowed=['notes',...styleKeys.flatMap(styleFields)];
  check(changes && typeof changes==='object' && !Array.isArray(changes) &&
    Object.keys(changes).every(k=>allowed.includes(k)),'只能修改本片服装、场景和要求');
}
function styling(c,d,db,base,previous=[]) {
  const extras=[];
  for(const k of styleKeys) {
    if(!changedStyle(d,k)) {
      extras.push(...previous.filter(a=>a.key===k));
      continue;
    }
    const ref=d[k+'Id'], file=d[k+'File'];
    check(!(ref&&file),'同类参考只选一个来源');
    let source=file;
    if(ref) {
      const entry=find(c.library,ref);
      check(entry.type===k,'素材用途不符');
      source=db.verify(entry.asset);
    }
    if(source)extras.push(db.asset(source,base+(k==='outfit'?'/03_服装':'/04_场景'),k));
  }
  return extras;
}

export function reviseStyling(s,j,changes,db) {
  validateChanges(changes);
  // Replacing one styling source also retires its old text or image.
  for(const k of styleKeys) {
    if(changedStyle(changes,k)) j.brief[k]=briefText(changes[k]);
  }
  if(Object.hasOwn(changes,'notes'))j.brief.notes=briefText(changes.notes);
  j.extras=styling(find(s.characters,j.character),changes,db,j.base,j.extras);
}
export function work(s,d,db) {
  const ready=s.characters.filter(c=>c.status==='ready');
  const c=d.character?find(ready,d.character):check(ready.length===1 && ready[0],'请指定已建档的人物');
  check(['A','B','C'].includes(d.mode) && typeof d.auto==='boolean','请先让用户选择 ★ A/B/C 和是否全自动');
  const id='T'+String(s.works.length+1).padStart(3,'0'), base='workspace/works/'+id;
  const brief={mode:d.mode,auto:d.auto,outfit:briefText(d.outfit),scene:briefText(d.scene),notes:briefText(d.notes)};
  check(!/(?:^|[\\/])(?:07_生成结果|08_最终成片)[\\/]/.test(resolve(db.root,text(d.source,'用户原视频'))),
    '不能把生成回件或最终成片当原视频。请用 redo 重做原作');
  const source=db.asset(d.source,base+'/01_原视频','source','video',hash=>checkInput(s,hash));
  const extras=styling(c,d,db,base);
  const video=db.verify(source), dir=base+'/01_原视频/分析-'+randomUUID().slice(0,8);
  const cuts=detectCuts(video).filter(t=>t>0 && t<source.meta.duration);
  const sheet=contactSheet(video,db.inside(dir),{cuts});
  const starts=[0,...cuts];
  const template=dir+'/shots.json';
  db.write(template,{id,shots:starts.map((start,i)=>({
    start,end:starts[i+1]??source.meta.duration,opening:'',action:'',camera:'',framing:'',transition:'',
    expression:'',light:'',audio:'',parts:[],beats:[]
  }))});
  const j={id,base,character:c.id,title:d.title?text(d.title,'title',120):id,
    status:'analysis',brief,source,extras,originals:[],frames:[],history:[],updatedAt:timestamp(),
    analysis:{cuts,contact:dir+'/'+basename(sheet.file),times:sheet.times,template}};
  s.works.push(j);
  return {...summarize(j),...j.analysis,sourceInfo:source.meta,
    notice:'切点是候选。通看原片并听原声，核实镜头与秒数，在模板中补写动作、构图、机位和转场，再执行 plan。'};
}

export function redo(s,d,db) {
  check(d.requested===true,'只有用户明确要求重做成片时才能创建新版');
  check(Object.keys(d).every(k=>['id','requested','reason','changes','shots'].includes(k)),
    '重做只接受原作品编号、授权、修改要求和可选分镜，禁止另传视频、角色或旧首帧');
  const previous=find(s.works,d.id);
  check(previous.status==='done' && !previous.order,'请先核对原单，只有已交付的作品可以重做');
  const pending=s.works.find(w=>w.redoOf===previous.id && w.status!=='done');
  check(!pending,'已有未完成的重做任务，请继续 '+pending?.id);
  const base=originalWork(s,previous);
  const root=base.sourceWork?find(s.works,base.sourceWork):base;
  checkSource(s,root);
  const correction=checkPromptText(text(d.reason,'本轮完整修改目标'));
  const changes=d.changes===undefined?{}:d.changes;
  validateChanges(changes);
  const notes=[base.brief.notes,base.brief.correction].filter(v=>v && v!==correction).join(' ');
  const input={source:db.verify(root.source),character:base.character,mode:base.brief.mode,
    auto:base.brief.auto,title:previous.title,notes,...changes};
  for(const key of styleKeys) {
    if(changedStyle(changes,key))continue;
    input[key]=base.brief[key];
    const ref=base.extras.find(a=>a.key===key);
    if(ref)input[key+'File']=db.verify(ref);
  }
  // Only the source, approved styling and measured shots carry over. plan()
  // reselects official character assets and extracts fresh opening stills.
  const {id}=work(s,input,db);
  const j=find(s.works,id);
  j.redoOf=previous.id;
  j.sourceWork=root.id;
  j.brief.correction=correction;
  const planned=plan(s,{id,shots:d.shots??base.shots},db);
  verifyRedoReferences(s,j);
  return planned;
}
const validPart=k=>typeof k==='string' && Object.hasOwn(parts,k);
export function sample(s,d,db) {
  const j=find(s.works,d.id);
  check(j.status==='analysis','仅在分析阶段核对开场或动作时点');
  const dir=j.base+'/01_原视频/核帧-'+randomUUID().slice(0,8);
  const files=extractFrames(db.verify(j.source),d.times,db.inside(dir));
  return {id:j.id,frames:files.map((file,i)=>({time:d.times[i],file:dir+'/'+basename(file)}))};
}
const range=(b,min,max)=>Number.isFinite(b.start)&&Number.isFinite(b.end)&&b.start>=min && b.end>b.start && b.end<=max;
export function validateShots(input,duration) {
  check(Array.isArray(input)&&input.length,'需要分镜时间线');
  let cursor=0;
  const shots=input.map((x,i)=>{
    check(range(x,0,duration+0.001) && Math.abs(x.start-cursor)<0.001,'镜头必须从零连续覆盖原片，不得重叠或留空');
    check(!x.parts||(Array.isArray(x.parts)&&x.parts.every(validPart)),'人物部位名称无效');
    let last=x.start;
    const beats=(x.beats??[]).map(b=>{
      check(range(b,last,x.end),'镜头内的动作时间无效或重叠');
      last=b.end;
      return {start:b.start,end:b.end,action:text(b.action,'分段动作'),camera:optional(b.camera)};
    });
    const shot={start:cursor,end:x.end,beats,parts:[...new Set(x.parts||[])],opening:optional(x.opening),
      action:text(x.action,'action'),framing:text(x.framing,'framing'),camera:text(x.camera,'camera'),
      expression:optional(x.expression),light:optional(x.light),audio:optional(x.audio),
      transition:i?text(x.transition,'转场方式及入镜关系'):''};
    cursor=x.end;
    return shot;
  });
  check(Math.abs(duration-cursor)<0.0011,'最后一镜必须结束于视频时长 '+duration);
  checkShots(shots);
  return shots;
}
export function plan(s,d,db) {
  const j=find(s.works,d.id);
  check(!j.history.length && !j.order && ['analysis','frames','video'].includes(j.status),'已交接后不可覆盖原分镜');
  checkSource(s,j);
  const c=find(s.characters,j.character);
  const shots=validateShots(d.shots,j.source.meta.duration);
  const openCount=j.brief.mode==='A'?1:j.brief.mode==='B'?shots.length:0;
  for(const [i,shot] of shots.slice(0,openCount).entries()){
    check(shot.opening,'请填写镜头 '+(i+1)+' 的 opening，只写切入时刻的姿态、机位、边界和神态');
  }
  const keys=selectAssets(shots,Object.keys(c.assets));
  check(keys.includes('face')&&keys.every(validPart),'缺少正式身份图或部位无效');
  j.people=keys.map(key=>db.asset(db.verify(c.assets[key]),j.base+'/02_人物参考',key));
  const video=db.verify(j.source);
  const dir=j.base+'/05_首帧构图/原片-'+randomUUID().slice(0,8);
  const starts=shots.slice(0,openCount).map(x=>x.start);
  if(starts.length) j.originals=extractFrames(video,starts,db.inside(dir)).map((file,i)=>({
    key:'original:'+(i+1),file:dir+'/'+basename(file),hash:hashFile(file),meta:inspect(file,'image')
  }));
  j.shots=shots;
  j.status=starts.length?'frames':'video';
  j.updatedAt=timestamp();
  db.write(j.base+'/06_提示词/分镜.json',{id:j.id,brief:j.brief,shots,starts,assets:keys});
  return {...summarize(j),assets:keys,originals:j.originals.map(a=>a.file)};
}
function verifyRedoReferences(s,j) {
  const c=find(s.characters,j.character);
  check(j.people.some(a=>a.key==='face') && j.people.every(a=>c.assets[a.key]?.hash===a.hash),
    '重做必须使用原角色正式资料');
  const oldFrames=new Set();
  for(const w of s.works) {
    if(w===j)continue;
    for(const a of w.frames)oldFrames.add(a.hash);
    for(const order of [...w.history,w.order]) {
      if(order?.stage==='frames')for(const a of order.received)oldFrames.add(a.hash);
    }
  }
  check(![...j.people,...j.extras,...j.frames].some(a=>oldFrames.has(a.hash)),'重做不能引用旧版生成首帧');
}
export function workPacket(s,j,db) {
  check(['frames','video'].includes(j.status),'当前不能提交，下一步 '+summarize(j).next);
  checkSource(s,j);
  const frames=j.status==='frames';
  if(frames)db.verify(j.source);
  if(j.redoOf)verifyRedoReferences(s,j);
  if(!frames)check(j.frames.length===j.originals.length,'缺少首帧');
  const keys=frames?selectAssets(j.shots.slice(0,j.originals.length),j.people.map(a=>a.key)):[];
  const people=frames?j.people.filter(a=>keys.includes(a.key)):j.people;
  return {stage:j.status,refs:[...(frames?[]:[j.source]),...people,...j.extras,...(frames?j.originals:j.frames)],
    count:frames?j.originals.length:1};
}
export function confirm(s,d,db) {
  const j=find(s.works,d.id);
  check(j.status==='confirm' && d.yes===true,'请先向用户展示首帧并等候确认');
  j.frames.forEach(db.verify);
  j.status='video';
  j.updatedAt=timestamp();
  return summarize(j);
}
export function finish(s,d,db) {
  const j=find(s.works,d.id);
  check(j.status==='post','没有待交付的视频');
  const file=j.base+'/08_最终成片/'+j.id+'-'+randomUUID().slice(0,8)+'.mp4';
  const output=db.inside(file);
  const r=muxAudio(db.verify(j.generated),db.verify(j.source),output);
  j.final={file,hash:hashFile(output),meta:inspect(output,'video')};
  j.status='done';
  j.audio=r.mode;
  j.updatedAt=timestamp();
  db.write(j.base+'/作品信息.json',{...summarize(j),people:j.people.map(a=>a.file),style:j.extras.map(a=>a.file),
    frames:j.frames.map(a=>a.file),original:j.source.file,generated:j.generated.file,final:j.final});
  return {...summarize(j),meta:j.final.meta};
}
