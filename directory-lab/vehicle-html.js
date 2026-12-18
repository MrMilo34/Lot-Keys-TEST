'use strict';
// Private sync adapter. No Drive transport, share links or permission changes.
// A trusted backend must provide a serialized, conditional transaction and
// independently attest the exact public fields for the current official PDF.
const {project}=require('../lotkeys-directory.js');
const folder='application/vnd.google-apps.folder',name='Vehicle Info Directory.html';
const role='vehicleInfoDirectoryHtml',pdfRole='vehicleInfoDirectoryPdf';
function check(condition,reason){if(!condition)throw new Error(reason)}
const id=value=>typeof value==='string' && /^[\w-]+$/.test(value);
function field(file,key){
  const values=[file.properties?.[key],file.appProperties?.[key]].filter(x=>x!=null);
  check(new Set(values).size<=1,'conflicting-tags');
  return values[0];
}
function verify(file,expected,mime,parent,key){
  check(file && file.id===expected && file.mimeType===mime && file.trashed===false &&
    file.parents?.length===1 && file.parents[0]===parent,'wrong-path');
  const store=field(file,'lotkeysStoreId'),vehicle=field(file,'lotkeysVehicleId');
  check((store==null || store===key.store) && (vehicle==null || vehicle===key.vehicle),'wrong-identity');
  for(const tags of [file,file.appProperties,file.properties]){
    if(!tags)continue;
    check(!Object.keys(tags).some(k=>/sender|contributionUser|listingAsset|private|internal|staffOnly/i.test(k)) &&
      (!tags.visibility || ['public','shareable'].includes(tags.visibility)),'restricted');
  }
}
// Only fully enumerated effective audiences are accepted. No inferred access
// from a URL, local share preference, or permissions missing on shared drives.
function audience(file,publicEnabled){
  check(file.accessComplete===true && Array.isArray(file.permissions) && file.permissions.length,'unknown-access');
  const readers=new Set();
  for(const p of file.permissions){
    check(p && !p.deleted && !p.expirationTime && !p.pendingOwner &&
      ['reader','commenter','writer','owner','fileOrganizer','organizer'].includes(p.role),'unknown-access');
    if(p.type==='anyone'){
      check(publicEnabled===true && p.role==='reader' && p.allowFileDiscovery===false,'public-access');
      readers.add('anyone');
    }else{
      check(['user','group'].includes(p.type) && id(p.id),'unknown-access');
      readers.add(p.type+':'+p.id);
    }
  }
  return readers;
}
function common(v,c){
  const info=project(v,{},c);
  const external=value=>{
    if(!value)return '';
    const u=new URL(value);
    return /(^|\.)(google\.com|googleusercontent\.com|googleapis\.com|goo\.gl)$/i.test(u.hostname) ||
      u.search || u.hash || u.port || u.hostname.endsWith('.') ? '' : u.href;
  };
  return {store:info.dealer,title:info.title,stock:info.stock,mileage:info.mileage,
    address:info.address,listing:external(info.links[0]?.[1]),report:external(info.report)};
}
const escape=value=>value.replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
function documentFor(data){
  const link=(url,title)=>url?'<a rel="noreferrer noopener" href="'+escape(url)+'">'+title+' ↗</a>':'';
  const details=[data.stock && 'Stock #'+data.stock,data.mileage].filter(Boolean).join(' · ');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><meta name="referrer" content="no-referrer">'+
    '<title>'+escape(data.title)+'</title><style>body{background:#eef5f2;color:#153b32;font:16px/1.5 system-ui;margin:6vw auto;max-width:36rem;padding:1rem;overflow-wrap:anywhere}main{background:white;border-radius:18px;overflow:hidden}header{background:#14624e;color:white;font-weight:650;padding:1.25rem}section{padding:1.25rem}h1{font-size:1.75rem;line-height:1.2;margin:0}a{display:block;color:#11604f;padding:1rem 0;border-top:1px solid #dae8e4}footer{margin-top:1rem}</style></head>'+
    '<body><main><header>'+escape(data.store || 'Vehicle Directory')+'</header><section><h1>'+escape(data.title)+'</h1><p>'+escape(details)+'</p>'+
    link(data.listing,'Vehicle Listing')+link(data.report,'View CARFAX')+
    (data.address?'<footer>'+escape(data.address)+'</footer>':'')+'</section></main></body></html>';
}
function storage(drive){
  return async function archive({v,s,c,scope,current,resolveDirectoryPdf}){
    const d=v.drive,key={store:scope.store,inventory:s.inventoryId,vehicle:v.id,profile:d.profileFolderId,
      shared:d.sharedFolderId,pdf:d.directoryPdfId};
    if(!Object.values(key).every(id) || new Set(Object.values(key)).size!==6 ||
      v.shareWarning || d.nativeFinalizationPending || !await current())return {status:'blocked',reason:'incomplete'};
    const data=common(v,c),publicEnabled=c.publicShareEnabled===true;
    let attempted=false;
    try{
      return await drive.transaction(key,scope,async tx=>{
        check(tx.authorized===true && tx.complete===true,'unverified');
        const {inventory,profile,shared,files}=tx;
        verify(inventory,key.inventory,folder,key.store,key);
        verify(profile,key.profile,folder,key.inventory,key);
        verify(shared,key.shared,folder,key.profile,key);
        check(field(inventory,'lotkeysRole')==='inventory' && field(profile,'lotkeysVehicleId')===key.vehicle &&
          field(profile,'lotkeysRole')==='vehicleProfile','wrong-vehicle');
        const sharedTag=field(shared,'lotkeysVehicleShared'),sharedRole=field(shared,'lotkeysRole');
        check((sharedTag==null || sharedTag===key.vehicle) && (sharedRole==null || sharedRole==='vehicleShared') &&
          (sharedTag===key.vehicle || (sharedRole==='vehicleShared' && field(shared,'lotkeysVehicleId')===key.vehicle)),'wrong-shared');
        const readers=audience(shared,publicEnabled);
        const {preferred:pdf,candidates}=resolveDirectoryPdf(v,files);
        check(candidates.length===1 && files.filter(f=>f.name==='Vehicle Info Directory.pdf' ||
          field(f,'lotkeysRole')===pdfRole).length===1,'ambiguous-pdf');
        verify(pdf,key.pdf,'application/pdf',key.shared,key);
        check(field(pdf,'lotkeysRole')===pdfRole && field(pdf,'lotkeysVehicleId')===key.vehicle,'unverified-pdf');
        const approved=audience(pdf,publicEnabled);
        check([...readers].every(r=>approved.has(r)),'broader-audience');
        // Trusted metadata stays outside the file. Never serialize a preview,
        // links to Drive, a session, a creator, uploads, or customer selections.
        check(tx.approvedPdfVersion && tx.approvedPdfVersion===pdf.version &&
          Object.keys(data).every(k=>tx.approvedCommon?.[k]===data[k]),'unapproved-content');
        const copies=files.filter(f=>f.name===name || field(f,'lotkeysRole')===role);
        check(copies.length<=1,'ambiguous-html');
        const prior=copies[0];
        if(prior){
          check(prior.id===tx.registeredCommonId && id(prior.id) && !Object.values(key).includes(prior.id) &&
            prior.name===name && prior.capabilities?.canEdit===true && prior.version,'foreign-html');
          verify(prior,prior.id,'text/html',key.shared,key);
          check(field(prior,'lotkeysRole')===role && field(prior,'lotkeysVehicleId')===key.vehicle &&
            field(prior,'lotkeysStoreId')===key.store && field(prior,'lotkeysAudience')==='common','foreign-html');
          check([...audience(prior,publicEnabled)].every(r=>readers.has(r)),'extra-readers');
        }else check(tx.registeredCommonId===null && shared.capabilities?.canAddChildren===true,'unwritable');
        const html=documentFor(data);
        check(await current() && s.rootId===key.store && v.id===key.vehicle && v.drive===d &&
          d.sharedFolderId===key.shared && d.profileFolderId===key.profile && d.directoryPdfId===key.pdf &&
          JSON.stringify(common(v,c))===JSON.stringify(data),'stale');
        if(prior && prior.content===html)return {status:'unchanged',id:prior.id};
        // commit must atomically recheck the read set (including audience and
        // entitlement), enforce one registered sibling and verify the bytes.
        attempted=true;
        const receipt=await tx.commit({parent:key.shared,name,mimeType:'text/html',content:html,
          replace:prior?{id:prior.id,version:prior.version}:null,appProperties:{lotkeysRole:role,
            lotkeysAudience:'common',lotkeysStoreId:key.store,lotkeysVehicleId:key.vehicle}});
        if(receipt?.verified!==true || !id(receipt.id) || Object.values(key).includes(receipt.id) ||
          (prior && prior.id!==receipt.id) || receipt.parent!==key.shared || !await current())return {status:'unconfirmed'};
        return {status:prior?'updated':'created',id:receipt.id};
      });
    }catch(e){return attempted?{status:'unconfirmed'}:{status:'blocked',reason:e.message}}
  };
}
module.exports={storage};
