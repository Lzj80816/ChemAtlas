# 分子图鉴 · ChemAtlas 2.0

[进入中文网站](https://chematlas-cn.deed.page/) · [学习路径](https://chematlas-cn.deed.page/#hub) · [English](https://chematlas-cn.deed.page/?lang=en) · [离线包](https://chematlas-cn.deed.page/chematlas-offline.zip)

## 2026.12.28.1 · 分享、查表和流程存档

[乙醇静态页](https://chematlas-cn.deed.page/m/ethanol.html)和 327 个其他物质页内联结构图，按字段标注原表。首页、物质页和六个专题页包含 Open Graph、Twitter Card 和 JSON-LD。社交平台是否采用预览、是否收录由平台决定。原站托管 59 张预览，其他 276 张从该仓库的 social 目录读取，未开放 GitHub 的网络可能看不到这些预览。

- 物质页可分享本页、打开实测谱图或测距、带入备料单。分子、实测谱和对比支持生成 1200 × 1600 的知识卡。SVG、PNG 与机理 WebM 的水印默认开启，支持关闭。
- 流程画布中打开「本机方案」可另存、重命名、复制、覆盖和切换。仅在当前浏览器保留，清除浏览器数据前请导出 JSON。
- 正式站页脚的「反馈与勘误」可免登录在线提交，保存后返回反馈编号。也可只复制，离线包不自动发送。详见[反馈收件箱和隐私说明](feedback/README.md)。打印组卷时，无选题默认使用当前专题。
- 原表或交叉核对仍覆盖 203 / 328。103 种有供应商产品 SDS，87 种有该产品 GHS 图标。另有 27 种引用 ICSC 的物质级 GHS，合计 114 种。仅以列出的具体商品、文件版本和地区为准。ICSC 参考没有产品 SDS 和打印标签权限。详见[来源核对表](source/safety-audit.csv)。

构建使用已提交的 PNG。更新图片时在项目根目录执行 `node source/previews.cjs`（playwright-core、Chrome，CHROME_PATH 可指定浏览器）和 `python source/pack-previews.py`（Pillow）。生成站点后执行 `node checks/landing.cjs OUT` 及 `node checks/share.cjs OUT OUTPUT` 检查元数据、结构、分享、打印和语言切换。

## 实测谱图与物性更新

[实测谱图](https://chematlas-cn.deed.page/#spectra)可离线查看 91 种物质的 221 条记录。可以用左右键读峰、放大、复制当前地址分享具体记录，或下载带来源的 CSV。核磁提供一维峰表。实测数据和教学示意分别展示。详见[来源、重建及误差对照](docs/experimental.md)。

顶栏可切换中文与 English，保留当前操作。界面覆盖主导航、检索、物质分类、常用工具和实测谱图，部分题干、专业说明和资料原文保留中文。

## 2.0 新增入口

| 任务 | 操作与适用范围 |
| --- | --- |
| [画结构](https://chematlas-cn.deed.page/#draw) | 点选原子、连接成键、撤销与闭环，按连接关系比对分子。限常见价态、中性单分子，未判定立体构型。库内匹配显示 InChIKey，库外可将生成的 SMILES 送入既有的本地推导模块。 |
| [实验备料](https://chematlas-cn.deed.page/#prep) | 由目标量倒推，或给库存找限量试剂。质量按质量分数校正，溶液使用有效浓度，体积需对应温度和规格下的密度。支持 CSV、Markdown 和手动复制。仅作计量练习。 |
| [三维测量](https://chematlas-cn.deed.page/#m/water) | 在 3D 模型中依次点选两个或三个原子，三点的中间点是顶点。221 个示意构象支持球棍、棍状和空间填充。数值取自 XYZ 所用坐标，没有实验测定含义。 |
| [教学谱图](https://chematlas-cn.deed.page/#teaching) | 7 个教学样例含部分核磁参考峰及红外示意位置。221 个模型可看理论同位素簇。实测数据入口见上方。 |
| [流程扫描](https://chematlas-cn.deed.page/#lab/flowsheet/nrtl) | 取首座精馏塔的 11 个回流比点，计算塔顶组成与流程净热负荷。保留原图和草稿。可打印、存 PDF 或下载 HTML 报告。 |
| [课堂组卷](https://chematlas-cn.deed.page/#paper) | 自选 1–5 题连答，纸面练习可选整套，附答案页。另有 [立体化学](https://chematlas-cn.deed.page/#stereo) 和错题对比链接。 |

物质页和工况中的「复制给 AI」只输出本地预览。剪贴板内容由用户决定是否发送。带二维码的标签只辅助识别所列产品。危险性和禁忌信息必须核实所在地、浓度、具体商品与最新 SDS。

## 生成站点与验证

- Node 22+ 和 Python 3.12 可直接使用已提交的数据。运行 `node checks/run.cjs` 做离线回归。需要重新构建模型元数据时安装 RDKit、qrcode 与 Pillow，在更新 study-data.js 后运行 `python source/extras.py`。
- `python source/publish-static.py outputs/public-v2` 输出独立页面、站点地图、应用和离线包。指定空目录。`ATLAS_SITE` 可改静态页的 canonical 基址。自托管需另行核对二维码和分享地址。根目录通过 HTTPS 提供，确保 sw.js 是 JavaScript，.gz 文件按二进制原样返回。
- 公开 [JSON 索引](https://chematlas-cn.deed.page/molecules.json) 有 [JSON Schema](https://chematlas-cn.deed.page/schema.json)。静态示例为 [乙醇](https://chematlas-cn.deed.page/m/ethanol.html)，交互嵌入可用 `/#m/ethanol/embed`。旧哈希路由仍可用。英文入口覆盖索引检索，详情说明以中文为主。
- 运行 `npm install --no-save --prefix build playwright-core` 后，把 NODE_PATH 指向 build/node_modules，设置 CHROME_PATH，再运行 `node checks/atlas2.cjs outputs/public-v2`。测试会新建浏览器上下文并模拟离线。更新站点资源时需更新 sw.js 的缓存版本。
- 基础应用缓存就绪后，可在 [离线管理](https://chematlas-cn.deed.page/#offline) 按需下载本地识图与文献数据。发布包只包含公开资源，不打包用户的收藏和草稿。


中文化学学习与化工流程模拟网站。输入物质名称查看结构，上传题目和结构图检索反应，或把设备拖到画布上连接管道、调节工况、查看物流与衡算结果。

[在线使用](https://chematlas-cn.deed.page/) · [非理想精馏](https://chematlas-cn.deed.page/#lab/flowsheet/nrtl) · [皂化动力学](https://chematlas-cn.deed.page/#lab/flowsheet/sap) · [离线版下载](https://chematlas-cn.deed.page/chematlas-offline.zip)

![乙醇和水的流程模拟画布，包含换热器、闪蒸罐和精馏塔](docs/flowsheet.png)

## 本地运行

静态站点位于 `dist/`，包含运行所需的脚本和数据。安装 Python 3 后，在终端执行以下命令。

```sh
git clone https://github.com/Lzj80816/ChemAtlas.git
cd ChemAtlas
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

用浏览器打开 [本机网站](http://127.0.0.1:8000/)。按 Ctrl+C 结束服务。若要生成可直接分享的单文件，运行 `python source/portable.py`，然后打开 `outputs/分子图鉴.html`。单文件版无需安装运行环境。收藏、最近查询和草稿保存在当前浏览器中。

## 工程模拟

[三组分闪蒸与精馏](https://chematlas-cn.deed.page/#lab/flowsheet/multi) · [八组分烃类分离](https://chematlas-cn.deed.page/#lab/flowsheet/octet) · [酯类酸催化水解](https://chematlas-cn.deed.page/#lab/flowsheet/acid)

![三元气液分配、塔顶塔底组成及设备热负荷](docs/multicomponent.png)

在「可视化 → 自由搭建」中拖入设备，从右侧出口连接下一台设备的左侧入口。点击设备修改参数，点击管道查看物流。可以导出流程 JSON 和物流 CSV。直接打开上方两个在线示例不会覆盖已有草稿，改动后请手动保存或导出。

| 模块 | 支持范围 |
| --- | --- |
| 物性查询 | 211 种纯物质，可按名称、CAS 或分子式检索。两条蒸气压关联式未通过沸点校验，已暂停用于相平衡计算。 |
| 气液平衡 | 180 对二元 NRTL 参数，93 对通过内置常压算例。多组分理想模型从 156 种具有汽化热数据的物质中选 3–8 种。多组分 NRTL 限甲醇、乙醇、水和丙酮的三元或四元单液相组合。 |
| 动力学 | 乙酸乙酯皂化 17–32 ℃。新增乙酸甲酯、乙酸乙酯和丙酸乙酯酸催化水解 25–40 ℃，含 12 个实测拟一级速率常数。可对比全混釜与平推流反应器。 |
| 衡算 | 逐组分收支、质量流量、显热、潜热、反应焓流与逐台热负荷，可导出 CSV。缺少酸水解反应焓时仅报告已知热负荷。 |
| 流程计算 | 物料衡算、混合、分流、回流迭代、显热估算，以及采用给定平衡关系的吸收和萃取。 |

![气液平衡曲线与常压文献数据对照](docs/equilibrium.png)

在多组分流程中，点击进料设置各组分摩尔份数，程序自动归一化。闪蒸可指定等温、绝热或热负荷。塔采用恒摩尔流、泡点进料、全凝器与平衡再沸器。逐板物料方程采用三对角求解，温度与平衡系数迭代更新。再沸器供热由全塔焓差、进料调温和冷凝器负荷反算。焓以 25 ℃ 纯液体为基准，液相比热取常数，汽化焓按 Watson 关联式修正。忽略混合热、压降和热损失。

本项目适用于教学和稳态初算。预检通过仅表示指定算例收敛，衡算残差只衡量数值一致性。模型未覆盖严格逐板能量方程、电解质相平衡或工业安全校核。合成路线、机理和结构识别结果需对照原始文献复核，请勿直接用于实验操作、设备设计或生产控制。

## 开发与许可

- `dist/` 是可直接编辑的前端。使用 Node.js 运行 `node checks/run.cjs` 可执行 13 组离线核心测试。浏览器测试另需 Chrome 和 Playwright Core。
- `source/` 包含数据生成、单文件打包和可选服务端代码。物性数据的依赖版本和下载命令见 [prepare-properties.py](source/prepare-properties.py)。仓库已提供处理后的数据，常规使用无需重新下载原始数据集。
- 本地静态服务不提供在线识图代理。启用联网识别时请留意上传提示，勿上传保密文件。自建代理需要核对 [前端地址](dist/retro-ui.js)和 [Worker 允许的来源与外部服务](source/worker.mjs)。PubChem 补充检索也需要联网。
- 原创代码和文档使用 [MIT 许可证](LICENSE)。第三方库、物性数据与反应记录的许可及引用见 [第三方说明](THIRD_PARTY.md)。

欢迎通过 [Issues](https://github.com/Lzj80816/ChemAtlas/issues) 报告问题。反馈计算偏差时请附上组分、温压、单位、复现步骤和可查阅的对照数据。

## 查询

- 用中文名、常用别名、英文名、CAS 号或化学式检索。支持 Unicode 下标和常用结构简式。输入「酒精」或 C₂H₅OH 可以定位乙醇，输入 C₂H₆O 则会列出乙醇和二甲醚。元素符号区分大小写。
- 点击「展开氢原子」查看显式氢结构。二维结构可保存为 SVG。三维模型可拖动旋转，或在展示区按方向键操作。加减键缩放，Esc 退出全屏。三维视图导出为 PNG。
- 元素周期表可按符号、元素名称、原子序数及类别筛选。化学工具支持嵌套括号、结晶水和质量分数计算，方程式配平只处理具有唯一最简正整数解的无电荷方程式，不判断反应能否发生。
- 本地库未命中或有多个候选时，可手动使用 [PubChem PUG REST](https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest) 获取最多 6 条结果和相应二维结构图片。联网时才会将查询词或整理后的分子式发送给该服务。优先使用英文名或 CAS 号。

## 反应生成

进入「反应生成」或直接在首页输入「甲苯发生傅克酰基化反应」。选择酰化剂后可切换邻位和对位路径，查看结构、简式、条件及分步机理。也可以直接输入「苯 + 乙酰氯」「乙酸与乙醇酯化」「乙酸乙酯水解」等。产物名称和结构可点击，进入物质详情。

反应库有 8 类、54 组教学示例，其中 16 组是傅克酰基化。程序在本地按关键词配对反应物。若信息不足会列出候选，未收录的组合不能据此判定不反应。结果不包含实验配方或收率预测。机理图示简化了溶剂、配合物和部分质子转移。

傅克酰基化由 `source/friedel.json` 指定底物和试剂范围，构建脚本用 RDKit 进行芳环酰基取代，按芳环距离区分邻位和对位，再将结构匹配到物质库。定位推演依据 [OpenStax 16.3](https://openstax.org/books/organic-chemistry/pages/16-3-alkylation-and-acylation-of-aromatic-rings-the-friedel-crafts-reaction) 与 [16.4](https://openstax.org/books/organic-chemistry/pages/16-4-substituent-effects-in-electrophilic-substitutions)。其余七类来自 `source/lessons.json`，各条目附教材章节。所有反应均在构建时检查元素守恒。

## 数据和图示的适用范围

`source/organic.json` 和 `source/inorganic.json` 存放物质、别名、SMILES 和简要说明。资料参考 [Chemicals](https://chemicals.readthedocs.io/tutorial.html)、[PubChem](https://pubchem.ncbi.nlm.nih.gov/)、[ChEBI](https://www.ebi.ac.uk/chebi/) 和 [NIST Chemistry WebBook](https://webbook.nist.gov/chemistry/)。CAS 号检查校验位及唯一性，未逐项向登记机构确认归属。

`source/elements.json` 采用 [CIAAW 简明原子量表](https://ciaaw.org/abridged-atomic-weights.htm) 和 [IUPAC 周期表](https://iupac.org/what-we-do/periodic-table-of-elements/)，中文名参考[岛根大学简体中文周期表](https://www.ipc.shimane-u.ac.jp/weda/period/smpchn8.html)。无标准原子量时以代表性同位素质量数估算。超重元素部分数据为理论预测。

[RDKit](https://www.rdkit.org/docs/GettingStartedInPython.html) 将结构数据转换成二维图和示意构象。多种异构体可能共用同一分子式，库中只列出部分异构体。没有给定立体化学时，模型只体现一种可能的空间排布。单糖、部分双糖以开链形式表示。离子晶体及水合物显示各组分和比例，不提供假想的离散分子三维图。首页玻璃球插画仅用于装饰，生成提示见 [插画记录](source/illustration.md)。

## 维护与验证

直接编辑 dist 下的界面代码。修改 JSON 后使用 Python 3、NumPy、Pillow 和 RDKit 重建数据。本站构建时使用 RDKit 2026.9.3。以下命令在项目目录中运行。

```powershell
python source/prepare.py
node checks/data.test.cjs
node checks/chem.test.cjs
node checks/reactions.test.cjs
python source/portable.py
```

生成的 `build/counts.json` 用于核对每个结构的元素组成，未提供时跳过这一步。单文件版默认写至 `outputs/分子图鉴.html`。自动化界面测试使用本机 Chrome，默认读取 Windows 的标准安装路径，也可用 CHROME_PATH 指定路径。

```powershell
npm.cmd install --prefix ./build --ignore-scripts playwright-core
node checks/browser.cjs
node checks/reaction-ui.cjs
node checks/online.cjs
```

最后一项会联网测试公开示例 nonane 和 C9H20，其他测试可离线运行。

## 教学与科研模式

- [课堂连答](https://chematlas-cn.deed.page/?view=teach#quiz) 包含结构识别、同分异构、沸点比较和分子极性四个专题，共 20 题。支持五题混合、专题练习、随机一题、跳过、解析和错题重练。刷新当前标签页可续答，分享链接只包含题组与顺序。
- [科研筛选](https://chematlas-cn.deed.page/?view=research#library/全部/props) 支持按来源、GHS 代码和产品 SDS 取交集，可叠加关键词、分类、收藏分组。批量导出使用完整筛选结果。分类筛选分享不含本机关键词、收藏与备注。
- [课堂挑战](https://chematlas-cn.deed.page/?view=teach#compare/ethanol/dimethyl-ether/quiz) 支持先看结构再揭晓。可比较不同物质、调整周期表属性着色、导出透明结构图和整理备课夹。
- [科研速查](https://chematlas-cn.deed.page/?view=research#m/ethanol) 按 CAS 连接物性表与具体产品 SDS。数据版 2026.12.27.1 覆盖 203 种物质，包括 167 种核对原表、36 种仅多表比对。该版 46 种有产品 SDS，其中 38 种有 GHS 图标，其中包括[咖啡因](https://chematlas-cn.deed.page/?view=research#m/caffeine)。其余物质仅列基础数据与检索入口。328 个结构提供 MOL、SDF 与计算标识，有构象时可导出 XYZ。
- 在[二元精馏案例](https://chematlas-cn.deed.page/?view=research#lab/flowsheet/nrtl)保存基准 A，再改变回流比。相同模型、组分和拓扑下可对比输入、塔顶组成、负荷与残差，导出 CSV，或复制带版本的工况链接。工况链接包含流程参数，避免用于保密项目。分享链接中的流程在独立副本里打开。
- Ctrl / Cmd + K 为全局搜索。模式、收藏、备注和流程草稿保存在浏览器，切换模式不重建画布。分享备课夹只包含物质 ID。请在清理浏览数据前分别导出收藏备份和流程 JSON。
- 本地开发保留已有的 dist/study-data.js 即可。更新结构库后在安装 RDKit 的 Python 环境执行 `python source/study-data.py`，生成 InChI、氢键计数和经 RDKit 回读比较的二维 MOL。如需重建比对数据，按 source/verify-properties.py 文件头下载对应版本的数据包，运行该脚本后再次运行 source/study-data.py。比对方法详见 [THIRD_PARTY.md](THIRD_PARTY.md)。

### 发布前回归

安装与本项目测试环境匹配的 Playwright Core 并设置 CHROME_PATH 后，在仓库根目录运行以下检查。浏览器脚本使用独立会话，截图和报告保存在本地。

```sh
node checks/run.cjs
node checks/smoke.cjs dist local
node checks/practice.cjs dist
node checks/dual.cjs dist
```
