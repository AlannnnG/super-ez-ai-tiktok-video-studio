'use strict';
// Pure helpers used by the offline page and by Node's built-in test runner.
const StudioBrief = (() => {
  const initial = characters => {
    const ready = characters.filter(c => c.status === 'ready');
    return { character: ready.length === 1 ? ready[0].id : '', outfit: '', setting: '',
      extra: '', mode: 'A', automation: '' };
  };
  const path = (raw, type) => {
    // Snapshot paths are raw relative filenames, never URLs or executable content.
    if (typeof raw !== 'string' || /[\\:\0-\x1f\x7f]/.test(raw)) return '';
    const allowed = {image:/\.(?:png|webp|jpe?g|avif|gif|bmp)$/i, video:/\.(?:mp4|webm|m4v|mov|avi|mkv)$/i};
    const parts = (type === 'folder' ? raw.replace(/\/$/, '') : raw).split('/');
    if (parts.length < 2 || parts[0] !== 'workspace' || parts.some(p => !p || /[. ]$/.test(p))) return '';
    if (type !== 'folder' && !allowed[type]?.test(raw)) return '';
    return './' + parts.map(encodeURIComponent).join('/') + (type === 'folder' ? '/' : '');
  };
  const compose = (data, chars, en) => {
    const t = (cn, eng) => en ? eng : cn;
    const clean = text => String(text || '').trim().replace(/[\r\n]+/g, ' ');
    const cast = chars.find(c => c.id === data.character && c.status === 'ready');
    const modes = {
      A:t('A · 只生成整条视频的首帧', 'A · One opening image for the entire video'),
      B:t('B · 为每个镜头生成首帧', 'B · One opening image per shot'),
      C:t('C · 关闭，直接生成视频', 'C · Off, generate the video directly')
    };
    const mode = ['A','B','C'].includes(data.mode) ? modes[data.mode] : '';
    const automation = data.automation === 'auto' ? t('是，直接交付成片', 'Yes, deliver the finished video') :
      data.automation === 'manual' ? (data.mode === 'C' ? t('否，首帧已关闭，直接按要求制作', 'No, proceed as specified without an opening image') :
        t('否，首帧生成后等我确认', 'No, wait for my approval of the opening image(s)')) : '';
    const missing = t('待选择', 'Choose an option');
    const original = t('优先沿用原片，必要时按人物搭配', 'Match the source or adapt to the character if needed');
    const lines = [
      t('请在 Super EZ 中制作这条参考视频的同款。','Recreate the reference clip with my character in Super EZ.'),
      t('参考视频随本条消息附上，如缺少请提醒我。','Please ask for the reference clip if it is missing from my message.'),
      t('人物　','Character · ') + (cast ? [cast.id, clean(cast.name)].filter(Boolean).join(' · ') :
        t('请先引导我创建或选择人物', 'Help me create or select a character first')),
      t('服装　','Outfit · ') + (clean(data.outfit) || original),
      t('场景　','Setting · ') + (clean(data.setting) || original),
      t('首帧构图保护　','Opening frame protection · ') + (mode || missing),
      t('全自动制作　','Fully automatic · ') + (automation || missing),
      ...(clean(data.extra) ? [t('特殊要求　','Notes · ') + clean(data.extra)] : []),
      t('使用原片声音，只做一版，不自动重做。', 'Use the original audio. Make one version with no automatic retries.')
    ];
    return {ready:Boolean(mode && automation), text:lines.join('\n')};
  };
  return { initial, path, compose };
})();
