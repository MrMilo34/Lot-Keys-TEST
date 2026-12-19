const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const p=await ctx.newPage(),errors=[],urls=[];
    p.setDefaultTimeout(2600);
    p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack.slice(0,430))});
    p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,290))});
    await ctx.route(/^https?:/,r=>{urls.push(r.request().url());return r.abort()});
    await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied=t}}));
    await p.goto(pathToFileURL(process.argv[2]).href);
    const open=async()=>{
      await p.fill('#inventory-page-search','DEMO-12');
      await p.locator('.open-vehicle').first().click();
      await p.waitForSelector('#view-my-more-media:enabled');
    };
    const press=selector=>p.locator(selector).tap();
    const page=p.locator('.lk-customer');
    const listing=p.getByRole('button',{name:'Open Vehicle Listing Photos',exact:true});
    const inspect=async({sender='Alex Morgan',count=3,tag=false,lake=false}={})=>{
      await press(tag?'#open-directory-link':'#copy-directory-link');
      await p.waitForSelector('.lk-view');
      assert.match(await p.locator('.lk-dialog>small').innerText(),tag?/Private preview/:/No link copied/);
      assert.equal(await p.locator('.lk-dialog .lk-pdf').count(),0);
      assert.equal(await p.getByText('Open PDF',{exact:true}).count(),0);
      await press('.lk-view');
      await p.waitForSelector('.lk-customer video[src]');
      assert.equal(await page.locator('.lk-by').innerText(),'Prepared by '+sender);
      assert.equal(await page.locator('header b').innerText(),lake?'Lakeview Motors':'Pine Ridge Motors');
      assert.doesNotMatch(await page.innerHTML(),/drive.google|subject-|example.invalid\/shared|@example|Open PDF|Copy PDF|Sync Vehicle|Include FB|More Media Folder|View inventory|script|storeFolderId/i);
      assert.equal(await page.locator('a').count(),lake?2:3);
      assert.match(await page.locator('a').first().getAttribute('href'),lake?/lake\/DEMO-12$/:/pine\/DEMO-12$/);
      assert.equal(await page.locator('.lk-report img').count(),lake?0:3);
      assert.equal(await page.locator('.lk-address').count(),lake?0:1);
      assert.equal(await page.locator('.lk-switch .lk-thumbs button').count(),lake?0:2);
      assert.equal(await page.locator('.lk-files,.lk-files-label').count(),0);
      assert.equal(await page.getByText(/^(Photos|Videos|Vehicle files · View only)$/).count(),0);
      const docs=page.getByRole('button',{name:'Documents',exact:true});
      assert.equal(await docs.count(),lake?0:1);
      if(!lake){
        await docs.tap();
        const list=page.locator('.lk-document-list');
        assert.deepEqual(await list.locator('summary').allTextContents(),['Vehicle document 1','More document 1']);
        for(const item of await list.locator('summary').all())await item.tap();
        const text=await list.innerText();
        assert.match(text,/Dealership inspection summary/);
        assert.ok(text.includes(sender+' · Additional vehicle notes'));
        assert.doesNotMatch(text,sender==='Sam Lee'?/Alex Morgan/:/Sam Lee/);
        await docs.tap();
      }
      if(lake)assert.match(await page.innerText(),/Store address unavailable/);
      else{
        assert.equal(await page.locator('.lk-report').textContent(),'');
        await press('.lk-customer [aria-label="Next video"]');
      }
      await page.getByText(/Play walkaround/).tap();
      await p.waitForFunction(()=>document.querySelector('.lk-customer video').currentTime>0);
      await press('.lk-customer .lk-photos');
      assert.ok(await page.locator('video').evaluate(v=>v.paused));
      assert.equal(await page.locator('.lk-slides>button').count(),count);
      await press('.lk-customer .lk-slides button:first-child');
      await p.waitForSelector('.lk-gallery .lk-thumbs');
      await press('.lk-gallery .lk-thumbs button:nth-child(3)');
      await p.waitForSelector('.lk-gallery .lk-slides>div:nth-child(3) img');
      const signature=await p.locator('.lk-gallery .lk-slides>div:nth-child(3) img').evaluate(async img=>{
        await img.decode();const c=document.createElement('canvas');c.width=960;c.height=90;
        c.getContext('2d').drawImage(img,0,0);return c.toDataURL();
      });
      await press('.lk-dismiss');
      await p.waitForFunction(()=>document.querySelector('.lk-customer .lk-frame + strong').textContent.includes('More Photos'));
      await press('.lk-return');
      await page.waitFor({state:'detached'});
      assert.match(await p.locator('.lk-dialog .lk-frame + strong').innerText(),/More Photos/);
      await p.getByRole('button',{name:'Close',exact:true}).tap();
      await p.locator('.lk-dialog').waitFor({state:'detached'});
      assert.equal(await p.evaluate(()=>window.copied),undefined);
      return signature;
    };
    await open();
    await listing.waitFor();
    const controls=await p.locator('.share-actions button').allTextContents();
    assert.deepEqual(controls.slice(0,6),['Open Vehicle Listing Photos','Open Your More Media Folder',
      'Copy Vehicle Directory Link','🏷️','Open Shared Folder','🔁 Sync Vehicle']);
    assert.equal(await p.isChecked('#directory-fb'),false);
    const alex=await inspect();
    await press('#directory-fb');assert.equal(await p.isChecked('#directory-fb'),true);
    assert.equal(await inspect({count:4}),alex);
    assert.equal(await p.isChecked('#directory-fb'),false);
    assert.equal(await inspect(),alex);
    for(const sender of ['sam','other']){
      await press('#modal .close');
      await p.selectOption('#account',sender);
      await open();
      const signature=await inspect(sender==='sam'?{sender:'Sam Lee'}:{tag:true,lake:true});
      if(sender==='sam')assert.notEqual(signature,alex);
      assert.equal(await listing.count(),0);assert.equal(await p.isVisible('#directory-fb-option'),false);
    }
    console.log('PASS Inventory, profile, FB off/on, distinct sender media, same stock across stores, customer dialog, video, gallery, HTML-only handout and tag controls, no clipboard writes or external requests');
    assert.deepEqual(errors,[]);assert.deepEqual(urls,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,310));process.exitCode=1});
