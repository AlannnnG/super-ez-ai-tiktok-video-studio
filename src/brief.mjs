export function brief(lang = 'zh', who = '') {
  const english = lang === 'en';
  const star = english ? [
    '★ First-frame composition protection — choose A, B or C.',
    'Muse recreates the opening composition with your character, pose, lens angle, scale, outfit and location. This is also the styling preview. Extra images may cost credits but can reduce wasted video attempts.',
    'A · Opening frame only (recommended).',
    'B · One image per shot, including the first. I will identify the cuts and prepare the images together.',
    'C · Go straight to video without a separate image.',
    'Automatic? Yes = continue without stopping for images. No = show the images and wait for your approval. C skips this stop. One video, no automatic retries.'
  ] : [
    '★ 是否开启首帧构图保护？请选择 A、B 或 C。',
    '首帧就是定妆照。用你的人物与本次穿搭、场景，尽量还原原片开头的机位、姿态、位置、占比和裁切，再从这张图开始拍。多生成图片可能消耗积分，但有助于减少开场构图出错造成的视频重做。',
    'A · 开启，只做整条视频的第一帧（推荐）。',
    'B · 开启，首镜和每次转场后的镜头各做一张。我会自动提取并成批交给 Muse。',
    'C · 关闭，直接生成视频。',
    '全自动制作？选「是」跳过中途看图，选「否」先看首帧，等你同意再制作。C 没有看图环节。最终直接交付一版，不自动重做。'
  ];
  return [
    ...(english ? [
      'Send the original video you want your character to perform. Already supplied materials will be reused.',
      'Character: ' + (who || 'choose or create a character'),
      'Outfit (optional) and location (optional): describe them or send pictures. If omitted, follow the source where possible and fill gaps to suit the character.',
      'Other requests (optional): anything you want changed or kept.'
    ] : [
      '请发想拍同款的原视频。已收到的资料无需重发。',
      '使用人物　' + (who || '选择已有角色，或创建新人物'),
      '服装（可选）和场景（可选）可发照片或文字。留空优先沿用原片，看不清的地方结合人物搭配。',
      '特殊要求（可选）可说明需要保留或改变的内容。'
    ]), '', ...star
  ].join('\n');
}
