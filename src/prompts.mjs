// Pure functions. Paths and local project metadata never become Muse prompt text.
import {checkPromptText} from './outbound.mjs';

const purposes = {
  face: '唯一的角色身份照。五官、脸型、发际线和发型以此为准',
  head: '同一人的头部四视图。只补充转头时耳位、鼻尖、颌线、发缝和后脑轮廓',
  full: '同一人的全身四视图。只取头身比、肩腰胯关系和四肢长度',
  torso: '只取本人肩线、胸廓、腰线和骨盆的比例及转动轴',
  arms: '只取本人肩至腕的长度、肘位和连接形态',
  legs: '只取本人髋、膝、踝的比例和腿部轮廓',
  hands: '只取本人手指比例、指甲和腕掌连接，掌背朝向服从动作',
  feet: '只取本人踝、足弓、脚趾与脚跟结构，承重方向服从步态',
  inspiration: '仅按本轮说明参考人物设计，使用当前指定的外观特征',
  source: '用户最初提供的原视频，唯一的动作与运镜依据。按原片时间线还原表演、构图和机位。原演员的五官和体型不参与角色设计',
  outfit: '只取服装与配饰的款式、面料、颜色、层次和穿法，不取展示者外貌与身形',
  scene: '只取空间布局、陈设、材质与环境光，透视和机位由本镜头确定'
};
const bodyParts = ['face', 'head', 'full', 'torso', 'arms', 'legs', 'hands', 'feet'];
const fourView = {
  head: '头部四视图。平视，头顶到锁骨完整入画，四栏头顶、耳位、下巴等高。正面看清五官间距，两个严格侧面分别呈现额头、鼻尖、唇和下巴的轮廓，背面拍全后脑、发旋、发尾和颈部。',
  full: '全身四视图。从头顶到脚底完整入画，四栏头顶等高、脚底齐平。自然站直，双臂松放略离腰侧，肩、髋、膝、脚尖随身体一起转。每个方向都能读出头身比例和腰胯线。',
  torso: '躯干四视图。从颈根到胯下，肩峰、胸廓、腰线和骨盆轮廓清楚。保持自然呼吸，双臂稍离身，让腰侧露出。侧面露出自然脊柱曲线，背面看清双肩和肩胛位置。',
  arms: '手臂四视图。双臂从肩峰到手腕完整，略屈肘，腕部松弛。正背面双臂与躯干留出间隙，两个侧面分别看清近侧的上臂、肘尖、前臂旋向和腕部，不把两臂叠成一条。',
  legs: '腿部四视图。从髋部到脚底，清楚表现大腿、膝盖、小腿、脚踝和落脚点，穿同一条素色合身长裤。两脚自然分开，左右侧面各能看到近侧膝线和踝位。'
};
const closeups = {
  hands: '拍摄双手细节，交付一张左右两栏的参考图。第一栏左右手掌心同时朝向镜头，第二栏同一双手的手背同时朝向镜头。拍全手腕至每个指尖，手指自然微分，拇指根部、指节和指甲清楚，左右手的区别保留。',
  feet: '拍摄一张双脚细节照片。相机略高于脚踝，从前侧斜看自然站立的双脚。两脚略微错开，拍全脚踝、脚背、脚趾、足弓、脚跟和接地边缘，脚掌与地面受力对应。'
};
const join = lines => lines.filter(Boolean).join('\n');
const clean = s => typeof s === 'string' ? s.trim().replace(/\s+/g, ' ') : '';
const field = (heading, value) => {
  const content = checkPromptText(clean(value));
  return content && heading + '　' + content;
};
const tag = ref => '@' + ref.label;

// A shot's explicit visual inventory wins over text, which may also mention
// hidden parts, an absent prop or a comparison with an earlier composition.
function visibleText(shot) {
  return [shot.opening, shot.framing, shot.action, shot.camera, shot.expression,
    ...(shot.beats || []).flatMap(b => [b.action, b.camera])].map(clean).join('。');
}

