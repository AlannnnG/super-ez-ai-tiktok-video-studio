import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('index.html');
const helpers = read('ui/brief.js');
const app = read('ui/studio.js');
const {initial, path, compose} = runInNewContext(helpers + '\nStudioBrief');
const cast = [{id:'A01',name:'Sky',status:'ready',assets:[]},{id:'A02',name:'Sea',status:'draft',assets:[]}];

test('offline index includes all static dependencies and no remote assets',()=>{
  assert.match(html, /src="workspace\/catalog.js"/);
  assert.match(html, /default-src 'none'/);
  assert.doesNotMatch(html, /(?:href|src)="https?:/);
  for(const match of html.matchAll(/(?:src|href)="(ui\/[^"]+)"/g)) assert.ok(read(match[1]));
  assert.match(html, /<template id="sunset">/);
});
test('only a single ready character is preselected, and a draft never bypasses creation',()=>{
  assert.equal(initial(cast).character,'A01');
  assert.equal(initial([...cast,{id:'A03',status:'ready'}]).character,'');
  assert.equal(initial([]).mode,'');
  assert.match(compose({character:'A02'},cast,false).text,/创建或选择人物/);
  assert.doesNotMatch(compose({character:'A02'},cast,true).text,/Sea/);
});
test('the brief needs explicit choices for both opening frames and automation and preserves the specified details',()=>{
  const data = {...initial(cast), outfit:'black hoodie', setting:'hall', extra:'lens'};
  for(const en of [false,true]) {
    for (const automation of ['auto','manual']) {
      assert.equal(compose({...data,automation},cast,en).ready,false);
    }
    for (const mode of ['A','B','C']) {
      assert.equal(compose({...data,mode},cast,en).ready,false);
      for(const automation of ['auto','manual']) {
        const result = compose({...data,mode,automation},cast,en);
        assert.ok(result.ready);
        for (const token of ['A01','Sky','black hoodie','hall','lens',mode+' · ']) assert.ok(result.text.includes(token));
        assert.match(result.text,en ? /no automatic retries/i : /不自动重做/);
        assert.equal(/等我确认|wait for my approval/.test(result.text),automation==='manual' && mode!=='C');
      }
    }
    assert.equal(compose({...data,mode:'constructor',automation:'manual'},cast,en).ready,false);
    assert.equal(compose({...data,mode:'A',automation:'YES'},cast,en).ready,false);
  }
});
test('catalog links accept only encoded workspace-relative files and folders',()=>{
  assert.equal(path('workspace/影片 A/1#.mp4','video'),'./workspace/%E5%BD%B1%E7%89%87%20A/1%23.mp4');
  assert.equal(path('workspace/A01/','folder'),'./workspace/A01/');
  for(const raw of ['../x.png','workspace/../x.png','workspace/.. /x.png','workspace//x.png',
    'workspace/abc:123.png','workspace/face.svg','workspace/1.exe','file:///a.png','https://a.png',
    'workspace/path\\..\\abc.png','workspace/  /abc.png','workspace/face.jpg.html',undefined]) {
    assert.equal(path(raw,'image'),'');
  }
});

// Run the same page scripts on a minimal in-memory DOM. No third-party browser or network required.
function open(snapshot,hash='') {
  const nodes = new Map(), events = {}, clipboard = [];
  function $ (key) {
    if(!nodes.has(key))nodes.set(key,{innerHTML:'',setAttribute(k,v){this[k]=v;},showModal(){this.open=true;},close(){this.open=false;}});
    return nodes.get(key);
  }
  const ctx = {
    document:{querySelector:$,documentElement:{},addEventListener(type,fn){ events[type]=fn; }},
    addEventListener(type,fn){ events[type]=fn; },
    window:{SUPER_EZ:snapshot,scrollTo(){}},location:{hash},
    navigator:{clipboard:{writeText:text=>clipboard.push(text)}},setTimeout(){},clearTimeout(){}
  };
  runInNewContext(helpers + '\n' + app,ctx);
  return {$, clipboard,
    click:(dataset={},id='')=>events.click({target:{closest:()=>({dataset,id})}}),
    input:(name,value)=>events.input({target:{name,value,closest:()=>true}}),
    get main(){return $('#content').innerHTML;}};
}
test('opening mode A is recommended but not selected on first load or reset',()=>{
  const ui=open({characters:cast});
  const disabled=()=>ui.$('[data-copy="brief"]').disabled;
  assert.match(ui.main,/推荐/);
  assert.doesNotMatch(ui.main,/<input type="radio"[^>]*checked/);
  assert.match(ui.$('#brief').textContent,/首帧构图保护\s*待选择/);
  ui.input('automation','auto');
  assert.ok(disabled());
  assert.match(ui.$('#copy-note').textContent,/首帧模式/);
  ui.click({copy:'brief'});
  assert.equal(ui.clipboard.length,0);
  ui.click({},'language');
  assert.match(ui.main,/Recommended/);
  assert.match(ui.$('#brief').textContent,/Opening frame protection · Choose an option/);
  assert.ok(disabled());
  ui.input('mode','A');
  assert.equal(disabled(),false);
  ui.click({action:'reset'});
  assert.doesNotMatch(ui.main,/<input type="radio"[^>]*checked/);
  ui.input('mode','C');
  assert.ok(disabled());
  assert.match(ui.$('#copy-note').textContent,/automation/);
});
test('first launch without a catalog supports greeting, language, preview, reset and safe copying',async()=>{
  const ui=open();
  assert.match(ui.main,/你好/);
  assert.match(ui.main,/★/);
  ui.click({copy:'brief'});
  assert.equal(ui.clipboard.length,0);
  ui.click({copy:'hello'});
  await Promise.resolve();
  assert.equal(ui.clipboard[0],'你好');
  ui.input('outfit','<strong>blue</strong>');
  ui.input('mode','B');
  ui.input('automation','manual');
  ui.click({},'language');
  assert.doesNotMatch(ui.main,/<strong>blue/);
  assert.match(ui.main,/&lt;strong&gt;blue/);
  ui.click({copy:'brief'});
  await Promise.resolve();
  assert.match(ui.clipboard[1],/B · One opening image per shot/);
  ui.click({action:'reset'});
  assert.ok(ui.$('[data-copy="brief"]').disabled);
  ui.click({},'help');
  assert.match(ui.$('#detail').innerHTML,/Chrome or Edge/);
});
test('gallery escapes user text, opens links and reports the audio-matching stage',()=>{
  const c={...cast[0],name:'<script>mock</script>',assets:[{key:'face',file:'workspace/face.png'}]};
  const portraits=open({characters:[c]},'#characters');
  assert.doesNotMatch(portraits.main,/<script>mock/);
  portraits.click({detail:'0'});
  assert.match(portraits.$('#detail').innerHTML,/workspace\/face.png/);
  const library=open({works:[{id:'T001',status:'post',video:'https://example.org/x.mp4',source:'workspace/test.mp4',folder:'workspace/01/'}]},'#works');
  assert.match(library.main,/匹配原声/);
  library.click({detail:'0'});
  assert.match(library.$('#detail').innerHTML,/workspace\/test.mp4/);
  assert.match(library.$('#detail').innerHTML,/workspace\/01\//);
  assert.doesNotMatch(library.$('#detail').innerHTML,/https:/);
});
