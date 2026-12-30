'use strict';

(() => {
  const db = window.SUPER_EZ || {};
  const list = rows => Array.isArray(rows) ? rows.filter(x => x && typeof x === 'object') : [];
  const characters = list(db.characters);
  const works = list(db.works).sort((a,b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const {initial, compose, path} = StudioBrief;
  const $ = selector => document.querySelector(selector);
  const main = $('#content'), detail = $('#detail');
  let draft = initial(characters), en = false, toastTimer;
  try { en = localStorage.getItem('super-ez.locale') === 'en'; } catch {}
  const t = (cn,eng) => en ? eng : cn;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icons = {
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.2 9a2.8 2.8 0 1 1 4 2.5Q12 12 12 14m0 2.8v.1"/>',
    copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M4 16V5a2 2 0 0 1 2-2h10"/>',
    reset:'<path d="M3 5v6h6m-6 0a9 9 0 1 1 2.5 7"/>',
    global:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
    arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
    upRight:'<path d="M5 19 18 6M7 6h11v11"/>',
    clip:'<path d="m21 11-9 9a6 6 0 0 1-8.5-8.5l9-9a4 4 0 1 1 5.7 5.7l-9 9a2 2 0 0 1-2.8-2.8L15 6"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/>',
    video:'<rect x="2" y="5" width="14" height="14" rx="3"/><path d="M16 10l6-4v12l-6-4"/>',
    docs:'<path d="M6 21a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h8l5 5v12a1 1 0 0 1-1 1H6Z M13 3v6h6M9 12h6m-6 4h4"/>',
    first:'<rect x="3" y="3" width="13" height="17" rx="2"/><path d="M20 5v13m-17-3 4-4 3 3 3-3 3 3"/><circle cx="8" cy="8" r="1"/>',
    shots:'<rect x="2" y="4" width="8" height="16" rx="1.5"/><rect x="14" y="4" width="8" height="16" rx="1.5"/><path d="M2 8h8M14 16h8"/>',
    off:'<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
    check:'<path d="m5 12 5 5L20 6"/>',
    close:'<path d="M5 5l14 14m0-14L5 19"/>',
    folder:'<path d="M2 7a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM2 11h20"/>'
  };
  const icon = key => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">${icons[key]}</svg>`;
  const label = item => [item.id,item.name || item.title].filter(Boolean).map(escape).join(' · ');
  const stamp = iso => {
    const d = new Date(iso);
    return Number.isFinite(d.getTime()) ? d.toLocaleString(en ? 'en-GB' : 'zh-CN',{dateStyle:'medium',timeStyle:'short'}) : '';
  };
  const status = item => ({
    draft:t('建档中','In progress'), ready:t('可用','Ready'), analysis:t('分析原片','Analysing'),
    frames:t('制作首帧','Opening images'), confirm:t('等待确认','Needs approval'),
    video:t('制作视频','Making video'), post:t('匹配原声','Matching audio'), done:t('已完成','Complete')
  })[item.status] || t('待处理','Pending');
  const assetName = key => ({
    face:t('原始人物照','Portrait'), head:t('头部','Head'), full:t('全身','Full body'),
    torso:t('躯干','Torso'), arms:t('手臂','Arms'), legs:t('腿部','Legs'),
    hands:t('手部','Hands'), feet:t('足部','Feet')
  })[key] || t('参考图','Reference');
  const isReady = item => ['ready','done'].includes(item.status);
  const badge = item => `<span class="badge ${isReady(item) ? 'ready' : ''}">${escape(status(item))}</span>`;
  const opening = () => [
    ['A','first',t('整片首帧','First frame'),t('只做开头一张','One image in total')],
    ['B','shots',t('逐镜头首帧','Every shot'),t('每个镜头各一张','One image per shot')],
    ['C','off',t('关闭','Off'),t('直接制作视频','Skip opening images')]
  ];
  const controls = () => ['studio','characters','works'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'studio';

  function render() {
    if (detail.open) detail.close();
    document.documentElement.lang = en ? 'en' : 'zh-CN';
    const page = controls();
    const nav = [
      ['studio',t('创作台','Studio')],
      ['characters',t('人物库','Characters'),characters.length],
      ['works',t('作品库','Videos'),works.length]
    ];
    $('#tabs').innerHTML = nav.map(([id,title,n]) => `<a href="#${id}" ${page===id?'aria-current="page"':''}>${title}${n===undefined?'':`<span>${n}</span>`}</a>`).join('');
    $('#help').innerHTML = icon('help') + `<span>${t('使用指南','Quick guide')}</span>`;
    $('#help').setAttribute('aria-label',t('使用指南','Quick guide'));
    $('#language').innerHTML = icon('global') + t('EN','中文');
    $('#footer').innerHTML = `<span>${icon('folder')}${t('本地目录快照 · 刷新页面获取最新进度','Local snapshot · Reload to see the latest progress')}${db.updatedAt ? ' · ' + stamp(db.updatedAt) : ''}</span>
      <span>Super EZ AI TikTok Video Studio</span>`;
    if (page==='studio') { main.innerHTML = editor(); updateBrief(); }
    else main.innerHTML = library(page === 'characters');
  }
  function welcome() {
    return `<section class="welcome">${$('#sunset').innerHTML}
      <h2>${t('从一句「你好」开始','Start with “Hello”')}</h2>
      <p>${t('第一次做 AI 视频？用 Codex 打开项目，发「你好」，跟着引导连接 Muse、创建角色。','New to AI video? Open this folder in Codex and say “Hello” for help connecting Muse and creating your character.')}</p>
      <button class="light" data-copy="hello">${icon('copy')}${t('复制「你好」','Copy “Hello”')}</button>
    </section>`;
  }
  function editor() {
    const optional = t('选填','Optional');
    const input = (name,title,placeholder) => `<label>${title}<small>${optional}</small>
      <input name="${name}" maxlength="500" value="${escape(draft[name])}" placeholder="${placeholder}"></label>`;
    const option = ([key,kind,name,desc]) => `<label class="option">
      <input type="radio" name="mode" value="${key}" ${draft.mode===key?'checked':''}>
      <span class="option-body">
        <span class="mode-top">${icon(kind)}${key==='A'?`<b>${t('推荐','Recommended')}</b>`:''}</span>
        <strong>${key} · ${name}</strong><span class="sub">${desc}</span>
      </span></label>`;
    const ready = characters.filter(c=>c.status==='ready');
    const automation = (value,title,desc) => `<label class="option">
      <input type="radio" name="automation" value="${value}" ${value===draft.automation?'checked':''}>
      <span class="option-body"><strong>${title}</strong><span class="sub" id="${value}-desc">${desc}</span></span>
      </label>`;
    return `<div class="studio">
      <section class="editor">
        <div class="row between">
          <h1>${t('视频创作单','Video brief')}</h1>
          <button data-action="reset" class="minor">${icon('reset')}${t('重置','Reset')}</button>
        </div>
        <p class="lead">${t('用自己的话写要求，把创作单和原视频一起发给 Codex。它会用内置提示词库写好分镜。','Describe your idea in your own words. Send the brief and original clip to Codex. It uses the built-in prompt library to write each shot.')}</p>
        <div id="choices">
          <label>${t('使用人物','Character')}
            <select name="character" ${ready.length?'':'disabled'}>
              <option value="">${t('在 Codex 中创建或选择人物','Create or choose a character in Codex')}</option>
              ${ready.map(c=>`<option value="${escape(c.id)}" ${c.id===draft.character?'selected':''}>${label(c)}</option>`).join('')}
            </select>
          </label>
          <div class="two">
            ${input('outfit',t('服装','Outfit'),t('如黑色连帽卫衣','e.g. a black hoodie'))}
            ${input('setting',t('场景','Setting'),t('如傍晚的客厅','e.g. a living room at dusk'))}
          </div>
          <p class="hint">${t('留空优先沿用原片，也可在 Codex 附上服装或场景参考图。','Leave blank to match the original, or attach reference photos in Codex.')}</p>
          <fieldset>
            <legend><span class="star">★</span> ${t('首帧构图保护','Opening frame protection')}<small>${t('请选择','Choose one')}</small></legend>
            <p class="hint">${t('先用你的人物还原原片的机位、姿势和构图。开场图就是定妆照，可能减少视频重做，但会额外生成图片。','Recreate the source camera angle, pose and framing with your character. The opening image also serves as the look reference. Extra images may save video attempts.')}</p>
            <div class="three">${opening().map(option).join('')}</div>
          </fieldset>
          <fieldset>
            <legend>${t('全自动制作','Fully automatic production')}<small>${t('请选择','Choose one')}</small></legend>
            <div class="two">
              ${automation('auto',t('是，全自动','Yes, automate'),t('中途不停留，直接交付成片','Deliver without pausing'))}
              ${automation('manual',t('否，手动模式','No, manual'),manualHint())}
            </div>
          </fieldset>
          ${input('extra',t('特殊要求','Additional notes'),t('如保持原片的镜头切换和节奏','e.g. Match every cut to the original'))}
        </div>
      </section>
      <aside>
        ${ready.length === 0 ? welcome() : ''}
        <section class="preview">
          <h2>${icon('docs')}${t('创作单预览','Brief preview')}</h2>
          <div id="brief" dir="auto"></div>
          <button class="primary" data-copy="brief">${icon('copy')}${t('复制创作单','Copy brief')}</button>
          <p class="hint" id="copy-note"></p>
          <div class="row footnote">${icon('clip')}<p>${t('在 Codex 对话中附上原视频。此页面仅整理要求，不会上传文件或消耗积分。','Attach the source video in Codex. This page only prepares your brief. It never uploads files or spends credits.')}</p></div>
        </section>
        ${ready.length ? `<button class="minor" data-copy="hello">${icon('copy')}${t('复制「你好」启动工作室','Copy “Hello” to launch the studio')}</button>` : ''}
      </aside>
    </div>`;
  }
  function manualHint() {
    return draft.mode === 'C' ? t('首帧已关闭，无需等待确认','Off skips approval too') : t('先看首帧，确认后再做视频','Approve images before video');
  }
  function updateBrief() {
    const current = compose(draft,characters,en);
    $('#brief').textContent = current.text;
    $('[data-copy="brief"]').disabled = !current.ready;
    $('#copy-note').textContent = current.ready ? '' : !draft.mode
      ? t('请选择首帧模式 A、B 或 C','Choose opening frame mode A, B or C')
      : t('请选择是否全自动制作','Choose an automation option first');
    $('#manual-desc').textContent = manualHint();
  }

  function library(isCast) {
    const records = isCast ? characters : works;
    const title = isCast ? t('人物库','Characters') : t('作品库','Videos');
    const msg = isCast ? t('在 Codex 中建好人物后，角色照片和建模资料会显示在这里。','Once you create a character in Codex, its reference images will appear here.') :
      t('在 Codex 里开始制作后，可以在这里查看进度和素材。','After production starts in Codex you can review progress and files here.');
    const cards = records.map((item,key)=>{
      const pic = path(isCast ? item.cover : item.frames?.[0], 'image');
      return `<button class="tile" data-detail="${key}">
        <span class="picture">${pic ? `<img loading="lazy" alt="" src="${escape(pic)}">` : icon(isCast?'user':'video')}</span>
        <span class="meta"><strong>${label(item)}</strong><span class="row between">${badge(item)}
          <small>${isCast ? list(item.assets).length + t(' 张参考图',' references') : escape(item.character)}</small></span></span>
      </button>`;
    }).join('');
    return `<section class="library">
      <div class="row between"><h1>${title} <sup>${records.length}</sup></h1>
        ${isCast ? `<button data-copy="character" class="light outlined">${icon('copy')}${t('复制建人指令','Copy setup request')}</button>` :
          `<a href="#studio" class="primary">${t('新建视频','New video')}${icon('arrow')}</a>`}
      </div>
      ${records.length ? `<div class="grid">${cards}</div>` :
        `<div class="empty"><div>${icon(isCast?'user':'video')}<h2>${isCast?t('还没有人物','No characters yet'):t('还没有作品','No videos yet')}</h2>
          <p>${msg}</p><a href="#studio">${t('前往创作台','Go to studio')}${icon('arrow')}</a></div>${welcome()}</div>`}
    </section>`;
  }
  const openDialog = (title,body) => {
    detail.innerHTML = `<div class="row between"><h2 id="dialog-title">${title}</h2>
      <button data-action="close" aria-label="${t('关闭','Close')}">${icon('close')}</button></div>${body}`;
    if (!detail.open) detail.showModal();
    detail.scrollTop = 0;
  };
  const fileLink = (raw,type,text) => {
    const href = path(raw,type);
    return href ? `<a class="file" href="${escape(href)}" target="_blank" rel="noopener noreferrer">
      ${type==='image'?`<img alt="" loading="lazy" src="${escape(href)}">`:icon(type)}
      ${text}${icon('upRight')}</a>` : '';
  };
  function inspect(key) {
    const isCast = controls() === 'characters';
    const item = (isCast ? characters : works)[key];
    if (!item) return;
    const info = isCast ? '' : [escape(item.character), opening().find(m=>m[0]===item.mode)?.[2],
      item.auto===true?t('全自动','Automatic'):item.auto===false?t('手动','Manual'):'', stamp(item.updatedAt)].filter(Boolean).join(' · ');
    const assets = isCast ? list(item.assets).map(a=>fileLink(a.file,'image',escape(assetName(a.key)))).join('') :
      fileLink(item.video,'video',t('查看成片','Final video')) + fileLink(item.source,'video',t('查看原片','Reference video')) +
        (Array.isArray(item.frames) ? item.frames : []).map((file,i)=>fileLink(file,'image',t('首帧 ','Opening image ')+(i+1))).join('') +
        fileLink(item.folder,'folder',t('作品文件夹','Project folder'));
    openDialog(label(item),`<p>${badge(item)} ${info}</p>
      <div class="files">${assets || t('暂无可查看的本地素材。','No local files to show yet.')}</div>
      ${isCast && item.status==='ready' ? `<button class="primary" data-select="${key}">${t('用这个人物创作','Use this character')}${icon('arrow')}</button>` :
        `<button class="primary" data-resume="${key}">${icon('copy')}${t('复制继续指令','Copy follow-up')}</button>`}`);
  }
  function guide() {
    openDialog(t('使用指南','Quick guide'),`<ol>
      <li>${t('在 Codex 中打开项目文件夹，发送「你好」，按引导检查环境，连接 Chrome 或 Edge 中已登录的 Muse。','Open the project folder in Codex. Send “Hello” to check the environment and connect to Muse in Chrome or Edge.')}</li>
      <li>${t('上传已有的人物资料或描述新人物，确认长相和身材。工作室会补齐四视图和局部参考。','Attach your references or describe a character. Approve their face and proportions before building four-view and detail sheets.')}</li>
      <li>${t('把创作单和原视频一起发给 Codex。服装图和背景图可选。你授权后，Codex 会自动挑选人物参考图，写好提示词并提交给 Muse。','Send the brief and original clip to Codex. Outfit and background images are optional. With your permission, Codex selects saved character images, writes the prompts and submits the job to Muse.')}</li>
      <li>${t('开启首帧保护时，A 只做整片的开场图，B 会为每个镜头制作一张。手动模式会等你确认这些图片，C 关闭时直接生成视频。','A prepares one opening image and B prepares one per shot. Manual mode pauses for approval of those images. C skips this step entirely.')}</li>
      <li>${t('完成后在 Codex 查看成片。刷新此页面可查看本地人物和作品快照，不代表 Muse 的实时连接状态。','View the finished video in Codex. Reload the page to update your local library. It does not display a live connection status.')}</li>
    </ol><button data-copy="hello" class="primary">${icon('copy')}${t('复制「你好」','Copy “Hello”')}</button>`);
  }
  function toast(message) {
    const node = detail.open ? detail.querySelector('.notice') || detail.appendChild(document.createElement('p')) : $('#toast');
    if (detail.open) node.className = 'notice';
    node.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(()=>{ node.textContent=''; },3000);
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast(t('已复制，请粘贴到 Codex 对话中','Copied. Paste into Codex.'));
    } catch {
      openDialog(t('请手动复制到 Codex','Copy to Codex manually'),`<textarea rows="10" readonly aria-label="Codex">${escape(text)}</textarea>`);
      detail.querySelector('textarea').select();
    }
  }
  document.addEventListener('input', event=>{
    const field = event.target;
    if (!field.closest('#choices') || !Object.hasOwn(draft,field.name)) return;
    draft[field.name] = field.value;
    updateBrief();
  });
  document.addEventListener('click', event=>{
    const button = event.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    if (button.id === 'language') {
      en=!en;
      try { localStorage.setItem('super-ez.locale',en?'en':'zh'); } catch {}
      render();
    }
    if (button.id==='help') guide();
    if (d.action==='reset') { draft=initial(characters);render(); }
    if (d.action==='close') detail.close();
    if (d.detail !== undefined) inspect(+d.detail);
    if (d.select !== undefined) {
      draft=initial(characters);
      draft.character=characters[+d.select].id;
      detail.close();
      location.hash='studio';
    }
    if (d.copy==='hello') copy(t('你好','Hello'));
    if (d.copy==='character') copy(t('你好，请引导我创建一个新的 AI 人物。','Hello, please help me create a new AI character.'));
    if (d.copy==='brief') {
      const brief=compose(draft,characters,en);
      if (brief.ready) copy(brief.text);
    }
    if (d.resume !== undefined) {
      const id = (controls()==='characters' ? characters : works)[+d.resume].id;
      copy(t(`请查看 ${id} 的现有进度，告诉我下一步。不要重复提交。`,`Please check the current status of ${id} and tell me the next step without resubmitting.`));
    }
  });
  addEventListener('hashchange',()=>{ render();window.scrollTo(0,0); });
  render();
})();
