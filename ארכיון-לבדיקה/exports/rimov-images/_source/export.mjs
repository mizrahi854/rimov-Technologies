import {createRequire} from 'node:module'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import path from 'node:path'
const require=createRequire(import.meta.url)
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/Users/yanaimizrahi/.npm/_npx/9833c18b2d85bc59/node_modules/playwright')
const root=path.resolve('exports/rimov-images')
const style=await readFile(path.join(root,'_source/export.css'),'utf8')
const editorial=await readFile(path.join(root,'_source/editorial.js'),'utf8')
const browser=await chromium.launch({headless:process.env.HEADED!=='1',executablePath:process.env.CHROMIUM_PATH||'/Users/yanaimizrahi/Library/Caches/ms-playwright/chromium-1194/chrome-mac/Chromium.app/Contents/MacOS/Chromium'})
const jobs=[
 {name:'01-coral-dashboard',screen:'overview',width:1440,height:900},
 {name:'02-stone-teal-crm',screen:'crm',width:1440,height:880},
 {name:'03-smoked-client-directory',screen:'clients',width:1440,height:900},
 {name:'04-navy-project-management',screen:'projects',width:1440,height:900},
 {name:'05-sage-financial-overview',screen:'finance',width:1440,height:900},
 {name:'06-light-glass-menu',screen:'crm',menu:true,width:800,height:1120},
 {name:'07-smoked-glass-menu',screen:'clients',menu:true,width:800,height:1120},
 {name:'08-dark-glass-login',screen:'login',width:1440,height:900},
 {name:'09-weekly-appointments',screen:'appointments',width:1440,height:1030},
 {name:'10-client-profile',screen:'client',width:1440,height:900},
 {name:'11-client-quotation',screen:'client',quote:true,width:1440,height:900},
 {name:'12-billing-payments',screen:'billing',width:1440,height:980},
 {name:'13-content-management',screen:'content',width:1440,height:900},
 {name:'14-activity-summary-week',screen:'summary',width:1440,height:900},
 {name:'15-activity-summary-month',screen:'summary',month:true,width:1440,height:900},
 {name:'16-booking-confirmation',screen:'appointments',booking:true,width:1440,height:1030},
 {name:'17-stone-glass-finance',screen:'finance',glass:true,width:1440,height:940},
]
const selected=process.env.ONLY?jobs.filter(j=>process.env.ONLY.split(',').includes(j.name)):jobs
const report=[]
for(const mobile of (process.env.DESKTOP_ONLY? [false]:[false,true])){
 await mkdir(path.join(root,mobile?'mobile':'desktop'),{recursive:true})
 for(const job of selected){
  const context=await browser.newContext({viewport:{width:mobile?430:job.width,height:mobile?932:job.height},deviceScaleFactor:2,locale:'he-IL',reducedMotion:'reduce',isMobile:mobile,hasTouch:mobile})
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto(`http://127.0.0.1:5173/systems/demo/${job.screen}`)
  await page.locator(job.screen==='login'?'.sd-login-card':'.sd-heading').waitFor()
  await page.addStyleTag({content:style})
  if(job.quote){await page.getByRole('button',{name:'העברה לשלב בשיחה',exact:true}).click();await page.getByRole('button',{name:'יצירת הצעת מחיר',exact:true}).first().click()}
  if(job.month)await page.getByLabel('טווח תאריכים').selectOption('month')
  if(job.booking){await page.locator('.sd-day>button:not(:disabled)').first().click();await page.getByRole('button',{name:'אישור התור',exact:true}).click()}
  if(job.menu){await page.getByRole('button',{name:'פתיחת תפריט',exact:true}).click();await page.locator('.sd').evaluate(el=>el.classList.add('sd-menu-export'))}
  if(job.glass)await page.locator('.sd').evaluate(el=>el.classList.add('sd-glass-finance'))
  // Export-only editorial corrections. No source, routing or stored data is changed.
  await page.evaluate(({screen,booking,month})=>{
   document.querySelectorAll('.sd-toast').forEach(n=>n.remove())
   document.querySelectorAll('.sd-num').forEach(el=>{if(/^\d{5,}$/.test(el.textContent))el.textContent=Number(el.textContent).toLocaleString('en-US')})
   if(screen==='crm')document.querySelectorAll('.sd-crm-chart .sd-bar-col>small').forEach((el,i)=>el.textContent=['ו׳','ש׳','א׳','ב׳','ג׳','ד׳','ה׳'][i])
   if(screen==='summary'&&!month){const p=document.querySelector('.sd-summary-note>p');if(p)p.textContent='יום רביעי היה היום הפעיל ביותר: 23 פניות חדשות.'}
   if(booking){const n=document.querySelector('.sd-booking-selection .sd-num');if(n)n.textContent='15.11.2026 · 09:00'}
   if(screen==='overview'){
    const label=document.querySelector('.sd-mini-metrics>div:last-child small');if(label)label.textContent='27 מתוך 55 הזדמנויות'
    const pipe=document.querySelector('.sd-pipeline .sd-bars');
    if(pipe){pipe.innerHTML=[['ליד חדש',78000],['בשיחה',42000],['הצעת מחיר',53000],['משא ומתן',42000]].map(([l,v])=>`<div class="sd-bar-col"><span class="sd-bar-number"><bdi dir="ltr" class="sd-num">${(v/1000)}K</bdi></span><i style="height:${v/95000*100}%"></i><small>${l}</small></div>`).join('');pipe.setAttribute('aria-label','צינור מכירות: 78,000 לידים חדשים; 42,000 בשיחה; 53,000 הצעות; 42,000 במשא ומתן')}
   }
  },{screen:job.screen,booking:job.booking,month:job.month})
  await page.addScriptTag({content:editorial})
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
  const audit=await page.evaluate(()=>{
   const clipping=[...document.querySelectorAll('.sd-card h2,.sd-card h3,.sd-button,.sd-chip,.sd-field input,.sd-heading h1')].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2).map(e=>({text:e.textContent,class:e.className,width:e.clientWidth,scroll:e.scrollWidth}))
   return {width:innerWidth,documentWidth:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,cardOverflow:[...document.querySelectorAll('.sd-card')].filter(e=>e.scrollHeight>e.clientHeight+4||e.scrollWidth>e.clientWidth+4).map(e=>({title:e.querySelector('h2')?.textContent,height:e.clientHeight,scrollHeight:e.scrollHeight})),fonts:document.fonts.status,heebo:document.fonts.check('14px Heebo'),clipping}
  })
  const file=path.join(root,mobile?'mobile':'desktop',`${job.name}.png`)
  await page.screenshot({path:file,fullPage:true,animations:'disabled'})
  report.push({name:job.name,variant:mobile?'mobile':'desktop',file:path.relative(root,file),errors,...audit})
  console.log(`${mobile?'mobile':'desktop'} ${job.name}: ${audit.width}×${audit.height}, clipping=${audit.clipping.length}, errors=${errors.length}`)
  await context.close()
 }
}
await writeFile(path.join(root,'_qa',process.env.ONLY?'partial-audit.json':'audit.json'),JSON.stringify(report,null,2));await browser.close()
