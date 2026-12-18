'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {photoFolder}=require('../lotkeys-listing-storage.js');
const {project}=require('../lotkeys-directory.js');
const {start}=require('../directory-lab/server.js');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const extract=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
function tree(){
  const scope={email:'rep@example.com',user:'rep',store:'store',root:'root',deleted:{},tree:{
    listingStorageVersion:1,rootId:'store',userName:'rep',workspaceEmail:'rep@example.com',
    personalListingRootId:'root',personalStoreListingsId:'dealer',listingAssetsId:'library'}};
  const listings=[{vehicleId:'car',ownerUserName:'rep',id:'post',listingAssets:[{id:'asset'}]}];
  const folder=(id,parent,role,props={})=>({id,ownedByMe:true,parents:[parent],mimeType:'application/vnd.google-apps.folder',
    appProperties:{lotkeysRole:role,...props}});
  const files={root:folder('root','personal'),dealer:folder('dealer','root','personalStoreListings',{lotkeysStoreId:'store'}),
    library:folder('library','dealer','userListingAssets'),group:folder('group','library','',{lotkeysListingAssetGroup:'car'}),
    photos:folder('photos','group','listingAssetPhotos'),pic:{ownedByMe:true,id:'abc',parents:['photos'],mimeType:'image/jpeg',
      appProperties:{lotkeysVehicleId:'car',lotkeysListingAssetId:'asset'}}};
  const drive={get:id=>files[id],children:id=>Object.values(files).filter(f=>f.parents.includes(id))};
  return {scope,listings,files,run:()=>photoFolder('car',listings,scope,drive)};
}
test('only a current listing with a matching personal Drive photo opens a folder',async()=>{
  assert.equal(await tree().run(),'https://drive.google.com/drive/folders/photos');
  for(const change of [
    f=>f.scope.email='other', f=>f.scope.store='other', f=>f.scope.deleted.post=true,
    f=>f.listings[0].ownerUserName='other',f=>f.listings[0].vehicleId='other',
    f=>f.files.root.ownedByMe=false, f=>f.files.dealer.appProperties.lotkeysStoreId='other',
    f=>f.files.photos.trashed=true, f=>f.files.pic.appProperties.lotkeysVehicleId='other',
    f=>f.files.mixed={...f.files.pic,id:'other',appProperties:{lotkeysVehicleId:'other'}},
    f=>delete f.files.pic, f=>f.files.other={...f.files.group,id:'other'}]){
    const f=tree();change(f);assert.equal(await f.run(),'',String(change));
  }
});
test('customer projection excludes private data, javascript links and disabled sharing',()=>{
  const car={make:'Example',stock:22,odometer:0,drive:{photosFolderId:'photo',publicShareReady:true},notes:'private',
    originalListingUrl:'javascript:alert(1)',moreWorkspace:{mediaFolderId:'private'},carfaxOneOwner:'false'};
  const user={email:'private',profileDisplayName:'Alex'},store={actions:[{label:'private',url:'data:text/html,unsafe'}]};
  const first=project(car,user,store);
  assert.doesNotMatch(JSON.stringify(first),/private|photo|unsafe|javascript|One owner/);
  assert.equal(first.mileage,'0 km');
  store.publicShareEnabled=true;
  assert.deepEqual(project(car,user,store).links,[]);
  car.shareWarning='incomplete';assert.deepEqual(project(car,user,store).links,[]);
});
async function listingUpload(network,fail=false){
  let busy=0,peak=0,progress=[],ids=[];
  const ctx={navigator:{connection:network},safeName:s=>s,qEscape:x=>x,listingPhotoAssetKey:x=>x.id,
    ensureFolder:async()=>({id:'photos'}),listFiles:async()=>[],
    resumableCreate:async(blob,meta,report,key)=>{
      ids.push(key);peak=Math.max(peak,++busy);
      await new Promise(r=>setTimeout(r,blob.delay));busy--;
      if(fail && blob.id===1)throw Error('interrupted');
      report(blob.size);return {id:'r'+blob.id};
    }};
  vm.runInNewContext(extract('  async function syncListingAssets(','  async function syncListing(l,'),ctx);
  const listingAssets=[1,2,3].map(id=>({id,blob:{size:10,id,delay:id===2?10:1}}));
  const result=ctx.syncListingAssets({id:'sale',vehicleId:'car',listingAssets},{listingAssetsId:'library'},null,s=>progress.push(s));
  if(fail)await assert.rejects(result,/interrupted/);else await result;
  assert.equal(busy,0);
  return {peak,progress,ids,listingAssets};
}
test('listing workers preserve order, progress and resume keys, drain errors and respect Data Saver',async()=>{
  const a=await listingUpload({effectiveType:'4g'});
  assert.equal(a.peak,2);assert.deepEqual(a.listingAssets.map(x=>x.driveFileId),['r1','r2','r3']);
  assert.deepEqual(a.ids,['listing:sale:1','listing:sale:2','listing:sale:3']);
  assert.equal(a.progress.filter(p=>p.percent===100).length,1);
  assert.equal(a.progress.at(-1).status,'complete');
  assert.equal((await listingUpload({saveData:true})).peak,1);
  assert.equal((await listingUpload({effectiveType:'2g'})).peak,1);
  const b=await listingUpload({},true);
  assert.equal(b.ids.length,2);assert.equal(b.listingAssets[1].driveFileId,'r2');
  assert.ok(b.progress.every(p=>p.percent<100));
});
test('complete contribution receipts skip the extra Drive GET, partial receipts retain fallback',async()=>{
  let gets=0;
  const ctx={ensureVehicleContributionUserFolder:async()=>({id:'dest'}),listFiles:async()=>[],qEscape:x=>x,
    contributionFolderUrl:x=>x,driveGet:async id=>{gets++;return {id,name:'file'}},
    resumableCreate:async file=>file.receipt};
  vm.runInNewContext(extract('async function uploadVehicleContributionItems(','\n}')+'\n}',ctx);
  for(const kind of ['photo','video']){
    const receipt={id:'sent',name:'file',mimeType:kind+'/test',webViewLink:'https://example.com',parents:['dest']};
    const send=()=>ctx.uploadVehicleContributionItems({id:'car'},{id:'req'},kind,[{id:'a',blob:{size:4,receipt}}]);
    gets=0;assert.equal((await send())[0].driveFileId,'sent');assert.equal(gets,0);
    delete receipt.webViewLink;await send();assert.equal(gets,1);
  }
});
test('lab keeps private activity separate, counts no GETs and blocks playback without video',async t=>{
  const {server,url,owner}=await start();t.after(()=>server.close());
  const request=(path,method='GET',body,auth=false)=>fetch(url+path,{method,
    headers:{Origin:url,...auth?{Authorization:'Bearer '+owner}:{}},body:JSON.stringify(body)});
  const input={vehicle:{make:'Sample'},rep:{},store:{}};
  assert.equal((await request('/pages','POST',input)).status,403);
  const {id}=await (await request('/pages','POST',input,true)).json();
  const events=async()=> (await request('/activity/'+id,'GET',undefined,true)).json();
  assert.equal((await request('/page/'+id)).status,200);
  assert.deepEqual(await events(),{});
  assert.equal((await request('/activity/'+id)).status,404);
  const event=event=>request('/event/'+id,'POST',{event,device:'small screen'});
  assert.equal((await event('playing')).status,400);
  await event('opened');const once=await events();await event('opened');
  assert.deepEqual(await events(),once);assert.ok(once.opened.at);
  await request('/page/'+id,'DELETE',undefined,true);
  assert.equal((await request('/page/'+id)).status,404);
});

