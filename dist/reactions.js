'use strict';
globalThis.Reactions=(()=>{
  const byName=new Map(COMPOUNDS.map(row=>[row.zh,row]));
  const cases=LESSONS.flatMap(lesson=>lesson.cases.map(entry=>({lesson,entry})));
  const normalize=s=>s.normalize('NFKC').trim().replace(/\s+/g,'').replace(/[‐‑‒–—−]/g,'-').replace(/([傅付])-?克/g,'傅克').replace(/friedel-?crafts/ig,'friedelcrafts');
  const index=new Map(), types=new Map();
  function add(map,key,val){
    const norm=normalize(key).toLowerCase();
    if(!norm)return;
    if(!map.has(norm))map.set(norm,new Set());
    map.get(norm).add(val);
  }
  for(const row of COMPOUNDS)for(const term of [row.zh,row.en,row.formula,row.cas,...row.aliases])add(index,term,row.zh);
  const extra={
    friedel:['傅克','酰基化','傅克氏酰基化','傅克氏酰化','friedel-crafts','酰化','傅克反应','傅克酰基取代','傅克酰基化反应','friedelcraftsacylationreaction'],
    esterification:['酯化','fischeresterification','esterification','羧酸酯化'],
    'acid-hydrolysis':['酸性水解','酸水解','酸催化水解','水解','酯的水解','水解反应'],
    saponification:['碱性水解','碱水解','皂化','水解','酯的水解','水解反应','saponification'],
    dehydration:['脱水','分子内脱水','消去','dehydration'],
    hydrogenation:['加氢','催化加氢','加成','hydrogenation'],
    hydration:['水合','酸催化水合','加水','水化','加成','加成反应','hydration'],
    acetylation:['酸酐的醇解','醇解','乙酸酐醇解']
  };
  for(const l of LESSONS)for(const word of [l.title,...l.aliases,...extra[l.id]])add(types,word,l.id);
  // Longest match, so 酯化 does not consume 酯的碱性水解, and 苯 never stands for 硝基苯.
  const keywords=[...types.keys()].sort((a,b)=>b.length-a.length);
  const invalid={
    '硝基苯':'硝基强烈吸电子，使芳环显著失活。常规傅克酰基化通常不发生，不能直接套用间位定位规则写出产物。',
    '苯胺':'氨基会与 AlCl₃ 强烈配位，芳环活性下降。酰氯还可能在氮上发生酰化，不能按常规芳环酰基化处理。',
    '苯酚':'酚羟基会与 AlCl₃ 配位，也可能先发生氧酰化。仅凭这些信息不能确定芳环上的酰化产物。',
    '苯乙酮':'已有的酰基使芳环失活，通常不会继续发生常规傅克酰基化。',
    '苯甲酸':'羧基强烈降低芳环的电子密度，常规傅克酰基化通常不发生。',
    '苯甲醛':'醛基使芳环失活，常规傅克酰基化通常不发生。',
    '苯腈':'氰基使芳环失活，常规傅克酰基化通常不发生。'
  };
  const error=message=>({status:'error',matches:[],message});
  const allA=new Set(LESSONS[0].cases.map(c=>c[0])), allB=new Set(LESSONS[0].cases.map(c=>c[1]));
  function parse(raw){
    let s=normalize(String(raw||'')).toLowerCase();
    if(!s)return error('请写出底物和反应名称，或在下方选择组合。');
    if(s.length>200)return error('请把反应描述缩短到 200 字以内。');
    if(/傅克(烷基化|烷化)|friedelcraftsalkylation/.test(s))return error('当前支持傅克酰基化。傅克烷基化引入的是烷基，不能按酰基化机理推断。');
    const key=keywords.find(k=>s.includes(k)&&(!['醇脱水','酯水解','酯的水解','酯的碱性水解','酯的酸性水解'].includes(k)||s.startsWith(k)||s.includes('发生'+k)));
    let ids=types.get(key);
    if(key)s=s.replace(key,'|');
    if(ids?.has('friedel'))s=s.replace(/(?:在|使用)?(?:无水)?(?:alcl3|氯化铝|三氯化铝)(?:作为|作)?(?:催化剂|催化|作用|条件)?(?:下)?/g,'|');
    s=s.replace(/(?:请|帮我|给我|试着|写出|列出|给出|告诉我|生成一下|预测|推导|进行|试剂为|以此为|作为酰化剂|作为底物|作酰化剂|作底物|酰化剂为|以|加入|使用|采用|发生了?|反应物为|反应条件|反应机理|反应过程|反应方程式|化学方程式|方程式|对应的产物|主要产物|产物|机理过程|机理|是什么|什么|怎么写|如何|是否|反应|得到|的|用|让|和|与|跟|以及|及|生成|、|[。+，,！？?!;；:：|]|and|with)/gi,'|');
    let tokens=s.split('|').filter(Boolean);
    if(!ids&&tokens.length===0)return error('请填写具体反应物，例如“苯 + 乙酰氯”。');
    const tokenSets=tokens.map(t=>index.get(t));
    const bad=tokenSets.findIndex(t=>!t);
    if(bad!==-1){
      const what=tokens[bad];
      if(ids?.has('friedel')&&invalid[what])return error(invalid[what]);
      return error('暂时无法识别“'+what.slice(0,42)+'”。请用“底物 + 试剂”或“底物发生某反应”的格式，或从下方选择。');
    }
    if(tokenSets.length>2)return error('一次只支持一组反应，请仅输入底物、试剂和反应类型。');
    const names=tokenSets.flatMap(t=>[...t]);
    if(ids?.has('friedel')){
      const inactive=names.find(n=>invalid[n]);
      if(inactive)return error(invalid[inactive]);
    }
    const matches=cases.filter(({lesson,entry:[a,b]})=>{
      if(ids&&!ids.has(lesson.id))return false;
      const [x,y]=tokenSets;
      if(!x)return true;
      if(!y)return x.has(a)||x.has(b);
      return (x.has(a)&&y.has(b))||(x.has(b)&&y.has(a));
    });
    if(!matches.length){
      if(ids?.has('friedel')){
        if(names.some(n=>allA.has(n))&&names.some(n=>allB.has(n)))return error('这组底物与酰化剂尚未收录。请选择已支持的搭配，未收录不代表不能反应。');
        if(names.some(n=>allA.has(n)))return error('未匹配到支持的酰化剂。可选择酰氯或乙酸酐，常规傅克酰基化不能直接把任意试剂作为酰基来源。');
        return error('常规傅克酰基化需要有合适反应活性的芳环。本页暂不支持这一组合，请选择已收录的芳香底物。');
      }
      return error('没有匹配到已收录的反应。请检查反应类型和反应物，未收录不代表不能反应。');
    }
    const ambiguous=tokenSets.some(t=>t.size>1);
    const warning=ambiguous?'输入可指多种物质，请核对已匹配的具体名称。':'';
    if(matches.length===1&&matches[0].lesson.id==='friedel'&&!names.some(n=>allB.has(n))){
      return {status:'choose',matches,message:'请确认酰化剂。当前仅收录下列搭配。'};
    }
    if(matches.length===1)return {status:'ready',matches,message:warning};
    const same=matches.every(h=>h.lesson===matches[0].lesson), one=matches.every(h=>h.entry[0]===matches[0].entry[0]);
    const message=same&&one?'请选择'+matches[0].lesson.roleB+'，不同试剂可能生成不同产物。':same?'请选择具体反应物。':'有多种可能的反应，请选择反应类型和试剂。';
    return {status:'choose',matches,message:warning+message};
  }
  function isQuery(s){
    const text=normalize(s).toLowerCase();
    if(index.has(text))return false;
    return /反应|方程式|机理/.test(text)||keywords.some(k=>text.includes(k))||(/[+和与]/.test(text)&&parse(text).matches.length>0);
  }
  const short={
    '苯':'C6H6','甲苯':'C6H5CH3','乙苯':'C6H5CH2CH3','氯苯':'C6H5Cl','苯甲醚':'C6H5OCH3',
    '乙酰氯':'CH3COCl','丙酰氯':'CH3CH2COCl','苯甲酰氯':'C6H5COCl','丁酰氯':'CH3CH2CH2COCl',
    '乙酸酐':'(CH3CO)2O','乙酸':'CH3COOH','甲酸':'HCOOH','丁酸':'CH3CH2CH2COOH',
    '甲醇':'CH3OH','乙醇':'CH3CH2OH','正丙醇':'CH3CH2CH2OH','正丁醇':'CH3(CH2)3OH',
    '甲酸甲酯':'HCOOCH3','甲酸乙酯':'HCOOC2H5','乙酸甲酯':'CH3COOCH3','乙酸乙酯':'CH3COOC2H5',
    '乙酸丁酯':'CH3COO(CH2)3CH3','丁酸乙酯':'CH3CH2CH2COOC2H5','乙酸钠':'CH3COONa','甲酸钠':'HCOONa','丁酸钠':'CH3CH2CH2COONa',
    '乙烯':'CH2=CH2','丙烯':'CH3CH=CH2','1-丁烯':'CH2=CHCH2CH3','异丁烯':'(CH3)2C=CH2',
    '顺-2-丁烯':'cis-CH3CH=CHCH3','反-2-丁烯':'trans-CH3CH=CHCH3','苯乙烯':'C6H5CH=CH2',
    '异丙醇':'CH3CH(OH)CH3','仲丁醇':'CH3CH(OH)CH2CH3','叔丁醇':'(CH3)3COH','正丁烷':'CH3CH2CH2CH3','异丁烷':'(CH3)3CH'
  };
  const acyl={'乙酰氯':'CH3','乙酸酐':'CH3','丙酰氯':'CH2CH3','丁酰氯':'CH2CH2CH3','苯甲酰氯':'C6H5'};
  const aryl={'苯':'C6H5','甲苯':'CH3C6H4','乙苯':'C2H5C6H4','氯苯':'ClC6H4','苯甲醚':'CH3OC6H4'};
  const condensed=n=>short[n]||byName.get(n).formula;
  function equation(hit,ortho=false){
    const {lesson,entry:[a,b,p,q,other]}=hit;
    const product=lesson.id==='friedel'?((other?(ortho?'o-':'p-'):'')+aryl[a]+'CO'+acyl[b]):condensed(p);
    return [a,b].filter(Boolean).map(condensed).join(' + ')+(lesson.reversible?' ⇌ ':' → ')+product+(q?' + '+condensed(q):'');
  }
  return {parse,isQuery,byName,cases,equation,condensed,acyl,aryl};
})();
