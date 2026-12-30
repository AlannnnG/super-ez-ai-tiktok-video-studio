// Offline packet and receipt protocol for the browser-driving Codex session.
// Reserve before clicking. A restart never issues permission for a second click.
import {basename} from 'node:path';
import {text,check,item,digest,timestamp} from './store.mjs';
import {parts,describe,personPacket,supply,revisePerson} from './characters.mjs';
import {workPacket,summarize,reviseStyling} from './production.mjs';
import {characterPrompt,productionPrompt} from './prompts.mjs';
import {checkPromptText} from './outbound.mjs';

const isPerson = j=>!!j.assets;
const all=s=>[...s.characters,...s.works];
function validThread(id) {
  check(typeof id==='string' && /^[\w-]{4,110}$/.test(id) && !/^(main|home|root|primary|default)$/i.test(id),'请使用实际的独立旁聊编号');
  return id;
}
function unique(s,j,id) {
  validThread(id);
  check(!all(s).some(x=>x.id!==j.id && x.thread===id),'旁聊已绑定其他人物或作品');
}

export function pack(s,d,db) {
  const j=item(s,d.id);
  check(!j.order,'已有提交记录，先核对原单，不能再次发送');
  const {stage,refs,count}=isPerson(j)?personPacket(j,d):workPacket(s,j,db);
  const tally={image:0,video:0};
  if(d.labels!==undefined)check(Array.isArray(d.labels)&&d.labels.length===refs.length&&
    d.labels.every(label=>typeof label==='string'),'请核对实际标签');
  const assets=refs.map((a,i)=>{
    const path=db.verify(a), kind=a.meta.kind;
    const label=d.labels?.[i]??((kind==='video'?'Video':'Image')+(++tally[kind]));
    check(typeof label==='string','附件标签无效');
    return {key:a.key,label,file:a.file,path,name:basename(path),hash:a.hash};
  });
  const description=stage!=='face' && j.bodyDesign
    ? '保留已确认脸型。身材设定以此为准。'+j.bodyDesign : j.description;
  let body=isPerson(j)?characterPrompt({part:stage,description,refs:assets}):
    productionPrompt({stage,refs:assets,brief:j.brief,source:j.source.meta,
      shots:stage==='frames'?j.shots.slice(0,count):j.shots});
  if(j.revision)body+='\n用户本次指定的调整　'+checkPromptText(j.revision);
  const packet={id:j.id,stage,count,thread:j.thread||'new',browser:s.browser,
    sequence:j.history.length+1,assets,body};
  return {...packet,seal:digest(JSON.stringify(packet))};
}

