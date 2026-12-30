import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import {spawn} from 'node:child_process';
const port=18633, server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
try{
 const url='http://127.0.0.1:'+port;for(let i=0;i<50;i++){try{await fetch(url);break;}catch{await new Promise(r=>setTimeout(r,100));}}
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 for(const viewport of [{width:390,height:844},{width:1200,height:800}]){
  const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   window.audioStarted={noise:0,tone:0};
   const native=HTMLMediaElement.prototype.play;
   HTMLMediaElement.prototype.play=function(...args){
     if(this.dataset.sound==='ambience')window.audioStarted.tone++;
     else if(this.dataset.sound)window.audioStarted.noise++;
     return native.apply(this,args);
   };
  });
  await page.goto(url);await page.getByRole('link',{name:/マンカラ/}).click();
  assert.equal(await page.locator('#bgm').getAttribute('aria-pressed'),'true');
  await page.locator('#bgm').click();assert.equal(await page.locator('#bgm').getAttribute('aria-pressed'),'false');
  const tones=await page.evaluate(()=>window.audioStarted.tone);
  await page.locator('#bgm').click();await page.waitForFunction(before=>window.audioStarted.tone>before,tones);
  await page.waitForFunction(()=>{const a=document.querySelector('audio[data-sound="ambience"]');return !a.paused&&a.currentTime>.05;});
  assert.match(await page.locator('#sound-status').innerText(),/BGM 再生中/);
  await page.locator('#test-sound').click();
  await page.waitForFunction(()=>{const a=document.querySelector('audio[data-sound="store"]');return a.currentTime>0;});
  await page.locator('#bgm').click();
  assert.equal(await page.locator('#difficulty').inputValue(),'normal');
  await page.locator('#difficulty').selectOption('hard');assert.match(await page.locator('#difficulty-help').innerText(),/6手/);
  await page.locator('#mode').selectOption('local');assert.equal(await page.locator('#difficulty').isHidden(),true);await page.locator('[data-pit="2"]').click();
  assert.equal(await page.locator('.board.animating').count(),1);
  assert.equal(await page.locator('[data-pit="2"] .count').innerText(),'0');
  assert.match(await page.locator('#progress-text').innerText(),/4 \/ 4/);
  assert.equal(await page.locator('button.pit:enabled').count(),0);
  await page.waitForFunction(()=>document.querySelector('[data-pit="3"]').classList.contains('active-stone'));
  assert.equal(await page.locator('[data-pit="3"] .count').innerText(),'5');
  await page.waitForFunction(()=>window.audioStarted.noise>0);
  await page.locator('#sfx').click();assert.equal(await page.locator('#sfx').getAttribute('aria-pressed'),'false');
  const noises=await page.evaluate(()=>window.audioStarted.noise);
  await page.locator('#speed').selectOption('fast');
  await page.waitForFunction(()=>!document.querySelector('.board').classList.contains('animating'));
  assert.equal(await page.evaluate(()=>window.audioStarted.noise),noises);
  assert.equal(await page.locator('#score1').innerText(),'1');assert.match(await page.locator('#turn').innerText(),/プレイヤー1/);
  for(let i=0;i<300 && await page.locator('#finish').isHidden();i++){
   const choices=page.locator('button.pit:enabled');assert.ok(await choices.count());await choices.first().click();await page.waitForFunction(()=>!document.querySelector(".board").classList.contains("animating"));
  }
  assert.equal(await page.locator('#finish').isVisible(),true);
  assert.equal(Number(await page.locator('#score1').innerText())+Number(await page.locator('#score2').innerText()),48);
  await page.locator('#again').click();assert.equal(await page.locator('#score1').innerText(),'0');
  await page.locator('[data-pit="0"]').click();await page.locator('#reset').click();
  await page.waitForTimeout(500);assert.equal(await page.locator('[data-pit="0"] .count').innerText(),'4');assert.equal(await page.locator('.board.animating').count(),0);
  await page.locator('#mode').selectOption('cpu');assert.equal(await page.locator('#difficulty').isVisible(),true);
  await page.locator('#difficulty').selectOption('easy');assert.match(await page.locator('#difficulty-help').innerText(),/40%/);
  await page.locator('#difficulty').selectOption('hard');await page.locator('[data-pit="0"]').click();
  await page.waitForFunction(()=>document.getElementById('turn').textContent==='あなたの番' || !document.getElementById('finish').hidden);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);assert.deepEqual(errors,[]);
  if(process.env.SCREENSHOT_PATH&&viewport.width===390)await page.screenshot({path:process.env.SCREENSHOT_PATH,fullPage:true});
  await page.close();console.log('Browser game passed at',viewport.width, 'px');
 }
}finally{await browser?.close();server.kill();}
