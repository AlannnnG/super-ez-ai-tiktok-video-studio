// File-scoped workspace and asset checks adapted from EZAI TikTok / Video Auto Studio (MIT).
import fs from 'node:fs';
import path from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {inspect} from './media.mjs';

export function check(value, message) {
  if (!value) throw new Error(message);
  return value;
}
export function text(value, key='text', max=12000) {
  check(typeof value==='string' && value.trim() && value.length<=max && !value.includes('\0'), '请填写有效的 '+key);
  return value.trim();
}
export const optional = (v,key)=> v == null || v==='' ? '' : text(v,key);
export const digest = data=>createHash('sha256').update(data).digest('hex');
export const timestamp = ()=>new Date().toISOString();
export const find = (items,id)=>check(items.find(t=>t.id===id),'未找到 '+id);
export const item = (s,id)=>find([...s.characters,...s.works],id);
export function hashFile(file) {
  const h=createHash('sha256'), b=Buffer.alloc(1024*1024);
  const fd=fs.openSync(file,'r');
  try {
    for(let n; (n=fs.readSync(fd,b,0,b.length,null));) h.update(b.subarray(0,n));
  } finally { fs.closeSync(fd); }
  return h.digest('hex');
}
export const json = v=>JSON.stringify(v,null,2)+'\n';
export const reviewPending = c=> !c.faceOK?'face':!c.fullOK?'full':null;
export function catalog(s) {
  return {updatedAt:s.updatedAt,
    characters:s.characters.map(c=>({
      id:c.id,name:c.name,status:c.status,cover:c.assets.face?.file||'',
      assets:Object.entries(c.assets).map(([key,a])=>({key,file:a.file}))
    })),
    works:s.works.map(j=>({
      id:j.id,title:j.title,character:j.character,status:j.status,mode:j.brief.mode,auto:j.brief.auto,
      source:j.source.file,frames:j.frames.map(a=>a.file),video:j.final?.file||'',folder:j.base+'/',updatedAt:j.updatedAt
    }))
  };
}
const workspace='workspace/';
export function storeFor(root) {
  root=fs.realpathSync(root);
  function inside(file) {
    check(typeof file==='string' && file.startsWith(workspace) && !/[\\:\0]/.test(file),'工作区路径无效');
    let out=root;
    for(const segment of file.split('/')) {
      check(segment && !/[. ]$/.test(segment),'工作区路径无效');
      out=path.join(out,segment);
      check(!fs.lstatSync(out,{throwIfNoEntry:false})?.isSymbolicLink(),'工作区包含链接，请使用普通目录');
    }
    return out;
  }
  function atomic(file,data) {
    const dest=inside(file);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    const tmp=dest+'.'+randomUUID()+'.tmp';
    fs.writeFileSync(tmp,data,{flag:'wx',mode:0o600,flush:true});
    fs.renameSync(tmp,dest);
  }
  const write=(file,v)=>atomic(file,json(v));
  function asset(file,dir,key,kind='image',validateHash) {
    text(file,'本地文件');
    check(!/^[\\/]{2}|[\r\n]/.test(file) && !file.replace(/^[a-z]:[\\/]/i,'').includes(':'),'只接受本地文件');
    const source=path.resolve(root,file), ext=path.extname(source).toLowerCase();
    check((kind==='image'?/^\.(png|jpe?g|webp|bmp)$/i:/^\.(mp4|mov|webm|mkv|m4v|avi)$/i).test(ext),'文件类型不支持 '+ext);
    check(fs.lstatSync(source).isFile(),'请指定本地媒体文件');
    const hash=hashFile(source);
    validateHash?.(hash);
    const rel=dir+'/'+key.replaceAll(':','-')+'-'+hash.slice(0,14)+ext;
    const dest=inside(rel);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    if(!fs.existsSync(dest)) fs.copyFileSync(source,dest,fs.constants.COPYFILE_EXCL);
    check(hashFile(dest)===hash,'文件复制校验失败');
    return {key,file:rel,hash,meta:inspect(dest,kind)};
  }
  function verify(a) {
    const p=inside(a.file);
    check(fs.lstatSync(p).isFile() && hashFile(p)===a.hash,'资料缺失或已被修改，请恢复原件 '+a.file);
    return p;
  }
  function read() {
    const p=inside('workspace/state.json');
    if(!fs.existsSync(p))return {version:1,language:'zh',characters:[],works:[]};
    const s=JSON.parse(fs.readFileSync(p,'utf8'));
    check(s.version===1,'工作区版本不兼容');
    return s;
  }
  function change(fn) {
    const lock=inside('workspace/.lock');
    fs.mkdirSync(path.dirname(lock),{recursive:true});
    const fd=fs.openSync(lock,'wx');
    try {
      fs.writeFileSync(fd,String(process.pid));
      const s=read();
      const out=fn(s);
      s.updatedAt=timestamp();
      write('workspace/state.json',s);
      try {
        atomic('workspace/catalog.js','window.SUPER_EZ = '+JSON.stringify(catalog(s)).replaceAll('<','\\u003c')+';\n');
      } catch (err) {
        return {...out,warning:'状态已保存。仅首页刷新失败，请运行 refresh。'+err.message};
      }
      return out;
    } finally {
      fs.closeSync(fd);
      fs.unlinkSync(lock);
    }
  }
  return {root,inside,read,atomic,write,asset,verify,change};
}
