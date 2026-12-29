# Super Easy AI TikTok Video Auto Studio with Muse

[**English**](#english)　·　[**中文**](#中文)　·　[Download ZIP / 下载 v0.1.1](https://github.com/AlannnnG/super-ez-ai-tiktok-video-studio/releases/download/v0.1.1/Super-Easy-AI-TikTok-Video-Auto-Studio-with-Muse-0.1.1.zip)　·　[MIT](LICENSE)

## English

**Make short videos with your own AI character.**

Super Easy is a little side project I put together for fun while making videos for Douyin and TikTok with Muse.

> **[What’s new in v0.1.1](https://github.com/AlannnnG/super-ez-ai-tiktok-video-studio/releases/tag/v0.1.1)** · The brief now waits for you to choose A, B or C. The studio checks for duplicate opening images across jobs, blocks common links and file paths in prompts, and remembers your revised character and styling choices.

### Why I built it

For one clip, picking a few character photos was easy. Doing it for every clip got old. I kept dragging the same images from Codex into Muse, rewriting prompts and sorting downloads. So I put those steps together and let Codex handle them.

I also wanted someone making their first AI video to be able to follow along, even if they’d never written a prompt.

### Who it’s for

**New to AI video?** Open the unzipped folder in Codex and send **`Hello`**. Follow the [guide](GUIDE.md) to connect Muse in Chrome or Edge, then create a character from a photo or a description.

**Already using Muse?** Once your character is ready, send a reference clip and tell Codex what to change. With your permission, Codex selects and uploads the pictures, writes the prompts, submits the job and saves the video locally with the original audio when available.

> Give my character a black hoodie. Keep the room from the clip. Use A for the opening frame and run the rest automatically.

**Have your own workflow?** Feel free to borrow the [camera notes](skills/super-prompts/references/camera.md) or the [shot-by-shot prompt example](skills/super-prompts/references/timeline.md). I’d love to hear what works for you.

### What changed from EZAI

In **EZAI TikTok / Video Auto Studio**, I made an animated mannequin video to guide the movement. Here, Muse Video 2 uses the original clip directly. I also removed automatic quality checks and retries. You get one version to judge for yourself.

**Character references and prompts.** Codex chooses from four-view images and detail shots. For a hand dance, it picks face, arm and hand references, then writes down when the wrist turns, where the hand crosses the face and whether the camera moves.

**★ Opening frame.** See your character in the original framing. Choose **A** for the first frame only, **B** for one per shot, or **C** to go straight to video. With A or B, you can approve the images first or let Codex continue automatically.

Keep Codex and the browser connected during automatic runs. Double-click `index.html` to prepare a brief and browse your videos locally.

### Before posting

If colors look too vivid, try lowering saturation or vibrance a little. If the difference between highlights and shadows feels too strong, ease off the contrast. You can also retouch or edit in Jianying, or try a separately configured Jianying MCP server for help from Codex.

[TikTok](https://newsroom.tiktok.com/partnering-with-our-industry-to-advance-ai-transparency-and-literacy?lang=en), [Douyin](https://trust.douyin.com/article/69831756697378034) and other platforms may label these videos as AI-generated. Follow each platform’s disclosure rules, even after editing.

> **v0.1.1 pre-release** · Tested offline with simulated orders. Live Muse generation still needs testing and may use credits.

### MIT license

You can use, modify and share this software, including commercially. Keep the copyright and [MIT license notice](LICENSE) with copies or substantial portions. The software comes without warranty. Use media you have permission to share. Codex and Muse have their own terms and fees.

I hope this saves you some time. Have fun!

[User guide](GUIDE.md) · [Prompt library](skills/super-prompts/SKILL.md) · [MIT](LICENSE)

---

## 中文

**用自己的 AI 角色拍短视频。**

这是我平时用 Muse 做抖音和 TikTok 视频时，顺手搭着玩的一个小东西。

> **[v0.1.1 更新说明](https://github.com/AlannnnG/super-ez-ai-tiktok-video-studio/releases/tag/v0.1.1)** · 网页创作单改为手动选择 A/B/C。不同任务分批收图时会检查重复首帧，提示词会拦截常见链接和文件路径。改过的身材、服装和场景也会沿用到后续步骤。

### 为什么做这个项目

做一条视频，挑几张人物照倒也不麻烦。可每做一条，都要把那几张图重新找出来，从 Codex 拖到 Muse，改提示词，等生成完再下载、整理。做多了，我就想把这些重复的事交给 Codex。

我也想让第一次接触 AI 视频的朋友，哪怕还不清楚整套流程怎么走、提示词怎么写，也能跟着引导做出第一条片子。

### 适合谁

**刚接触 AI 视频？** 解压后用 Codex 打开项目文件夹，发一句 **`你好`**。跟着[使用说明](GUIDE.md)连接 Chrome 或 Edge 里的 Muse，发张照片或用几句话描述想要的角色就能开始建档。

**已经在用 Muse？** 建好角色后，发一条参考视频，说说想改哪里。你授权后，Codex 就能帮你选图、上传、写提示词、提交生成，最后下载成片、按作品归档。原片有声音的话，还会配回原声。

> 用我的角色拍同款，穿黑色连帽卫衣，房间沿用原片。首帧选 A，全自动制作。

**已经有自己的工作流？** 可以直接翻翻我的[运镜笔记](skills/super-prompts/references/camera.md)和[分镜提示词示例](skills/super-prompts/references/timeline.md)。你有更顺手的做法，也欢迎分享给我。

### 简易版改了什么

之前做 **EZAI TikTok / Video Auto Studio**，我会先做一条动态白模视频来还原动作。简易版让 Muse Video 2 直接参考原片，省去白模、自动审核和自动重做。生成一版就交给你，满不满意你来定。

**人物选图和提示词。** 角色用四视图和局部特写建档。拍手势舞时，Codex 会挑出脸、手臂和双手的参考图，再逐镜写清哪一秒翻腕、手从哪里掠过脸、镜头有没有推近。

**★ 首帧构图保护。** 首帧就是定妆照，用你的角色还原原片开头的姿势和构图。选 **A** 只做整片第一帧，选 **B** 每个镜头各做一张，选 **C** 直接生成视频。A 和 B 都可以先看图，也可以全自动继续。

全自动制作时，请保持 Codex 会话和浏览器连接。双击本地的 `index.html`，就能填写创作单、浏览作品。

### 发布前的小建议

画面太艳，可以先把**饱和度**或**自然饱和度**调低一点。明暗反差太大，就试着降低**对比度**。想做轻度美颜或剪辑，可以把成片导入剪映，也可以另行配置剪映 MCP，让 Codex 帮忙。

[抖音](https://trust.douyin.com/article/69831756697378034)、[TikTok](https://newsroom.tiktok.com/partnering-with-our-industry-to-advance-ai-transparency-and-literacy?lang=en) 等平台可能识别并标注 AI 生成的视频。做过后期也请按平台要求主动标注。

> **v0.1.1 预发布版** · 已通过离线模拟测试，Muse 在线生成待实测，生图和视频可能消耗积分。

### MIT 开源许可

你可以使用、修改和分发本项目的软件，也可以商用。复制或分发软件的全部或实质性部分时，请保留版权声明和 [MIT 许可声明](LICENSE)。软件按现状提供，不附带担保。请使用有权分享的素材，Codex 和 Muse 的使用条款及费用另计。

希望这个小东西能帮你省点时间，玩得开心！

[使用说明](GUIDE.md) · [提示词库](skills/super-prompts/SKILL.md) · [MIT](LICENSE)
