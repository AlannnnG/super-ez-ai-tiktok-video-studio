# Super Easy AI TikTok Video Auto Studio with Muse

[**English**](#english)　·　[**中文**](#中文)　·　[Download ZIP / 下载 v0.1.3](https://github.com/AlannnnG/super-ez-ai-tiktok-video-studio/releases/download/v0.1.3/Super-Easy-AI-TikTok-Video-Auto-Studio-with-Muse-0.1.3.zip)　·　[MIT](LICENSE)

## English

**AI video made simple for complete beginners.** Recreate a viral TikTok with your own AI character.

No coding or prompt writing needed. The project includes a [prompt library](skills/super-prompts/SKILL.md) for character consistency, framing and camera movement. Tell Codex what you want in plain language and it writes the prompts for each shot in Muse Video 2.

### Make your first video

1. **Get connected.** Download and unzip the project, open the folder in Codex and send **`Hello`**. Follow the [setup guide](GUIDE.md#english) to check your tools and connect to Muse in Chrome or Edge.
2. **Create your character.** Send a photo or describe the character. Confirm the face and body shape once.
3. **Attach the original clip in Codex.** Say what to keep or change. Outfit and background images are optional. Codex will ask about opening frames and automation.

> Use my character for this dance. Keep the camera moves and the room. Give her a black hoodie. Show me the opening image first.

With your permission, Codex picks the saved character images, uploads them to Muse and saves the finished video locally with the original audio when available. You don’t have to drag the same photos into Muse for every video.

### Why I built it

I built this little side project while making videos for Douyin and TikTok. I wanted to spend less time picking photos and rewriting prompts, and make the same workflow easy to follow for someone making their first AI video.

**Have your own workflow?** Feel free to borrow the [camera notes](skills/super-prompts/references/camera.md) or the [shot-by-shot prompt example](skills/super-prompts/references/timeline.md). I’d love to hear what works for you.

### What changed from EZAI

In **EZAI TikTok / Video Auto Studio**, I made an animated mannequin video to guide the movement. Here, Muse Video 2 uses the original clip directly. I also removed automatic quality checks and retries. You get one version to judge for yourself.

**Character references and prompts.** Codex chooses from four-view images and detail shots. For a hand dance, it picks face, arm and hand references, then writes down when the wrist turns, where the hand crosses the face and whether the camera moves.

**★ Opening frame.** See your character in the original framing. Choose **A** for the first frame only, **B** for one per shot, or **C** to go straight to video. With A or B, you can approve the images first or let Codex continue automatically.

Keep Codex and the browser connected during automatic runs. Double-click `index.html` to prepare a brief and browse your videos locally.

### Before posting

If colors look too vivid, try lowering saturation or vibrance a little. If the difference between highlights and shadows feels too strong, ease off the contrast. You can also retouch or edit in Jianying, or try a separately configured Jianying MCP server for help from Codex.

[TikTok](https://newsroom.tiktok.com/partnering-with-our-industry-to-advance-ai-transparency-and-literacy?lang=en), [Douyin](https://trust.douyin.com/article/69831756697378034) and other platforms may label these videos as AI-generated. Follow each platform’s disclosure rules, even after editing.

> **[v0.1.3 pre-release](https://github.com/AlannnnG/super-ez-ai-tiktok-video-studio/releases/tag/v0.1.3)** · Updated the beginner guide and video brief. Tested offline with simulated orders. Live Muse generation still needs testing and may use credits.

### MIT license

You can use, modify and share this software, including commercially. Keep the copyright and [MIT license notice](LICENSE) with copies or substantial portions. The software comes without warranty. Use media you have permission to share. Codex and Muse have their own terms and fees.

I hope this saves you some time. Have fun!

[User guide](GUIDE.md) · [Prompt library](skills/super-prompts/SKILL.md) · [MIT](LICENSE)

---

## 中文

**更简单的 AI 视频创作工作室，专为零基础用户打造。** 用自己的 AI 角色模仿 TikTok 爆款视频，拍出你的同款。

无需编程，无需学习提示词。项目内置了[提示词库](skills/super-prompts/SKILL.md)，涵盖人物一致性、画面构图和镜头运动。用日常语言说出想法，Codex 就会为 Muse Video 2 逐镜编写提示词。

### 三步拍出第一条视频

1. **连接 Muse。** 下载解压，用 Codex 打开项目文件夹，发一句 **`你好`**。跟着[引导](GUIDE.md#第一次使用)检查环境，连接 Chrome 或 Edge 里的 Muse。
2. **创建角色。** 发一张照片，或用几句话描述角色。确认长相和身材后，以后就能直接复用。
3. **把想拍同款的原视频发给 Codex。** 说说想保留什么、改哪里。服装图和背景图可选。首帧怎么做、是否全自动，Codex 会逐项引导你选择。

> 用我的角色跳这段舞，保留原片的运镜和房间，换成黑色连帽卫衣。先让我看一下开头的画面。

你授权后，Codex 会从人物档案里选图、上传到 Muse，最后把成片保存到本地。原片有声音的话，还会配回原声。以后拍同款，不用每次都自己往 Muse 里拖同一批照片。

### 为什么做这个项目

这是我平时用 Muse 做抖音和 TikTok 视频时，顺手搭着玩的一个小东西。我想省下反复挑照片、改提示词的时间，也想让第一次接触 AI 视频的朋友跟着引导就能做出第一条片子。

**已经有自己的工作流？** 可以直接翻翻我的[运镜笔记](skills/super-prompts/references/camera.md)和[分镜提示词示例](skills/super-prompts/references/timeline.md)。你有更顺手的做法，也欢迎分享给我。

### 简易版改了什么

之前做 **EZAI TikTok / Video Auto Studio**，我会先做一条动态白模视频来还原动作。简易版让 Muse Video 2 直接参考原片，省去白模、自动审核和自动重做。生成一版就交给你，满不满意你来定。

**人物选图和提示词。** 角色用四视图和局部特写建档。拍手势舞时，Codex 会挑出脸、手臂和双手的参考图，再逐镜写清哪一秒翻腕、手从哪里掠过脸、镜头有没有推近。

**★ 首帧构图保护。** 首帧就是定妆照，用你的角色还原原片开头的姿势和构图。选 **A** 只做整片第一帧，选 **B** 每个镜头各做一张，选 **C** 直接生成视频。A 和 B 都可以先看图，也可以全自动继续。

全自动制作时，请保持 Codex 会话和浏览器连接。双击本地的 `index.html`，就能填写创作单、浏览作品。

### 发布前的小建议

画面太艳，可以先把**饱和度**或**自然饱和度**调低一点。明暗反差太大，就试着降低**对比度**。想做轻度美颜或剪辑，可以把成片导入剪映，也可以另行配置剪映 MCP，让 Codex 帮忙。

[抖音](https://trust.douyin.com/article/69831756697378034)、[TikTok](https://newsroom.tiktok.com/partnering-with-our-industry-to-advance-ai-transparency-and-literacy?lang=en) 等平台可能识别并标注 AI 生成的视频。做过后期也请按平台要求主动标注。

> **[v0.1.3 预发布版](https://github.com/AlannnnG/super-ez-ai-tiktok-video-studio/releases/tag/v0.1.3)** · 更新了新手指南和视频创作单。已通过离线模拟测试，Muse 在线生成待实测，生图和视频可能消耗积分。

### MIT 开源许可

你可以使用、修改和分发本项目的软件，也可以商用。复制或分发软件的全部或实质性部分时，请保留版权声明和 [MIT 许可声明](LICENSE)。软件按现状提供，不附带担保。请使用有权分享的素材，Codex 和 Muse 的使用条款及费用另计。

希望这个小东西能帮你省点时间，玩得开心！

[使用说明](GUIDE.md) · [提示词库](skills/super-prompts/SKILL.md) · [MIT](LICENSE)
