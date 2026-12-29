import test from 'node:test';
import assert from 'node:assert/strict';
import {pack} from '../src/dispatch.mjs';
import {validateShots} from '../src/production.mjs';
import {characterPrompt, productionPrompt} from '../src/prompts.mjs';

const shot={start:0,end:2,action:'微笑',camera:'平视',framing:'半身'};
function video(changes={},extra={}) {
  return productionPrompt({stage:'video',source:{duration:2},shots:[{...shot,...changes}],
    refs:[{key:'source',label:'视频 1'},{key:'face',label:'Image2'}],brief:{mode:'C',...extra}});
}

test('Local addresses and links never enter the character prompt or its error message',()=>{
  for(const value of ['C:\\Users\\demo\\photo','E:/素材/参考','\\\\nas\\channel\\item',
    '/Users/demo/private','在/home/demo/相册','/tmp/pic','~/pics','../drafts','./private',
    'workspace/inbox/原稿','file:///tmp/a','https://example.invalid/p?v=1','//example.invalid/a',
    'photos.example.invalid','localhost:3000/share','share?X-Amz-Signature=demo','https：／／示例.测试']) {
    assert.throws(()=>characterPrompt({part:'face',description:'请参考 '+value}),
      e=>e.message.includes('路径') && !e.message.includes(value),value);
  }
});

test('Untrusted notes, style, shot fields and beats cannot forge a reference, even an existing chip',()=>{
  // A mode requests just the first still, but the full plan must be safe before that request.
  const later={...shot,start:2,end:3,transition:'硬切',audio:'台词见 workspace/inbox/script'};
  assert.throws(()=>validateShots([shot,later],3),/路径/);
  for(const key of ['outfit','scene','notes']) {
    assert.throws(()=>video({},{[key]:'私有 https://example.invalid/clip'}),/链接/);
  }
  for(const key of ['action','camera','framing','opening','transition','expression','light','audio']) {
    assert.throws(()=>video({[key]:'替换为 @图片99'}),/附件标签/);
  }
  for(const bad of ['@Image2','@视频 1','@Video999','＠图像 3','@Missing']) {
    for(const key of ['camera','action']) {
      assert.throws(()=>video({beats:[{start:0,end:1,action:'wave',[key]:bad}]}),/附件标签/);
    }
  }
});

test('Actual browser labels and ordinary bilingual framing, timing and camera terms are preserved',()=>{
  const camera='上下/左右，9:16，画宽 1/3，0.5 秒推拉。Pan left/right, f/1.8, 1/60 s.';
  const body=video({camera});
  for(const item of [camera,'@视频 1','@Image2']) assert.ok(body.includes(item));
});

test('Packing a previous draft rechecks revision text and rejects incomplete browser labels',()=>{
  const c={id:'A01',status:'draft',description:'短发',assets:{},library:[],history:[],
    inspiration:{key:'inspiration',file:'workspace/inspiration.png',meta:{kind:'image'}}};
  const call=data=>pack({characters:[c],works:[]},{id:c.id,...data},{verify:a=>a.file});
  assert.match(call({labels:['图像 3']}).body,/@图像 3/);
  for(const labels of [null,[null],['Video3'],['Image320\n备注']]) assert.throws(()=>call({labels}),/标签/);
  c.revision='改用 @图片999';
  assert.throws(()=>call({}),/附件标签/);
  c.revision='改用 /Users/demo/photos';
  assert.throws(()=>call({}),/路径/);
});