// Scope a visibility cue to its adjacent list ("腿脚", "hands and feet").
// Keep the original text for Muse. Only the fallback reference picker uses this mask.
const regions = {
  lower: /下半身|下身|下肢|腰部?以下|\blower body\b/,
  full: /全身|\bfull[ -]?(?:body|length)\b/,
  head: /头部|面部|脸部?|\b(?:head|face)\b/,
  torso: /上半身|上身|躯干|肩膀?|胸部?|腰部?|\b(?:upper body|torso|shoulders?|waist)\b/,
  arms: /手臂|[前上双左右]臂|肘部?|\b(?:arms?|elbows?|forearms?)\b/,
  hands: /手(?:部|指|背|掌|腕|心)?(?!机|臂)|掌心|指尖|\b(?:hands?|fingers?|palms?|wrists?)\b/,
  legs: /腿部?|膝盖?|\b(?:legs?|knees?|thighs?)\b/,
  feet: /脚(?:部|步|踝|尖|掌|跟|趾)?|足部?|鞋子?|\b(?:feet|foot|shoes?|toes?|heels?|ankles?)\b/
};
const terms = new RegExp(Object.entries(regions).map(([k,r]) => '(?<' + k + '>' + r.source + ')').join('|'), 'gi');
const listGap = /^\s*(?:[、/&和与及或]|and|or)?\s*(?:[双两左右大小]|both |left |right )?$/i;
const hiddenBefore = /(?:看不见|看不到|没有(?:露出)?|未露出|不见|不露出?|不显示|不拍到?|遮住|挡住|画(?:面)?外的?|\b(?:no|without|cannot see|can't see)(?: visible)?)\s*(?:[双两左右大小]|both |left |right )?$/i;
const outside = /^(?:都|均|始终|全程|完全|一直)*(?:在(?:画面?|镜头|取景框)之?外|画面?外|不在画面?内?|(?:不|未|没有)(?:可见|露出|出镜|入镜|入画|出现)|看不见|看不到)/;
const occluded = /^(?:都|均|完全|全程)?被(?![^，。；、,.]{0,8}(?:部分|局部|一半))[^，。；、,.]{0,8}(?:遮挡|遮住|挡住|裁掉)/;
const offscreen = /^(?:(?:are|is|remain|both|entirely|fully|completely) )*(?:(?:out of|outside|below) (?:the )?(?:frame|shot|view)|off[ -]?(?:screen|camera)|not (?:visible|in (?:the )?frame|shown)|hidden|occluded|cropped out)\b/i;
const visibleBefore = /(?:露出|可见|看到|看见|显露|[左右]|\b(?:left|right|visible))\s*$/i;
const visibleAfter = /^(?:都|均|重新|随后|部分|逐渐|抬起)*(?:可见|出镜|入镜|入画|特写|露出|在画面?内|进入画面)|^(?:(?:is|are|both|partially) )*(?:visible|in frame|enters? (?:the )?frame|close-up)\b/i;

function visibleCues(shot) {
  const raw = visibleText(shot);
  const words = [...raw.matchAll(terms)];
  const hidden = new Set(), seen = new Set();
  let text = '', pos = 0;
  for (let i = 0; i < words.length;) {
    const start = words[i].index, parts = [];
    let end;
    do {
      const word = words[i++];
      parts.push(Object.keys(word.groups).find(k => word.groups[k]));
      end = word.index + word[0].length;
    } while (i < words.length && listGap.test(raw.slice(end, words[i].index)));
    const before = raw.slice(Math.max(0,start-40), start), after = raw.slice(end,end+60).trimStart();
    const absent = hiddenBefore.test(before) || outside.test(after) || occluded.test(after) || offscreen.test(after);
    if (absent) {
      text += raw.slice(pos,start) + ' ';
      pos = end;
      for (const k of parts) hidden.add(k);
    } else if (visibleBefore.test(before) || visibleAfter.test(after)) {
      for (const k of parts) seen.add(k);
    }
  }
  // Mere movement (e.g. walking) does not override the crop, but a later reveal does.
  if (hidden.has('lower')) { hidden.add('legs'); hidden.add('feet'); }
  for (const k of seen) hidden.delete(k);
  if (hidden.has('legs') && !seen.has('full')) hidden.add('full');
  return {text:text + raw.slice(pos), hidden};
}
function inferParts(shot) {
  if (shot.parts?.length) return shot.parts;
  const {text:t, hidden} = visibleCues(shot);
  const keys = new Set();
  const add = (...parts) => parts.forEach(p => keys.add(p));
  if (shot.expression || /头部|面部|脸|发型|眉眼|微笑|自拍|口播|转头|回头|转身|背面|背影|近景|半身|全身|\b(?:face|head|portrait|selfie|talking|smile|smiling)\b/i.test(t)) add('head');
  if (/全身|全景|背影|转身|起身|转体|站起|起跳|行走|迈步|走路|跑步|步伐|舞步|脚步|\b(?:full[ -]?(?:body|length)|walk(?:s|ing)?|dance|dancing|jump(?:s|ing)?|running)\b/i.test(t)) add('full');
  if (/半身|胸|腰|肩|躯干|上身|上半|扭胯|手势舞|torso|waist|shoulder|upper body/i.test(t)) add('torso');
  if (/手势|手指|手掌|掌心|手背|拇指|指尖|食指|握|指节|手心|拍手|挥手|双手|[左右抬伸举放摆招]手|手部|翻腕|掌背|\b(?:hands?|fingers?|palms?|grip)\b/i.test(t)) add('hands');
  if (/肘|手臂|双臂|肩膀|前臂|上臂|抬臂|展臂|抬手|挥手|手势舞|伸手|举手|招手|\b(?:elbows?|(?:fore)?arms?|waving)\b/i.test(t)) add('arms');
  if (/全身|下身|下半身|腿|膝|步伐|迈步|行走|走路|跑步|踏步|舞步|起跳|落脚|\b(?:legs?|knees?|walk(?:s|ing)?|dance|dancing|jump(?:s|ing)?)\b/i.test(t)) add('legs');
  if (/足部|脚|鞋|踮|踝|落地|踏步|步伐|迈步|行走|走路|跑步|舞步|\b(?:feet|foot|heels?|toes?|shoes?|walk(?:s|ing)?)\b/i.test(t)) add('feet');
  if (/手势舞|hand dance/i.test(t)) add('head');
  if (/hand dance/i.test(t) && !/全身|腿|脚|full[ -]?body|\b(?:legs?|feet|foot)\b/i.test(t)) {
    keys.delete('full');
    keys.delete('legs');
    add('torso','arms','hands','head');
  }
  return [...keys].filter(k => !hidden.has(k));
}

export function selectAssets(shots, availableKeys) {
  const available = new Set(availableKeys);
  const visible = new Set(['face']);
  for (const shot of shots) {
    for (const part of inferParts(shot)) {
      if (!bodyParts.includes(part)) throw new Error('未知的人物部位 ' + part);
      visible.add(part);
    }
  }
  return bodyParts.filter(k => available.has(k) && visible.has(k));
}

function checkRefs(refs, allowed) {
  const seen = new Set();
  const byKey = new Map();
  for (const ref of refs) {
    if (!allowed.has(ref.key)) throw new Error('当前阶段不能使用附件 ' + ref.key);
    const video = ref.key === 'source';
    const type = video ? /^(?:Video|视频) ?([1-9]\d*)$/i : /^(?:Image|图片|图像) ?([1-9]\d*)$/i;
    const match = typeof ref.label === 'string' && ref.label.match(type);
    const canonical = (video ? 'video' : 'image') + match?.[1];
    if (!match || seen.has(canonical)) throw new Error('核对网页附件标签的类型、编号及重复项。');
    seen.add(canonical);
    if (byKey.has(ref.key) && !['outfit','scene','inspiration'].includes(ref.key)) throw new Error('附件用途重复 ' + ref.key);
    byKey.set(ref.key, tag(ref));
  }
  return byKey;
}

export function characterPrompt({part, description, refs = []}) {
  if (!bodyParts.includes(part)) throw new Error('未识别的建模部位。');
  const labels = checkRefs(refs, new Set([...bodyParts, 'inspiration']));
  if (part !== 'face' && !labels.has('face')) throw new Error('身体资料须引用已确认的身份照片。');
  const directions = part === 'face'
    ? ['拍一张单人正面身份预览照，平视，头部端正，完整覆盖发顶到肩颈。自然放松，清楚呈现发际线、眼距、鼻唇和下颌轮廓，保留真实肤质。']
    : fourView[part]
      ? [fourView[part],
        '只出一张横幅，四栏等宽，从左到右依次为正面、人物左侧面、人物右侧面、背面。侧面呈严格九十度，背面面向远方。四栏里是同一人在同一位置依次转向，等比例、同视距、同机位高度、同光向。保留本人固有的左右差异，两个侧面分别拍摄。',
        '采用同一套素色合身不透明服装，保留人物自然比例。每栏边界独立，不跨栏，不添加文字、角标和装饰性图案。']
      : [closeups[part]];
  return join([
    ...refs.map(r => tag(r) + '　' + purposes[r.key] + '。'),
    field('本次人物设定', description),
    labels.has('face') && '保持同一角色的固有面貌、肤色和骨骼比例。只展示本次所需区域，未出镜部位留在画外。',
    ...directions,
    '背景简洁，光线柔和均匀，透视自然，轮廓与背景分离。只交付本次指定的一张独立成图。'
  ]);
}

const seconds = value => String(Number(value.toFixed(6))) + ' 秒';
const span = ({start, end}) => seconds(start) + ' 至 ' + seconds(end);
const shotId = i => '镜头 ' + String(i + 1).padStart(2, '0');
const original = i => 'original:' + (i + 1);
const frame = i => 'frame:' + (i + 1);

export function checkShots(shots) {
  if (!Array.isArray(shots) || !shots.length) throw new Error('请先提供原片镜头。');
  for (const [i, shot] of shots.entries()) {
    const {start, end, action, camera, framing, beats = []} = shot;
    if (![start,end].every(Number.isFinite) || start < 0 || end <= start || (i && start < shots[i - 1].end - 1e-6)) throw new Error(shotId(i) + ' 的时码无效或重叠。');
    if (![action,camera,framing].every(clean)) throw new Error(shotId(i) + ' 缺少动作、机位或构图。');
    // Check motion and dialogue before a still is requested, too.
    for (const value of [action,camera,framing,shot.opening,shot.transition,shot.expression,shot.light,shot.audio]) {
      checkPromptText(clean(value));
    }
    let prev = start;
    for (const beat of beats) {
      checkPromptText(clean(beat.action));
      checkPromptText(clean(beat.camera));
      if (![beat.start,beat.end].every(Number.isFinite) || beat.start < prev - 1e-3 || beat.end <= beat.start || beat.end > end + 1e-6 || !clean(beat.action)) throw new Error(shotId(i) + ' 的动作拍点超出镜头、重叠或缺少描述。');
      prev = beat.end;
    }
  }
}

function style(kind, input, labels) {
  const item = kind === 'outfit' ? '服装' : '场景';
  const text = clean(input);
  if (labels.has(kind)) return field(item, '以本次' + item + '附件为依据。' + text);
  if (text) return field(item, text);
  return item + '沿用原片，未显示的细节结合角色和本片动作自然补足。';
}

function describeAsset(ref) {
  // Numbered frame tags appear next to the actual shot, never in a second
  // generic list from which a different image could be inferred.
  if (ref.key.includes(':')) return '';
  return tag(ref) + '　' + purposes[ref.key] + '。';
}

function focusNotes(shot, still) {
  const visible = new Set(inferParts(shot));
  const t = visibleText(shot);
  const details = [];
  if (/镜中|镜子|镜前|镜面|对镜|mirror/i.test(t)) {
    details.push('镜内外的持物侧、遮脸区域和反射方向与原片对应。');
  } else if (/自拍|前置|selfie/i.test(t)) {
    details.push('保持自拍近臂透视和持机侧切边，镜头外的设备留在画外。');
  }
  if (visible.has('hands')) details.push(still
    ? '按截图放置指尖、掌背和腕部折角，保留指缝与前后遮挡。'
    : '保持原片的掌背朝向、手指弯伸和触物间隙，手与脸的遮挡按原路径出现或解除。');
  if (visible.has('arms')) details.push('肩肘腕连续，肘部按原画面裁切。');
  if (visible.has('torso')) details.push('肩线和腰胯维持原片的相对朝向，衣褶服从受力。');
  if (visible.has('legs') || visible.has('feet')) details.push(still
    ? '按可见的腿脚和支撑面还原受力方向。'
    : '下肢的弯曲和受力时机按原片执行，承重脚贴地时位置稳定。');
  if (!still && visible.has('head') && /笑|扭头|转头|回头|转身|遮挡|回眸|smile|turn|occlu/i.test(t)) {
    details.push('表情变化与转动都由原角色完成，可见时眼距、耳位、发际线和下颌结构一致。');
  }
  return details.join('');
}

function opening(shot, i, labels) {
  const from = labels.get(original(i));
  return join([
    shotId(i) + '，' + seconds(shot.start) + '，只重建 ' + from + ' 所示的这个瞬间。',
    field('开场静态画面', shot.opening || '只按该张截图还原身体姿势、镜头边界、光线和神态。'),
    focusNotes(shot,true)
  ]);
}

function movingShot(shot, i, labels) {
  const image = labels.get(frame(i));
  return join([
    shotId(i) + '，' + span(shot) + '。' + (i ? clean(shot.transition) || '按原片此处的切换方式进入。' : '') +
      (image ? '以 ' + image + ' 作为本镜头第一帧，动作随即开始。' : '按原片该时刻直接进入对应构图。'),
    field('景别与边界', shot.framing),
    field('起始状态', shot.opening),
    field('机位与运动', shot.camera),
    field('动作', shot.action),
    ...(shot.beats || []).map(b => span(b) + '　' + clean(b.action) + (clean(b.camera) ? '　' + clean(b.camera) : '')),
    field('表情与视线', shot.expression),
    field('光线与空间', shot.light),
    field('声音节拍与口型', shot.audio),
    focusNotes(shot,false)
  ]);
}

function correctionLines(brief,still,labels) {
  if(!brief.correction)return [];
  const goal=checkPromptText(brief.correction);
  return [
    still
      ? '仅依据下列原视频截图、正式人物及本轮指定的造型资料全新生成开场照片。禁止复用旧版首帧、旧成片或其截图。'
      : '从 '+labels.get('source')+' 第零秒开始，依据本轮正式人物资料重新生成完整视频。禁止编辑、续拍、拼接或引用先前的生成视频、成片及其衍生帧。',
    field('本轮必须实现的画面',goal),
    '若原片、参考图或分镜中存在与本轮明确修改项冲突的细节，以本轮修改为准。其余动作、身份、构图、光线和遮挡关系保持不变。',
    /戒指|指环|\brings?\b/i.test(goal) &&
      '按人物本人区分左右手，保留原有镜像。手部参考只取骨骼、指形与肤色。指定去掉的饰品及其金属反光、投影一并消失，指节皮肤与纹理自然连续，不转移到其他手指，不修改其余饰品。',
    !still && '同一要求覆盖每个镜头。翻转、遮挡解除、重新入画、镜中反射和转场后都保持目标状态。'
  ];
}

export function productionPrompt({stage, shots, refs, brief, source}) {
  const still = stage === 'frames';
  if (!still && stage !== 'video') throw new Error('未知的制作阶段。');
  checkShots(shots);
  if (!['A','B','C'].includes(brief.mode) || (still && (brief.mode === 'C' || (brief.mode === 'A' && shots.length !== 1)))) throw new Error('首帧模式与本次制作不符。');
  const expected = brief.mode === 'C' ? [] : shots.slice(0, brief.mode === 'A' ? 1 : shots.length).map((_,i) => still ? original(i) : frame(i));
  const required = ['face', ...(still ? [] : ['source']), ...expected];
  const labels = checkRefs(refs, new Set([...required, ...bodyParts, 'outfit', 'scene']));
  for (const key of required) if (!labels.has(key)) throw new Error('本阶段缺少附件 ' + key);
  const actor = labels.get('face');
  const dimensions = source.width && source.height ? checkPromptText(source.width + ' × ' + source.height + '，') : '';
  const duration = source.duration || shots.at(-1).end;
  return join([
    still
      ? '按下面的镜头顺序制作 ' + shots.length + ' 张开场照片，每个镜头一张独立图片。只交付图片，按序逐张输出，不拼成一张。'
      : '用 Muse Video 2 重拍 ' + labels.get('source') + ' 的完整片段，只生成一条视频。' +
        dimensions + '时长 ' + seconds(duration) + '，保持原片画幅与速度，从开头开始，不续拍。' +
        (shots.length === 1 ? '全程一个连续镜头。' : '共 ' + shots.length + ' 个镜头，只按下述时点及方式转场。'),
    ...refs.map(describeAsset),
    '主角是 ' + actor + ' 中的人。全程保持本人五官间距、脸部轮廓、发型和体型，转头、笑和遮挡后重新露脸时仍是同一人。禁止混入原演员的面貌、身形，禁止把资料拼版、编号和说明画进场景。',
    style('outfit', brief.outfit, labels),
    style('scene', brief.scene, labels),
    field('本片特别要求', brief.notes),
    ...correctionLines(brief,still,labels),
    still && dimensions + '沿用各镜头原始截图的画幅和透视。只重现截图当下可见的姿态、表情和光影，后续变化不提前。保留头顶留白、主体中心、人物占比、视线、身体朝向、手脚边界及下缘裁切。保持前后景遮挡、原光向、景深、清晰度与现场一致。指定服装与场景只改变相应内容，沿用原机位。',
    !still && '沿用原镜头的运动和静止区间。区分人物靠近与相机推进，原片没有放大的区间保持同样视野。动作按原速完成，保留触点、松开和停稳的时机。',
    '画面方向以观众看到的原片为准。区分本人左右与画面左右，保留既有镜像关系和拍摄者视角。',
    ...shots.map((s,i) => still ? opening(s,i,labels) : movingShot(s,i,labels)),
    !still && (source.hasAudio
      ? '按原片声音节奏同步动作和口型。交付静音画面，不再生成对白、配乐或音效。'
      : '原片无声。除本次明确指定的声音外，保持安静。')
  ]);
}