export function arm(s,d,db) {
  const j=item(s,d.id);
  check(s.connectedAt && d.browser===s.browser && d.authorized===true && d.clean===true,'核实浏览器、旁聊、附件和本次授权后再继续');
  const p=pack(s,d,db);
  if(d.thread!=='new') unique(s,j,d.thread);
  if(j.thread) check(d.thread===j.thread,'请回到原旁聊');
  else if(d.thread==='new')check(!all(s).some(x=>x.order?.thread==='new' && x.order.state!=='stopped'),'请先核实上个新旁聊的正式编号');
  check(p.seal===d.seal && typeof d.body==='string' && d.body.replaceAll('\r\n','\n')===p.body,'正文或任务已变，重新核对网页草稿');
  check(Array.isArray(d.names)&&d.names.length===p.assets.length&&p.assets.every((a,i)=>a.name===d.names[i]),'请核对网页附件顺序和文件名');
  const dir=j.base+(isPerson(j)?'/制作记录':'/06_提示词');
  const path=dir+'/'+String(p.sequence).padStart(3,'0')+'-'+p.stage+'-'+p.seal.slice(0,10);
  db.atomic(path+'.txt',p.body+'\n');
  const assets=p.assets.map(({path,...local})=>local);
  db.write(path+'.json',{id:j.id,stage:p.stage,assets,count:p.count,seal:p.seal});
  j.order={state:'uncertain',stage:p.stage,thread:d.thread,count:p.count,received:[],assets,
    packet:path+'.txt',seal:p.seal,startedAt:timestamp()};
  if(d.thread!=='new')j.thread=d.thread;
  return {id:j.id,stage:p.stage,count:p.count,clickOnce:true};
}
export function receipt(s,d) {
  const j=item(s,d.id), o=j.order;
  check(o?.state==='uncertain','没有待登记的提交');
  unique(s,j,d.thread);
  check(o.thread==='new' || o.thread===d.thread,'旁聊与原单不一致');
  const receipt=text(d.receipt,'回执标识',180);
  check(!/[\r\n/?#]/.test(receipt),'只记录回执标识，不保存私密链接');
  check(!all(s).some(x=>[...x.history,x.order].some(h=>h?.thread===d.thread && h.receipt===receipt)),'回执已使用');
  j.thread=o.thread=d.thread;
  o.receipt=receipt;
  o.state='submitted';
  return {id:j.id,state:o.state,thread:o.thread,receipt,count:o.count};
}
function match(o,d) {
  check(o?.state==='submitted'&&o.thread===d.thread&&o.receipt===d.receipt,'请回到本次提交的原旁聊，核对回执');
}
export function failed(s,d) {
  const j=item(s,d.id),o=j.order;
  if(o?.state==='uncertain') {
    check(o.thread===d.thread && d.notSent===true,'未确认是否发出，禁止重发');
  } else match(o,d);
  o.reason=text(d.evidence,'原单失败或确定未发出的凭据');
  o.state='stopped';
  return {id:j.id,state:o.state,reason:o.reason,next:'等待用户决定，不自动重做'};
}

export function result(s,d,db) {
  const j=item(s,d.id),o=j.order;
  match(o,d);
  check(Array.isArray(d.files) && d.files.length && d.files.length+o.received.length<=o.count,'请按顺序提供本单剩余回件');
  const stage=o.stage;
  if(stage==='frames')check(d.first===o.received.length+1,'请标明本批首张图的镜头序号 first');
  // Include partial and stopped batches. Reject duplicates before copying to
  // another work's folder, even when the downloaded file has been renamed.
  const ids=new Set(o.assets.map(a=>a.hash));
  if(stage==='video')for(const w of s.works)if(w.final)ids.add(w.final.hash);
  for(const task of all(s)) {
    for(const order of [...task.history,task.order]) {
      for(const a of order?.received??[])ids.add(a.hash);
    }
  }
  const uniqueResult=hash=>check(!ids.has(hash),'回件重复或与输入相同，请查原单');
  const people=isPerson(j);
  for(const file of d.files) {
    const n=o.received.length+1;
    const dir=people?parts[stage]:stage==='frames'?'05_首帧构图/生成':'07_生成结果';
    const a=db.asset(file,j.base+'/'+dir,stage==='frames'?'frame:'+n:stage,stage==='video'?'video':'image',uniqueResult);
    ids.add(a.hash);
    o.received.push(a);
  }
  if(o.received.length<o.count) return {id:j.id,state:o.state,received:o.received.length,remaining:o.count-o.received.length};
  o.state='received';
  o.completedAt=timestamp();
  j.history.push(o);
  delete j.order;
  delete j.revision;
  if(people) return supply(s,{id:j.id,assets:{[stage]:o.received[0].file}},db);
  if(stage==='frames') {
    j.frames=o.received;
    j.status=j.brief.auto?'video':'confirm';
  } else {
    j.generated=o.received[0];
    j.status='post';
  }
  j.updatedAt=timestamp();
  return {...summarize(j),preview:j.status==='confirm'?j.frames.map(a=>a.file):undefined};
}

// No automatic retry. Only a new user request may reopen a stopped task or a preview.
export function revise(s,d,db) {
  const j=item(s,d.id);
  check(d.requested===true,'仅在用户明确要求后调整');
  const reason=checkPromptText(text(d.reason,'调整要求'));
  const updatingBody=isPerson(j) && (d.part==='full'||d.bodyDesign!=null);
  if(j.order) {
    check(j.order.state==='stopped','尚有任务进行中，先核对原单');
    if(updatingBody)check(j.order.stage==='full','只能在全身图阶段修改身材');
    j.history.push(j.order);
    delete j.order;
  } else if(isPerson(j)) {
    revisePerson(j,d);
  } else {
    check(j.status==='confirm','只允许调整尚未确认的首帧。成片已交付时请用 redo 从原片重做');
    j.frames=[];
    j.status='frames';
  }
  if(d.changes!=null) {
    check(!isPerson(j) && (j.status==='frames'||(j.status==='video'&&j.brief.mode==='C')),
      '请在生成首帧前调整服装和场景，已确认首帧的作品需另建版本');
    reviseStyling(s,j,d.changes,db);
  }
  if(updatingBody) {
    check(j.faceOK && !j.fullOK && !j.assets.full,'只能在定脸后、确认全身前修改身材');
    j.bodyDesign=checkPromptText(text(d.bodyDesign??reason,'身材要求'));
  }
  if(updatingBody && j.bodyDesign===reason)delete j.revision;
  else j.revision=reason;
  j.updatedAt=timestamp();
  return isPerson(j)?describe(j):summarize(j);
}
