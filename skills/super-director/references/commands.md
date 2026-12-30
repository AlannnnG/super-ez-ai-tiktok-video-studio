# 工作室命令表

在根目录运行 `node studio.mjs 命令`。参数为一个 UTF-8 JSON 对象，简短输入可用 PowerShell 7 单引号，如 `node studio.mjs show '{"id":"A01"}'`。长输入或含引号的文案存入工作区后用 `node studio.mjs 命令 "@workspace/input.json"`。也可以传 `-` 从标准输入读。只在本地保存必要参数，不记录登录凭据、整个页面或聊天历史。相对媒体路径按项目根计算，JSON 中 Windows 路径可用正斜线。下文所有编号和字段值为示意。

## 初始状态

- `你好` / `hello` 选择引导语言，显示依赖、缺失的 Skills、未决订单及资料。用 `doctor` 单独查本地。Node 22+，FFmpeg 与 ffprobe 置于 PATH、项目 tools/bin 或通过 FFMPEG_PATH 与 FFPROBE_PATH 指明。
- `browsers` 参数 `{"online":["chrome","edge"],"choose":"edge"}`。按真实在线情况，首次二选一前可省 choose 获取 next。选择后核实登录和独立旁聊，再执行 `connect`，参数 `{"browser":"edge","signedIn":true,"sideChat":true,"draftVerified":true}`。见[浏览器交接](muse.md)。
- `status` 查摘要。用 `show` 加 id 读取一个人物或作品的完整本地状态。只给用户展示所需部分。用 `refresh` 重建首页快照。页面不能代为发单。

## 人物

1. `character` 创建编号。参数 `{"name":"小岚","description":"成年角色，黑短发，肩线自然"}`。可加 inspiration 指定用于设计的照片，或 assets 指定直接使用的原件。需要补充或调整身材设定时，将用户新要求传给下次建模操作。
2. `supply` 补缺，例 `{"id":"A01","assets":{"face":"workspace/inbox/face.png","full":"workspace/inbox/full.png"}}`。可一次上传多项。键为 face 身份原照、full 全身、head 头部、torso 躯干、arms 手臂、legs 腿部、hands 双手、feet 足部。中间五类每类一张包含四方向的参考图。手部要看清双手掌心与手背。不能用同一文件重复建档。已有素材不能静默覆盖。
3. 只有当缺少对应素材时才使用下方 pack 至 result 流程。next 为 approve 时展示 preview，在用户确认后 `approve` 加 `{"id":"A01","part":"face","yes":true}`。身材同理把 part 换成 full。拒绝当前预览见 revise。只确认脸和全身比例，其余获准的部位自动补齐。ready 后展示成套档案并运行 brief。
4. 用户要求留下某个造型或场景时，`library` 参数 `{"id":"A01","type":"outfit","name":"黑外套","file":"workspace/inbox/coat.png"}`，场景用 scene。保存返回的 R 编号，作用域限此人物。

定脸后、全身图提交前，用户给出新身材要求时运行 `body`，例如 `{"id":"A01","bodyDesign":"身材高挑，肩线自然"}`。也可以在 approve 身份照时同时传 bodyDesign。写入完整的新要求，保留用户未修改的细节。新身材描述替换先前设定，脸仍以身份照为准。修改后重新 pack。

## 视频任务与分镜

- `brief` 可带 `{"character":"A01"}`。消息按本轮语言展示。明确要拍的片、目标人物和两个选择后才创建任务。
- `work` 的示例输入如下。没有的可选项直接省略。自定义的图片可使用 outfitFile、sceneFile；也可以用既有库的 outfitId 或 sceneId，不能同类两者并用。

```json
{
  "character":"A01",
  "source":"workspace/inbox/reference.mp4",
  "mode":"B",
  "auto":false,
  "title":"翻书的两个镜头",
  "outfit":"黑色长袖外套",
  "scene":"原片房间",
  "notes":"保留窗边自然光"
}
```

- 返回 sourceInfo、疑似 cuts、带秒标的 contact、template 文件路径。通看原片、听声音，结合[分镜示例](../../super-prompts/references/timeline.md)核实切点，直接完善 template。镜头区间连续，后镜填 transition，beats 使用原片绝对时间，parts 按实际可见部位填写。不得把制作人的私人备注填入将上传的字段。
- 在 plan 之前用 `sample` 加 `{"id":"T001","times":[0,1.96,2]}` 查看指定时点的原尺寸静帧。时间按秒递增，须对应不同视频帧。按实际开场图写 opening，A 必填第一镜、B 必填每一镜。只写该帧静态事实。
- 执行 `node studio.mjs plan "@实际的模板路径"`，只在分析完成后准备。A 提取一张首帧，B 一次准备全部原图并注明顺序，C 直接进入视频。模板解析或时间区间校验失败时修正本地准备资料。首次 arm 之前可以重新 plan，之后重新 pack。上述命令不会发单。

