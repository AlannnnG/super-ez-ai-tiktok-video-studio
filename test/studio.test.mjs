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