test('history requires an exact, approved, unconflicted record and never guesses low mileage',()=>{
  const v={id:'this',odometer:180,carfaxUrl:'https://example.org/report/one',carfaxOneOwner:true,
    carfaxNoAccidents:true,carfaxLowKm:true,originalListingUrl:'https://example.org/vehicle/one'};
  const proof={vehicleId:'this',reportUrl:v.carfaxUrl,status:'approved',conflict:false,oneOwner:true,noAccidentsReported:true};
  const page=p=>project(v,{},{actions:[{label:'View inventory',url:'https://example.com'}]},p);
  assert.deepEqual(page(proof).badges,['One Owner','No accidents reported']);
  assert.deepEqual(page(proof).links,[['Vehicle Listing',v.originalListingUrl]]);
  assert.equal(page(proof).mileage,'180 km');
  for(const p of [null,{...proof,status:'pending'},{...proof,vehicleId:'that'},{...proof,reportUrl:'https://other.com'},
    {...proof,conflict:true},{...proof,oneOwner:'true',noAccidentsReported:undefined}]){
    assert.deepEqual(page(p).badges,[]);assert.equal(page(p).report,v.carfaxUrl);
  }
  v.carfaxUrl='';assert.deepEqual(page(proof).badges,[]);assert.equal(page(proof).report,'');
});
test('address is the only destination and sender-only fields stay out of output',()=>{
  const data={directoryDirectionsUrl:'https://other.invalid/stale',directoryStoreAddress:' A & B #7, AB ',apiKey:'never',logo:'https://untrusted.invalid'};
  const info=project({},{email:'never'},data);
  assert.equal(new URL(info.directions).searchParams.get('destination'),'A & B #7, AB');
  assert.equal(new URL(info.map).searchParams.get('q'),'A & B #7, AB');
  assert.doesNotMatch(JSON.stringify(info),/stale|never|untrusted/);
  for(const address of ['','   ','Unknown',null]){
    const hidden=project({},{},{...data,directoryStoreAddress:address});
    assert.equal(hidden.directions,'');assert.equal(hidden.map,'');
  }
});
test('profile first, explicit selection only, deduplicate including identical copies under another id',()=>{
  const {galleryItems}=require('../lotkeys-directory.js');
  const scope={vehicle:'v',store:'s',sender:'alex'};
  const row=(id,opts={})=>({id,store:'s',vehicle:'v',owner:'alex',public:true,hash:id,load:()=>id,...opts});
  const extras=[row('more'),row('other',{owner:'rob'}),row('hidden',{public:false}),row('newid',{hash:'p'}),
    row('missing',{public:undefined}),row('othercar',{vehicle:'v2'}),row('otherstore',{store:'b'}),row('unchecked')];
  const items=galleryItems(scope,[row('p'),row('p')],extras,new Set(extras.slice(0,-1).map(f=>f.id)));
  assert.deepEqual(items.map(x=>x.load()),['p','more']);
  assert.deepEqual(galleryItems(scope,[],extras,new Set()),[]);
});
test('Drive gallery resolver reads verified photos only, rechecks permissions before loading and aborts after switch',async()=>{
  const scope={store:'s',account:'alex@example.com',epoch:1};
  const s={rootId:'s',workspaceEmail:scope.account,userName:'alex',inventoryId:'inventory',moreId:'self'};
  const folder=(id,parent,props)=>({id,mimeType:'folder',parents:[parent],trashed:false,appProperties:props});
  const photo=(id,parent,extra={})=>({...folder(id,parent,{lotkeysVehicleId:'v',lotkeysAssetKind:'photo',lotkeysContributionUser:'alex'}),
    mimeType:'image/png',ownedByMe:true,md5Checksum:id,permissions:[{type:'anyone',role:'reader'}],...extra});
  const all=[folder('vfolder','inventory',{lotkeysVehicleId:'v'}),folder('shared','vfolder',{lotkeysVehicleShared:'v'}),
    folder('photos','shared',{lotkeysVehiclePhotos:'v'}),photo('main','photos'),
    folder('specific','self',{lotkeysMoreVehicleId:'v'}),folder('media','specific',{lotkeysRole:'moreClientMedia'}),
    folder('personal','media',{lotkeysRole:'morePhotos'}),photo('more','personal'),photo('notmine','personal',{ownedByMe:false}),
    photo('private','personal',{permissions:[]}),photo('unknown','personal',{appProperties:{}})];
  const loaded=[];
  const api={connected:()=>true,comparisonContext:async()=>({...scope}),FOLDER_MIME:'folder',
    setting:async k=>({driveStoreStructure:s,userName:'alex',publicShareEnabled:true}[k]),qEscape:x=>x,
    driveGet:async id=>all.find(f=>f.id===id),listFiles:async()=>all,
    fetchFileBlob:async id=>{loaded.push(id);return new Blob(['test'],{type:'image/png'})}};
  vm.runInNewContext(extract('  async function directoryPhotos(','  async function existingListingPhotos('),api);
  const out=await api.directoryPhotos({id:'v',drive:{profileFolderId:'vfolder',sharedFolderId:'shared',photosFolderId:'photos'},photos:[{driveFileId:'main'}]}, {...scope},'alex');
  assert.equal(out.profiles.length,1);assert.equal(out.extras.length,1);assert.deepEqual(loaded,[]);
  await out.profiles[0].load();assert.deepEqual(loaded,['main']);
  all.find(f=>f.id==='more').permissions=[];await assert.rejects(out.extras[0].load(),/changed/);
  scope.epoch++;await assert.rejects(out.profiles[0].load(),/changed/);
  assert.deepEqual(loaded,['main']);
});
test('Directory configuration verifies the live level 2 registry with account and Store scope',async()=>{
  const scope={account:'owner@example.com',sub:'one',store:'s',epoch:2},s={rootId:'s'};
  const user={googleSub:'one',adminLevel:2,status:'active'};
  const access={storeFolderId:'s',accessUsers:[user]};
  const api={setting:async()=>2,getGoogleIdentity:async()=>({email:scope.account,sub:scope.sub}),
    comparisonContext:async()=>({...scope}),findChildByAppProperty:async()=>({id:'access'}),
    fetchFileBlob:async()=>new Blob([JSON.stringify(access)])};
  vm.runInNewContext(extract('  async function directoryOwner(','  async function syncStoreConfig('),api);
  await api.directoryOwner(s,scope);
  for(const patch of [{status:'disabled'},{googleSub:'other'},{adminLevel:1},{adminLevel:0}]){
    access.accessUsers=[{...user,...patch}];await assert.rejects(api.directoryOwner(s,scope),/Level 2/);
  }
  access.accessUsers=[user];access.storeFolderId='different';await assert.rejects(api.directoryOwner(s,scope),/Level 2/);
  access.storeFolderId='s';await assert.rejects(api.directoryOwner(s,{...scope,epoch:1}),/Level 2/);
});

