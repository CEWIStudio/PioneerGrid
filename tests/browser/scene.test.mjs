import {PNG} from 'pngjs'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const errors=[]
 const page=await browser.newPage({viewport:{width:1440,height:810}})
 page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,600))})
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(/Shader Error|INVALID_FRAMEBUFFER|WebGL: INVALID/.test(m.text()))errors.push(m.text())})
 page.setDefaultTimeout(15500)
 await page.clock.setFixedTime(new Date(2026,1,1,Number(process.env.HOUR||12)))
 await page.goto(process.env.URL||'http://127.0.0.1:5181')
 await page.locator('.login-language select').selectOption('nl')
 await page.locator('.cinematic').waitFor()
 assert.equal(await page.locator('.scene-mode').count(),0)
 const caption=await page.locator('.station').innerText()
 assert.match(caption,/01.*WATERWINNING/)
 assert.match(caption,/Water Extractor/)
 assert.match(caption,/120 m³\/min.*20 MW.*Tier 3/)
 assert.ok(!caption.includes('Samen'))
 const canvas=page.locator('.lagoon canvas.live')
 await canvas.waitFor()
 await page.waitForTimeout(1100)
 await page.screenshot({path:'test-profile/view.png'})
 // Isolate machinery and the river from passing dust and canopy shadows.
 const isolate=await page.addStyleTag({content:'.cinematic>canvas,.shade{visibility:hidden!important}.plate{transition:none!important}'})
 await page.waitForTimeout(300)
 const crop=(x,y,width,height)=>page.screenshot({clip:{x,y,width,height}})
 const sample=async()=>({
  falls:await crop(862,294,27,64),fixed:await crop(205,145,116,55),wheel:await crop(288,272,66,74),
  ram:await crop(487,124,62,52),pool:await crop(653,570,190,92)
 })
 const before=await sample()
 await page.mouse.move(1370,675)
 await page.waitForTimeout(390)
 const after=await sample()
 await isolate.evaluate(el=>el.remove())
 // Compare decoded pixels, allowing sub-byte average GPU rounding differences.
 function delta(first,last){
  const a=PNG.sync.read(first).data,b=PNG.sync.read(last).data
  let sum=0
  for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i])
  return sum/a.length
 }
 for(const region of ['fixed','ram','wheel','falls','pool']){
  const difference=delta(before[region],after[region])
  console.log(region,difference)
  assert.ok(['pool','falls'].includes(region)?difference>.25:difference<.25,region)
 }
 console.log(await canvas.evaluate(async el=>{
  const gl=el.getContext('webgl2')
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const start=performance.now()
  let frames=0
  while(performance.now()-start<1800){
   await new Promise(resolve=>requestAnimationFrame(resolve));frames++
  }
  return [ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'gpu',el.width,el.height,el.dataset.fps,'RAF/s',Math.round(frames*1000/(performance.now()-start))]
 }))
 assert.equal(await page.locator('.panel').isVisible(),true)
 assert.deepEqual(errors,[])
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.waitForTimeout(1200)
 const reduced=await page.screenshot()
 await page.waitForTimeout(1100)
 assert.ok(delta(reduced,await page.screenshot())<.25,'Reduced motion should freeze animation')
 const fallback=await browser.newPage()
 await fallback.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=()=>null})
 await fallback.goto(process.env.URL||'http://127.0.0.1:5181')
 await fallback.locator('.login-language select').selectOption('nl')
 for(const [id,title,stats] of [
  ['miner','Miner Mk.1',/60 st\/min.*5 MW.*Tier 0/],
  ['smelter','Smelter',/30 st\/min.*4 MW.*Tier 0/],
  ['oil','Oil Extractor',/120 m³\/min.*40 MW.*Tier 5/],
  ['lagoon','Water Extractor',/120 m³\/min.*20 MW.*Tier 3/]
 ]){
  await page.reload()
  await page.getByText('Nieuw profiel maken').waitFor()
  const label=await page.locator('.station').innerText()
  assert.ok(label.includes(title),label)
  assert.match(label,stats)
  assert.ok(await page.locator('.plate').evaluate(async (el,id)=>{
   const img=new Image()
   img.src='/'+id+'.png'
   await img.decode()
   return getComputedStyle(el).backgroundImage.includes(img.src)
  },id))
  await page.screenshot({path:'test-profile/'+id+'.png'})
 }
 assert.deepEqual(errors,[])
 console.log('Four local scenes and captions OK')
 await fallback.getByText('Nieuw profiel maken').click({timeout:5000})
 assert.equal(await fallback.locator('canvas.live').count(),0)
 console.log('Animation, reduced motion and login without WebGL OK')
}finally{await browser.close()}
