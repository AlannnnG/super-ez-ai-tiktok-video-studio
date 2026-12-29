// A reproducible, offline demonstration using the same shot schema and prompt engine as production.
import {readFileSync} from 'node:fs';
import {productionPrompt,selectAssets} from '../src/prompts.mjs';
import {validateShots} from '../src/production.mjs';
import {parts} from '../src/characters.mjs';

const guide=readFileSync(new URL('../skills/super-prompts/references/timeline.md',import.meta.url),'utf8');
const {shots:sample}=JSON.parse(guide.split('```json')[1].split('```')[0]);
const source={width:1080,height:1920,duration:4.25,hasAudio:true};
const shots=validateShots(sample,source.duration);
const people=selectAssets(shots,Object.keys(parts));
const brief={mode:'B',outfit:'深蓝色长袖衬衣，袖口扣好',scene:'',notes:'保持书的颜色和桌面布局。'};
console.log('离线示例 · 虚构两镜 · 不读取私有素材、不发送任务');
for(const stage of ['frames','video']){
  const still=stage==='frames';
  const images=[...people,...shots.map((_,i)=>(still?'original:':'frame:')+(i+1))];
  const refs=images.map((key,i)=>({key,label:'Image'+(i+1)}));
  if(!still)refs.unshift({key:'source',label:'Video1'});
  console.log('\n'+(still?'一 · 两张独立首帧':'二 · 一条视频')+'\n');
  console.log(productionPrompt({stage,shots,refs,source,brief}));
}
