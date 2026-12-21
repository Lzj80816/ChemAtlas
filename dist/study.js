'use strict';
(() => {
const refs=[
 {
  "title": "普通化学 · OpenStax 3.1",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/formula-mass-and-the-mole-concept/"
 },
 {
  "title": "普通化学 · OpenStax 3.2",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/determining-empirical-and-molecular-formulas/"
 },
 {
  "title": "普通化学 · OpenStax 3.3",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/molarity/"
 },
 {
  "title": "普通化学 · OpenStax 4.1",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/writing-and-balancing-chemical-equations/"
 },
 {
  "title": "普通化学 · OpenStax 4.2",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/classifying-chemical-reactions/"
 },
 {
  "title": "普通化学 · OpenStax 4.4",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/reaction-yields/"
 },
 {
  "title": "普通化学 · OpenStax 4.5",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/quantitative-chemical-analysis/"
 },
 {
  "title": "普通化学 · OpenStax 5.2",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/calorimetry/"
 },
 {
  "title": "普通化学 · OpenStax 5.3",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/enthalpy/"
 },
 {
  "title": "普通化学 · OpenStax 6.5",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/periodic-variations-in-element-properties/"
 },
 {
  "title": "普通化学 · OpenStax 7.4",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/formal-charges-and-resonance/"
 },
 {
  "title": "普通化学 · OpenStax 7.6",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/molecular-structure-and-polarity/"
 },
 {
  "title": "普通化学 · OpenStax 8.2",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/hybrid-atomic-orbitals/"
 },
 {
  "title": "普通化学 · OpenStax 10.1",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/intermolecular-forces/"
 },
 {
  "title": "普通化学 · OpenStax 11.4",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/colligative-properties/"
 },
 {
  "title": "普通化学 · OpenStax 12.3",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/rate-laws/"
 },
 {
  "title": "普通化学 · OpenStax 12.4",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/integrated-rate-laws/"
 },
 {
  "title": "普通化学 · OpenStax 12.7",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/catalysis/"
 },
 {
  "title": "普通化学 · OpenStax 13.2",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/equilibrium-constants/"
 },
 {
  "title": "普通化学 · OpenStax 13.3",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/shifting-equilibria-le-chateliers-principle/"
 },
 {
  "title": "普通化学 · OpenStax 14.2",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/ph-and-poh/"
 },
 {
  "title": "普通化学 · OpenStax 14.4",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/hydrolysis-of-salts/"
 },
 {
  "title": "普通化学 · OpenStax 14.6",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/buffers/"
 },
 {
  "title": "普通化学 · OpenStax 14.7",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/acid-base-titrations/"
 },
 {
  "title": "普通化学 · OpenStax 15.1",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/precipitation-and-dissolution/"
 },
 {
  "title": "普通化学 · OpenStax 15.2",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/lewis-acids-and-bases/"
 },
 {
  "title": "普通化学 · OpenStax 16.4",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/free-energy/"
 },
 {
  "title": "普通化学 · OpenStax 17.2",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/galvanic-cells/"
 },
 {
  "title": "普通化学 · OpenStax 17.4",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/potential-free-energy-and-equilibrium/"
 },
 {
  "title": "普通化学 · OpenStax 17.7",
  "url": "https://pressbooks.bccampus.ca/aperrott/chapter/electrolysis/"
 },
 {
  "title": "有机化学 · OpenStax 5.2",
  "url": "https://openstax.org/books/organic-chemistry/pages/5-2-the-reason-for-handedness-in-molecules-chirality"
 },
 {
  "title": "有机化学 · OpenStax 16.3",
  "url": "https://openstax.org/books/organic-chemistry/pages/16-3-alkylation-and-acylation-of-aromatic-rings-the-friedel-crafts-reaction"
 },
 {
  "title": "有机化学 · OpenStax 23.1",
  "url": "https://openstax.org/books/organic-chemistry/pages/23-1-carbonyl-condensations-the-aldol-reaction"
 },
 {
  "title": "有机化学 · OpenStax 11.8",
  "url": "https://openstax.org/books/organic-chemistry/pages/11-8-the-e2-reaction-and-the-deuterium-isotope-effect"
 },
 {
  "title": "有机化学 · OpenStax 15.3",
  "url": "https://openstax.org/books/organic-chemistry/pages/15-3-aromaticity-and-the-huckel-4n-2-rule"
 },
 {
  "title": "有机化学 · OpenStax 11.5",
  "url": "https://openstax.org/books/organic-chemistry/pages/11-5-characteristics-of-the-sn1-reaction"
 },
 {
  "title": "有机化学 · OpenStax 11.2",
  "url": "https://openstax.org/books/organic-chemistry/pages/11-2-the-sn2-reaction"
 },
 {
  "title": "有机化学 · OpenStax 13.6",
  "url": "https://openstax.org/books/organic-chemistry/pages/13-6-spin-spin-splitting-in-1h-nmr-spectra"
 },
 {
  "title": "有机化学 · OpenStax 19.10",
  "url": "https://openstax.org/books/organic-chemistry/pages/19-10-nucleophilic-addition-of-alcohols-acetal-formation"
 },
 {
  "title": "有机化学 · OpenStax 21.2",
  "url": "https://openstax.org/books/organic-chemistry/pages/21-2-nucleophilic-acyl-substitution-reactions"
 },
 {
  "title": "有机化学 · OpenStax 3.2",
  "url": "https://openstax.org/books/organic-chemistry/pages/3-2-alkanes-and-alkane-isomers"
 },
 {
  "title": "有机化学 · OpenStax 17.2",
  "url": "https://openstax.org/books/organic-chemistry/pages/17-2-properties-of-alcohols-and-phenols"
 },
 {
  "title": "有机化学 · OpenStax 8.2",
  "url": "https://openstax.org/books/organic-chemistry/pages/8-2-halogenation-of-alkenes-addition-of-x2"
 },
 {
  "title": "有机化学 · OpenStax 10.6",
  "url": "https://openstax.org/books/organic-chemistry/pages/10-6-reactions-of-alkyl-halides-grignard-reagents"
 },
 {
  "title": "有机化学 · OpenStax 8.10",
  "url": "https://openstax.org/books/organic-chemistry/pages/8-10-radical-additions-to-alkenes-chain-growth-polymers"
 }
];
const cards=[
["如何计算物质的量","n = m/M，也可用 n = N/Nₐ。","质量用 g，摩尔质量用 g/mol。计数前先写清对象，1 mol 水分子含 2 mol 氢原子。",["物质的量","摩尔质量","阿伏加德罗常数","粒子数"],0],
["如何计算相对分子质量","按化学式将各元素的相对原子质量乘以原子数再求和。","括号外下标作用于整组，结晶水也要计入。相对分子质量无单位，离子晶体通常说相对式量。",["相对分子质量","相对式量","分子量","摩尔质量"],0],
["如何求最简式和分子式","将各元素质量分别除以相应摩尔质量，约为最简整数比。","若比值为 1∶1.5，整体乘 2。再用分子摩尔质量除以最简式的摩尔质量，确定倍数。",["实验式","最简式","经验式","元素质量分数"],1],
["如何计算物质的量浓度","c = n/V，其中 V 是溶液总体积。","先把质量换为摩尔数，再把体积换为升。例如 0.1 mol 溶质配成 250 mL 溶液，浓度为 0.4 mol/L。",["物质的量浓度","摩尔浓度","溶液浓度","配成","配制"],2],
["溶液稀释后浓度怎么求","仅加溶剂且溶质不损失、不反应时，c₁V₁ = c₂V₂。","V₂ 是稀释后的最终体积。若问加水体积，先判断是否允许把混合前后体积近似相加。",["稀释","定容","稀释前","稀释后"],2],
["如何配平化学方程式","只调整化学计量数，不能改变化学式下标。","按元素分别建立守恒方程，化为最简正整数比。离子方程式还需核对电荷守恒。配平不能证明反应会发生。",["配平","系数","原子守恒","方程式"],3],
["怎样写净离子方程式","先配平方程式，把可溶且充分解离的强电解质拆为离子，消去两边相同的旁观离子。","沉淀、气体、弱电解质和水一般保留。例如氯化钠溶液与硝酸银溶液混合，净反应为 Ag⁺ + Cl⁻ → AgCl↓。",["离子方程式","旁观离子","强电解质"],4],
["怎样判断氧化剂和还原剂","得电子、化合价降低的物质作氧化剂。失电子、化合价升高的物质作还原剂。","在 Zn + Cu²⁺ → Zn²⁺ + Cu 中，Zn 失去两个电子，Cu²⁺ 得到两个电子。",["氧化剂","还原剂","化合价","电子转移","氧化还原"],4],
["如何判断限量试剂","比较各反应物的物质的量与其化学计量数之比，最小者限制反应进度。","先配平。将最小比值乘以产物计量数，得到该反应的理论产量，前提是忽略副反应。",["限量试剂","过量试剂","限制反应物","完全反应"],5],
["如何计算产率","百分产率 = 实际产量 ÷ 理论产量 × 100%。","两者必须对应同一产物和相同单位。若超过 100%，检查纯度、干燥程度和限量试剂。",["理论产量","实际产量","百分产率","收率"],5],
["沉淀称量法怎样反推含量","用沉淀质量除以沉淀摩尔质量，再按计量关系换算待测组分。","例如用纯 AgCl 质量反推 Cl⁻ 含量，二者的物质的量之比为 1∶1。需考虑沉淀损失和杂质共沉淀。",["重量分析","称量法","沉淀分析"],6],
["量热法如何计算反应热","无相变且比热近似恒定时，q = mcΔT。","把溶液与量热器的吸热相加再取相反数，得到近似反应热。若需摩尔反应热，还要除以相应反应进度。",["量热","比热容","温度变化","温升","吸热","放热"],7],
["盖斯定律怎么用","总反应等于分步反应相加时，总焓变也按相同系数相加。","反应逆写，焓变变号。计量数加倍，焓变也加倍。消去中间项前确认物态一致。",["盖斯定律","赫斯定律","焓变","热化学方程式","生成焓"],8],
["元素原子半径如何比较","主族元素通常同周期从左到右原子半径减小，同族向下增大。","同周期有效核电荷一般增加。同族向下电子层增加。等电子离子中，核电荷越大通常半径越小。",["原子半径","离子半径","等电子体","元素周期律"],9],
["第一电离能为什么有例外","同周期总体上升，但还要看亚层能量和成对电子排斥。","Al 的首个 3p 电子比 Mg 的 3s 电子更易移走。O 的一个 2p 轨道已有成对电子，第一电离能低于 N。",["第一电离能","电离能","氮和氧","镁和铝"],9],
["如何计算形式电荷","形式电荷 = 自由原子价电子数 − 非键电子数 − 成键电子数的一半。","各原子的形式电荷之和要等于粒子净电荷。共振式中原子连接方式相同，电子分布不同。",["形式电荷","共振式","路易斯结构"],10],
["为什么二氧化碳是非极性分子","CO₂ 是直线形，两条极性 C=O 键的偶极矩互相抵消。","判断分子极性要考虑空间构型。H₂O 是折线形，两个 O–H 键的偶极矩不能完全抵消。",["二氧化碳","CO2","非极性分子","偶极矩","分子极性"],11],
["如何用价层电子对互斥理论判断构型","先数中心原子的电子域，再按原子位置确定分子构型。","重键计为一个电子域。CH₄、NH₃、H₂O 中心原子都具有四个电子域，分子构型依次为正四面体、三角锥形和折线形。",["VSEPR","价层电子对互斥","分子构型","键角","孤电子对"],11],
["如何判断碳原子的杂化方式","常见碳原子有 4、3、2 个电子域时分别对应 sp³、sp²、sp。","乙烷、乙烯、乙炔中的碳原子依次为这三种杂化。涉及共轭时还要考虑未杂化 p 轨道。",["杂化轨道","杂化方式","sp3","sp2","乙烯","乙炔"],12],
["为什么水的沸点比硫化氢高","水分子之间能形成广泛的氢键网络。","汽化主要克服分子间作用力。比较沸点时还要看分子大小、极性和形状，不能只比较分子内的键能。",["氢键","沸点","分子间作用力","水和硫化氢","色散力"],13],
["依数性如何计算","理想稀溶液中，ΔTᶠ = iKᶠm，ΔTᵇ = iKᵇm，π = icRT。","前两式的 m 是质量摩尔浓度，分母为溶剂的千克数。渗透压式中的 c 是物质的量浓度，T 用 K。i 表示有效粒子数因子。",["依数性","凝固点降低","沸点升高","渗透压"],14],
["如何确定反应级数","用初速实验比较浓度变化和速率变化，速率方程中浓度指数之和为总级数。","其他条件不变，某物质浓度加倍使速率变为 4 倍，则对此物质为二级。总反应方程式的系数一般不能直接当作级数。",["反应级数","速率方程","初速法","速率常数"],15],
["一级反应的半衰期怎么求","一级衰减的半衰期 t₁/₂ = ln 2/k，与初始浓度无关。","把 c = c₀/2 代入 ln(c₀/c) = kt。若 k 的单位为 s⁻¹，时间单位就是 s。",["一级反应","半衰期","积分速率方程"],16],
["为什么催化剂不改变化学平衡","恒温下，催化剂改变反应路径，加快达到平衡的过程，不改变平衡常数或平衡组成。","催化剂使正逆反应都加快，不改变反应物与产物之间的标准吉布斯自由能差。",["催化剂","化学平衡","活化能","平衡常数","平衡移动"],17],
["怎样用反应商判断反应方向","同温下，Q 小于 K 时净反应向正向进行，Q 大于 K 时向逆向进行，两者相等时达到平衡。","Q 与 K 要采用同一反应式和同一约定。纯固体和纯液体的活度通常近似为 1。",["反应商","平衡常数","Q与K","正向移动"],18],
["加压时平衡向哪边移动","理想气体体系恒温压缩时，平衡向气体计量数总和较小的一侧移动。","若两边气体计量数之和相同，压缩不改变 Q。恒容恒温加入惰性气体不会改变反应气体的分压。",["勒夏特列","平衡移动","压强","加压","惰性气体"],19],
["升温如何影响平衡常数","在反应焓符号不变的温度范围内，吸热反应升温使 K 增大，放热反应升温使 K 减小。","先看题目把哪一方向写作正反应。升温通常加快速率，但速率变化不能直接说明平衡位置。",["升温","吸热反应","放热反应","温度对平衡","平衡常数"],19],
["怎样计算溶液的pH","稀水溶液常用 pH ≈ −lg([H⁺]/(1 mol/L))，25 ℃ 下 pH + pOH ≈ 14。","先判断强弱和是否有中和。极稀溶液要考虑水的自解离，浓溶液则需考虑活度。",["pH","pOH","氢离子浓度","氢氧根浓度","盐酸","NaOH"],20],
["为什么醋酸钠溶液呈碱性","乙酸根从水中接受质子，产生 OH⁻。","CH₃COO⁻ + H₂O ⇌ CH₃COOH + OH⁻。相反，NH₄⁺ 可向水提供质子，氯化铵水溶液呈酸性。",["盐类水解","乙酸钠","醋酸钠","氯化铵","水解平衡"],21],
["缓冲溶液如何计算pH","弱酸及其共轭碱组成的缓冲液可近似用 pH = pKₐ + lg([A⁻]/[HA])。","加少量强酸或强碱时先计算中和后的各组分用量。若一方已耗尽，不能继续按缓冲液处理。",["缓冲溶液","共轭碱","缓冲容量","Henderson","pKa"],22],
["滴定终点和等量点有什么区别","等量点是反应物恰好按计量比反应的点。终点是实验中观察到指示信号的点。","应使指示剂变色范围落在滴定曲线的陡变区。弱酸被强碱滴定时，等量点通常呈碱性。",["滴定终点","等量点","化学计量点","酸碱滴定","指示剂"],23],
["如何用溶度积判断沉淀","混合后的离子积超过 Kₛₚ 时，溶液过饱和，热力学上有析出沉淀的趋势。","注意混合体积和化学计量指数。对 CaF₂，离子积近似为 [Ca²⁺][F⁻]²。实际析出还受成核过程影响。",["溶度积","Ksp","离子积","沉淀生成","同离子效应"],24],
["如何判断路易斯酸碱","路易斯酸接受电子对，路易斯碱提供电子对。","在 BF₃ 与 NH₃ 的加合物中，氮原子提供孤电子对，硼原子接受电子对。",["路易斯酸","路易斯碱","Lewis","电子对受体","电子对供体"],25],
["如何判断反应能否自发进行","恒温恒压、仅有体积功时，ΔG < 0 表示该方向自发。","用 ΔG = ΔH − TΔS，温度以 K 计，能量单位统一。能自发进行不表示反应很快。",["吉布斯自由能","自发性","自发反应","熵变","ΔG"],26],
["原电池的正负极怎样判断","放电时，负极是发生氧化的阳极，正极是发生还原的阴极。","电子从负极经外电路流向正极。电解池仍是阳极氧化、阴极还原，但电极与电源的连接决定正负。",["原电池","正负极","阴极","阳极","电子流向","铜锌"],27],
["电动势与自由能有什么关系","ΔG = −nFE，标准状态下 ΔG° = −nFE°。","反应商不为 1 时，用 E = E° − RT ln Q/(nF)。n 是配平方程式转移的电子数，电势不能随方程式倍乘。",["电动势","能斯特方程","标准电极电势","电池电势"],28],
["电解时析出金属的质量怎么求","电流恒定且电流效率为 100% 时，析出质量 m = MIt/(zF)。","先算电荷量 Q = It，再用 Q/F 得电子的物质的量。z 为每个金属离子还原所需的电子数，时间用秒。",["电解池","法拉第定律","电流效率","析出质量"],29],
["如何判断手性分子","分子与镜像不能重合时具有手性。","连接四种不同基团的饱和碳是常见手性中心。多个中心的分子仍可能因内部对称而无手性。",["手性","手性碳","对映异构体","镜像"],30],
["苯与乙酰氯发生傅克酰基化的产物是什么","在无水 AlCl₃ 作用并经水解后，苯环引入乙酰基，得到苯乙酮。","酰化试剂产生亲电体，芳环进攻后形成 σ 络合物，失去质子恢复芳香性。不同酰化剂会得到不同的酮。",["傅克酰基化","付克酰基化","傅克酰化","苯乙酮","乙酰氯","酰基正离子"],31],
["羟醛缩合如何形成碳碳键","烯醇或烯醇负离子的 α 碳进攻另一羰基碳。","加成可形成 β-羟基醛或酮，进一步脱水可能得到 α,β-不饱和羰基化合物。交叉反应需检查是否可能产生多种产物。",["羟醛缩合","醛醇缩合","aldol","β羟基"],32],
["E2消除对构象有什么要求","常见 E2 反应优先采用 β-H 与离去基团反式共平面的构象。","夺取质子、形成双键和离去基团脱离协同发生。环己烷椅式构象中通常需检查反式双直立键。",["E2","消除反应","反式共平面","β氢"],33],
["怎样判断芳香性","常见单环体系需成环、近似共平面、连续共轭且含 4n + 2 个 π 电子。","苯有六个 π 电子，对应 n = 1。孤电子对只有处在参与环状共轭的轨道中才计入。",["芳香性","休克尔","Hückel","共轭体系","4n+2"],34],
["SN1反应的特点是什么","典型 SN1 经碳正离子中间体，速率主要取决于底物浓度。","中间体可重排。平面中心可从两侧受进攻，离子对效应会使产物不一定完全消旋。",["SN1","碳正离子","重排","消旋","单分子亲核取代"],35],
["SN2为什么发生构型反转","亲核试剂从离去基团背面进攻，成键与断键协同发生，反应中心发生构型反转。","典型速率式为 v = k[底物][亲核试剂]。构型反转不一定使 R/S 标记改变，还需重新比较优先级。",["SN2","构型反转","背面进攻","双分子亲核取代"],36],
["核磁共振氢谱如何判断裂分","在简单一级谱中，与一组 n 个等价自旋为 1/2 的邻氢偶合时，信号通常裂分为 n + 1 条。","乙基中的甲基常显三重峰，亚甲基常显四重峰。多个不等价偶合组、强偶合或快速交换会使简单规则失效。",["氢谱","核磁共振","NMR","裂分","n+1"],37],
["醛与醇如何形成缩醛","酸催化下，醛与醇先形成半缩醛，再与醇反应生成缩醛和水。","半缩醛的同一碳上有羟基与烷氧基，缩醛则有两个烷氧基。该过程可逆，加水并酸催化有利于水解。",["缩醛","半缩醛","羰基保护"],38],
["为什么酰基取代常经过四面体中间体","亲核体先加成到羰基碳，随后离去基团脱离，羰基恢复。","酸催化时还伴随质子转移。酯的碱性水解最终形成羧酸盐和醇，不能把盐直接写成游离羧酸。",["亲核酰基取代","四面体中间体","羧酸衍生物","酯化反应","酯水解","皂化"],39],
["正丁烷有几种构造异构体","分子式 C₄H₁₀ 对应正丁烷和异丁烷两种构造，其中除正丁烷自身外仅一种。","四个碳可连成直链，或以三个碳为主链并在中央引入一个甲基。单键旋转得到的构象不能重复计数。",["丁烷","C4H10","构造异构","同分异构体","碳链异构"],40],
["为什么苯酚比乙醇酸性强","苯氧负离子的负电荷可以通过共振离域，乙氧负离子没有相应的芳环离域作用。","比较酸性时可比较共轭碱的稳定性，还要考虑溶剂效应和取代基。",["苯酚","乙醇酸性","酚羟基","酸性强弱"],41],
["烯烃与溴加成为什么通常是反式加成","典型非亲核性溶剂中，先形成桥式溴鎓离子，再由溴离子从另一面进攻。","两个溴从双键两侧加入。若溶剂是水，水也可作为亲核体进攻，产物类型可能不同。",["溴鎓离子","烯烃加成","溴加成","反式加成"],42],
["格氏试剂为什么怕水","格氏试剂中的有机基团碱性很强，遇水会被质子化生成相应烃。","发生质子转移后，试剂失去预期的亲核加成能力。含活泼氢的其他官能团也需考虑这种竞争反应。",["格氏试剂","格林尼亚试剂","Grignard","无水条件"],43],
["如何写加聚反应的重复单元","简单乙烯基单体加聚时，将双键改为单键，原双键两端各与相邻单元形成新键。","以乙烯为例，重复单元为 –CH₂–CH₂–。检查双键上的取代基都保留在相应主链碳上。",["加聚反应","重复单元","聚乙烯","聚丙烯","自由基聚合"],44]
].map(([title,answer,explanation,topics,index])=>({title,answer,explanation,topics,sources:[refs[index]],exact:false,score:0}));
for(const hit of Reactions.cases){
 const {lesson,entry:[a,b,p,q,other]}=hit;
 const title=b?a+'与'+b+'发生什么反应':a+'分子内脱水得到什么';
 cards.push({title,answer:lesson.title+'　'+Reactions.equation(hit),explanation:lesson.conditions.join('，')+'。'+lesson.note+' 所示产物为'+[p,q].filter(Boolean).join('和')+'。'+(other?'也可能生成'+other+'，实际比例取决于条件。':''),
   topics:[b?a+'与'+b:a+'脱水',b?b+'与'+a:a+'分子内脱水',lesson.title],sources:[lesson.source],exact:false,score:0});
}
const norm=s=>s.normalize('NFKC').replace(/[\s，。？、,?！!：:；;]/g,'').toLowerCase();
const byName=new Map(globalThis.COMPOUNDS.flatMap(c=>[[c.zh,c.formula],...c.aliases.filter(x=>/^[\u4e00-\u9fff]+$/.test(x)).map(k=>[k,c.formula])]));
function solve(s){
 const q=s.normalize('NFKC').replace(/\s+/g,'').replace(/^(?:请问|请|试)?(?:计算|求出|求)?[:：]?/,'').replace(/[。？?！!]+$/,'');
 let m;
 function result(i,title,answer,explanation){
   return {title,answer,explanation,sources:[refs[i]],topics:['计算题'],exact:true,score:100};
 }
 const n=x=>String(Number(x.toPrecision(6)));
 const substance=t=>byName.get(t)||t;
 const mass=t=>{
   const f=substance(t);
   if(!/^[A-Z(][A-Za-z0-9()·]*$/.test(f))throw Error('check');
   const a=Chem.analyze(f);
   if(!(a.mass>0&&a.mass<1e8))throw Error('range');
   return [f,a.mass];
 };
 const prefix=q.match(/^(摩尔质量|相对分子质量|相对式量|分子量)[:：](.{1,50})$/);
 if((m=q.match(/^(.{1,50}?)的?(摩尔质量|相对分子质量|相对式量|分子量)(?:是|为)?(?:多少|几)?$/))||(m=prefix&&[q,prefix[2],prefix[1]])){
   const [f,M]=mass(m[1]), mol=m[2]==='摩尔质量';
   return result(0,f+' 的'+m[2],n(M)+(mol?' g/mol':''),'按化学式中各元素原子数乘以对应原子量求和。采用内置原子量，可能与题目约定的取整值略有差异。');
 }
 if((m=q.match(/^配平(?:下列)?(?:化学)?(?:反应)?(?:方程式)?[:：]?([0-9A-Za-z()→=+·\-]+)$/))){
   const b=Chem.balance(m[1]),side=list=>list.map(x=>(x.coefficient===1?'':x.coefficient)+x.formula).join(' + ');
   return result(3,'方程式配平',side(b.left)+' → '+side(b.right),'按两侧每种元素的原子数相等求最简正整数系数。仅检查元素守恒，不能证明该反应可以发生。');
 }
 if((m=q.match(/^(?:将|用|把)?(\d+(?:\.\d+)?)(mol|g)(.{1,30}?)(?:配制成|配成|定容至)(\d+(?:\.\d+)?)(mL|L)(?:的)?(?:水)?溶液[,，]?(?:求|计算)?(?:其|该溶液的)?(?:物质的量浓度|摩尔浓度)(?:是|为)?(?:多少)?$/))){
   const [f,M]=mass(m[3]),V=+m[4]/(m[5]==='mL'?1000:1),amount=+m[1]/(m[2]==='g'?M:1);
   if(V>0&&amount>0&&amount/V<=100&&isFinite(amount))return result(2,'溶质的物质的量浓度',n(amount/V)+' mol/L',(m[2]==='g'?f+' 的摩尔质量约 '+n(M)+' g/mol。':'')+'以配入的溶质计算，假定完全溶解。c = n/V = '+n(amount)+' mol ÷ '+n(V)+' L。');
 }
 if((m=q.match(/^25°C(?:下|时)?[,，]?(\d+(?:\.\d+)?)(?:mol\/L|M)(盐酸|HCl|NaOH|氢氧化钠)(?:水)?(?:溶液)?的?p[Hh](?:值)?(?:是|为)?(?:多少)?$/))){
   const c=+m[1],acid=/盐酸|HCl/.test(m[2]);
   if(c>=1e-5&&c<=0.1)return result(20,'25 ℃ 下的 pH','pH ≈ '+n(acid?-Math.log10(c):14+Math.log10(c)),'按完全电离的稀溶液近似，忽略活度修正和水的自解离。'+(acid?'pH ≈ −lg('+c+')。':'pOH ≈ −lg('+c+')，pH ≈ 14 − pOH。'));
 }
 if((m=q.match(/^(\d+(?:\.\d+)?)g(.{1,30}?)的物质的量(?:是|为)?(?:多少)?$/))){
   const [f,M]=mass(m[2]);
   if(+m[1]>0&&isFinite(+m[1]))return result(0,'由质量求物质的量',n(+m[1]/M)+' mol','按纯净物 '+f+' 计算，n = m/M = '+m[1]+' g ÷ '+n(M)+' g/mol。');
 }
}
function search(text){
 if(typeof text!=='string'||text.length>12000)return [];
 const q=norm(text);if(q.length<2)return [];
 const hits=[];
 if(text.length<240)try{const ans=solve(text);if(ans)hits.push(ans)}catch{}
 const terms=new Set(Array.from(q.slice(1),(_,i)=>q.slice(i,i+2)));
 for(const c of cards){
   const t=norm(c.title),exact=t===q;
   const keys=c.topics.map(norm).filter(k=>k.length>1&&q.includes(k));
   const pairs=new Set(Array.from(t.slice(1),(_,i)=>t.slice(i,i+2)));
   const common=[...pairs].filter(k=>terms.has(k)).length;
   if(!exact&&!keys.length&&!(common>=3&&common/pairs.size>=0.35)&&!(q.length>=3&&t.includes(q)))continue;
   const score=exact?100:Math.min(96,Math.round(keys.reduce((a,k)=>a+Math.min(k.length*5,30),0)+common*36/pairs.size+(t.includes(q)?18:0)+(q.includes(t)?26:0)));
   hits.push({...c,exact,score});
 }
 return hits.sort((a,b)=>b.score-a.score).slice(0,6);
}
globalThis.Study={search,cards};
})();
