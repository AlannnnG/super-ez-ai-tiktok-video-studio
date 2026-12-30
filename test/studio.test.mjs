import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {run} from '../src/engine.mjs';
import {doctor} from '../src/media.mjs';
import {validateShots} from '../src/production.mjs';

const tools=doctor();
const media={skip:tools.ok?false:'needs FFmpeg and ffprobe'};
function fixture(t) {
  const root=fs.mkdtempSync(join(tmpdir(),'super-ez-test-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const call=(cmd,data)=>run(root,cmd,data);
  const ff=(...args)=>execFileSync(tools.ffmpeg,['-nostdin','-v','error',...args],{windowsHide:true,cwd:root});
  const png=i=>{
    const file=join(root,'sample-'+i+'.png');
    if(fs.existsSync(file))return file;
    ff('-f','lavfi','-i','color=c=0x'+(0x112233+i*290001).toString(16)+':s=80x100','-frames:v','1','-threads:v','1','-update','1',file);
    return file;
  };
  function clip(name='clip.mp4') {
    const file=join(root,name);
    ff('-f','lavfi','-i','color=red:s=90x160:r=10:d=1','-f','lavfi','-i','color=blue:s=90x160:r=10:d=1',
      '-f','lavfi','-i','sine=frequency=660:duration=2','-filter_complex','[0:v][1:v]concat=n=2:v=1:a=0[v]',
      '-map','[v]','-map','2:a','-c:v','mpeg4','-c:a','aac',file);
    return file;
  }
  function connect() {
    call('browsers',{online:['edge']});
    call('connect',{browser:'edge',signedIn:true,sideChat:true,draftVerified:true});
  }
  function model() {
    const keys=['face','head','full','torso','arms','legs','hands','feet'];
    const assets=Object.fromEntries(keys.map((k,i)=>[k,png(i)]));
    const c=call('character',{name:'演员一',assets});
    assert.equal(c.next,'approve');
    assert.throws(()=>call('approve',{id:c.id,part:'full',yes:true}));
    call('approve',{id:c.id,part:'face',yes:true});
    assert.equal(call('approve',{id:c.id,part:'full',yes:true}).status,'ready');
    return c.id;
  }
  function send(id) {
    const p=call('pack',{id});
    const thread='thread-'+id;
    const data={id,thread,browser:'edge',authorized:true,clean:true,names:p.assets.map(a=>a.name),body:p.body,seal:p.seal};
    assert.throws(()=>call('arm',{...data,body:'wrong draft'}));
    assert.throws(()=>call('arm',{...data,authorized:false}));
    assert.equal(call('arm',data).clickOnce,true);
    assert.throws(()=>call('arm',data));
    assert.throws(()=>call('pack',{id}));
    const match={id,thread,receipt:'order-'+p.sequence};
    call('receipt',match);
    return match;
  }
  return {root,call,png,ff,clip,connect,model,send};
}
const shots=[
  {start:0,end:1,opening:'画面右侧，手在胸前静止',action:'举手挥手',framing:'半身右侧',camera:'固定',parts:['hands','arms','head'],
    beats:[{start:0,end:0.6,action:'举右手'}]},
  {start:1,end:2,opening:'全身居中，右脚着地',action:'踏步',framing:'全身',camera:'轻微跟随',transition:'硬切',parts:['legs','feet','full']}
];

test('startup, language and actual browser choice, no browser guessing',t=>{
  const {call}=fixture(t);
  assert.equal(call('Hello').language,'en');
  assert.match(call('brief').message,/protection/);
  assert.equal(call('你好').language,'zh');
  assert.match(call('brief').message,/★/);
  assert.equal(call('browsers',{online:[]}).next,'reconnect');
  assert.equal(call('browsers',{online:['chrome','edge']}).next,'choose');
  assert.throws(()=>call('connect',{signedIn:true}));
  assert.equal(call('browsers',{online:['chrome','edge'],choose:'edge'}).browser,'edge');
  assert.equal(call('browsers',{online:['chrome']}).next,'reconnect');
});

test('no gaps, overlapping beats or invented timing in a production timeline',()=>{
  assert.throws(()=>validateShots([],2));
  assert.throws(()=>validateShots([shots[0],{...shots[1],start:1.1}],2));
  assert.throws(()=>validateShots([shots[0],{...shots[1],transition:''}],2));
  assert.throws(()=>validateShots([{...shots[0],beats:[{start:0,end:1.5,action:'a'}]}],1));
  assert.throws(()=>validateShots(shots,2.5));
  assert.throws(()=>validateShots([{...shots[0],parts:['wrong']}],1));
});

test('character without a photo, guarded approvals, manual revision and interrupted submission',media,t=>{
  const {call,connect,png,send}=fixture(t);
  connect();
  const {id}=call('character',{name:'Example',description:'短发，灰色卫衣'});
  assert.deepEqual(call('pack',{id}).assets,[]);
  const m=send(id);
  assert.throws(()=>call('result',{...m,thread:'wrong',files:[]}));
  assert.equal(call('result',{...m,files:[png(10)]}).next,'approve');
  assert.throws(()=>call('pack',{id,part:'head'}));
  call('revise',{id,part:'face',requested:true,reason:'改为深色短发'});
  assert.equal(call('pack',{id}).assets[0].key,'inspiration');
  const again=send(id);
  call('result',{...again,files:[png(11)]});
  call('approve',{id,part:'face',yes:true});
  call('body',{id,bodyDesign:'肩线平直，身材高挑'});
  assert.match(call('pack',{id}).body,/肩线平直/);
  const body=send(id);
  assert.throws(()=>call('body',{id,bodyDesign:'订单进行中改身材'}));
  call('failed',{...body,evidence:'order failed'});
  assert.throws(()=>call('pack',{id}));
  assert.throws(()=>call('revise',{id,requested:false,reason:'no'}));
  call('revise',{id,requested:true,reason:'调整肩线'});
  const full=send(id);
  call('result',{...full,files:[png(12)]});
  call('approve',{id,part:'full',yes:true});
  for(let i=0;i<6;i++){
    const p=send(id);
    call('result',{...p,files:[png(13+i)]});
  }
  assert.equal(call('status').characters[0].status,'ready');
  assert.throws(()=>call('supply',{id,assets:{face:png(1)}}));
});

test('A manual confirmation / B multi-frame batch / C direct. Final sound, file isolation and restart',media,t=>{
  const {call,model,clip,connect,send,png,ff,root}=fixture(t);
  connect();
  const character=model(), source=clip();
  const original=call('show',{id:character}).assets;
  const scene=call('library',{id:character,name:'室内',type:'scene',file:png(15)});
  assert.throws(()=>call('work',{source,auto:true}));
  assert.throws(()=>call('work',{source,mode:'A'}));
  const modes=['A','B','C'];
  for(const [i,mode] of modes.entries()){
    const work=call('work',{source,mode,auto:mode==='B',sceneId:scene.id});
    const id=work.id;
    assert.equal(work.character,character);
    assert.ok(fs.existsSync(join(root,work.contact)));
    assert.deepEqual(work.cuts,[1]);
    if(mode==='B'){
      const check=call('sample',{id,times:[0,0.9,1]});
      assert.ok(check.frames.every(frame=>fs.existsSync(join(root,frame.file))));
    }
    if(mode!=='C')assert.throws(()=>call('plan',{id,shots:[{...shots[0],opening:''},shots[1]]}),/opening/);
    const plan=call('plan',{id,shots});
    assert.equal(plan.imagesRequired,[1,2,0][i]);
    const draft=call('pack',{id});
    assert.ok(draft.assets.some(a=>a.key==='scene'));
    assert.equal(draft.assets.some(a=>a.key==='feet'),mode!=='A');
    assert.equal(draft.assets.some(a=>a.key==='source'),mode==='C');
    if(mode!=='C'){
      const m=send(id);
      assert.throws(()=>call('result',{...m,files:[png(9)],first:2}),/首张图/);
      const partial=call('result',{...m,files:[png(10+i)],first:1});
      if(mode==='A'){
        assert.equal(partial.next,'confirm');
        assert.throws(()=>call('pack',{id}));
        assert.throws(()=>call('confirm',{id,yes:false}));
        call('revise',{id,requested:true,reason:'头顶留白多一些，配绿色外套',changes:{outfit:'绿色外套'}});
        const m2=send(id);
        call('result',{...m2,first:1,files:[png(13)]});
        call('confirm',{id,yes:true});
      }else{
        assert.equal(partial.remaining,1);
        assert.throws(()=>call('pack',{id}));
        assert.equal(call('status').pending[0].received,1);
        const complete=call('result',{...m,files:[png(12)],first:2});
        assert.equal(complete.next,'pack');
        assert.equal(complete.preview,undefined);
      }
    }
    const movie=call('pack',{id});
    if(mode==='A')assert.match(movie.body,/绿色外套/);
    assert.equal(movie.stage,'video');
    assert.equal(movie.assets.filter(a=>a.key.startsWith('frame:')).length,plan.imagesRequired);
    assert.ok(!movie.assets.some(a=>a.key.startsWith('original:')));
    const v=send(id);
    const file=join(root,'answer-'+id+'.mp4');
    ff('-f','lavfi','-i','color='+['green','yellow','white'][i]+':s=90x160:r=10:d=2','-c:v','mpeg4',file);
    assert.throws(()=>call('result',{...v,files:[source]}));
    assert.equal(call('result',{...v,files:[file]}).next,'finish');
    const done=call('finish',{id});
    assert.equal(done.audio,'source');
    assert.ok(done.meta.hasAudio && fs.existsSync(join(root,done.delivery)));
    assert.throws(()=>call('finish',{id}));
    assert.throws(()=>call('pack',{id}));
  }
  assert.deepEqual(call('show',{id:character}).assets,original);
  assert.equal(call('status').pending.length,0);
  assert.equal(call('status').works.length,3);
  const snapshot=fs.readFileSync(join(root,'workspace/catalog.js'),'utf8');
  assert.doesNotMatch(snapshot,/receipt|thread-|seal|draftVerified/);
});

test('B waits for the full manual batch, A automatic advances, stored references cannot be silently swapped',media,t=>{
  const {call,model,clip,connect,send,png,root}=fixture(t);
  connect();
  const character=model(),source=clip();
  const handle=call('work',{source,mode:'B',auto:false,character});
  const id=handle.id;
  call('plan',{id,shots});
  const order=send(id);
  assert.throws(()=>call('plan',{id,shots}));
  call('result',{...order,first:1,files:[png(16)]});
  assert.throws(()=>call('confirm',{id,yes:true}));
  const completed=call('result',{...order,first:2,files:[png(17)]});
  assert.equal(completed.preview.length,2);
  assert.throws(()=>call('pack',{id}));
  call('confirm',{id,yes:true});
  const video=call('pack',{id});
  assert.equal(video.stage,'video');
  assert.deepEqual(video.assets.filter(a=>a.key.startsWith('frame:')).map(a=>a.file),completed.preview);
  const second=call('work',{source,mode:'A',auto:true,character});
  call('plan',{id:second.id,shots});
  const p=send(second.id);
  assert.equal(call('result',{...p,first:1,files:[png(18)]}).next,'pack');
  const draft=call('pack',{id:second.id});
  assert.equal(draft.stage,'video');
  fs.appendFileSync(join(root,draft.assets.find(a=>a.key==='face').file),'changed');
  assert.throws(()=>call('pack',{id:second.id}),/修改/);
});

test('new side chats bind on receipt, do not switch browsers or reissue during an uncertain click',media,t=>{
  const {call,connect}=fixture(t);
  connect();
  const {id}=call('character',{name:'Example',description:'设计角色'});
  const {body,seal}=call('pack',{id});
  const data={id,body,seal,authorized:true,clean:true,names:[],thread:'new',browser:'edge'};
  assert.throws(()=>call('arm',{...data,browser:'chrome'}));
  assert.throws(()=>call('arm',{...data,thread:'main'}));
  call('arm',data);
  assert.equal(call('status').pending[0].state,'uncertain');
  assert.throws(()=>call('pack',{id}));
  assert.throws(()=>call('revise',{id,requested:true,reason:'new request'}));
  call('receipt',{id,thread:'example-thread',receipt:'receipt-one'});
  assert.equal(call('show',{id}).thread,'example-thread');
  assert.throws(()=>call('receipt',{id,thread:'example-thread',receipt:'receipt-two'}));
});

test('a verified unsent order frees the new chat slot without reopening its own task',t=>{
  const {call,connect}=fixture(t);
  connect();
  function draft(name) {
    const {id}=call('character',{name,description:'短发'});
    const {body,seal}=call('pack',{id});
    return {id,body,seal,authorized:true,clean:true,names:[],thread:'new',browser:'edge'};
  }
  const a=draft('First'),b=draft('Second');
  call('arm',a);
  assert.throws(()=>call('arm',b),/上个新旁聊/);
  assert.throws(()=>call('failed',{id:a.id,thread:'new',evidence:'未知'}));
  assert.throws(()=>call('arm',b),/上个新旁聊/);
  call('failed',{id:a.id,thread:'new',notSent:true,evidence:'未点发送，草稿仍在'});
  assert.equal(call('arm',b).clickOnce,true);
  assert.equal(call('show',{id:a.id}).order.state,'stopped');
  assert.throws(()=>call('pack',{id:a.id}));
});

test('two B orders cannot claim identical partial results, even if the first is stopped',media,t=>{
  const {call,model,clip,connect,send,png,root}=fixture(t);
  connect();
  const character=model(),source=clip();
  const start=()=>{
    const {id}=call('work',{source,character,mode:'B',auto:false});
    call('plan',{id,shots});
    return send(id);
  };
  const a=start(),b=start();
  const duplicate=join(root,'renamed.png');
  fs.copyFileSync(png(22),duplicate);
  call('result',{...a,first:1,files:[png(22)]});
  const mixed=()=>call('result',{...b,first:1,files:[duplicate]});
  assert.throws(mixed,/重复/);
  assert.equal(call('show',{id:b.id}).order.received.length,0);
  assert.ok(!fs.existsSync(join(root,'workspace/works',b.id,'05_首帧构图/生成')));
  call('failed',{...a,evidence:'本次任务已失败'});
  assert.throws(mixed,/重复/);
  call('revise',{id:a.id,requested:true,reason:'按原方案再做一版'});
  assert.throws(mixed,/重复/);
  assert.throws(()=>call('result',{...b,first:1,files:[png(23),png(23)]}),/重复/);
  assert.equal(call('result',{...b,first:1,files:[png(23),png(24)]}).next,'confirm');
});

test('revised styling drops obsolete attachments through video and preserves other references',media,t=>{
  const {call,model,clip,connect,send,png}=fixture(t);
  connect();
  const character=model();
  assert.throws(()=>call('work',{character,mode:'A',auto:true,notes:'从 https://example.invalid 取图'}),/链接/);
  const scene=call('library',{id:character,type:'scene',name:'山顶',file:png(25)});
  const {id}=call('work',{source:clip(),character,mode:'A',auto:false,outfit:'红裙',outfitFile:png(19),sceneFile:png(20),scene:'海滩'});
  call('plan',{id,shots});
  const before=call('pack',{id});
  const hash=(p,key)=>p.assets.find(a=>a.key===key)?.hash;
  const preview=i=>call('result',{...send(id),first:1,files:[png(i)]});
  preview(21);
  const change=changes=>call('revise',{id,requested:true,reason:'按新要求调整',changes});
  assert.throws(()=>change({outfit:'穿 @Image8 那件衣服'}),/标签/);
  assert.equal(call('show',{id}).status,'confirm');
  change({outfit:'绿色外套'});
  const next=call('pack',{id});
  assert.equal(hash(next,'outfit'),undefined);
  assert.equal(hash(next,'scene'),hash(before,'scene'));
  assert.match(next.body,/绿色外套/);
  assert.doesNotMatch(next.body,/红裙/);
  preview(22);
  assert.throws(()=>change({sceneFile:png(25),sceneId:scene.id}));
  change({sceneId:scene.id,outfitFile:png(24)});
  const updated=call('pack',{id});
  assert.ok(hash(updated,'scene')&&hash(updated,'outfit'));
  assert.notEqual(hash(updated,'scene'),hash(before,'scene'));
  assert.notEqual(hash(updated,'outfit'),hash(before,'outfit'));
  assert.doesNotMatch(updated.body,/海滩|红裙|绿色外套/);
  preview(23);
  call('confirm',{id,yes:true});
  const video=call('pack',{id});
  for(const key of ['scene','outfit'])assert.equal(hash(video,key),hash(updated,key));
  assert.doesNotMatch(video.body,/海滩|红裙|绿色外套/);
});

test('revised proportions survive full-body approval and subsequent modeling',media,t=>{
  const {call,png,connect,send}=fixture(t);
  connect();
  const {id}=call('character',{name:'Example',description:'原设定宽肩',assets:{face:png(1)}});
  call('approve',{id,part:'face',yes:true,bodyDesign:'肩宽，身材高挑'});
  call('result',{...send(id),files:[png(2)]});
  call('revise',{id,part:'full',requested:true,reason:'肩窄，身高中等'});
  const checkBody=()=>{
    const p=call('pack',{id});
    assert.doesNotMatch(p.body,/肩宽|宽肩|高挑/);
    assert.match(p.body,/肩窄，身高中等/);
    return p;
  };
  checkBody();
  call('result',{...send(id),files:[png(3)]});
  call('approve',{id,part:'full',yes:true});
  assert.equal(call('show',{id}).bodyDesign,'肩窄，身高中等');
  const next=checkBody();
  assert.equal(next.stage,'head');
  assert.equal(next.assets.find(a=>a.key==='full').hash,call('show',{id}).assets.full.hash);
});

test('a stopped full-body order distinguishes retry from redesign, and newer instructions supersede both',media,t=>{
  const {call,png,connect,send}=fixture(t);
  connect();
  const {id}=call('character',{name:'Example',assets:{face:png(1)}});
  call('approve',{id,part:'face',yes:true,bodyDesign:'原设定高挑'});
  assert.throws(()=>call('body',{id,bodyDesign:'见 workspace/inbox/example'}),/路径/);
  const stop=()=>call('failed',{...send(id),evidence:'任务失败'});
  stop();
  call('revise',{id,requested:true,reason:'按原方案继续'});
  assert.match(call('pack',{id}).body,/原设定高挑/);
  stop();
  call('revise',{id,requested:true,part:'full',reason:'身高中等'});
  assert.equal(call('show',{id}).bodyDesign,'身高中等');
  assert.doesNotMatch(call('pack',{id}).body,/原设定高挑/);
  call('result',{...send(id),files:[png(2)]});
  call('revise',{id,requested:true,part:'full',reason:'收窄肩线',bodyDesign:'窄肩'});
  call('body',{id,bodyDesign:'肩宽适中'});
  const last=call('pack',{id});
  assert.match(last.body,/肩宽适中/);
  assert.doesNotMatch(last.body,/收窄肩线|窄肩|原设定高挑|身高中等/);
});

function delivered(t,mode='C',auto=true) {
  const f=fixture(t);
  const {call,model,connect,clip,send,png,ff,root}=f;
  connect();
  const character=model(),source=clip();
  const {id}=call('work',{character,source,mode,auto,outfitFile:png(8),notes:'保留窗边光线'});
  call('plan',{id,shots});
  if(mode!=='C'){
    call('result',{...send(id),first:1,files:mode==='A'?[png(9)]:[png(9),png(10)]});
    if(!auto)call('confirm',{id,yes:true});
  }
  function finishVideo(work,color) {
    const file=join(root,work+'.mp4');
    ff('-f','lavfi','-i','color='+color+':s=90x160:r=10:d=2','-c:v','mpeg4',file);
    call('result',{...send(work),files:[file]});
    call('finish',{id:work});
    return call('show',{id:work});
  }
  const old=finishVideo(id,'yellow');
  const request={id,requested:true,reason:'人物本人左手全程不戴目标戒指'};
  return {...f,old,request,finishVideo};
}

test('C redo locks the original, keeps the old delivery and blocks relabeled video outputs',media,t=>{
  const {call,root,old,request,finishVideo}=delivered(t);
  const archive=JSON.parse(fs.readFileSync(join(root,old.base,'作品信息.json'),'utf8'));
  assert.equal(archive.original,old.source.file);
  assert.equal(archive.generated,old.generated.file);
  for(const output of [old.generated,old.final]){
    const copy=join(root,'renamed-'+output.hash+'.mp4');
    fs.copyFileSync(join(root,output.file),copy);
    for(const source of [output.file,copy]){
      assert.throws(()=>call('work',{source,mode:'C',auto:true}),/原视频/);
    }
    assert.throws(()=>call('redo',{...request,source:copy}),/禁止/);
  }
  assert.throws(()=>call('redo',{...request,requested:false}),/明确/);
  assert.throws(()=>call('redo',{...request,reason:'照 @Video2 修改'}),/标签/);
  assert.throws(()=>call('redo',{...request,changes:{source:old.final.file}}),/只能/);
  const retry=call('redo',request);
  assert.equal(retry.next,'pack');
  assert.equal(retry.sourceWork,old.id);
  assert.equal(retry.redoOf,old.id);
  assert.notEqual(retry.id,old.id);
  assert.throws(()=>call('redo',request),/未完成/);
  assert.throws(()=>call('redo',{...request,id:retry.id}),/已交付/);
  const p=call('pack',{id:retry.id});
  assert.equal(p.thread,'new');
  assert.equal(p.stage,'video');
  assert.equal(p.assets[0].hash,old.source.hash);
  assert.equal(p.assets[0].key,'source');
  assert.deepEqual(p.assets.slice(1).map(a=>a.hash),[...old.people,...old.extras].map(a=>a.hash));
  assert.ok(p.assets.every(a=>a.file.startsWith('workspace/works/'+retry.id+'/')));
  assert.match(p.body,/保留窗边光线/);
  assert.match(p.body,/左手全程不戴目标戒指/);
  assert.match(p.body,/禁止编辑、续拍/);
  assert.doesNotMatch(p.body,/T001|workspace|\.mp4/);
  const second=finishVideo(retry.id,'green');
  const next=call('redo',{...request,id:second.id,reason:'袖口平整'});
  assert.equal(next.sourceWork,old.id);
  const again=call('pack',{id:next.id});
  assert.equal(again.assets[0].hash,old.source.hash);
  assert.match(again.body,/左手全程不戴目标戒指/);
  assert.match(again.body,/袖口平整/);
  assert.deepEqual(call('show',{id:old.id}),old);
  assert.ok(fs.existsSync(join(root,old.final.file)));
});

for(const mode of ['A','B'])test(mode+' redo extracts fresh originals and keeps the correction through video',media,t=>{
  const {call,png,old,send,request}=delivered(t,mode,mode==='A');
  const {id,originals}=call('redo',{...request,changes:{outfit:'素色长袖'}});
  const still=call('pack',{id});
  assert.equal(still.stage,'frames');
  assert.equal(still.count,mode==='A'?1:2);
  assert.deepEqual(still.assets.filter(a=>a.key.startsWith('original:')).map(a=>a.hash),old.originals.map(a=>a.hash));
  assert.ok(originals.every(p=>p.startsWith('workspace/works/'+id+'/')));
  const files=mode==='A'?[png(12)]:[png(12),png(13)];
  const result=call('result',{...send(id),first:1,files});
  if(mode==='B'){
    assert.equal(result.next,'confirm');
    assert.throws(()=>call('pack',{id}));
    call('confirm',{id,yes:true});
  }else assert.equal(result.next,'pack');
  const movie=call('pack',{id});
  assert.equal(movie.assets[0].hash,old.source.hash);
  assert.equal(movie.assets.filter(a=>a.key.startsWith('frame:')).length,files.length);
  for(const p of [still,movie]) {
    assert.match(p.body,/左手全程不戴目标戒指/);
    assert.match(p.body,/素色长袖/);
    assert.ok(p.assets.some(a=>a.key==='hands'));
    assert.ok(!p.assets.some(a=>a.key==='outfit'||[old.final,old.generated,...old.frames].some(x=>x.hash===a.hash)));
  }
});

test('legacy output-as-source is recovered only with a unique same-character origin',media,t=>{
  const {call,old,root,request}=delivered(t);
  const stateFile=join(root,'workspace/state.json');
  const s=JSON.parse(fs.readFileSync(stateFile,'utf8'));
  // Simulate v0.1.1 recording the previous delivery as a new work's source.
  const mistaken={...old,id:'T002',base:'workspace/works/T002',history:[],extras:[],
    source:{...old.final,key:'source'},generated:undefined,final:undefined,character:'A02'};
  s.works.push(mistaken);
  const retry=()=>call('redo',{...request,id:mistaken.id});
  fs.writeFileSync(stateFile,JSON.stringify(s));
  assert.throws(retry,/来源或人物/);
  mistaken.character=old.character;
  const open={...mistaken,id:'T003',base:'workspace/works/T003',status:'video',
    source:{...mistaken.source,file:'workspace/works/T003/01_原视频/source.mp4'}};
  s.works.push(open);
  fs.writeFileSync(stateFile,JSON.stringify(s));
  assert.throws(()=>call('pack',{id:open.id}),/原视频/);
  const redone=retry();
  const p=call('pack',{id:redone.id});
  assert.equal(redone.sourceWork,old.id);
  assert.equal(p.assets[0].hash,old.source.hash);
  assert.ok(p.assets.some(a=>a.key==='outfit' && a.hash===old.extras[0].hash));
});

test('redo never falls back to a generated file when the original is changed or missing',media,t=>{
  const {call,root,old,request}=delivered(t);
  const path=join(root,old.source.file);
  fs.appendFileSync(path,'changed');
  assert.throws(()=>call('redo',request),/修改/);
  fs.renameSync(path,path+'.moved');
  assert.throws(()=>call('redo',request));
  assert.equal(call('status').works.length,1);
});
