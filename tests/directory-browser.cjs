// Run with Node, Playwright and local Chromium. All requests stay on loopback.
const {chromium}=require('playwright');
const {start}=require('../directory-lab/server.js');
const assert=require('node:assert/strict');
(async()=>{
  const {server,owner,url}=await start();
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
    const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    ctx.setDefaultTimeout(5500);
    const errors=[],external=[];
    await ctx.route('**/*',route=>{
      const target=route.request().url();
      if(target.startsWith(url+'/') || target.startsWith('blob:'))return route.continue();
      external.push(new URL(target).hostname);return route.abort();
    });
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    const seller=await ctx.newPage();
    await seller.goto(url+'/#'+owner);
    const prepare=async()=>{
      await seller.locator('#make').click();
      await seller.locator('#visit').waitFor();
      const link=await seller.locator('#visit').getAttribute('href');
      assert.ok(!link.includes(owner));
      const customer=await ctx.newPage();
      await customer.goto(link);
      await customer.locator('h1').waitFor();
      assert.equal(await customer.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      return customer;
    };
    const revoke=async page=>{
      await seller.locator('#remove').click();
      await seller.locator('#result').waitFor({state:'hidden'});
      await page.reload();assert.match(await page.locator('article').textContent(),/expired/);await page.close();
    };
    let customer=await prepare();
    assert.equal(await customer.locator('video').count(),0);
    await seller.locator('#opened').waitFor();
    await revoke(customer);
    await seller.setInputFiles('#video',{name:'broken.webm',mimeType:'video/webm',buffer:Buffer.from('bad')});
    customer=await prepare();
    await customer.getByText(/Video unavailable/).waitFor();
    await seller.locator('#opened').waitFor();
    assert.equal(await seller.locator('#playing').count(),0);
    await revoke(customer);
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
    await seller.setInputFiles('#video',{name:'sample.webm',mimeType:'video/webm',buffer:Buffer.from(sample)});
    await seller.locator('summary').click();await seller.fill('#store','Test <script>');await seller.fill('#rep','Morgan');
    customer=await prepare();
    assert.equal(await customer.locator('header b').textContent(),'Test <script>');
    assert.equal(await customer.locator('article script').count(),0);
    await seller.locator('#opened').waitFor();
    assert.equal(await seller.locator('#playing').count(),0);
    await customer.locator('button').click();
    await seller.locator('#playing').waitFor();
    assert.equal(await seller.locator('#events p').count(),2);
    assert.match(await seller.locator('#playing').textContent(),/small screen/);
    await revoke(customer);
    await seller.evaluate(()=>LotKeysDirectory.preview(LotKeysDirectory.project({make:'Local'},{},{}),null,()=>window.sampleOpened=true));
    assert.equal(await seller.locator('dialog h1').textContent(),'Local');
    await seller.getByRole('button',{name:'Open PDF'}).click();
    assert.equal(await seller.evaluate(()=>window.sampleOpened),true);
    await seller.getByRole('button',{name:'Close',exact:true}).click();
    await seller.locator('dialog').waitFor({state:'detached'});
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log('PASS 390px Chromium / text only, corrupt file, streamed VP8, open and play alerts, revocation, local preview, no external HTTP');
  }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