test('the Vehicle Profile Directory icon reads Store defaults and the exact vehicle, with a PDF fallback and scope check',async()=>{
  const scope={store:'dealer',account:'rep@example.org',epoch:4},button={},seen=[],opened=[];
  const directory=require('../lotkeys-directory.js');
  const api={window:{LotKeysDirectory:{...directory,preview:(...args)=>seen.push(args)},open:url=>opened.push(url)},
    $:()=>button,openToken:'token',modal:{open:true,dataset:{openToken:'token'}},directoryScope:{...scope},
    v:{id:'v1',stock:'A1',originalListingUrl:'https://example.org/only-A1',carfaxUrl:'https://example.org/history-A1',
      drive:{directoryPdfUrl:'https://example.org/file.pdf'}},viewer:{profileDisplayName:'Example Rep'},currentUserName:'rep',
    DriveSync:{config:async()=>({storeName:'Sample dealer',directoryStoreAddress:'Address 1',userName:'rep'}),
      getStoreLogoDataUrl:async()=>'data:image/png;base64,QQ==',comparisonContext:async()=>scope,
      directoryPhotos:async(v,s,u)=>[v.id,s.store,u]},toast:assert.fail};
  vm.runInNewContext(extract("    if($('#open-directory-link'))$('#open-directory-link').onclick=async()=>{","    const moreMediaBtn="),api);
  await button.onclick();
  const [info,,pdf,load]=seen[0];
  assert.equal(info.address,'Address 1');assert.equal(info.dealer,'Sample dealer');
  assert.equal(info.rep,'Example Rep');assert.equal(info.logo,'data:image/png;base64,QQ==');
  assert.equal(info.links[0][1],api.v.originalListingUrl);assert.equal(info.report,api.v.carfaxUrl);
  assert.deepEqual(await load(),['v1','dealer','rep']);
  pdf();assert.deepEqual(opened,[api.v.drive.directoryPdfUrl]);
  scope.epoch++;await button.onclick();assert.equal(seen.length,1);
});
