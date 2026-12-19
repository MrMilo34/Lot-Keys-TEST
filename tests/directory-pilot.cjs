'use strict';
// From checkout root with Playwright, Chromium and FFmpeg. No link is printed.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {start}=require('../directory-lab/pilot.cjs');
(async()=>{
  let clock=Date.now();
  const {server,origin,invites}=await start({now:()=>clock});
  let browser;
  const errors=[],outside=[],downloads=[];
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
    async function tab(staff=false){
      const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
        permissions:staff?['clipboard-read','clipboard-write']:[]});
      await ctx.route(/^https?:/,r=>{
        if(new URL(r.request().url()).origin===origin)return r.continue();
        outside.push('external');return r.abort();
      });
      const page=await ctx.newPage();page.setDefaultTimeout(5000);
      page.on('pageerror',e=>errors.push(e.message));
      page.on('download',()=>downloads.push('download'));
      return page;
    }
    const setup=async account=>{
      const p=await tab(true);
      await p.goto(origin+'/staff/');
      await p.fill('input[name=code]',invites[account]);
      await p.click('button');
      await p.waitForSelector('.open-vehicle');
      await p.fill('#inventory-page-search','DEMO-12');
      await p.tap('.open-vehicle');
      await p.waitForSelector('#view-my-more-media:enabled');
      return p;
    };
    const copy=async(p,fb=false)=>{
      if(fb)await p.check('#directory-fb');
      const [response]=await Promise.all([p.waitForResponse(r=>r.url()===origin+'/staff/shares' && r.request().method()==='POST'),p.tap('#copy-directory-link')]);
      assert.equal(response.status(),201);
      await p.waitForSelector('.lk-dialog .lk-view');
      assert.match(await p.locator('.lk-dialog small[role=status]').textContent(),/Local test link copied/);
      const value=await p.evaluate(()=>navigator.clipboard.readText());
      const r=await response.json();
      assert.ok(new RegExp('^'+origin+'/d/[a-zA-Z0-9_-]{22}$').test(value));
      assert.ok(value===origin+'/d/'+r.token);
      return {url:value,binding:r.binding,handle:r.handle};
    };
    const guest=async({url},name,count,store='Pine Ridge Motors')=>{
      const page=await tab();assert.equal((await page.context().cookies()).length,0);
      const response=await page.goto(url);assert.equal(response.status(),200);
      assert.match(response.headers()['content-type'],/^text\/html/);
      assert.match(response.headers()['cache-control'],/no-store/);
      await page.waitForSelector('article h1');
      assert.equal(await page.locator('article h1').innerText(),'2024 Honda CR-V Sport');
      assert.equal(await page.locator('header b').innerText(),store);
      assert.equal(await page.locator('.lk-by').innerText(),'Prepared by '+name);
      assert.equal(await page.locator('input,form,iframe,.lk-pdf').count(),0);
      const docs=page.locator('.lk-documents');
      assert.equal(await docs.count(),store.startsWith('Pine')?1:0);
      if(store.startsWith('Pine')){
        await docs.tap();
        const list=page.locator('.lk-document-list');
        assert.equal(await list.locator('summary').count(),2);
        assert.ok((await list.textContent()).includes(name+' · Additional vehicle notes'));
        await docs.tap();
      }
      assert.equal((await page.context().cookies()).length,0);
      assert.ok(!/drive\.google|@example|subject-|includeFacebook|vehicle-pine|Open Shared|Copy Vehicle|Revoke link|\/staff\//i.test(await page.content()));
      assert.equal(await page.locator('.lk-slides button').count(),count);
      await page.getByText(/Play walkaround/).tap();
      await page.waitForFunction(()=>document.querySelector('video').currentTime>0);
      if(store.startsWith('Pine')){
        await page.tap('[aria-label="Next video"]');
        await page.getByText(/Play walkaround/).tap();
        await page.waitForFunction(()=>document.querySelector('video').currentTime>0);
      }
      await page.tap('.lk-photos');
      assert.ok(await page.locator('video').evaluate(v=>v.paused));
      await page.tap('.lk-slides button:first-child');
      await page.tap('.lk-gallery .lk-thumbs button:last-child');
      await page.waitForSelector('.lk-gallery .lk-slides>div:last-child img');
      assert.ok(await page.locator('.lk-gallery .lk-slides>div:last-child img').evaluate(async img=>{await img.decode();return img.naturalWidth===640}));
      await page.tap('.lk-dismiss');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(process.env.LK_SHOTS && count===4){
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.screenshot({path:process.env.LK_SHOTS+'/directory-guest.png'});
      }
      await page.context().close();
    };
    const alex=await setup('alex');
    assert.equal(await alex.isChecked('#directory-fb'),false);
    const first=await copy(alex);
    console.log('PASS Inventory > actual Vehicle Profile > real browser Clipboard API > local opaque link');
    await guest(first,'Alex Morgan',3);
    console.log('PASS fresh unsigned mobile guest, inline HTML, 2 playing videos, default gallery and enlargement');
    const read=async(url,headers={})=>fetch(url,{headers});
    const range=await read(first.url+'/v/0',{Range:'bytes=4-19'});
    assert.equal(range.status,206);assert.equal((await range.arrayBuffer()).byteLength,16);
    assert.equal((await read(first.url+'/v/0',{Range:'bytes=999999999-'})).status,416);
    assert.equal((await read(first.url+'/p/3')).status,404);
    const payload=await (await read(first.url+'/details')).text();
    assert.doesNotMatch(payload,/drive\.google|@example|subject-|vehicle-pine|account|folderId|handle|token/);
    await alex.getByRole('button',{name:'Close',exact:true}).tap();
    const plus=await copy(alex,true);
    await guest(plus,'Alex Morgan',4);
    await alex.getByRole('button',{name:'Close',exact:true}).tap();
    assert.equal(await alex.isChecked('#directory-fb'),false);
    const next=await copy(alex);
    await guest(next,'Alex Morgan',3);
    assert.equal((await (await read(plus.url+'/details')).json()).photos.length,4);
    const sam=await setup('sam'),second=await copy(sam);
    await guest(second,'Sam Lee',3);
    const extra=async s=>Buffer.from(await (await read(s.url+'/p/2')).arrayBuffer());
    assert.ok(!(await extra(first)).equals(await extra(second)));
    assert.ok((await extra(first)).equals(await extra(plus)));
    await guest(first,'Alex Morgan',3);
    const lake=await setup('other'),third=await copy(lake);
    await guest(third,'Alex Morgan',3,'Lakeview Motors');
    console.log('PASS forwarded copy retains sender, FB opt-in, distinct More media and same stock across Stores');
    const post=(p,binding,input,path='shares',method='POST')=>p.evaluate(async({binding,input,path,method})=>{
      const response=await fetch('/staff/'+path,{method,headers:{'X-Pilot-Session':binding,'Content-Type':'application/json'},
        body:input && JSON.stringify(input)});return response.status;
    },{binding,input,path,method});
    const args={vehicle:'vehicle-pine',includeFacebook:false};
    assert.equal(await post(sam,second.binding,{...args,sender:'alex'}),400);
    assert.equal(await post(sam,second.binding,{...args,includeFacebook:true}),403);
    assert.equal(await post(lake,third.binding,args),403);
    assert.equal(await post(alex,second.binding,args),403);
    assert.equal(await post(sam,second.binding,null,'shares/'+first.handle,'DELETE'),404);
    assert.equal((await read(origin+'/staff/shares')).status,403);
    const denied=async url=>{
      for(const part of ['','/details','/v/0','/p/0','/status']){
        const r=await read(url+part);
        assert.equal(r.status,404);assert.doesNotMatch(await r.text(),/Morgan|Honda|Lee/);
      }
      const p=await tab();assert.equal((await p.goto(url)).status(),404);
      assert.match(await p.locator('body').innerText(),/unavailable/);
      await p.context().close();
    };
    await denied(origin+'/d/'+'A'.repeat(22));
    await alex.getByRole('button',{name:'Revoke link',exact:true}).tap();
    await alex.getByText('Link revoked.',{exact:true}).waitFor();
    await denied(next.url);
    assert.equal((await read(plus.url)).status,200);
    assert.equal((await read(first.url)).status,200);
    clock+=1800001;
    await denied(first.url);
    assert.deepEqual(downloads,[]);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
    console.log('PASS staff-only issuance/revocation, media range, invalid/revoked/expired links, zero external HTTP and downloads');
  }catch(error){
    console.error(errors.slice(0,2));throw error;
  }finally{await browser?.close();server.closeAllConnections();server.close()}
})().catch(error=>{console.error(error.stack.replace(/[\w-]{22,}/g,'[redacted]').slice(0,820));process.exitCode=1});
