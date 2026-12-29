// Check only free text. File paths live in the local manifest and only the
// prompt renderer can turn verified browser labels into attachment mentions.
const addresses = [
  /\/\/|(?:https?|ftp|file|blob):\s*\/|data:\s*[\w.+-]+\//i,
  /www\.|[a-z0-9]\.[a-z]{2,63}\b|localhost[:/]|(?:\d{1,3}\.){3}\d{1,3}\b/i,
  /[?&](?:token|access_token|sig|signature|x-(?:amz|goog)-signature)=/i,
  /\\|[a-z]:\s*\/|workspace\//i,
  // Treat slashes in common camera notation (1/3, f/1.8, left/right) as text.
  /(?:^|[\s"'(<\[「【:,;~.])\/(?=\S)|\/(?:users|home|root|private|var|tmp|mnt|volumes|storage|sdcard|media)\//i,
  /\/[^\s/]*\.[a-z][a-z0-9]{0,8}\b/i
];

export function checkPromptText(value) {
  if (typeof value !== 'string') throw new Error('请提供创作文本。');
  // Keep the original typography and never echo a blocked value in errors.
  const inspected = value.normalize('NFKC').replace(/\p{Cf}/gu,'');
  if (addresses.some(pattern=>pattern.test(inspected))) {
    throw new Error('创作文字中含链接或文件路径。请移除地址，用附件字段单独提供本地素材。');
  }
  if (inspected.includes('@')) {
    throw new Error('创作文字中不能手写 @ 附件标签或账号。请描述素材用途，由工作室按网页标签生成引用。');
  }
  return value;
}
