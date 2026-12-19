'use strict';
const destinations={sharedFolderId:'SyntheticSharedRoot00',photosFolderId:'SyntheticPhotosFolder',
  videosFolderId:'SyntheticVideosFolder',documentsFolderId:'SyntheticDocumentFolder'};
const sample={store:'pine',vehicle:'vehicle-pine',authorizedSender:'subject-alex',source:'profile',
  approved:true,signedOutVerified:true,public:true,trashed:false,
  permissions:[{type:'anyone',role:'reader',allowFileDiscovery:false}]};
function inventory(kind){
  const id=destinations[kind+'FolderId'];
  return {complete:true,bindingVerified:true,
    folder:{...sample,kind,id,parent:destinations.sharedFolderId,
      customerOnly:true,mimeType:'application/vnd.google-apps.folder'},
    files:[{...sample,kind,id:'SyntheticItem_'+kind,parent:id,hash:'current',approvedHash:'current',
      mimeType:{photos:'image/png',videos:'video/webm',documents:'application/pdf'}[kind]}]};
}
module.exports={destinations,inventory};
