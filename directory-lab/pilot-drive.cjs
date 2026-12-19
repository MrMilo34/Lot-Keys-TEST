'use strict';
// Private adapter only. The server supplies current, independently approved
// records. Neither staff request bodies nor guest URLs supply a Drive file.
const validId=value=>typeof value==='string' && /^[A-Za-z0-9_-]{16,128}$/.test(value);
function restricted(r){
  return r.private || r.internal || r.customerVisible===false || r.shareable===false ||
    (r.visibility!==undefined && !['public','shareable'].includes(r.visibility));
}
function permitted(bound,record){
  if(!record || !bound?.store || !bound.vehicle || !bound.sender ||
     !bound.hash || !validId(bound.id) || record.id!==bound.id ||
     record.store!==bound.store || record.vehicle!==bound.vehicle ||
     record.hash!==bound.hash || record.source!==bound.source ||
     record.authorizedSender!==bound.sender || record.approved!==true ||
     record.signedOutVerified!==true || record.public!==true || record.trashed!==false ||
     restricted(record) || record.resourceKey || record.shortcutDetails ||
     (bound.kind==='document'
       ? record.mimeType!=='application/pdf' || !bound.parent || record.parent!==bound.parent ||
         record.bindingVerified!==true || record.kind!=='document'
       : !['video/mp4','video/webm','video/quicktime'].includes(record.mimeType)) ||
     !readerOnly(record))return false;
  if(bound.source==='profile')return !record.owner && !bound.owner;
  return bound.source==='more' && bound.owner===bound.sender && record.owner===bound.sender;
}
function reference(lookup,session,vehicle,row,more,kind='video'){
  if(!row || row.kind!==kind || !['video','document'].includes(kind) || row.public!==true || restricted(row) ||
     row.store!==session.store || row.vehicle!==vehicle || !validId(row.id))return null;
  const bound=Object.freeze({kind,parent:row.parent,id:row.id,hash:row.hash,store:row.store,vehicle:row.vehicle,
    sender:session.sub,owner:row.owner,source:more?'more':'profile'});
  // Do not retain a media loader, file contents, temporary credentials or a folder URL.
  return async()=>{
    try{return permitted(bound,await lookup(bound))?bound.id:null}
    catch{return null}
  };
}

// These are trusted, normalized owner-approved inventory records, never guest input.
// Require a complete, current snapshot of a dedicated customer-only folder.
// The approval is bound to both the approved revision and the exact set of files.
const types={
  photos:['image/jpeg','image/png','image/webp','image/avif','image/gif'],
  videos:['video/mp4','video/webm','video/quicktime'],
  documents:['application/pdf']
};
function readerOnly(record){
  if(!Array.isArray(record?.permissions))return false;
  const grants=record.permissions.filter(p=>p?.type==='anyone' && !p.deleted);
  return grants.length===1 && grants[0].role==='reader' && !grants[0].expirationTime &&
    grants[0].allowFileDiscovery!==true;
}
function folderReference(lookup,scope,vehicle,drive,kind){
  if(typeof lookup!=='function' || !Object.hasOwn(types,kind) || !scope?.sub || !scope.store || !vehicle)return null;
  const id=drive?.[kind+'FolderId'],parent=drive?.sharedFolderId;
  if(!validId(id)||!validId(parent)||id===parent ||
    Object.keys(types).filter(k=>drive[k+'FolderId']===id).length!==1)return null;
  const bound=Object.freeze({store:scope.store,sender:scope.sub,vehicle,kind,id,parent});
  function approved(row,expectedParent){
    return row && validId(row.id) && row.store===bound.store && row.vehicle===bound.vehicle &&
      row.authorizedSender===bound.sender && row.source==='profile' && !row.owner &&
      row.kind===kind && row.parent===expectedParent && row.approved===true &&
      row.public===true && row.signedOutVerified===true && row.trashed===false &&
      !restricted(row) && !row.resourceKey && !row.shortcutDetails && readerOnly(row);
  }
  let initial;
  return async()=>{
    try{
      const data=await lookup(bound);
      const folder=data?.folder,files=data?.files;
      if(data?.complete!==true || data?.bindingVerified!==true || !approved(folder,parent) ||
         folder.id!==id || folder.customerOnly!==true ||
         folder.mimeType!=='application/vnd.google-apps.folder' ||
         !Array.isArray(files) || !files.length || new Set(files.map(f=>f.id)).size!==files.length ||
         !files.every(f=>approved(f,id) && types[kind].includes(f.mimeType) &&
           typeof f.hash==='string' && f.hash.length && f.hash===f.approvedHash))return null;
      const version=JSON.stringify(files.map(f=>[f.id,f.hash]).sort((a,b)=>a[0]<b[0]?-1:1));
      if(initial===undefined)initial=version;
      return initial===version?id:null;
    }catch{return null}
  };
}
module.exports={reference,permitted,folderReference,readerOnly};
