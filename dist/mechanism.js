'use strict';
globalThis.Mechanism=(()=>{
  // Each macro draws the same six ring positions. C1 is the carbon being substituted.
  const text=(x,y,t,cls='')=>`<text x="${x}" y="${y}" class="${cls}">${esc(t)}</text>`;
  const line=(d,cls='')=>`<path d="${d}" class="${cls}" />`;
  const small=s=>s.replace(/\d/g,d=>'₀₁₂₃₄₅₆₇₈₉'[d]);
  function ring(a,ortho,sigma){
    const labels={'苯':'','甲苯':'CH₃','乙苯':'C₂H₅','苯甲醚':'OCH₃','氯苯':'Cl'};
    const rev={'甲苯':'H₃C','苯甲醚':'H₃CO','乙苯':'H₅C₂','氯苯':'Cl'};
    let html=line('M 194 83 L 173 47 H 131 L 110 83 L 131 119 H 173 Z');
    html+=line('M 134 54 H 169 M 118 83 L 135 112');
    if(!sigma)html+=line('M 169 112 L 186 83');
    if(a!=='苯')html+=ortho?line('M 173 47 L 187 23')+text(191,19,labels[a],'left'):
                                     line('M 110 83 H 80')+text(76,89,rev[a],'right');
    return html;
  }
  function diagram(a,r,ortho,stage){
    const sigma=stage===2;
    let art=ring(a,ortho,sigma);
    const carbonyl=(x,y,free=false)=>{
      return text(x,y+6,'C')+line(`M ${x-3.5} ${y-10} v -23 M ${x+3.5} ${y-10} v -23`)+
        text(x,y-38,'O','red')+line(`M ${x+9} ${y} h 23`)+text(x+36,y+6,r,'left')+
        (free?text(x+4,y+24,'+','blue charge'):'');
    };
    if(stage===1){
      art+=carbonyl(284,86,true);
      art+=line('M 184 102 C 216 163,277 154,285 117','electron');
    }else if(stage===2){
      art+=line('M 194 83 L 234 68','made')+carbonyl(244,65);
      art+=line('M 194 83 L 211 116')+text(218,134,'H','blue')+
        text(167,142,'+','blue charge')+
        line('M 205 106 Q 198 127 183 109','electron')+
        text(316,139,':B','right')+line('M 296 132 Q 259 107 230 126','electron');
    }else{
      art+=line('M 194 83 H 233','made')+carbonyl(243,83);
      if(stage===3)art+=line('M 258 39 H 288','coord')+text(300,45,'AlCl₃','left');
    }
    const label=['','芳环的 π 电子进攻酰基碳','σ 络合物失去质子，电子回到环上','芳香酮的羰基氧与三氯化铝配位','释放芳香酮'][stage];
    return `<svg class="rx-art" viewBox="0 0 400 166" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}"><defs>
      <marker id="rx-tip" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 7 3 0 6Z" fill="var(--blue)" stroke="none"/></marker>
    </defs>${art}</svg>`;
  }
  const posNote={
    '苯':'苯环上的六个氢等价，单酰化只有一种位置产物。',
    '甲苯':'甲基活化芳环并引导邻、对位取代。对位空间较宽，通常更有利。',
    '乙苯':'乙基是邻、对位定位基，乙基附近的空间阻碍使对位往往更有利。',
    '氯苯':'氯使芳环失活，但仍引导邻、对位取代。反应较困难，图中仅表示可能的取代方向。',
    '苯甲醚':'甲氧基通常引导邻、对位取代。其氧原子也能与 AlCl₃ 配位，可能影响活性并伴随醚键断裂。'
  };
  function friedel(hit,ortho){
    const [a,b,p,q,other]=hit.entry;
    const product=ortho?other:p, r=small(Reactions.acyl[b]);
    const leftR={'乙酰氯':'CH₃','乙酸酐':'CH₃','丙酰氯':'C₂H₅','丁酰氯':'C₃H₇','苯甲酰氯':'C₆H₅'}[b];
    const anhydride=b==='乙酸酐';
    const where=other?(ortho?'邻位':'对位'):'任一等价位置';
    const ion=small(leftR)+'–C⁺=O  ↔  '+small(leftR)+'–C≡O⁺';
    const intro=anhydride?'乙酸酐的氧与 AlCl₃ 配位，使酰基更具亲电性。这里用乙酰正离子的两种共振式示意亲电部分，不表示存在大量游离离子。':
        b+'与路易斯酸 AlCl₃ 相互作用，酰基碳与氯之间的键异裂。可用酰基正离子和 AlCl₄⁻ 表示这一活化过程。';
    const leave=anhydride?'含乙酸根的碱性物种':'AlCl₄⁻ 等碱性物种';
    return [
      {title:'活化酰化剂',figure:ion,caption:'酰基正离子的两个共振式',text:intro+' 正电荷离域，通常不会发生烷基碳正离子式的骨架重排。'},
      {title:'形成碳碳键',art:diagram(a,r,ortho,1),caption:'弯箭头表示一对 π 电子的移动',text:a+'芳环上'+where+'的 π 电子进攻缺电子的酰基碳，形成新的碳碳 σ 键。被取代位置仍连着氢，芳香性暂时消失，形成 σ 络合物。'},
      {title:'恢复芳香性',art:diagram(a,r,ortho,2),caption:'σ 络合物的一种共振式，B 表示夺取质子的碱',text:leave+'移走新成键碳上的质子，原来碳氢键上的电子形成新的 π 键，芳香性恢复。'+(anhydride?'乙酸酐的另一半在总反应中对应乙酸。':'净反应的副产物为氯化氢。')},
      {title:'释放芳香酮',art:diagram(a,r,ortho,3),caption:'羰基氧向铝配位，蓝线为新形成的碳碳键',text:'产物羰基氧可与 AlCl₃ 形成配合物。反应后的水解处理解除配位，释放'+product+'。酰基降低芳环活性，通常以单酰化为主。'}
    ];
  }
  // Schematic notation highlights the local bond change, while the full scheme
  // above the steps provides the selected reactants and products.
  const changes={
    'esterification':['R–C(=O)–OH + H⁺ ⇌ R–C(=OH⁺)–OH','R–C(OH)₂–O⁺H–R′','R–C(=O)–OR′ + H₂O'],
    'acid-hydrolysis':['R–C(=O)–OR′ + H⁺ ⇌ R–C(=OH⁺)–OR′','R–C(OH)₂–O⁺H–R′','R–C(=O)–OH + R′OH'],
    'saponification':['R–C(O⁻)(OH)–OR′','R–COOH + R′O⁻','R–COO⁻ + R′OH'],
    'hydrogenation':['H₂ + 2 * → 2 H*','C=C  +  2 H*  →  H–C–C–H  +  2 *','加氢产物脱附 · 表面位点释放'],
    'hydration':['C=C  +  H⁺','C–OH₂⁺','C–OH  +  H⁺'],
    'dehydration':['C–OH  +  H⁺  ⇌  C–OH₂⁺','H–C–C–OH₂⁺  →  C=C','烯烃  +  H₂O'],
    'acetylation':['CH₃–C(O⁻)(OCOCH₃)–O⁺H–R','CH₃–C(=O)–O⁺H–R + CH₃COO⁻','CH₃–COOR + CH₃COOH']
  };
  function steps(hit,ortho=false){
    const {lesson,entry}=hit;
    if(lesson.id==='friedel')return friedel(hit,ortho);
    const notes={'hydrogenation':'* 表示金属表面的吸附位点','esterification':'R 来自羧酸，R′ 来自醇','acid-hydrolysis':'R 为酰基一侧的基团，R′ 为醇的烃基','saponification':'R 为酰基一侧的基团，R′ 为醇的烃基','acetylation':'R 表示醇的烃基'};
    return lesson.steps.map((s,i)=>({
      ...s, text:s.text.replace(/\{([abpq])\}/g,(_,k)=>entry['abpq'.indexOf(k)]),
      figure:changes[lesson.id][i],
      caption:'局部结构示意'+(notes[lesson.id]?' · '+notes[lesson.id]:'，省略部分基团和质子转移')
    }));
  }
  return {steps,posNote};
})();
