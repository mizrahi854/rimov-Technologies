(() => {
 const root=document.querySelector('.sd');const screen=root.dataset.screen;
 // A smooth curve through the same plotted data, without changing values.
 document.querySelectorAll('.sd-line polyline').forEach(line=>{
  const pts=line.getAttribute('points').split(' ').map(p=>p.split(',').map(Number));let d=`M${pts[0].join(',')}`;
  for(let i=0;i<pts.length-1;i++){const a=pts[Math.max(0,i-1)],b=pts[i],c=pts[i+1],e=pts[Math.min(pts.length-1,i+2)];d+=` C${b[0]+(c[0]-a[0])/6},${b[1]+(c[1]-a[1])/6} ${c[0]-(e[0]-b[0])/6},${c[1]-(e[1]-b[1])/6} ${c.join(',')}`}
  const p=document.createElementNS('http://www.w3.org/2000/svg','path');for(const a of line.attributes)if(a.name!=='points')p.setAttribute(a.name,a.value);p.setAttribute('d',d);line.replaceWith(p);
 });
 document.querySelectorAll('.sd-num').forEach(el=>{if(/^\d{4,}$/.test(el.textContent))el.textContent=Number(el.textContent).toLocaleString('en-US')});
 const response=document.querySelector('.sd-crm-metrics .sd-metric:last-child>strong');if(response)response.innerHTML='<bdi dir="ltr" class="sd-num">35</bdi><span>דק׳</span>';
 if(screen==='overview')document.querySelectorAll('.sd-pipeline .sd-bar-col>i').forEach((el,i)=>el.style.height=`${[78,42,53,42][i]/78*64}px`);
 if(screen==='finance'){
  const grid=document.querySelector('.sd-finance-grid');
  const s=document.createElement('section');s.className='sd-card sd-security';s.innerHTML='<svg viewBox="0 0 70 70" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 35c0-28 40-28 40 0v9M20 40v-6c0-20 30-20 30 0v13M25 44V34c0-13 20-13 20 0v14M30 48V35c0-7 10-7 10 0v17M35 35v22M10 31C12 1 58 1 60 31M17 48l3 5M26 50l4 10M45 55l-2 6M51 52l-1 5"/></svg><h2>הגישה לחשבון מוגנת</h2><p>רק לצוות שהגדרתם יש גישה לנתונים.</p><span class="sd-button">ניהול הרשאות</span>';grid.append(s);
  const labels=document.querySelector('.sd-balance .sd-chart-labels');if(labels)labels.innerHTML=['01.11','03.11','05.11','08.11','11.11','14.11','17.11','19.11'].map(x=>`<small><bdi dir="ltr">${x}</bdi></small>`).join('');
  if(root.classList.contains('sd-glass-finance')){
   grid.append(document.querySelector('.sd-metrics-four'));
   const profile=document.querySelector('.sd-finance-profile');profile.innerHTML='<div class="sd-card-head"><h2>הכנסות החודש</h2><span class="sd-legend">תשלומים</span></div><strong class="sd-medium-number"><bdi dir="ltr" class="sd-num">36,000 ₪</bdi></strong><div class="sd-bars">'+[12,18,6].map((n,i)=>`<div class="sd-bar-col"><span class="sd-bar-number">${n},000</span><i style="height:${n/18*70}%"></i><small>${['15.11','16.11','17.11'][i]}</small></div>`).join('')+'</div>';
   document.querySelector('.sd-heading h1').textContent='העסק שלכם, במבט אחד';
  }
 }
 if(root.classList.contains('sd-menu-export')){
  const menu=document.querySelector('.sd-glass-menu'),items=menu.querySelector('.sd-menu-items'),profile=menu.querySelector('.sd-person'),smoke=root.classList.contains('sd-smoke');
  const buttons=[...items.children];const copies=buttons.map(n=>n.cloneNode(true));
  copies.forEach(b=>{b.classList.remove('selected');const text=[...b.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('');[...b.childNodes].filter(n=>n.nodeType===3).forEach(n=>n.remove());const span=document.createElement('span');span.textContent=text;b.append(span)});
  items.replaceChildren();
  if(!smoke){
   const search=document.createElement('div');search.className='export-menu-search';search.innerHTML='<span>חיפוש לקוח, משימה או פגישה</span><small>⌘ K</small>';menu.querySelector('.sd-menu-brand').after(search);
   copies[0].classList.add('selected');items.append(copies[0],copies[2]);
   const nested=document.createElement('div');nested.className='export-menu-children';nested.innerHTML='<div><span>דנה לוי</span><small>ליד חדש</small></div><div><span>נועה ברק</span><small>הצעת מחיר</small></div><div class="current"><span>מיכל רז</span><small>משא ומתן</small></div>';items.append(nested,copies[5],copies[4],copies[8]);
   profile.classList.add('export-menu-profile');menu.append(profile);menu.querySelector('.sd-menu-logout').remove();
  }else{
   items.append(copies[5]);const nested=document.createElement('div');nested.className='export-menu-children';nested.innerHTML='<div class="current"><span>התורים הקרובים</span><small>12 תורים</small></div><div><span>יומן שבועי</span></div><div><span>היסטוריית פגישות</span></div>';items.append(nested,copies[2],copies[3],copies[4],copies[9]);
   const feature=document.createElement('div');feature.className='export-menu-feature';feature.innerHTML='<div><small>התמונה המלאה של העסק</small><strong>השבוע שלכם.</strong><small>117 פניות · 42 פגישות</small></div><i aria-hidden="true"></i>';items.after(feature);
  }
 }

 if(screen==='crm'){
  const label=document.querySelector('.sd-crm-value .sd-data-row:last-child>span');if(label)label.textContent='הצעות ומשא ומתן';
  const stage=document.querySelector('.sd-crm-table tbody tr:last-child .sd-chip');if(stage)stage.textContent='משא ומתן';
 }
 if(screen==='clients'){
  const stage=document.querySelectorAll('.sd-client-card')[4]?.querySelector('.sd-chip');if(stage)stage.textContent='משא ומתן';
 }
 if(screen==='billing')document.querySelectorAll('.sd-billing-grid .sd-bars .sd-bar-col>small').forEach((el,i)=>el.textContent=['15.11','16.11','17.11','עדכוני הדמו'][i]);
 if(screen==='summary'&&document.querySelector('select')?.value==='month'){
  const values=[40,52,61,47,43,59,15],closed=[2,3,4,3,4,6,2];
  const metrics=document.querySelectorAll('.sd-metrics-four .sd-metric strong .sd-num');metrics[0].textContent='317';metrics[2].textContent='24';metrics[3].textContent='7.6%';
  document.querySelectorAll('.sd-summary-grid .sd-bar-col').forEach((el,i)=>{el.querySelector('.sd-num').textContent=values[i];el.querySelector('i').style.height=`${values[i]/(61*1.15)*100}%`});
  const line=document.querySelector('.sd-summary-grid .sd-line svg');const points=closed.map((n,i)=>`${10+i*580/6},${145-(n-1.6)/(6.9-1.6)*125}`);
  line.querySelector('path[stroke-width="3"]')?.remove();
  const poly=document.createElementNS('http://www.w3.org/2000/svg','polyline');poly.setAttribute('points',points.join(' '));poly.setAttribute('fill','none');poly.setAttribute('stroke','currentColor');poly.setAttribute('stroke-width','3');poly.setAttribute('stroke-linejoin','round');line.append(poly);line.querySelector('polygon').setAttribute('points',`10,165 ${points.join(' ')} 590,165`);
  const notes=document.querySelectorAll('.sd-summary-grid .sd-footnote');notes[0].textContent='סך העמודות: 317 פניות';notes[1].textContent='סך העסקאות: 24';
  document.querySelector('.sd-summary-note>p').textContent='ב־7–9 בנובמבר התקבלו 61 פניות — התקופה הפעילה ביותר בחודש.';
 }
 if(root.classList.contains('sd-login')){
  const g=document.querySelector('.sd-login-geometry');let polys='';for(let y=-1;y<4;y++)for(let x=-1;x<6;x++){const xx=x*315+(y%2)*100,yy=y*280;const points=`${xx+12},${yy+5} ${xx+272},${yy-20} ${xx+307},${yy+180} ${xx+165},${yy+261} ${xx+18},${yy+180}`;polys+=`<polygon points="${points}" fill="url(#slab)" stroke="#606064" stroke-width="1.5"/>`}
  g.innerHTML=`<svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="slab" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#45454a"/><stop offset=".45" stop-color="#222226"/><stop offset="1" stop-color="#0f0f11"/></linearGradient></defs><rect width="1440" height="900" fill="#060607"/>${polys}</svg>`;
 }
})();
