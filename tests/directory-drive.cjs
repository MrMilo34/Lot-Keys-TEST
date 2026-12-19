'use strict';
// Public requests are intercepted. No Drive account, API or customer data is used.
const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {start}=require('../directory-lab/pilot.cjs');
const {media}=require('../directory-lab/pilot-fixtures.cjs');
const ids={walk:'SyntheticVehicleProfile01',extra:'SyntheticPersonalExtra02'};
function fixture(){
  const records=new Map();
  const sender='subject-alex';
  for(const [source,id] of [['profile',ids.walk],['more',ids.extra]]){
    records.set(id,{store:'pine',vehicle:'vehicle-pine',id,source,authorizedSender:sender,
      owner:source==='profile'?'':sender,hash:source==='profile'?'walk':'second-alex',
      approved:true,signedOutVerified:true,public:true,trashed:false,mimeType:'video/webm',
      permissions:[{type:'anyone',role:'reader'}]});
  }
  // Resolve the same vehicle for both accounts. Each issuer independently
  // verifies the common records and only that account's own documents.
  for(const rep of ['alex','sam']){
    const subject='subject-'+rep;
    for(const more of [false,true]){
      const id=more?'SyntheticMoreFile-'+rep:'SyntheticInspection01';
      records.set(subject+':'+id,{id,store:'pine',vehicle:'vehicle-pine',kind:'document',
        parent:more?'sender-documents':'documents',hash:id,owner:more?subject:'',
        authorizedSender:subject,source:more?'more':'profile',approved:true,bindingVerified:true,
        signedOutVerified:true,public:true,trashed:false,mimeType:'application/pdf',
        permissions:[{type:'anyone',role:'reader'}]});
    }
  }
  const samBase={...records.get(ids.walk),authorizedSender:'subject-sam'};
  const samMore={...records.get(ids.extra),authorizedSender:'subject-sam',owner:'subject-sam',
    id:'SyntheticPersonalSam02',hash:'second-sam'};
  records.set('subject-sam:'+samBase.id,samBase);
  records.set('subject-sam:'+samMore.id,samMore);
  return {records,lookup:async bound=>records.get(bound.kind==='document'||bound.sender==='subject-sam'?
      bound.sender+':'+bound.id:bound.id),
    bindSample(data){
      if(data.settings.storeFolderId!=='pine')return;
      const v=data.vehicles[0];
      v.videos[0].driveFileId=ids.walk;
      for(const file of data.files){
        if(file.id==='walk')file.id=ids.walk;
        if(file.id==='second-alex')file.id=ids.extra;
        if(file.id==='second-sam')file.id=samMore.id;
      }
      // Stop the test if the resolver attempts to read either video blob.
      for(const id of Object.values(ids))Object.defineProperty(data.bytes,id,{get(){throw Error('Video byte fallback')}});
    }};
}
function localTls(){
  const pem=execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN=127.0.0.1',
    '-addext','subjectAltName=IP:127.0.0.1','-days','1','-keyout','-','-out','-'],{stdio:['ignore','pipe','ignore']}).toString();
  return {key:pem.match(/-----BEGIN PRIVATE KEY-----[\s\S]+?-----END PRIVATE KEY-----/)[0],
    cert:pem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/)[0]};
}
(async()=>{
  const drive=fixture(),{server,origin,invites}=await start({drive,tls:localTls()});
  const {clips}=media()('alex'),outside=[],errors=[],popups=[],downloads=[];
  const browsers=[];
  const context={viewport:{width:390,height:844},isMobile:true,hasTouch:true,ignoreHTTPSErrors:true};
  async function open(browser,staff=false){
    const ctx=await browser.newContext({...context,permissions:staff?['clipboard-read','clipboard-write']:[]});
    const frames=[];
    await ctx.route(/^https?:/,route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin===origin)return route.continue();
      const i=Object.values(ids).findIndex(id=>url.href==='https://drive.google.com/file/d/'+id+'/preview');
      if(i<0||staff||request.resourceType()!=='document'||request.headers().referer){
        outside.push(url.hostname);return route.abort();
      }
      frames.push(i);
      return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0;background:#103730}video{width:100%;height:100vh;object-fit:contain}</style><video playsinline controls src="data:video/webm;base64,'+clips[i]+'"></video>'});
    });
    const page=await ctx.newPage();page.setDefaultTimeout(7000);
    page.on('pageerror',e=>errors.push(e.message));page.on('popup',()=>popups.push(true));page.on('download',()=>downloads.push(true));
    return {ctx,page,frames};
  }
  try{
    const chrome=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});browsers.push(chrome);
    if(process.env.LK_WEBKIT==='1')browsers.push(await webkit.launch({executablePath:process.env.LK_WEBKIT_PATH||undefined}));
    const {page:s}=await open(chrome,true);
    await s.goto(origin+'/staff/');await s.fill('input[name=code]',invites.alex);await s.click('button');
    await s.fill('#inventory-page-search','DEMO-12');await s.tap('.open-vehicle');await s.waitForSelector('#directory-fb-option');
    async function copy(){
      const [r]=await Promise.all([s.waitForResponse(r=>r.url()===origin+'/staff/shares'&&r.request().method()==='POST'),s.tap('#copy-directory-link')]);
      assert.equal(r.status(),201);
      await s.waitForSelector('.lk-dialog .lk-view');
      const url=await s.evaluate(()=>navigator.clipboard.readText());
      assert.ok(url===origin+'/d/'+(await r.json()).token);
      return url;
    }
    const url=await copy();
    // The integrated profile preview retains the per-vehicle links without the former PDF.
    const preview=s.locator('.lk-dialog');
    assert.equal(await preview.locator('article nav a').nth(0).getAttribute('href'),'https://example.invalid/pine/DEMO-12');
    assert.equal(await preview.locator('article nav a.lk-report').getAttribute('href'),'https://example.invalid/pine/history');
    assert.match(await preview.locator('footer a').getAttribute('href'),/maps\/dir\/.*destination=/);
    assert.equal(await preview.getByRole('button',{name:'Open PDF',exact:true}).count(),0);
    async function show(browser,link){
      const guest=await open(browser);const {page:p,ctx}=guest;
      assert.equal((await ctx.cookies()).length,0);
      assert.equal((await p.goto(link)).status(),200);
      await p.waitForSelector('article h1');
      assert.equal(await p.locator('.lk-by').textContent(),'Prepared by Alex Morgan');
      assert.equal(await p.locator('article h1').textContent(),'2024 Honda CR-V Sport');
      assert.equal(await p.locator('.lk-address').count(),1);
      assert.doesNotMatch(await p.content(),/drive\/folders|subject-alex|@example|storeFolderId|staff\/shares/);
      return guest;
    }
    for(const browser of browsers){
      const {ctx,page:p,frames}=await show(browser,url);
      async function play(id){
        const box=p.locator('.lk-drive-player iframe');
        await box.waitFor();assert.equal(await box.getAttribute('src'),'https://drive.google.com/file/d/'+id+'/preview');
        const sandbox=await box.getAttribute('sandbox');assert.doesNotMatch(sandbox,/top-navigation|popups|downloads/);
        assert.equal(await box.getAttribute('referrerpolicy'),'no-referrer');
        const player=p.frameLocator('.lk-drive-player iframe').locator('video');
        await player.waitFor();
        await player.evaluate(v=>{v.muted=true;return v.play()});
        await player.evaluate(v=>new Promise((ok,fail)=>{
          const timeout=setTimeout(()=>fail(Error('Video time did not advance')),4500);
          v.addEventListener('timeupdate',()=>{if(v.currentTime>0.12 && v.videoWidth>0 && !v.paused){clearTimeout(timeout);ok()}});
        }));
        assert.ok(p.url()===url);assert.equal(ctx.pages().length,1);
      }
      await play(ids.walk);
      assert.equal(await p.locator('.lk-files,.lk-files-label').count(),0);
      const docs=p.getByRole('button',{name:'Documents',exact:true});
      await docs.tap();
      const links=p.locator('.lk-document-list a');
      assert.equal(await links.count(),2);
      const resolve=i=>ctx.request.get(url+'/documents/'+i,{maxRedirects:0});
      for(const kind of ['photos','videos','documents']){
        assert.equal((await ctx.request.get(url+'/files/'+kind,{maxRedirects:0})).status(),404);
      }
      const base=drive.records.get('subject-alex:SyntheticInspection01');
      const more=drive.records.get('subject-alex:SyntheticMoreFile-alex');
      for(const [i,record] of [base,more].entries()){
        assert.equal(await links.nth(i).evaluate(el=>el.href),url+'/documents/'+i);
        const r=await resolve(i);assert.equal(r.status(),302);
        assert.equal(r.headers().location,'https://drive.google.com/file/d/'+record.id+'/view');
      }
      const slots=async()=> (await (await ctx.request.get(url+'/details')).json()).documents;
      base.approved=false;
      assert.equal((await resolve(0)).status(),404);
      assert.deepEqual(await slots(),[{slot:1,more:true}]);
      more.parent='staff';
      const empty=await show(browser,url);
      assert.equal(await empty.page.locator('.lk-documents').count(),0);
      assert.equal((await resolve(1)).status(),404);
      await empty.ctx.close();
      base.approved=true;
      assert.deepEqual(await slots(),[{slot:0,more:false}]);
      more.parent='sender-documents';
      await p.bringToFront();
      if(process.env.LK_SHOTS)await p.screenshot({path:process.env.LK_SHOTS+'/dir9-'+browser.browserType().name()+'.png'});
      await p.tap('[aria-label="Next video"]');await play(ids.extra);
      await p.tap('.lk-photos');assert.equal(await p.locator('iframe').count(),0);
      assert.equal(await p.locator('.lk-slides>button').count(),3);
      await p.waitForSelector('.lk-slides img');await p.tap('.lk-photos');await play(ids.extra);
      assert.deepEqual(frames,[0,1,1]);
      assert.equal((await ctx.request.get(url+'/v/0')).status(),404);
      assert.equal((await ctx.cookies()).length,0);
      console.log('PASS',browser.browserType().name(),browser.version(),'HTTPS clean guest, two synthetic file previews, playback advanced, same top page, gallery switch, no video bytes route');
      await ctx.close();
    }
    await s.getByRole('button',{name:'Close',exact:true}).tap();await s.check('#directory-fb');
    const withFB=await copy();
    drive.records.get(ids.walk).approved=false;
    const denied=await show(chrome,withFB);
    await denied.page.getByText(/Video unavailable/).waitFor();
    assert.deepEqual(denied.frames,[]);await denied.page.tap('.lk-photos');
    assert.equal(await denied.page.locator('.lk-slides button').count(),4);
    assert.equal((await denied.ctx.request.get(withFB+'/e/0')).status(),404);
    await s.getByRole('button',{name:'Revoke link',exact:true}).tap();
    await s.getByText('Link revoked.',{exact:true}).waitFor();
    assert.equal((await denied.ctx.request.get(withFB+'/e/1')).status(),404);
    assert.equal((await denied.ctx.request.get(withFB+'/documents/0',{maxRedirects:0})).status(),404);
    await denied.ctx.close();
    drive.records.get(ids.walk).approved=true;
    const {page:sam}=await open(chrome,true);
    await sam.goto(origin+'/staff/');await sam.fill('input[name=code]',invites.sam);await sam.click('button');
    await sam.tap('.open-vehicle');await sam.waitForSelector('#view-my-more-media:enabled');
    assert.equal(await sam.isVisible('#directory-fb-option'),false);
    await sam.tap('#copy-directory-link');await sam.waitForSelector('.lk-dialog .lk-view');
    const samUrl=await sam.evaluate(()=>navigator.clipboard.readText());
    const samDetails=await (await sam.request.get(samUrl+'/details')).json();
    assert.equal(samDetails.info.rep,'Sam Lee');assert.equal(samDetails.videos,2);
    for(const [i,id] of [ids.walk,'SyntheticPersonalSam02'].entries()){
      const file=await (await sam.request.get(samUrl+'/e/'+i)).json();
      assert.equal(file.file,id);
    }
    drive.records.get('subject-sam:SyntheticPersonalSam02').owner='subject-alex';
    assert.equal((await sam.request.get(samUrl+'/e/1')).status(),404);
    assert.deepEqual(samDetails.documents,[{more:false,slot:0},{more:true,slot:1}]);
    for(const [i,id] of ['SyntheticInspection01','SyntheticMoreFile-sam'].entries()){
      const r=await sam.request.get(samUrl+'/documents/'+i,{maxRedirects:0});
      assert.equal(r.headers().location,'https://drive.google.com/file/d/'+id+'/view');
    }
    assert.equal((await sam.request.get(samUrl+'/documents/2',{maxRedirects:0})).status(),404);
    await sam.context().close();
    await s.bringToFront();
    drive.records.clear();
    await s.getByRole('button',{name:'Close',exact:true}).tap();
    const absent=await show(chrome,await copy());
    await absent.page.getByText(/No approved clip/).waitFor();
    assert.deepEqual(absent.frames,[]);assert.equal(await absent.page.locator('.lk-photos').count(),0);
    await absent.page.waitForSelector('.lk-slides img');await absent.ctx.close();
    assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);assert.deepEqual(popups,[]);assert.deepEqual(downloads,[]);
    console.log('PASS staff Copy, FB opt-in, changed approval, revoked and absent files, no external traffic, downloads or popups. Google playback NOT tested.');
  }catch(e){console.error('Page errors',errors.slice(0,2));throw e}
  finally{for(const browser of browsers)await browser.close();server.closeAllConnections();server.close()}
})().catch(e=>{console.error(e.stack.replace(/[\w-]{22,}/g,'[redacted]').slice(0,700));process.exitCode=1});
