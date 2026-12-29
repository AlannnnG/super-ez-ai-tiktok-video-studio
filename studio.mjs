#!/usr/bin/env node
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {run} from './src/engine.mjs';

const root=fileURLToPath(new URL('./',import.meta.url));
try {
  const [cmd='help',arg,...rest]=process.argv.slice(2);
  if(rest.length)throw Error('只接受一个 JSON 参数，可用 @文件路径 或 - 从标准输入读取');
  const raw=arg==='-'?fs.readFileSync(0,'utf8'):arg?.startsWith('@')?fs.readFileSync(arg.slice(1),'utf8'):arg;
  const data=raw===undefined?{}:JSON.parse(raw.replace(/^\uFEFF/,''));
  const value=run(root,cmd,data);
  console.log(JSON.stringify(value,null,2));
  if(cmd==='doctor'&&!value.ok)process.exitCode=1;
} catch(error) {
  const message=error.code==='EEXIST' && error.path?.endsWith('.lock')?
    '工作区正在写入。请等现有命令完成后先查 status。异常退出时请核实 workspace/.lock 中的进程。':error.message;
  console.error(JSON.stringify({error:message}));
  process.exitCode=1;
}