## 从原片重做已交付作品

先查 `status` 和 `show`。只有已交付的 `done` 作品、用户明确要求重做并授权本轮生成时，才用以下命令。旧作品保留。若已创建本轮新版，继续其进度，避免重复建单。

```powershell
node studio.mjs redo '{"id":"T001","requested":true,"reason":"人物本人左手全程不戴目标戒指，指节皮肤自然连续，翻腕、遮挡后再露出及转场后均保持无戒指。保留原手势、其他饰品和镜头。"}'
```

- 只传被指出问题的作品编号和本轮目标，不传视频路径或替换角色。`redoOf` 指被重做的作品，`sourceWork` 指追溯到的原片作品，`source` 是新单采用的原片。核对 `show` 的 `source.file` 和指纹。旧版作品信息里的 `original` 可能指生成回件，禁止据此选片。无法确定唯一同角色原片时停止，找回用户原片。
- `reason` 写完整的目标效果，持续用于首帧和视频。与旧要求冲突时，可用 `changes.notes` 写全部有效备注，服装、场景按下方 `changes` 规则替换。需改分镜时传完整 `shots`，按用户原片时码和可见部位填写，不能沿用错片的动作、截图或分析。
- 命令会按原片重新规划，沿用已选模式与自动设置。用返回的**新编号**按 next 继续。A/B 从原片重新取图，仅用新版产生的首帧，非自动时照常等待确认。C 直接准备原片和人物等本轮参考。命令本身不发送。

## 浏览器订单

| 命令 | 输入与下一步 |
| --- | --- |
| pack | 提供 id。人物可额外指定缺少的 part，默认采用 next 对应部位。可选 labels 为网页真实附件标签数组，无 @。返回 stage、正文 body、校验值 seal、预期 count、浏览器、thread 及有序 assets。只读，不发送。 |
| arm | 提供相同的 id、part 和 labels，加上 seal、browser、thread、names 数组、body 正文、authorized 与 clean。后两项仅在获得本任务授权、无残留且实际页面与任务一致时才为 true。names 和 body 必须来自网页回读。首次新旁聊未分配编号时 thread 可用 new。仅成功返回 clickOnce 后可按一次提交。 |
| receipt | id、真实正式 thread、本轮唯一 receipt 字符串。没有可用编号时先保持 uncertain 核对真实任务。 |
| result | id、thread、receipt、files 本地媒体路径数组。每个建模部位一张，视频一个。首帧订单还要 first，表示本批第一张镜头序号，从 1 开始。若共 5 张先收到 2 张，下一次 first 为 3，使用同一回执。 |
| failed | 已登记回执的订单带 id、thread、receipt、evidence。若仍在 uncertain 且确定未发出，提供 id、thread、notSent 为 true 和 evidence。无法判断不要使用。进入 stopped 后等待用户决定。 |
| revise | 只有用户明确要求时，传 id、requested 为 true、reason 为新要求。人物预览另传 part。能调整待确认的面貌或全身、整批待确认首帧，或恢复一笔已停止的提交。说明重做整批涉及的张数。已交付成片用 redo。 |

### 修改时要保留哪些资料

- 修改待确认的身材时传 `{"id":"A01","requested":true,"part":"full","reason":"按新的肩宽重做","bodyDesign":"身高中等，肩窄，四肢比例自然"}`。未填 bodyDesign 时，full 会用 reason 作为后续建模设定。全身图订单停止后，若只是按原方案重试，省略 part 和 bodyDesign。若用户同时改身材，应传 full 和完整新设定。
- 用户换衣服或场景时，必须把变更写进 `changes`，不要只写 reason。例如 `{"id":"T001","requested":true,"reason":"换外套","changes":{"outfit":"绿色短外套","notes":"袖口卷起"}}`。旧衣服图会从本次及后续附件中撤下，原场景不变。换图可传 outfitFile、outfitId、sceneFile 或 sceneId，使用规则与 work 相同。要沿用同类文字或图，需在 changes 中一起重填。可用空字符串清除该项，回到沿用原片的规则。
- 服装和场景在重新制作首帧时修改，C 模式可在已停止的视频任务恢复时修改。A/B 已确认的首帧不能与新造型混用，另建作品保留原版。

## 交付

- next 为 confirm 时展示本次 preview 全部图片。用户确认后 `confirm` 参数 `{"id":"T001","yes":true}`。自动模式、C 模式都没有这条命令。
- next 为 pack 就继续下一阶段。next 为 finish 时运行 `finish` 加作品 id。仅本地将原声音轨从开头对齐，过长裁音频、过短补静音，不裁画面。原片无声时保留回件声音或静音。返回 delivery 为正式交付路径。禁止以声画检查为理由重复请 Muse 生成。
- 使用 `show` 的 source.file、final.file、base 还原本地绝对链接。按宿主要求直接展示视频，同时给原片与作品档案链接。中断恢复始终先读 status，再查真实订单。
