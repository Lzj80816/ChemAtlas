# 第三方组件与数据

[MIT 许可证](LICENSE)适用于 ChemAtlas 的原创代码和文档。第三方软件、训练数据、反应记录、物性参数和外部资料保留各自的许可与署名。再分发时请一并保留相关声明。

## 浏览器组件和反应数据

[浏览器组件许可及修改记录](dist/readers/licenses.txt)随站点分发。压缩文件位于 `dist/readers/`，文件清单与摘要见 [reader-map.js](dist/reader-map.js)。

- OCR 使用 Tesseract.js 6.0.1、tesseract.js-core 6.0.0 和简体中文识别数据。修改过的 worker 支持从内存初始化语言数据。
- 结构处理和文档读取使用 OpenChemLib JS 8.21.0、PDF.js 4.10.38 和 fflate 0.8.2。
- 学术反应记录改编自 Rik van der Lingen 的 [Reaction SMILES 13K organic chemistry academic literature 2006–2026 v2](https://doi.org/10.5281/zenodo.23097616)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。项目对结构做了标准化、筛选和去重，省略试剂字段并补充结构指纹。
- 专利反应记录来自 [Lowe 的 USPTO 数据](https://doi.org/10.6084/m9.figshare.5104873.v1)与 DeepChem USPTO-50K。处理方式见 [import-patents.cjs](source/import-patents.cjs)。

## 热力学与动力学

- [物性许可原文](docs/property-licenses.txt)取自 [thermodata.js](dist/thermodata.js) 的 `PROCESS_DATA.licenses`。生成脚本使用 chemicals 1.5.2 和 thermo 0.6.1。ChemSep 数据由 Harry Kooijman 和 Ross Taylor 提供，采用 Artistic License 2.0，项目筛选了部分参数、规范化 CAS 编号并重建索引。
- 纯物质蒸气压采用 [NIST Chemistry WebBook](https://webbook.nist.gov/chemistry/) 和 Poling 数据。交互参数参考 [thermo 的 ChemSep 数据说明](https://thermo.readthedocs.io/thermo.interaction_parameters.html)。相关系数与原始记录的单位转换见 [prepare-properties.py](source/prepare-properties.py)。
- 乙酸乙酯皂化采用 [Borovinskaya 等，Applied Sciences 9, 532 (2019)](https://doi.org/10.3390/app9030532) 的表 3 均值与式 8–9，另提供分段插值。乙醇和水的常压平衡对照点取自 [Stagewise Processes 表 A2](https://www.fkkt.um.si/egradiva/fajli/english/StagewiseProcesses.pdf#page=69)。

- 酸水解参考 [Padhi 等，Indian Journal of Chemistry 43A, 258–264 (2004)，表 5](https://nopr.niscpr.res.in/bitstream/123456789/18099/1/IJCA%2043A%282%29%20258-264.pdf#page=4)。只采用无表面活性剂、盐酸 0.45 mol/L 的三种酯数据。按原文的温度与底物浓度使用，表中数字乘 10⁻⁵ 得 s⁻¹。反应焓须单独指定。
- 皂化焓估值来自 [量热实验，第 6 章图 6-3](https://fileserver-az.core.ac.uk/download/147900339.pdf#page=113)。40 ℃ 测得的 −53.8 kJ/mol 用作模型常数，未修正温度和浓度差异。汽化焓采用 chemicals 中的 CRC 正常沸点数据与 [Watson 关联式](https://chemicals.readthedocs.io/chemicals.phase_change.html#chemicals.phase_change.Watson)。
- 三元平衡检查取自 [Kurihara、Nakamichi 与 Kojima，J. Chem. Eng. Data 38, 446–449 (1993)，表 V](https://doi.org/10.1021/je00011a031) 中 101.3 kPa 的六组甲醇、乙醇、水实验点。测试按液相组成预测泡点和气相组成。闪蒸求解器另用 [Rachford–Rice 算例](https://chemicals.readthedocs.io/chemicals.rachford_rice.html) 核对。

## 结构与图像

物质、元素、教材和结构生成工具的来源见 [README](README.md)。首页装饰图由 ImageGen 生成，详见[插画记录](source/illustration.md)。
## 双模式数据

- 元素趋势使用 [mendeleev 1.4.0](https://pypi.org/project/mendeleev/1.4.0/) 的 Pauling 电负性、第一电离能与 [Cordero 共价半径](https://doi.org/10.1039/B801115J)。详见[字段和上游来源](https://mendeleev.readthedocs.io/en/stable/data.html)。source/period-data.json 附完整 MIT 许可及估算标记，页面的数据说明中亦可查看。
- [物性卡数据](source/lab-cards.json) 逐项记录 ILO / WHO 国际化学品安全卡或 Sigma-Aldrich 产品页，按产品和地区链接 Carl Roth 与 Air Liquide 的 SDS。仅摘录数值、代号和来源。供应商文档、商标及外部数据库遵循各自的使用条件。使用前请核对实际产品的最新版本。
- 结构标识与氢键计数使用 RDKit 计算，三维构象为示意。物性来源未列出的条件不补猜，文献记录与类比推导分别标注。

## 多表比对与产品资料

- 数据版 2026.12.22.2 中的 [比对记录](source/property-checks.json) 从 [chemicals 1.5.2](https://github.com/CalebBell/chemicals/tree/v1.5.2/chemicals) 提取，按 CAS 与 InChIKey 双重匹配。每个收录项目至少有两个表值。128 种物质含 227 项比对结果，其中 4 种与 16 张原表卡重合，合计覆盖 140 个 CAS。
- [相变数据](https://chemicals.readthedocs.io/chemicals.phase_change.html) 取 CRC 有机物或无机物表，熔点与 NIST WebBook、Open Notebook 有值者对照，正常沸点与 NIST WebBook、Yaws 有值者对照。[偶极矩](https://chemicals.readthedocs.io/chemicals.dipole.html) 对照 NIST CCCBDB 和 Poling。仅当各表最大差不超过 1.5 K、1.0 K 或 0.06 D 时保留对应项目。显示首表数值并列出各表值，未填充缺失条件。此标准只用于站内筛选，原始来源可能重合。未复现原实验，不能用作工艺保证值。详见 [构建脚本](source/verify-properties.py) 的排除项。
- 原表卡新增 ILO / WHO 国际化学品安全卡 [0405 咖啡因](https://chemicalsafety.ilo.org/dyn/icsc/showcard.display?p_card_id=0405&p_lang=en&p_version=2)、[0822 乙酰水杨酸](https://chemicalsafety.ilo.org/dyn/icsc/showcard.display?p_card_id=0822&p_lang=en&p_version=2)、[0360 氢氧化钠](https://chemicalsafety.ilo.org/dyn/icsc/showcard.display?p_card_id=0360&p_lang=en&p_version=2)、[0357 氢氧化钾](https://chemicalsafety.ilo.org/dyn/icsc/showcard.display?p_card_id=0357&p_lang=en&p_version=2)。Carl Roth 产品 SDS 仅对应标明的货号和地区，不同形态、含水量与纯度需要分开核实。

## 2.0 数据与标识

- 各条目见 [物性卡](source/lab-cards.json) 的 source、scope、sds 和 form。新增原表包括 [ILO / WHO ICSC](https://www.inchem.org/pages/icsc.html) 及具体产品 SDS 第 9 节。第 2 节的危险分类与第 10 节的材料禁忌只适用于标明产品。未封装供应商 PDF。无图标不表示无危险。
- [RDKit PeriodicTable](https://www.rdkit.org/docs/cppapi/classRDKit_1_1PeriodicTable.html) 提供空间填充半径和同位素丰度。整数质量卷积计算假定单电荷完整分子离子，忽略碎片。立体标记只读取 SMILES 指定的构型。二维码由 [python-qrcode](https://github.com/lincolnloop/python-qrcode) 构建。
- 部分核磁峰位见 [参考位移表](https://nmrcentral.com/spectra-atlas/) 和 [CSB/SJU NMR charts](https://faculty.csbsju.edu/cschaller/Principles%20Chem/structure%20determination/NMRchart.htm)。IR 官能团范围参考 [OpenStax 12.7](https://openstax.org/books/organic-chemistry/pages/12-7-interpreting-infrared-spectra)。所有曲线均为本站教学绘图。
- GHS 公共标志来自 Wikimedia Commons，见 [GHS02](https://commons.wikimedia.org/wiki/File:GHS-pictogram-flamme.svg)、[GHS03](https://commons.wikimedia.org/wiki/File:GHS-pictogram-rondflam.svg)、[GHS04](https://commons.wikimedia.org/wiki/File:GHS-pictogram-bottle.svg)、[GHS05](https://commons.wikimedia.org/wiki/File:GHS-pictogram-acid.svg)、[GHS06](https://commons.wikimedia.org/wiki/File:GHS-pictogram-skull.svg)、[GHS07](https://commons.wikimedia.org/wiki/File:GHS-pictogram-exclam.svg)、[GHS08](https://commons.wikimedia.org/wiki/File:GHS-pictogram-silhouette.svg)、[GHS09](https://commons.wikimedia.org/wiki/File:GHS-pictogram-pollu.svg)。代码许可不改变第三方资料的权利和使用范围。

## 实测数据快照 2026.12.27.1

- [来源、处理方法及署名](docs/experimental.md)与[物性核对表](source/icsc-audit.csv)。红外数据由 [Daly 等](https://doi.org/10.5281/zenodo.21245871)提供，按区段保留极值。质谱取自 [MassBank](https://github.com/MassBank/MassBank-data)，抽取并排序相对强度峰表。两者均按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名，具体质谱作者、机构及记录号保存在各条记录中。
- 核磁使用 [BMRB Metabolomics](https://bmrb.io/metabolomics/) 一维峰表，保留条目及谱表编号，未生成仿真曲线。纯水计算依据 [IAPWS-IF97](https://iapws.org/public/documents/UWTF-/IF97-Rev.pdf) 与 [NISTIR 5078](https://www.nist.gov/system/files/documents/srd/NISTIR5078-Tab1.pdf)。

## 分享与安全资料 2026.12.28.1

- [qrcode-generator 1.4.4](https://github.com/kazuhikoarase/qrcode-generator) · Kazuhiko Arase，MIT。站内二维码由本机生成。压缩发布使用 [fflate 0.8.2](https://github.com/101arrowz/fflate)，许可证在 [source/fflate.LICENSE](source/fflate.LICENSE) 及构建输出中。
- 新增 57 份 Carl Roth 安全数据表的具体产品与第 2 节分类，卡片按商品、地区和文件日期逐条链接供应商。另有 27 条 [国际化学品安全卡](https://www.inchem.org/pages/icsc.html) 的 UN GHS 信号词及图标，见 [ICSC 0126](https://www.inchem.org/documents/icsc/icsc/eics0126.htm) 等。后者仅供查阅。记录号和文件散列见 [safety-audit.csv](source/safety-audit.csv)。使用前核对产品当前版本、纯度、浓度和地区。
