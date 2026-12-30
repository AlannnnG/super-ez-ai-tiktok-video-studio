# Super EZ 使用说明 · User guide

**Making your first AI video?** Open this folder in Codex and say **`Hello`**. Describe what you want in everyday language. Codex uses the built-in prompt library to write each shot for Muse Video 2. [English quick start](#english)

**第一次做 AI 视频？** 用 Codex 打开整个项目文件夹，发一句 **`你好`**。无需编程，无需学习提示词。项目内置了提示词库，你只管说想法，Codex 会把它写成 Muse Video 2 能用的分镜提示词。

[项目简介](README.md) · [人物怎么建](#人物只建一次) · [查看分镜示例](skills/super-prompts/references/timeline.md) · [查看提示词引擎](src/prompts.mjs)

## 第一次使用

1. 用桌面版 Codex 打开解压后的根目录，确保能看到 `AGENTS.md`、`studio.mjs` 和 `skills`。发 **你好**。无需另装 npm 包，也不用把 Skills 装到全局。
2. 工作室检查 Node.js 22 以上版本、FFmpeg、ffprobe、写入权限和两套 Skills。按引导接入 Chrome 或 Microsoft Edge。若只有一个已连接的浏览器就使用它。两者都可用时让你选。登录 Muse 和浏览器授权由你完成，密码无需交给工作室。
3. 选已有角色，或发人物图或描述创建角色。确定脸和全身比例后，按你同意的范围补齐资料。
4. 把想拍同款的原视频发给 Codex。服装和背景可以留空，也可以用文字描述或另附图片。照着下面这句改就行。

> 用刚才的角色拍这段舞，换件黑色外套。房间、动作和镜头都跟原片一样。先让我看开头那一张图，等我确认再拍。

**后面交给 Codex。** 它会按原片分析动作、构图和运镜。你授权后，它会从人物档案里选出合适的参考图，连同原片和提示词提交给 Muse。下次用同一角色时，无需再把人物照片一张张拖过去。

也可双击 `index.html`，切换中文或英文。先选 A、B 或 C，再选是否全自动，**把复制的创作单和原视频一起发给 Codex**。A 是推荐选项，首次打开和重置后均不预选。首页还可以浏览本地人物与作品，刷新后显示最近一次保存的进度。网页自身不连接 Muse、不上传资料、不扣积分。

把参考图作为附件提供。创作文字只写画面要求，避免填入路径、网址、个人资料或手写的 `@图片1` 等标签。改衣服或背景时，说清要替换哪一项。只改衣服会保留原场景，改用文字指定新衣服会撤下旧服装参考图。

## 人物只建一次

- 有脸照就用原件。只有描述也能由 Muse 设计。先确认脸，再按你给的体型要求或由 Muse 设计全身。只有正脸时，模型补出的侧背和身体属于设计参考。
- 每个角色有独立身份照、头部、全身、躯干、手臂和腿部四视图，以及双手掌心与手背、足部特写。四视图按正面、人物左侧、右侧、背面排列。可用原件不用重新生成，不要求十张生活照。
- 之后按实际出镜部位调用资料。例如手势舞使用头部和手臂、手部参考，行走画面侧重全身和步态。首帧和视频不覆盖原始身份图。想换人就另建角色。服装与场景可随片指定，也可以明确要求存到当前人物的库里。

## 拍视频时的两个选择

### ★ 首帧构图保护

首帧就是开头画面，也兼作定妆照。先用你的角色复现原片瞬间的姿势、机位、画面占比、留白和遮挡。每张图可能额外消耗积分，提前看图有机会避免开头不合适导致的整条重做。

| 模式 | 制作方式 | 按三个镜头举例 |
| --- | --- | --- |
| A 整片首帧，推荐 | 只为整条视频的开头做图 | 1 张图、1 条视频 |
| B 逐镜头首帧 | 第一镜加每次实际转场后的开场图，整批按顺序交给 Muse | 3 张独立图、1 条视频 |
| C 直接制作 | 使用原视频及角色参考，不单独生图 | 0 张图、1 条视频 |

### 是否全自动

- **是**　按本次授权自动推进，首帧完成就继续拍，最后展示成片。
- **否**　A 和 B 会先展示全部开场图，等你同意。选 C 就没有中途看图的环节。

全自动仍需 Codex 会话和浏览器可用。网页要求登录、授权不足、附件数量或模型能力受限时，工作室会说明进度并暂停。断线后在同一目录说「继续上次制作」，先核对原订单。不会自行更换模型、追加计费请求或重新生成。

## 从原视频到交付

1. FFmpeg 在本地标记可能的切镜并生成带秒数的取样图。Codex 结合连续画面和声音判断真实切点，记录每个镜头的进入方式、时间、动作、构图、表情与相机变化。闪光和手挡镜头不一定是切镜。
2. 每一镜单独记录开场瞬间。视频动作按原片绝对秒数写，人物前倾和相机推近分开描述。每次交接都核对素材标签，原片负责动作与构图，身份照决定人物。详细规则见 [提示词专题目录](skills/super-prompts/SKILL.md)。
3. Codex 在授权的 Muse 旁聊提交图片或视频任务。本地程序只负责编排、备料和记录回执。模型对人脸、切镜时点和机位的还原无法保证逐帧相同。首帧和参考附件能否组合以网页实际能力为准。
4. 原片有声时，本地将**整条原声音轨**从开头对齐，包含可能存在的对白和环境声。按画面时长截音或补静音，不改变视频速度，不做音乐分离。原片无声时保留生成结果中的声音。检查文件归属和可播放性后直接交付，不评判脸、动作或穿模，不自动重做。
5. 在 `workspace/works/T001/` 一类目录按作品归档，包含原片、引用的人物与造型资料、首帧、提示词、原始回件、最终 MP4 和作品信息。仅有实际使用的资料才会创建相应子目录。

## 成片有误时

在原工作室说「重做这条，人物本人左手全程不戴戒指，其他不变」。明确要求重做后，工作室会保留旧版，用你最初上传的短片和同一角色的正式资料另做一版。无需把错片传给 Muse。A/B 会按原片重新制作首帧，C 直接从原片制作视频，可能消耗新的积分。只反馈问题不会自动生成。原片无法确认时会暂停。

## 运行环境与排查

| 情况 | 怎么处理 |
| --- | --- |
| 检查本地环境 | 在项目目录运行 `node studio.mjs doctor`。这不会访问 Muse。 |
| 缺少媒体工具 | 将 FFmpeg 和 ffprobe 放入 PATH 或本项目 tools/bin，也可指定 FFMPEG_PATH 与 FFPROBE_PATH。Windows 会尝试查找常见剪映安装目录。 |
| 准备本地演示 | 运行 `node examples/preview.mjs` 看虚构两镜视频如何生成首帧和视频提示词，不用上传素材。 |
| 需要查看进度 | `node studio.mjs status`。确认原任务状态后再继续，不重复提交。 |
| 首页未更新 | 运行 `node studio.mjs refresh` 并刷新网页。 |
| 写入锁未释放 | 先确认没有该工作室的写操作，核实 `workspace/.lock` 中的进程确已退出，再将锁文件改名保留并重新查状态。 |
| 离线回归 | `node --test "test/*.test.mjs"`。媒体测试使用合成图像和视频，订单使用模拟回执，不调用 Muse。 |

**私密资料**　人物、作品、回执及首页快照保存在本地 `workspace/`。不要直接公开这个目录。只授权使用有权处理的素材。仅在你同意后把当前任务需要的参考和提示词发给生成服务。使用云端视频理解工具前也要确认符合你的素材使用范围。源码不带真实角色、已登录账号或生产订单。

## English

1. **Get connected.** Unzip the download, open the folder in Codex and send **`Hello`**. Codex checks for Node.js 22+, FFmpeg and ffprobe. You’ll need browser control in Codex and a Muse account signed in through Chrome or Edge.
2. **Create a character.** Send a photo or describe the character. Confirm the face and body shape once. You can reuse the saved references for future videos.
3. **Attach the original video in Codex.** Say what you’d like to change. Outfit and location images are optional. With your permission, Codex selects the saved character images, writes the shot-by-shot prompts and uploads the materials to Muse.

> Have my character do this dance in a black jacket. Keep the room, moves and camera angles. Show me the opening image and wait for my approval.

You can also open `index.html` and select EN to prepare a brief or browse your local catalog. Send the copied brief and the original clip together in Codex.

Choose both an opening mode and an automation option to copy the brief. A is recommended and starts unselected. Attach references separately and keep links, paths, personal details and manual attachment tags out of the prompt. Changing just the outfit keeps the scene. Describing a replacement outfit retires the old clothing image.

- **A** prepares the first image of the full clip. **B** prepares one opening per shot. **C** goes straight to video.
- **Automatic** continues without pausing for images. **Manual** waits for approval of A or B. C has no image checkpoint.
- A reference image is also the styling preview. Images can cost credits. The model may shift timing or framing. You receive one video with the source soundtrack when available. No automatic retries.
- Keep `workspace/` private. Say “Resume my last task” to check the existing submission. Do not send it again. For local diagnostics run `node studio.mjs doctor`.
- To request a new version, say “Redo this clip without the ring on the character’s left hand.” The studio keeps the previous delivery and starts from your original upload and character references. A/B generate fresh opening images. C goes straight to video. A new run may cost credits.

## 开发参考

[导演流程](skills/super-director/SKILL.md) · [命令表](skills/super-director/references/commands.md) · [浏览器交接](skills/super-director/references/muse.md) · [MIT License](LICENSE)

复用了 EZAI TikTok / Video Auto Studio 的部分本地存储、媒体探测与订单交接设计，保留原 MIT 声明。独立运行，不需要其他工作室目录。
