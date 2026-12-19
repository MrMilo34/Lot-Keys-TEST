'use strict';
const test=require('node:test');
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const read=p=>fs.readFileSync(require('node:path').join(__dirname,'..',p),"utf8"), html=read("index.html"),ad=read("directory-lab/integrated-fixture.js"),dir=require("../lotkeys-directory.js"),ls=require("../lotkeys-listing-storage.js");
const take=(s,a,b)=>{assert.ok(s.indexOf(a)>=0 && s.indexOf(b,s.indexOf(a))>s.indexOf(a));return s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)))};
const pre=[...['comparisonContext','workspaceIdsForAccount'].map(n=>html.split('\n').find(l=>l.includes('function '+n+'('))),take(html,'  async function directoryIdentity()','  async function syncListingAssets('),take(ad,'const FOLDER_MIME','// Supply approved synthetic history')].join('\n');
const handlers=take(html,"    if($('#open-directory-link'))$('#open-directory-link').onclick=async","    const moreMediaBtn=");
const reps=['alex','sam'];
const b=(s,type='image/png')=>new Blob([s],{type});
async function check(rep,baseOnly,dualListing){
 const seen=[],reads=[],other=rep==='alex'?'sam':'alex';
 const window={LotKeysListingStorage:ls,LotKeysDirectory:{...dir,preview:(...args)=>seen.push(args)}};
 const clips=['walk','extra-video-'+rep].map(s=>Buffer.from(s).toString('base64'));
 const controls={'#open-directory-link':{id:'open-directory-link'},'#copy-directory-link':{id:'copy-directory-link'},'#directory-fb-option':{hidden:false},'#directory-fb':{checked:false}};
 const ctx={window,Blob,atob,clips,rep,account:rep,sample:async i=>b(['front','back','more-'+rep,'fb-'+rep][i]),$:id=>controls[id],modal:{open:true,dataset:{openToken:'v'}},openToken:'v',toast:x=>{throw Error(x)}};
 const src=pre.replace('const listFiles=async query=>data.files.filter','const listFiles=async query=>(record(query),data.files).filter');
 ctx.record=q=>reads.push(q.split("'")[1]);
 const interfaceCode='(async()=>{'+src+'\ndata=await fixture(account); const v=data.vehicles[0],directoryScope=await comparisonContext();\n'+handlers+'\nreturn {data,fixture,v,go:()=>$("#copy-directory-link").onclick({currentTarget:$("#copy-directory-link")}),lookup:()=>existingListingPhotos(v.id,rep)};})()';
 const {data,v,go,lookup,fixture}=await vm.runInNewContext(interfaceCode,ctx);
 assert.equal(v.stock,'DEMO-12');assert.equal(v.createdByUserName,'alex');
 // Put both reps' trees in the same inventory to detect accidental traversal.
 const personal=['group','customer','personal','clips','sender-documents','repeat','different','hidden','fbgroup','fbphotos','listing-image'];
 const foreign=await fixture(other);
 const names=new Set(personal.concat('SyntheticMoreFile-'+other,'extra-'+other,'second-'+other));
 const rename=k=>names.has(k)?other+'-'+k:k;
 for(const row of foreign.files)if(names.has(row.id)||row.id.endsWith('-'+other))data.files.push({...row,id:rename(row.id),parents:row.parents.map(rename)});
 data.listings.push(...foreign.listings);
 if(dualListing && rep==='sam'){
   for(const row of foreign.files)if(['root-alex','dealer-alex','library-alex','fbgroup','fbphotos','listing-image'].includes(row.id)){
      const id=k=>k.replace(/-alex$/,'-sam');
      data.files.push({...row,id:id(row.id),parents:row.parents.map(id)});
   }
   data.listings.push({...foreign.listings[0],ownerUserName:'sam',id:'sam-post'});
   data.bytes['listing-image']=b('fb-sam');
 }
 if(baseOnly){delete data.settings.driveStoreStructure.moreId;delete data.user.drive.moreFolderId;data.files=data.files.filter(f=>!f.parents.includes('pine-more-'+rep))}

 const listing=await lookup();
 assert.equal(!!listing,rep==='alex'||dualListing);
 if(listing)assert.equal(listing.id,'fbphotos');
 controls['#directory-fb-option'].hidden=!listing;
 const copy=async()=>{await go();return seen.at(-1)[3]()};
 const bytes=async items=>Promise.all(Array.from(items,async i=>(await i.load()).text()));
 const expected=['front','back',...(baseOnly?[]:['more-'+rep])];
 const page=await copy();
 assert.equal(page.info.rep,rep==='alex'?'Alex Morgan':'Sam Lee');
 assert.deepEqual(await bytes(page.photos),expected);
 assert.deepEqual(await bytes(page.videos),['walk',...(baseOnly?[]:['extra-video-'+rep])]);
 const base='https://drive.google.com/file/d/SyntheticInspection01/view';
 const mine='https://drive.google.com/file/d/SyntheticMoreFile-'+rep+'/view';
 const urls=items=>Promise.all(Array.from(items,i=>i.load()));
 assert.deepEqual(await urls(page.documents),baseOnly?[base]:[base,mine]);
 assert.doesNotMatch(JSON.stringify(page),/SyntheticMoreFile|subject-|drive.google|example.invalid\/shared/);
 if(listing){
   controls['#directory-fb'].checked=true;
   const included=await copy();
   assert.equal(controls['#directory-fb'].checked,false);
   assert.deepEqual(await bytes((await copy()).photos),expected);
   assert.deepEqual(await bytes(included.photos),[...expected,'fb-'+rep]);
 }
 const inspection=data.files.find(f=>f.id==='SyntheticInspection01');
 inspection.permissions=[];
 // Also remove the duplicate so this really is a More-only case.
 data.files.find(f=>f.id==='SyntheticDuplicate01').trashed=true;
 await assert.rejects(page.documents[0].load(),/unavailable/);
 assert.deepEqual(await urls((await copy()).documents),baseOnly?[]:[mine]);
 if(!baseOnly){
   const personalDoc=data.files.find(f=>f.id==='SyntheticMoreFile-'+rep);
   personalDoc.appProperties.lotkeysContributionUser=other;
   await assert.rejects(page.documents[1].load(),/unavailable/);
   assert.equal((await copy()).documents.length,0);
 }
 assert.ok(!reads.some(k=>k==='pine-more-'+other || k.startsWith(other+'-') || k==='library-'+other));
 // Processor metadata may coexist with web markers only if both agree.
 const shared=data.files.find(f=>f.id==='shared');
 // The fixture also owns a duplicate of the front photo. Count by origin.
 const onlyPersonal=async()=>{
   const photos=(await copy()).photos;
   assert.deepEqual(await bytes(photos),baseOnly?[]:['more-'+rep,'front']);
   assert.ok(photos.every(item=>item.more));
 };
 shared.appProperties.lotkeysVehicleShared='different';
 await onlyPersonal();
 delete shared.appProperties.lotkeysVehicleShared;
 shared.properties.lotkeysStoreId='lake';
 assert.equal((await copy()).videos.length,baseOnly?0:1);
 delete shared.properties.lotkeysStoreId;
 data.files.push({...shared,id:'ambiguous-shared'});
 await onlyPersonal();
}
test('processor-created base is usable by its creator without a More folder',()=>check('alex',true,false));
test('same vehicle, second rep with no matching listing and sender-only documents',()=>check('sam',false,false));
for(const rep of reps)test('both reps have listings, per-copy choice and scoped files for '+rep,()=>check(rep,false,true));
