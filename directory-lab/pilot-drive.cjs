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
     !['video/mp4','video/webm','video/quicktime'].includes(record.mimeType) ||
     !Array.isArray(record.permissions) ||
     !record.permissions.some(p=>p.type==='anyone' && p.role==='reader' && !p.deleted && !p.expirationTime))return false;
  if(bound.source==='profile')return !record.owner && !bound.owner;
  return bound.source==='more' && bound.owner===bound.sender && record.owner===bound.sender;
}
function reference(lookup,session,vehicle,row,more){
  if(!row || row.kind!=='video' || row.public!==true || restricted(row) ||
     row.store!==session.store || row.vehicle!==vehicle || !validId(row.id))return null;
  const bound=Object.freeze({id:row.id,hash:row.hash,store:row.store,vehicle:row.vehicle,
    sender:session.sub,owner:row.owner,source:more?'more':'profile'});
  // Do not retain a media loader, file contents, temporary credentials or a folder URL.
  return async()=>{
    try{return permitted(bound,await lookup(bound))?bound.id:null}
    catch{return null}
  };
}
module.exports={reference,permitted};
