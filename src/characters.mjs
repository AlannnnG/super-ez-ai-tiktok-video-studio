import {check,find,reviewPending,text,optional,timestamp} from './store.mjs';
import {checkPromptText} from './outbound.mjs';

const proportions=value=>checkPromptText(text(value,'身材要求'));

export const parts={
  face:'01_原始人物',full:'02_全身四视图',head:'03_头部四视图',torso:'04_躯干四视图',
  arms:'05_手臂四视图',legs:'06_腿部四视图',hands:'07_双手掌心手背',feet:'08_足部'
};
export function describe(c) {
  const missing=Object.keys(parts).filter(k=>!c.assets[k]);
  const pending=reviewPending(c);
  return {id:c.id,name:c.name,status:c.status,missing,
    next:c.order?.state|| (pending && c.assets[pending]?'approve':missing.length?'pack':'brief'),
    part:pending||missing[0],preview:pending?c.assets[pending]?.file:undefined,
    library:c.library.map(({id,type,name,asset})=>({id,type,name,file:asset.file}))};
}
function sync(c) {
  c.status=!reviewPending(c) && Object.keys(parts).every(k=>c.assets[k])?'ready':'draft';
  c.updatedAt=timestamp();
  return describe(c);
}
export function character(s,d,db) {
  const id='A'+String(s.characters.length+1).padStart(2,'0');
  const c={id,base:'workspace/characters/'+id,name:text(d.name,'name',100),
    description:checkPromptText(optional(d.description)),assets:{},library:[],history:[],faceOK:false,fullOK:false};
  if(d.inspiration) c.inspiration=db.asset(d.inspiration,c.base+'/设计参考','inspiration');
  s.characters.push(c);
  return d.assets?supply(s,{id,assets:d.assets},db):sync(c);
}
export function supply(s,d,db) {
  const c=find(s.characters,d.id);
  check(!c.order && c.status!=='ready','请先完成当前任务。已确认的人物档案不能覆盖');
  check(d.assets && Object.keys(d.assets).length,'请提供 assets');
  for(const [part,file] of Object.entries(d.assets)) {
    check(Object.hasOwn(parts,part) && !c.assets[part],'未知或已有部位 '+part);
    const a=db.asset(file,c.base+'/'+parts[part],part);
    check(!Object.values(c.assets).some(v=>v.hash===a.hash),'不同部位不能用同一文件充数');
    c.assets[part]=a;
  }
  return sync(c);
}
export function approve(s,d,db) {
  const c=find(s.characters,d.id);
  check(!c.order && d.yes===true && d.part && reviewPending(c)===d.part && c.assets[d.part],'请先展示待确认的人物图并取得用户同意');
  db.verify(c.assets[d.part]);
  c[d.part+'OK']=true;
  if(d.bodyDesign!=null) {
    if(d.part==='face')return bodyDesign(s,d);
    c.bodyDesign=proportions(d.bodyDesign);
  }
  return sync(c);
}
export function bodyDesign(s,d) {
  const c=find(s.characters,d.id);
  check(c.faceOK && !c.assets.full && !c.order,'只能在定脸后、提交全身图前调整身材设定');
  c.bodyDesign=proportions(d.bodyDesign);
  delete c.revision;
  return sync(c);
}
export function library(s,d,db) {
  const c=find(s.characters,d.id);
  check(['outfit','scene'].includes(d.type),'只支持服装和场景');
  const name=text(d.name,'素材名称',100), id='R'+String(c.library.length+1).padStart(3,'0');
  const asset=db.asset(d.file,c.base+'/'+(d.type==='outfit'?'09_服装':'10_场景'),d.type);
  c.library.push({id,name,type:d.type,asset});
  return {id,name,type:d.type,file:asset.file,character:c.id};
}
export function personPacket(c,d) {
  const part=d.part||describe(c).part;
  check(Object.hasOwn(parts,part) && !c.assets[part],'请使用尚未创建的部位');
  check(!reviewPending(c)||reviewPending(c)===part,'请先确认人物预览和身材');
  check(part!=='face'||c.inspiration||c.description,'请提供人物描述或参考照片');
  const keys={head:['face','full'],full:['face'],torso:['face','full'],arms:['face','full','torso'],
    hands:['face','full','arms'],legs:['face','full','torso'],feet:['face','full','legs']};
  const refs=(part==='face'?[c.inspiration]:keys[part].map(k=>c.assets[k])).filter(Boolean);
  return {stage:part,refs,count:1};
}
export function revisePerson(c,d) {
  check(c.status==='draft' && d.part===reviewPending(c) && c.assets[d.part],'只能改当前未确认的人物或身材。修改已确认的角色请另建版本');
  const retained=c.assets[d.part];
  if(d.part==='face') c.inspiration={...retained,key:'inspiration'};
  c.replaced??=[];
  c.replaced.push(...Object.values(c.assets).filter(a=>d.part==='face'||a.key!=='face'));
  c.assets=d.part==='face'?{}:{face:c.assets.face};
  return sync(c);
}
