import test from 'node:test';
import assert from 'node:assert/strict';
import {selectAssets, characterPrompt, productionPrompt} from '../src/prompts.mjs';

const keys = ['face', 'head', 'full', 'torso', 'arms', 'legs', 'hands', 'feet'];
const source = {width:720,height:1280,duration:4.25,hasAudio:true};
const shots = [
  {start:0,end:2.125,framing:'额头至锁骨，脸在右侧',camera:'固定前置机位',action:'微笑并说话',
    parts:['head'], audio:'嘴型配合原声「早上好」', beats:[{start:0.125,end:1.8,action:'先抬眼，随后张嘴',camera:'背景保持静止'}]},
  {start:2.125,end:4.25,framing:'只露双手',camera:'俯拍',action:'合上书页',parts:['hands'],transition:'书页擦过镜头后硬切'}
];
function refs(...names) {
  let count = 0;
  return names.map(key=>({key,label:key==='source'?'Video1':'Image'+(++count),file:'private/local-'+key+'.png'}));
}
function draft(stage, mode, files, change={}) {
  return productionPrompt({stage,shots,refs:files,brief:{mode,auto:true},source,...change});
}

test('Explicit inventories survive misleading words, and unavailable files are never invented',()=>{
  const selection = [{parts:['hands','hands'],action:'手指抬起，脚和头部都没有出镜'}];
  assert.deepEqual(selectAssets(selection,keys),['face','hands']);
  assert.deepEqual(selectAssets(shots,keys),['face','head','hands']);
  assert.deepEqual(selectAssets(shots,['hands','face']),['face','hands']);
  assert.throws(()=>selectAssets([{parts:['toString']}],keys));
});
test('Inferred assets distinguish a selfie, hand performance and walk',()=>{
  assert.deepEqual(selectAssets([{framing:'自拍近景'}],keys),['face','head']);
  assert.deepEqual(selectAssets([{action:'手势舞'}],keys),['face','head','torso','arms','hands']);
  assert.deepEqual(selectAssets([{action:'全身行走'}],keys),['face','head','full','legs','feet']);
  assert.ok(selectAssets([{beats:[{action:'抬手'}]}],keys).includes('hands'));
});
test('Fallback references ignore hidden groups without discarding visible neighbors',()=>{
  const framing='自拍近景，腿脚都在画外';
  assert.deepEqual(selectAssets([{framing}],keys),['face','head']);
  assert.deepEqual(selectAssets([{framing,parts:[],action:'走路时挥手'}],keys),['face','head','arms','hands']);
  assert.deepEqual(selectAssets([{framing,action:'迈步，脚步平稳'}],keys),['face','head']);
  assert.deepEqual(selectAssets([{framing,parts:['legs','feet']}],keys),['face','legs','feet']);
  assert.deepEqual(selectAssets([{framing:'仅见脸部、手部，腿部和双脚均未入镜'}],keys),['face','head','hands']);
  assert.deepEqual(selectAssets([{framing:'看不到双手和下半身',action:'微笑'}],keys),['face','head']);
  assert.deepEqual(selectAssets([{framing:'hands visible, legs and feet are out of frame',action:'walking'}],keys),['face','hands']);
  assert.deepEqual(selectAssets([{framing:'no feet, hands and arms completely occluded, legs visible'}],keys),['face','legs']);
  assert.deepEqual(selectAssets([{framing:'footage of a warm cafe, looking ahead'}],keys),['face']);
});
test('Partial occlusion, later beats and other shots preserve actual visible parts',()=>{
  const opening='双手被桌面完全挡住，腿脚都在画外';
  assert.deepEqual(selectAssets([{opening}],keys),['face']);
  assert.deepEqual(selectAssets([{opening,beats:[{action:'右手入镜'}]}],keys),['face','hands']);
  assert.deepEqual(selectAssets([{framing:'双手被部分遮挡，脚不入镜'}],keys),['face','hands']);
  assert.deepEqual(selectAssets([{opening},{framing:'鞋子特写'}],keys),['face','feet']);
  const shot={start:0,end:1,framing:'脸部近景，腿脚都在画外',action:'走路时微笑',camera:'固定机位'};
  const body=draft('video','C',refs('source','face','head'),{shots:[shot]});
  assert.match(body,/腿脚都在画外/);
  assert.doesNotMatch(body,/承重脚贴地/);
});
test('All character prompts use only relevant labels and keep input names private',()=>{
  for (const part of keys) {
    const r = part==='face' ? refs('inspiration') : refs('face');
    const text = characterPrompt({part,description:'在左侧分缝',refs:r});
    assert.ok(text.includes('@Image1') && text.includes('在左侧分缝'));
    assert.ok(!text.includes('private'));
    if (['head','torso','full','arms','legs'].includes(part)) assert.ok(text.includes('四视图') && text.includes('人物右侧面'));
    if (part==='hands') assert.ok(text.includes('手背') && text.includes('掌心'));
  }
  assert.ok(!characterPrompt({part:'face',description:'短发'}).includes('@'));
  assert.throws(()=>characterPrompt({part:'head',refs:refs('full')}));
  assert.throws(()=>characterPrompt({part:'legs',refs:refs('face','scene')}));
});
test('Mode B binds opening photos by shot key even with reversed gallery order',()=>{
  const text = draft('frames','B',refs('original:2','face','original:1','outfit','scene'));
  assert.match(text,/镜头 01，0 秒.*@Image3/);
  assert.match(text,/镜头 02，2\.125 秒.*@Image1/);
  assert.doesNotMatch(text,/早上好|@Video|private/);
  const video = draft('video','B',refs('source','frame:2','face','frame:1'));
  assert.match(video,/镜头 01，0 秒 至 2\.125 秒.*@Image3/);
  assert.match(video,/镜头 02，2\.125 秒 至 4\.25 秒.*书页擦过镜头后硬切.*@Image1/);
  assert.match(video,/0\.125 秒 至 1\.8 秒.*先抬眼.*背景保持静止/);
  assert.equal(video.split('早上好').length,2);
  assert.ok(video.includes('主角是 @Image2') && video.includes('静音'));
});
test('Mode A protects only the beginning and C never takes a generated frame',()=>{
  const a = draft('frames','A',refs('face','original:1'),{shots:shots.slice(0,1)});
  assert.ok(!a.includes('合上书页'));
  const video = draft('video','A',refs('source','face','frame:1'));
  assert.ok(video.includes('合上书页'));
  assert.equal(video.match(/作为本镜头第一帧/g).length,1);
  const noFrame = draft('video','C',refs('source','face'),{source:{...source,hasAudio:false},brief:{mode:'C',outfit:'蓝色夹克',scene:'浅绿墙面',notes:'不加字幕'}});
  for (const item of ['蓝色夹克','浅绿墙面','不加字幕','原片无声']) assert.ok(noFrame.includes(item));
  assert.ok(!noFrame.includes('作为本镜头第一帧'));
});
test('Reject attachment mixups, duplicate labels, inconsistent modes and invalid beat times',()=>{
  assert.throws(()=>draft('video','B',refs('source','face','frame:1')));
  assert.throws(()=>draft('video','C',refs('source','face','original:1')));
  assert.throws(()=>draft('frames','A',refs('face','original:1','original:2')));
  assert.throws(()=>draft('frames','C',refs('face','original:1')));
  assert.throws(()=>draft('video','C',refs('source','face','face')));
  assert.throws(()=>draft('video','C',[...refs('source','face'),{key:'head',label:'image1'}]));
  assert.throws(()=>draft('video','C',[...refs('source','face'),{key:'head',label:'Image2\n错单'}]));
  assert.throws(()=>draft('video','C',refs('source','face'),{shots:[{...shots[0],beats:[{start:0,end:3,action:'过界'}]}]}));
});
test('Localized browser chips keep their text and resolve duplicate ordinals',()=>{
  const files = [{key:'source',label:'视频 1'},{key:'face',label:'图片2'}];
  const text = draft('video','C',files);
  assert.ok(text.includes('@图片2') && text.includes('@视频 1'));
  assert.throws(()=>draft('video','C',[...files,{key:'head',label:'Image 2'}]));
});
test('An opening image uses the measured still, never a later beat or camera move',()=>{
  const scene={...shots[0],opening:'脸在右侧，双眸低垂，嘴部放松',camera:'最后拉远',expression:'结尾微笑'};
  const body=draft('frames','A',refs('face','original:1'),{shots:[scene]});
  assert.match(body,/双眸低垂/);
  assert.doesNotMatch(body,/张嘴|抬眼|最后拉远|结尾微笑/);
});
