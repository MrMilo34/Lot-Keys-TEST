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
  assert.equal(project(car,user,store).links[0][1],'https://drive.google.com/drive/folders/photo');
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
