import fs from 'node:fs';
import {join} from 'node:path';
import {storeFor,check,find,item,timestamp} from './store.mjs';
import {doctor} from './media.mjs';
import {brief} from './brief.mjs';
import {character,approve,bodyDesign,library,supply,describe} from './characters.mjs';
import {work,redo,sample,plan,confirm,finish,summarize} from './production.mjs';
import {pack,arm,receipt,result,failed,revise} from './dispatch.mjs';

const known=b=>['chrome','edge'].includes(b);
function browsers(s,d) {
  check(Array.isArray(d.online) && d.online.every(known),'请通过宿主工具实际检查 Chrome 和 Edge 连接');
  const online=[...new Set(d.online)];
  if(d.choose)check(online.includes(d.choose)&&(!s.browser||s.browser===d.choose),'原浏览器不可用，请重新连接');
  const browser=s.browser||d.choose||(online.length===1?online[0]:undefined);
  delete s.connectedAt;
  if(browser)s.browser=browser;
  return {online,browser,next:!online.length||browser&&!online.includes(browser)?'reconnect':browser?'connect':'choose'};
}
function connect(s,d) {
  check(known(s.browser)&&d.browser===s.browser&&d.signedIn===true&&d.sideChat===true&&
    d.draftVerified===true,'请先核实登录、独立旁聊和草稿读写，不能用本地状态代替浏览器验证');
  s.connectedAt=timestamp();
  return {browser:s.browser,verifiedAt:s.connectedAt,next:'status'};
}
function status(s) {
  const pending=[...s.characters,...s.works].filter(j=>j.order).map(j=>({
    id:j.id,stage:j.order.stage,state:j.order.state,thread:j.order.thread,receipt:j.order.receipt,
    count:j.order.count,received:j.order.received.length,reason:j.order.reason,packet:j.order.packet}));
  return {language:s.language,browser:s.browser,lastVerified:s.connectedAt,pending,
    characters:s.characters.map(describe),works:s.works.map(summarize)};
}
function form(s,d) {
  const ready=s.characters.filter(c=>c.status==='ready');
  const c=d.character?find(ready,d.character):ready.length===1?ready[0]:null;
  return {message:brief(d.language||s.language,c?c.id+' · '+c.name:''),
    characters:ready.map(({id,name})=>({id,name})),recommendedMode:'A',required:['source','mode','auto']};
}
function start(s,lang,db) {
  s.language=lang;
  const en=lang==='en';
  const message=en?'Welcome to Super EZ AI TikTok Video Studio. I will check local tools and the browser connection.':
    '欢迎使用 Super EZ AI TikTok Video Studio。我会检查本地工具和浏览器连接。';
  const tools=doctor(db.root);
  const missingSkills=['super-director','super-prompts'].filter(k=>
    !fs.existsSync(join(db.root,'skills',k,'SKILL.md')));
  return {message,tools,missingSkills,next:!tools.ok||missingSkills.length?'setup':'browsers',
    ...status(s),browserCheckRequired:true};
}
export const commands=['你好','hello','doctor','browsers','connect','status','brief','character',
  'supply','approve','body','library','work','redo','sample','plan','pack','arm','receipt','result','failed','revise','confirm','finish','show','refresh'];
const mutable={browsers,connect,character,supply,approve,body:bodyDesign,library,work,redo,sample,plan,arm,receipt,result,failed,revise,confirm,finish,
  refresh:s=>({characters:s.characters.length,works:s.works.length})};
export function run(root,cmd,d={}) {
  check(d && typeof d==='object'&&!Array.isArray(d),'参数须为 JSON 对象');
  cmd=cmd.toLowerCase();
  if(cmd==='help')return {usage:'node studio.mjs <command> [@input.json | - | JSON]',commands,guide:'skills/super-director/references/commands.md'};
  const db=storeFor(root);
  if(cmd==='doctor')return doctor(root);
  if(cmd==='status')return status(db.read());
  if(cmd==='show')return item(db.read(),d.id);
  if(cmd==='brief')return form(db.read(),d);
  if(cmd==='pack')return pack(db.read(),d,db);
  if(cmd==='你好'||cmd==='hello')return db.change(s=>start(s,cmd==='你好'?'zh':'en',db));
  check(Object.hasOwn(mutable,cmd),'命令不存在，请运行 node studio.mjs help');
  return db.change(s=>mutable[cmd](s,d,db));
}
