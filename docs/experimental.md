# ChemAtlas 2.0 · 实测数据与校验

数据版 2026.12.27.1。网页读取随版本分发的公开数据快照，离线可用。数据库新增或撤销的记录需重新导入。不同技术覆盖的物质有重叠，91 种是并集。未收录的谱图不会用预测结果填充。

## 实测谱图

| 技术 | 记录 / 物质 | 数据与处理 |
|---|---:|---|
| ATR-FTIR | 11 / 11 | [Shane R. Daly, Sharon Chen, Ana E. Comesana, Christopher L. Hagen, Kyle E. Niemeyer, Vi H. Rapp，Zenodo](https://doi.org/10.5281/zenodo.21245871)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。取纯液体样品，按论文所附表中的文件标识和 CAS 整理。环戊烷文件对应的说明不一致，未收入。波数单位 cm⁻¹。每段保留吸光度极值和全谱端点，图上与 CSV 均为抽取后的点，原始采样见上游文件。 |
| ¹H / ¹³C NMR | 67 + 68 / 68 | [BMRB Metabolomics](https://bmrb.io/metabolomics/)，一维实验峰表，按结构全键匹配。按条目、谱表和峰 ID 关联数值，按实验、样品和条件表关联仪器、溶剂、pH、温度。有一致测量方法时展示原表数值，积分、体积和峰高不能互换。否则只展示化学位移，等高标记仅作定位，CSV 不导出占位强度。[乙醇原表](https://bmrb.io/metabolomics/mol_summary/show_data.php?id=bmse000297)。 |
| MS | 75 / 46 | [MassBank](https://github.com/MassBank/MassBank-data)。本版均为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，作者、机构、实验标题、记录号及原始链接随记录展示与导出。取 m/z 与原始相对强度，按 m/z 排序，每个谱级与离子模式组合取一个代表，单物质至多三份。图上 m/z 读数最多保留五位小数，CSV 保留导入精度。[咖啡因示例](https://massbank.eu/MassBank/RecordDisplay?id=MSBNK-ACES_SU-AS000913)。 |

选择技术可限定可选物质，选择全部后可跨技术切换。放大以当前读数为中心，左右方向键顺着屏幕方向选点。地址栏包含物质、技术和记录序号。引用时应另附原库记录号和版本，序号可能随新数据变化。仪器条件、溶剂、离子形式与碰撞能不同的记录不可直接拼接或据此单独确证结构。

### 生成索引

安装 RDKit 后执行 `python source/import-spectra.py INPUT`。输入目录包含以下文件。

- 上述 Zenodo 的 FTIR 数据压缩包，改名 `ftir.zip`，脚本验证原档 MD5。
- [BMRB 代谢物关系表](https://bmrb.io/ftp/pub/bmrb/relational_tables/metabolomics/) 的 `Chem_comp.csv`、`Spectral_peak_list.csv`、`Peak_char.csv`、`Peak_general_char.csv`、`Sample_component.csv`、`Sample_condition_variable.csv`、`NMR_spectrometer.csv` 和 `Experiment.csv`。
- `mb/<物质 id>` 为 `https://massbank.eu/MassBank-api/records?inchi_key=<完整 InChIKey>` 返回的 JSON 数组。跳过请求失败、许可不符、已撤销、键不符或峰数不符的记录。上游数据有变动时应逐项复核差异。已发布快照为 `dist/experimental.js`。

## 实验物性

[ICSC 原表](https://www.inchem.org/pages/icsc.html)按 CAS 匹配，新增 115 个物质的 234 个字段，其中熔点 100、沸点 91、分解温度 13、密度 30。见 [ICSC 字段核对表](../source/icsc-audit.csv)，含卡号和来源页面摘要值。跳过形态不明确的条目、条件不完整的特定工况、存在分解或升华歧义的沸点，以及与现有交叉数据差异超过 2 K 的单值熔沸点。未列温压不补猜标准条件。核对只适用于列出的具体字段，不能替代实测或产品 SDS。

原表 167 种，另有 36 种仅多表比对，共 203 / 328。新增原表中 75 种此前已做多表比对，净新增 40 种。仍有 46 种列出产品 SDS，38 种有对应 GHS 象形图。未审核的产品分类保持未知。

## 含水流程的独立数值检查

- 饱和蒸气压使用 [IAPWS-IF97 区域 4 公式 30](https://iapws.org/public/documents/UWTF-/IF97-Rev.pdf#page=34)，校验 300、500、600 K，流程求解仍执行原有组分适用范围检查。
- 多组分水汽化热采用 [NISTIR 5078 表 1](https://www.nist.gov/system/files/documents/srd/NISTIR5078-Tab1.pdf) 三相点和 20 至 200 °C 每隔 20 °C 的汽化热线性插值，200 °C 以上衔接 Watson 外推。低于 0 °C 不进行该汽化热计算。
- `node checks/run.cjs` 包括 [独立检查](../checks/accuracy.test.cjs)。以下 9 个标准表点为 30、50、70、90、110、130、150、170、190 °C，未作为插值节点。两种方法用同一组点计算平均绝对百分比误差，基线为上一版分段 Antoine 与 Watson。

| 基准 | 上一版 | 本版 |
|---|---:|---:|
| 纯水饱和蒸气压 | 4.4952% | 0.0077% |
| 纯水汽化热 | 0.9481% | 0.0190% |
| 乙醇–水 6 点温度平均绝对误差 | 0.3528 °C | 0.3582 °C |
| 乙醇–水 6 点气相摩尔分数平均绝对误差 | 0.00849 | 0.00841 |

标准表对照只检验指定纯物性。乙醇–水温度误差略有升高。二元活度模型、热容近似、混合热缺项等仍会影响全流程结果。仅用于教学估算，不可作为设备选型、设计或操作依据。
