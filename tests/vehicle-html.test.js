'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const {storage}=require('../directory-lab/vehicle-html.js');
function part(a,b){const start=src.indexOf('  '+a+'(');assert.ok(start>0);return src.slice(start,src.indexOf('  '+b+'(',start))}
const code=part('function resolveDirectoryPdf','async function setAnyoneReader')+
  part('async function syncVehicleDirectory','async function syncVehicleState');
const folder='application/vnd.google-apps.folder';
function fixture(store='pine'){
  const s={inventoryId:store+'-inventory',rootId:store,workspaceEmail:'alex@example.invalid'};
  let scope={store,sub:'alex',account:s.workspaceEmail,epoch:1};
  const c={storeName:store+' Motors',directoryStoreAddress:'1 Square',publicShareEnabled:true};
  const v={id:'car',stock:'DEMO-12',storeFolderId:store,year:2024,make:'Honda',model:'CR-V',trim:'Sport',
    odometer:12345,originalListingUrl:'https://dealer.invalid/car',carfaxUrl:'https://drive.google.com/file/d/private',
    drive:{profileFolderId:store+'-profile',sharedFolderId:store+'-shared',directoryPdfId:store+'-pdf',
      lastDirectoryFingerprint:'fp',directoryPdfUrl:'https://drive.google.com/secret'},
    createdByUserName:'Creator',listingPhotos:['FB-SECRET'],moreMedia:['personal-secret'],notes:'internal data'};
  const file=(id,parent,appProperties,mimeType=folder)=>({id,parents:[parent],appProperties,mimeType,trashed:false,version:'1'});
  const inventory=file(s.inventoryId,store,{lotkeysRole:'inventory'});
  const profile=file(v.drive.profileFolderId,inventory.id,{lotkeysRole:'vehicleProfile',lotkeysVehicleId:'car'});
  const shared=file(v.drive.sharedFolderId,profile.id,{lotkeysVehicleShared:'car'});
  shared.capabilities={canAddChildren:true};
  const pdf=file(v.drive.directoryPdfId,shared.id,{lotkeysRole:'vehicleInfoDirectoryPdf',lotkeysVehicleId:'car'},'application/pdf');
  pdf.name='Vehicle Info Directory.pdf';pdf.content='original PDF';
  for(const x of [shared,pdf]){
    x.accessComplete=true;x.permissions=[{type:'user',role:'owner',id:'owner'},{type:'group',role:'reader',id:'staff'},
      {type:'anyone',role:'reader',allowFileDiscovery:false}];
  }
  const writes=[],pdfWrites=[],trash=[];
  const tx={authorized:true,complete:true,inventory,profile,shared,files:[pdf],registeredCommonId:null,
    approvedPdfVersion:'1',approvedCommon:{store:c.storeName,title:'2024 Honda CR-V Sport',stock:v.stock,
      mileage:'12,345 km',address:c.directoryStoreAddress,listing:v.originalListingUrl,report:''},
    commit:async change=>{
      assert.equal(change.parent,shared.id);assert.equal(change.mimeType,'text/html');
      const existing=tx.files.find(x=>x.id===tx.registeredCommonId);
      assert.deepEqual(change.replace,existing?{id:existing.id,version:existing.version}:null);
      writes.push(change);
      const row=existing || file(store+'-html',shared.id,change.appProperties,change.mimeType);
      if(!existing){tx.files.push(row);tx.registeredCommonId=row.id}
      Object.assign(row,{name:change.name,content:change.content,accessComplete:true,permissions:structuredClone(shared.permissions),
        capabilities:{canEdit:true},version:String(Number(row.version)+1)});
      return {id:row.id,parent:shared.id,verified:true};
    }};
  const drive={transaction:async(key,identity,run)=>{
    if(key.store!==store || identity.sub!==scope.sub)throw Error('binding');
    return run(tx);
  }};
  const ctx={directoryIdentity:async()=>({scope:{...scope}}),comparisonContext:async()=>({...scope}),
    connected:()=>true,setting:async()=>({...s}),structure:async()=>s,config:async()=>c,
    copyDriveFile:async()=>({id:'temp'}),docsBatchUpdate:async()=>{},linkTextsInDoc:async()=>{},
    replacePlaceholderWithImage:async()=>{},publicAssetUrl:x=>x,exportGoogleFileBlob:async()=>new Blob(['PDF']),
    listFiles:async()=>tx.files,qEscape:x=>x,trashFile:async id=>trash.push(id),
    upsertPdf:async(id,name,parent)=>{pdfWrites.push({id,name,parent});return pdf}};
  vm.runInNewContext(code,ctx);
  const sync=(enabled=true,force=false)=>ctx.syncVehicleDirectory(v,s,c,{id:'template'},force,'fp',enabled?storage(drive):null);
  const save=()=>ctx.saveVehicleHtml(v,s,c,storage(drive));
  return {v,s,c,pdf,scope,shared,tx,writes,pdfWrites,trash,drive,sync,save,ctx};
}
test('actual PDF generation selects its existing file and private save creates a common HTML sibling',async()=>{
  const f=fixture(),before=structuredClone(f.pdf);
  assert.equal((await f.sync(true,true)).status,'created');
  assert.deepEqual(f.pdfWrites,[{id:'pine-pdf',parent:'pine-shared',name:'Vehicle Info Directory.pdf'}]);
  assert.deepEqual(f.trash,['temp']);assert.deepEqual(f.pdf,before);
  const [html]=f.writes;
  assert.equal(html.name,'Vehicle Info Directory.html');assert.equal(html.parent,f.pdf.parents[0]);
  assert.match(html.content,/2024 Honda CR-V Sport/);assert.match(html.content,/12,345 km/);
  assert.match(html.content,/Vehicle Listing/);
  assert.doesNotMatch(html.content,/alex|Creator|FB-SECRET|secret|internal data|drive.google|pine-(shared|pdf)|<script|<video|Prepared by/i);
  assert.equal((await f.sync(false,true)).status,'disabled');assert.deepEqual(f.trash,['temp','temp']);
  assert.equal(f.writes.length,1);
});
test('two senders share only common bytes, retries are idempotent and exact Store IDs separate identical stock',async()=>{
  const a=fixture(),b=fixture('lake');
  assert.equal((await a.sync()).status,'created');a.s.workspaceEmail=a.scope.account='sam@example.invalid';a.scope.sub='sam';
  assert.equal((await a.sync()).status,'unchanged');assert.equal(a.writes.length,1);
  assert.equal((await b.sync()).id,'lake-html');assert.notEqual(b.writes[0].parent,a.writes[0].parent);
  a.v.odometer=20000;a.tx.approvedCommon.mileage='20,000 km';
  assert.equal((await a.sync()).status,'updated');assert.equal(a.writes[1].replace.id,'pine-html');
  assert.equal(a.tx.files.length,2);assert.equal(a.pdf.content,'original PDF');assert.deepEqual(a.pdfWrites,[]);
});
test('processor properties, staff-only audiences and HTML escaping',async()=>{
  const f=fixture();
  for(const x of [f.tx.inventory,f.tx.profile,f.shared,f.pdf]){x.properties=x.appProperties;delete x.appProperties}
  f.shared.properties={lotkeysRole:'vehicleShared',lotkeysVehicleId:'car'};
  f.c.publicShareEnabled=false;f.shared.permissions.pop();f.pdf.permissions.pop();
  f.c.storeName=f.tx.approvedCommon.store='<script>alert("staff")</script>';
  assert.equal((await f.sync()).status,'created');
  assert.match(f.writes[0].content,/&lt;script&gt;/);assert.doesNotMatch(f.writes[0].content,/<script>/);
});
test('no HTML writes with missing or conflicting identity, destination, ACL or approval',async()=>{
  for(const change of [
    f=>delete f.v.drive.directoryPdfId,f=>delete f.v.drive.sharedFolderId,f=>f.tx.files=[],
    f=>f.tx.files.push({...f.pdf,id:'other'}),f=>f.v.drive.directoryPdfId='alien',
    f=>f.v.storeFolderId='lake',f=>f.scope.store='lake',f=>f.scope.account='bob@example.invalid',
    f=>f.tx.inventory.parents=['lake'],f=>f.tx.profile.parents=['wrong'],f=>f.shared.parents=['wrong'],
    f=>f.shared.appProperties.lotkeysVehicleShared='car2',f=>f.pdf.parents=['other'],f=>f.pdf.trashed=true,
    f=>f.pdf.mimeType='text/html',f=>f.pdf.properties={lotkeysVehicleId:'wrong'},f=>f.pdf.appProperties={},
    f=>f.shared.permissions.push({type:'user',role:'reader',id:'extra'}),f=>f.pdf.permissions.pop(),
    f=>f.shared.permissions[2].role='writer',f=>f.c.publicShareEnabled=false,f=>delete f.shared.permissions,
    f=>f.pdf.accessComplete=false,f=>f.tx.authorized=false,f=>f.tx.complete=false,f=>f.tx.approvedPdfVersion='old',
    f=>f.v.stock='other',f=>f.shared.capabilities.canAddChildren=false,f=>f.tx.registeredCommonId='missing',
    f=>f.tx.files.push({name:'Vehicle Info Directory.html',id:'someone-else'}),
    f=>f.drive.transaction=async(k,s,run)=>{f.scope.epoch++;return run(f.tx)}
  ]){
    const f=fixture();change(f);const r=await f.save();assert.deepEqual(f.pdfWrites,[]);
    assert.equal(r.status,'blocked',String(change));assert.equal(f.writes.length,0,String(change));
  }
});
test('an existing sibling must be the registered editable common file without wider readers',async()=>{
  for(const change of [f=>f.tx.registeredCommonId='other',f=>f.tx.files[1].appProperties.lotkeysAudience='personal',
    f=>f.tx.files[1].properties={sender:'sam'},f=>f.tx.files[1].id=f.pdf.id,
    f=>f.tx.files[1].capabilities.canEdit=false,f=>f.tx.files.push({...f.tx.files[1],id:'copy'}),
    f=>f.tx.files[1].permissions.push({type:'user',role:'reader',id:'stranger'})]){
    const f=fixture();await f.sync();change(f);
    assert.equal((await f.sync()).status,'blocked',String(change));assert.equal(f.writes.length,1);
  }
});
test('unverified completion is never described as saved, default sync leaves the writer off',async()=>{
  const f=fixture();f.tx.commit=async()=>({verified:false});
  assert.equal((await f.sync()).status,'unconfirmed');
  f.tx.commit=async()=>{throw Error('timeout')};
  assert.equal((await f.sync()).status,'unconfirmed');
  assert.equal((await f.sync(false)).status,'disabled');assert.equal(f.writes.length,0);
});
