// Pass the packaged HTML path. The test intercepts map traffic before it leaves Chromium.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const seller=await ctx.newPage(),p=seller,errors=[],urls=[];
    p.setDefaultTimeout(4500);
    p.on('pageerror',e=>errors.push(e.message));
    await ctx.route('https://**',r=>{
      const u=new URL(r.request().url());
      if(u.origin==='https://www.google.com' && u.pathname==='/maps')return r.fulfill({contentType:'text/html',body:'Map fixture'});
      urls.push(u.hostname);return r.abort();
    });
    await p.goto(pathToFileURL(process.argv[2]).href);
    const click=async name=>p.getByRole('button',{name,exact:true}).click();
    const show=async()=>{await click('Preview as customer');await p.locator('#events p').first().waitFor()};
    const match=async(sel,content)=>p.waitForFunction(([s,t])=>document.querySelector(s)?.textContent.includes(t),[sel,content]);
    const gallery=async()=>p.locator('.lk-page .lk-slides img').first().waitFor();
    await p.click('summary');await p.check('#m1');await show();await gallery();
    assert.equal(await p.locator('.lk-page .lk-slides>button').count(),3);
    assert.equal(await p.locator('.lk-photos').count(),0);
    assert.equal(await p.locator('.lk-report img').count(),process.env.PRIVATE_ART?3:2);
    assert.equal(await p.locator('.lk-report a,.lk-report button').count(),0);
    assert.equal(await p.locator('.lk-report').getAttribute('href'),'https://example.com/history/DEMO-12');
    assert.equal(await p.getByText('Vehicle Listing',{exact:false}).first().getAttribute('href'),'https://example.com/vehicles/DEMO-12');
    assert.equal(await p.getByText(/view inventory/i).count(),0);
    assert.equal(await p.locator('footer svg').count(),1);
    assert.equal(await p.locator('iframe').count(),0);
    const route=new URL(await p.locator('footer a').getAttribute('href'));
    assert.equal(route.searchParams.get('destination'),await p.locator('#lk-civic').getAttribute('data-address'));
    assert.equal(route.searchParams.get('destination'),await p.locator('.lk-address').textContent());
    assert.equal(await p.locator('footer a').count(),1);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await p.locator('.lk-page .lk-slides button').first().tap();
    await p.locator('dialog.lk-gallery').waitFor();
    await p.keyboard.press('ArrowRight');await match('.lk-gallery strong','2 / 3');
    await p.locator('.lk-gallery .lk-thumbs button').last().tap();await match('.lk-gallery strong','More Photos');
    await p.locator('.lk-gallery .lk-dismiss').tap();await match('.lk-photos-area strong','3 / 3');
    const swipe=await ctx.newCDPSession(p);
    const frame=p.locator('.lk-page .lk-slides');
    await frame.scrollIntoViewIfNeeded();
    const bounds=await frame.boundingBox(),y=bounds.y+bounds.height/2;
    for(let i=0;i<=8;i++)await swipe.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:bounds.x+60+i*25,y}]});
    await swipe.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.waitForFunction(()=>!document.querySelector('.lk-photos-area strong').textContent.includes('3 / 3'));
    for(const value of ['report','unknown','conflict','empty']){
      await p.selectOption('#example',value);
      assert.equal(await p.locator('.lk-report').count(),0);
      assert.equal(await p.locator('nav a[href*="history"]').count(),value==='empty'?0:1);
    }
    assert.equal(await p.locator('iframe,footer a,.lk-photos,.lk-slides').count(),0);
    await p.selectOption('#example','approved');
    console.log('PASS Gallery, touch swipe, overlay, keyboard, selection, report evidence, address and missing cases');
    const sample=await seller.evaluate(async()=>{
      const canvas=document.createElement('canvas');canvas.width=400;canvas.height=224;
      const g=canvas.getContext('2d'),stream=canvas.captureStream(12);
      const rec=new MediaRecorder(stream,{mimeType:'video/webm; codecs=vp8'}),chunks=[];
      rec.ondataavailable=e=>chunks.push(e.data);
      const done=new Promise(resolve=>rec.onstop=resolve);
      rec.start();
      for(let i=0;i<16;i++){
        g.fillStyle='#153d37';g.fillRect(0,0,400,224);
        g.fillStyle='white';g.font='20px sans-serif';g.fillText('LotKeys  /  Sample walkaround',38,110);
        g.fillRect(38,135,i*19,3);
        await new Promise(r=>setTimeout(r,75));
      }
      rec.stop();await done;
      return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()));
    });
    const clip=name=>({name,mimeType:'video/webm',buffer:Buffer.from(sample)});
    await p.setInputFiles('#video',clip('one.webm'));await show();
    assert.equal(await p.locator('.lk-switch').count(),0);
    assert.deepEqual(await p.locator('nav>*').evaluateAll(list=>list.map(x=>x.textContent.replace('↗','').trim().slice(0,11))),['View Photos','Vehicle Lis','View CARFAX']);
    await p.locator('video').evaluate(v=>v.loop=true);
    await p.getByText('Play walkaround',{exact:false}).tap();await match('#events','Video started');
    await click('View Photos');await gallery();
    assert.ok(await p.locator('video').evaluate(v=>v.paused));
    assert.equal(await p.locator('video').isVisible(),false);
    await click('View Video');assert.equal(await p.locator('video').isVisible(),true);
    await p.setInputFiles('#video',[clip('one.webm'),clip('two.webm')]);await show();
    await click('Next video');assert.equal(await p.locator('.lk-switch [aria-current=true]').textContent(),'Video 2');
    await click('Previous video');await click('Video 2');
    await p.selectOption('#example','empty');
    assert.equal(await p.locator('video').isVisible(),true);
    assert.equal(await p.locator('.lk-photos').count(),0);
    assert.deepEqual(errors,[]);assert.deepEqual(urls,[]);
    console.log('PASS Video-only, photo-only, multiple clips, video pause on switch, separate alerts and action order');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
