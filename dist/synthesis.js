'use strict';
globalThis.Synthesis=(()=>{
  // Only preselected transformations and precursor pairs are connected. In
  // particular, ester hydrolysis must not feed its inverse esterification.
  const R=globalThis.Reactions, graph=new Map(),edges=new Map();
  const row=name=>R.byName.get(name);
  const ref=(title,url)=>({title,url});
  const book=(chapter,path)=>ref('OpenStax · '+chapter,'https://openstax.org/books/organic-chemistry/pages/'+path);
  const gen=ref('OpenStax · 水溶液中的反应','https://openstax.org/books/chemistry-2e/pages/4-2-classifying-chemical-reactions');
  const salts=ref('OpenStax · 沉淀与溶解平衡','https://openstax.org/books/chemistry-2e/pages/15-1-precipitation-and-dissolution');
  const count=term=>Number(/^\d+\*/.exec(term)?.[0].slice(0,-1)||1);
  const name=term=>term.replace(/^\d+\*/,'');
  function side(terms,oxygenEquivalent=0){
    const ids=[],coeffs=[],atoms=oxygenEquivalent?{O:oxygenEquivalent}:{};
    for(const term of terms){
      const m=row(name(term)),n=count(term);
      ids.push(m.id);coeffs.push(n);
      const counts=Chem.analyze(m.formula).counts;
      for(const [e,v] of Object.entries(counts))atoms[e]=(atoms[e]||0)+n*v;
    }
    return {ids,coeffs,signature:JSON.stringify(Object.entries(atoms).sort())};
  }
  function add(tag,title,left,right,equation,conditions,note,sources,extra={}){
    const a=side(left,extra.oxygenEquivalent),b=side(right),product=b.ids[0];
    if(a.signature!==b.signature||a.ids.includes(product)||edges.has(tag))throw Error('路线数据有误 '+tag);
    const step={inputs:a.ids,inputCounts:a.coeffs,outputs:b.ids,outputCounts:b.coeffs,
      product,title,equation,conditions,note,sources,evidence:'教材反应类型推演',...extra};
    edges.set(tag,step);
    if(!graph.has(product))graph.set(product,[]);
    graph.get(product).push({steps:[step],note:'教学净反应。已检查元素守恒，具体底物的可行性、纯度与收率仍需实验文献确认。'});
  }
  for(const hit of R.cases){
    const {lesson:l,entry:[a,b,p,q,other]}=hit;
    for(const target of [p,other].filter(Boolean)){
      const ortho=target===other;
      let note=l.note,conditions=l.conditions.join('，');
      const sources=[l.source,...(l.extraSources||[])];
      if(other)note=ortho?
        '这里只列邻位取代的理论分支。因位阻，对位产物'+p+'可能占优势。邻位产物可能极少甚至未检出，不能据此认定可制得或分离目标物。':
        '对位通常位阻较小，仍需核实与'+other+'等异构体的比例并分离鉴定。';
      if(l.id==='friedel')note+=' 酮会与 AlCl3 配位，净式略去配合物和水解后处理。';
      if(a==='苯甲醚')note+=' 甲氧基也会与路易斯酸配位，存在脱甲基等副反应。';
      if(a==='氯苯')note+=' 氯的诱导效应使芳环钝化，实际转化需另行核实。';
      if(a==='乙烯'&&l.id==='hydration'){
        conditions='乙烯与水蒸气在磷酸催化、高温加压下反应';
        note='乙烯两端等价，生成乙醇。此处采用工业水合示例，常温稀酸中难以实现有效转化。';
        sources.unshift(book('乙烯的工业水合','17-why-this-chapter'));
      }else if(l.id==='hydration'){
        note=target==='仲丁醇'?'经平面的碳正离子中间体，非手性条件下生成两种对映体。图中未指定构型，不能指定单一对映体。':
          '按马氏规则表示主要水合方向，水合与脱水处于平衡。';
      }
      if(l.id==='hydrogenation')note=a==='苯乙烯'?
        '此处要求选择性还原侧链烯键，较剧烈的条件下还需考虑芳环还原。':
        '金属表面的加氢通常为同面加成，原双键转为单键。';
      if(l.id==='dehydration'&&['乙醇','正丙醇'].includes(a)){
        conditions='酸催化，较高温度促进消除';
        note='伯醇脱水一般需较强条件；温度偏低时，分子间脱水生成醚可能与消除竞争。';
        sources.push(book('醚的制备','18-2-preparing-ethers'));
      }
      add([a,b,target].join('/'),l.title,[a,b].filter(Boolean),[target,q].filter(Boolean),
        R.equation(hit,ortho),conditions,note,sources,
        {query:a+(b?'与'+b:'')+'发生'+l.title+'反应',region:ortho?'ortho':'',
          ...(ortho?{evidence:'邻位候选 · 可制备性未验证'}:{})});
    }
  }
  const example={evidence:'教材或课程实例'};
  add('salicylate','科尔贝–施密特羧化（总式）',['苯酚','氢氧化钠','二氧化碳','氯化氢'],['水杨酸','氯化钠','水'],
    'C6H5OH + NaOH + CO2 + HCl → o-HOC6H4COOH + NaCl + H2O',
    '先形成苯酚钠，与二氧化碳加压受热羧化，随后用盐酸酸化',
    '分段总式，不能将酸和碱同时混合。图示邻位羧化，对位异构体可能共存。',
    [ref('UCLA · Kolbe–Schmitt 反应','https://www.chem.ucla.edu/~harding/IGOC/K/kolbe_schmitt_reaction.html')],example);
  add('aspirin','水杨酸的酚羟基乙酰化',['水杨酸','乙酸酐'],['阿司匹林','乙酸'],
    'o-HOC6H4COOH + (CH3CO)2O → o-CH3COOC6H4COOH + CH3COOH',
    '磷酸催化，温和加热','乙酰基接到酚氧上，羧基保留。乙酸酐遇水可水解，需辨别未反应的水杨酸。仅作化学教学，所得物不可服用。',
    [book('酸酐的化学性质','21-5-chemistry-of-acid-anhydrides'),ref('Bellevue College · 阿司匹林合成教学实验','https://www.bellevuecollege.edu/wp-content/uploads/sites/140/2014/06/161Lab_AspirinSynthesisupdatedPSGF3-27-2016.pdf#page=1')],example);
  for(const [alcohol,ether,alkyl] of [['乙醇','乙醚','C2H5'],['甲醇','二甲醚','CH3']]){
    add(ether,'醇的分子间脱水',['2*'+alcohol],[ether,'水'],'2'+alkyl+'OH → '+alkyl+'O'+alkyl+' + H2O',
      '酸催化，控制加热条件','两个醇分子生成对称醚。乙醇还可能发生分子内消除，不宜用此规则推断混合醚。',
      [book('醚的制备','18-2-preparing-ethers')]);
  }
  const reduction=[book('羰基还原','17-4-alcohols-from-carbonyl-compounds-reduction'),
    ref('LibreTexts · 催化氢化','https://chem.libretexts.org/Bookshelves/Organic_Chemistry/Supplemental_Modules_%28Organic_Chemistry%29/Carboxylic_Acids/Properties_of_Carboxylic_Acids/Carboxyl_Derivatives/Carboxylic_Derivatives_-_Reduction_%28Catalytic_Reduction%29')];
  for(const [a,f,p,g] of [
    ['乙醛','CH3CHO','乙醇','CH3CH2OH'],['丙醛','CH3CH2CHO','正丙醇','CH3CH2CH2OH'],
    ['丁醛','CH3CH2CH2CHO','正丁醇','CH3(CH2)3OH'],['丙酮','CH3COCH3','异丙醇','CH3CH(OH)CH3'],
    ['丁酮','CH3COCH2CH3','仲丁醇','CH3CH(OH)CH2CH3']]){
    add(p,'羰基催化加氢',[a,'氢气'],[p],f+' + H2 → '+g,'金属催化（如铂），加热、加压',
      '还原羰基并保留碳骨架。'+(p==='仲丁醇'?'无手性控制时通常形成外消旋体。':'实际选择性依赖催化体系。'),reduction);
  }
  for(const [a,p,q] of [['蔗糖','果糖','葡萄糖'],['蔗糖','葡萄糖','果糖'],['乳糖','半乳糖','葡萄糖'],['乳糖','葡萄糖','半乳糖'],['麦芽糖','葡萄糖','']]){
    add(a+p,a+'的糖苷键水解',[a,'水'],q?[p,q]:['2*'+p],'C12H22O11 + H2O → 2C6H12O6',
      '水溶液中稀酸催化加热',a+'水解生成'+(q?p+'和'+q+'，二者同分异构，需分离。':'两分子葡萄糖。')+'分子式不能单独确定糖的结构。',
      [book('二糖','25-8-disaccharides')],example);
  }
  for(const [a,b,p,q] of [
    ['氯化钙','碳酸钠','碳酸钙','2*氯化钠'],['硝酸银','氯化钠','氯化银','硝酸钠'],
    ['硝酸银','溴化钠','溴化银','硝酸钠'],['硝酸银','碘化钾','碘化银','硝酸钾'],
    ['硫酸铜','2*氢氧化钠','氢氧化铜','硫酸钠'],['氯化铁','3*氢氧化钠','氢氧化铁','3*氯化钠'],
    ['氯化镁','2*氢氧化钠','氢氧化镁','2*氯化钠'],['硫酸铝','6*氢氧化钠','2*氢氧化铝','3*硫酸钠']]){
    const show=t=>(count(t)>1?count(t):'')+row(name(t)).formula;
    add(name(p),'沉淀反应',[a,b],[p,q],show(a)+' + '+show(b)+' → '+show(p)+'↓ + '+show(q),
      '水溶液，离子积超过溶度积','需分离固体，溶液中仍有残留离子。'+(name(p)==='氢氧化铝'?'过量强碱能使沉淀重新溶解。':p==='氢氧化铁'?'沉淀常为水合氧化铁，化学式为简写。':'配位和酸碱环境会影响实际沉淀。'),[gen,salts]);
  }
  for(const [acid,salt] of [['甲酸','甲酸钠'],['乙酸','乙酸钠'],['丁酸','丁酸钠']]){
    add(salt,'羧酸中和',[acid,'氢氧化钠'],[salt,'水'],R.condensed(acid)+' + NaOH → '+R.condensed(salt)+' + H2O',
      '水溶液，等物质的量中和','生成羧酸盐溶液。弱酸根发生水解，等量中和后溶液不一定呈中性。',[gen]);
  }
  // [O] balances a textbook organic transformation, never a specified gas.
  const alcoholOx=book('醇的氧化','17-7-oxidation-of-alcohols');
  const aldehydeOx=book('醛和酮的氧化','19-3-oxidation-of-aldehydes-and-ketones');
  const ox={oxygenEquivalent:1,evidence:'教材有机转化简式'};
  const equivalent='[O] 表示氧化当量，不代表氧气。简式省略实际氧化剂及其还原产物。';
  for(const [alc,alcf,carbonyl,cf,acid,af] of [
    ['乙醇','CH3CH2OH','乙醛','CH3CHO','乙酸','CH3COOH'],
    ['正丙醇','CH3CH2CH2OH','丙醛','CH3CH2CHO','丙酸','CH3CH2COOH'],
    ['正丁醇','CH3(CH2)3OH','丁醛','CH3CH2CH2CHO','丁酸','CH3CH2CH2COOH'],
    ['苯甲醇','C6H5CH2OH','苯甲醛','C6H5CHO','苯甲酸','C6H5COOH'],
    ['异丙醇','CH3CH(OH)CH3','丙酮','CH3COCH3'],
    ['仲丁醇','CH3CH(OH)CH2CH3','丁酮','CH3COCH2CH3']]){
    add(carbonyl,acid?'伯醇选择性氧化成醛':'仲醇氧化成酮',[alc],[carbonyl,'水'],
      alcf+' + [O] → '+cf+' + H2O','温和的醇氧化体系，如 Dess–Martin 氧化',
      (acid?'需控制氧化程度，醛还可继续被氧化为羧酸。':'羟基所在的碳转为平面羰基碳，碳骨架保持不变。')+equivalent,[alcoholOx],ox);
    if(acid)add('氧化'+acid,'醛进一步氧化为羧酸',[carbonyl],[acid],
      cf+' + [O] → '+af,'水相醛氧化，若生成羧酸盐还需酸化',
      '醛基的碳保留为羧基的碳。'+equivalent,[aldehydeOx],ox);
  }
  add('侧链氧化','芳环侧链氧化',['甲苯'],['苯甲酸','水'],
    'C6H5CH3 + 3[O] → C6H5COOH + H2O','高锰酸钾水溶液氧化，羧酸盐经酸化得到羧酸',
    '此例利用苄位氢，不能外推至无苄位氢的烷基苯。'+equivalent,
    [book('芳香化合物的氧化','16-8-oxidation-of-aromatic-compounds')],{...ox,oxygenEquivalent:3});
  add('硬脂酸','不饱和脂肪酸的加氢',['油酸','氢气'],['硬脂酸'],
    'CH3(CH2)7CH=CH(CH2)7COOH + H2 → CH3(CH2)16COOH','选择性金属催化氢化',
    '按单一油酸的碳碳双键完全加氢推演。混合油脂的组成不同，部分加氢还可能引起顺反异构化。',
    [book('烯烃加氢','8-6-reduction-of-alkenes-hydrogenation')]);
  const carbonate=ref('OpenStax · 碳酸盐','https://openstax.org/books/chemistry-2e/pages/18-6-occurrence-preparation-and-properties-of-carbonates');
  const lime=ref('LibreTexts · 氢氧化钙','https://chem.libretexts.org/Courses/Westminster_College/CHE_180_-_Inorganic_Chemistry/13%3A_Chapter_13_-_s-Block_Elements/13.9%3A_Group_2/Chemistry_of_Calcium_%28Z%3D20%29/Calcium_Hydroxide');
  const copper=ref('Cerritos College · 铜的反应','https://www.cerritos.edu/academics/divisions/sem/chemistry/_includes/docs/Reactions_of_Copper_Experiment_2017_ua.pdf#page=1');
  add('生石灰','石灰石的热分解',['碳酸钙'],['氧化钙','二氧化碳'],'CaCO3 → CaO + CO2↑',
    '高温煅烧','按纯碳酸钙计。二氧化碳分压会影响分解平衡，天然石灰石还含杂质。',[carbonate],example);
  add('熟石灰','氧化钙水合',['氧化钙','水'],['氢氧化钙'],'CaO + H2O → Ca(OH)2',
    '生石灰与水反应','反应强烈放热。氢氧化钙微溶于水，石灰乳与澄清石灰水有区别。',[lime],example);
  add('石灰水','石灰水的碳酸化',['氢氧化钙','二氧化碳'],['碳酸钙','水'],'Ca(OH)2 + CO2 → CaCO3↓ + H2O',
    '石灰水，二氧化碳不过量','二氧化碳过量时可生成可溶的碳酸氢盐，使沉淀逐渐溶解。',[lime,carbonate]);
  add('纯碱','碳酸氢钠热分解',['2*碳酸氢钠'],['碳酸钠','二氧化碳','水'],'2NaHCO3 → Na2CO3 + CO2↑ + H2O',
    '受热分解','每两份碳酸氢钠生成一份碳酸钠，均以物质的量计。逸出物还包括水蒸气。',
    [ref('College of Alameda · 碳酸氢钠热分解','https://alameda.edu/hubfs/Chem-1A-Exp.-7-Decomposition-of-Sodium-Carbonate.pdf#page=1')],example);
  add('氧化铜','氢氧化铜热分解',['氢氧化铜'],['氧化铜','水'],'Cu(OH)2 → CuO + H2O',
    '加热','蓝色沉淀转变为黑色固体，铜的氧化数保持 +2。',[copper],example);
  add('硫酸铜','碱性氧化物与酸的反应',['氧化铜','硫酸'],['硫酸铜','水'],'CuO + H2SO4 → CuSO4 + H2O',
    '稀硫酸水溶液','所得为硫酸铜溶液，不能据此认定已得到无水硫酸铜晶体。',[copper],example);
  for(const [acid,base,salt,n] of [
    ['氯化氢','氢氧化钠','氯化钠',1],['氯化氢','氢氧化钾','氯化钾',1],
    ['硫酸','氢氧化钠','硫酸钠',2],['硫酸','氢氧化钾','硫酸钾',2]]){
    const c=n===1?'':'2';
    add(salt,'强酸与强碱的中和',[acid,c?'2*'+base:base],[salt,c?'2*水':'水'],
      row(acid).formula+' + '+c+row(base).formula+' → '+row(salt).formula+' + '+c+'H2O',
      '稀水溶液，按完全中和的比例反应','产物存在于溶液中，获得固态盐还需结晶分离。'+(c?'碱量不足时可能得到酸式盐。':'这里的 HCl 指盐酸。'),[gen]);
  }
  function connect(...tags){
    const steps=tags.map(k=>edges.get(k));
    if(steps.some((s,i)=>!s||i&&!s.inputs.includes(steps[i-1].product)))throw Error('路线衔接错误 '+tags);
    graph.get(steps.at(-1).product).push({steps,note:'按中间体衔接的教学路线。各步独立配平，须分别考虑分离、纯化及条件相容性，不能按一锅反应理解。'});
  }
  connect('salicylate','aspirin');
  connect('乙烯/水/乙醇','乙酸/乙醇/乙酸乙酯');
  connect('乙烯/水/乙醇','甲酸/乙醇/甲酸乙酯');
  connect('乙烯/水/乙醇','丁酸/乙醇/丁酸乙酯');
  connect('乙烯/水/乙醇','乙醚');
  connect('正丁醇','乙酸/正丁醇/乙酸丁酯');
  connect('正丙醇','正丙醇//丙烯');
  connect('正丙醇//丙烯','丙烯/水/异丙醇');
  connect('正丙醇','正丙醇//丙烯','丙烯/氢气/丙烷');
  connect('苯乙烯/氢气/乙苯','乙苯/乙酰氯/对乙基苯乙酮');
  for(const [aldehyde,acid] of [['乙醛','乙酸'],['丙醛','丙酸'],['丁醛','丁酸'],['苯甲醛','苯甲酸']]){
    connect(aldehyde,'氧化'+acid);
  }
  connect('乙烯/水/乙醇','乙醛');
  connect('丙烯/水/异丙醇','丙酮');
  connect('1-丁烯/水/仲丁醇','丁酮');
  connect('丁醛','氧化丁酸','丁酸/乙醇/丁酸乙酯');
  connect('乙醛','氧化乙酸','乙酸/甲醇/乙酸甲酯');
  connect('乙醛','氧化乙酸','乙酸/正丁醇/乙酸丁酯');
  connect('氧化乙酸','乙酸/乙醇/乙酸乙酯');
  connect('生石灰','熟石灰');
  connect('纯碱','碳酸钙');
  connect('氢氧化铜','氧化铜');
  connect('氧化铜','硫酸铜');
  return {targets:[...graph.keys()],plan:id=>graph.get(id)||[]};
})();
