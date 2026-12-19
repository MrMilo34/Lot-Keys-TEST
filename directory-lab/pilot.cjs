'use strict';
// Private, synthetic, process-local HTTP pilot. Run only from checkout root.
// External TLS is a separate staging decision. Never derive an origin from headers.
const http=require('node:http'),{randomBytes}=require('node:crypto'),{readFileSync}=require('node:fs');
const {bundle}=require('../tools/package-directory-integrated.cjs');
const {media,resolveFixture}=require('./pilot-fixtures.cjs');
const token=()=>randomBytes(16).toString('base64url'),read=file=>readFileSync(file,'utf8');
const stage='https://directory-test.lot-keys.ca';
const sampleAccounts=['alex','sam','other'];
const login='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>LotKeys staff test</title><h1>Private LotKeys pilot</h1><p>Synthetic staff access only</p><form action="/staff/login" method="post"><label>One-time test code <input required type="password" autocomplete="off" name="code"></label><button>Open Inventory</button></form>';
const missing='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Directory unavailable</title><p>This Directory is unavailable or has expired.</p>';
function publicShell(){
  const source=read('lotkeys-directory.js');
  // Only the public renderer. No staff scripts or account bootstrap on guest requests.
  const render=source.slice(source.indexOf('  function https('),source.indexOf('  // Never infer'))+
    source.slice(source.indexOf('  function mountGallery('),source.indexOf('  // Reserved for'))+
    '\nwindow.renderDirectory=render;\n';
  const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>Vehicle Directory</title><link rel="stylesheet" href="/page.css"></head><body>'+
    '<p class="sample">LOTKEYS &nbsp; / &nbsp; SYNTHETIC VEHICLE PREVIEW</p><article>Opening vehicle…</article>'+
    read('directory-lab/civic-map.html')+'<script src="/viewer.js"></script></body></html>';
  return {html,js:render+read('directory-lab/pilot-guest.js'),
    css:read('lotkeys-directory.css').split('.lk-staff-row')[0]+'\nbody{margin:0;background:#eef4f2}.sample{text-align:center;color:#30534b;font:600 11px system-ui;letter-spacing:.1em;padding:6px}'};
}
function bytes(req,res,file){
  const n=file.body.length,range=req.headers.range;
  let start=0,end=n-1;
  if(range){
    const m=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(m && (m[1]||m[2])){
      if(!m[1])start=Math.max(0,n-Number(m[2]));
      else{start=Number(m[1]);if(m[2])end=Math.min(Number(m[2]),end)}
    }else start=n;
    if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+n});return res.end()}
    res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+n);
  }
  res.writeHead(range?206:200,{'Content-Type':file.type,'Content-Length':end-start+1,
    'Content-Disposition':'inline','Accept-Ranges':'bytes'});
  res.end(file.body.subarray(start,end+1));
}
async function body(req){
  const n=Number(req.headers['content-length']);
  if(!Number.isInteger(n)||n<1||n>768)throw Error();
  let value='';req.setEncoding('utf8');
  for await(const chunk of req){value+=chunk;if(value.length>768)throw Error()}
  return value;
}
async function start({port=0,origin='',now=Date.now,drive=null,tls=null}={}){
  if(origin && (drive||tls))throw Error('Drive rehearsal is loopback only');
  if(origin && origin!==stage)throw Error('Unapproved origin');
  if(origin && !port)throw Error('Set a fixed loopback port behind the isolated HTTPS proxy');
  const assets=media(),resolve=resolveFixture(drive),shell=publicShell();
  const codes=new Map(),sessions=new Map(),shares=new Map();
  const ttl=30*60*1000,invites={};
  for(const account of sampleAccounts){
    assets(account);
    const code=token();codes.set(code,{account,until:now()+600000});invites[account]=code;
  }
  function purge(){
    for(const table of [codes,sessions,shares])for(const [id,x] of table)if(x.until<=now())table.delete(id);
  }
  const timer=setInterval(purge,30000);timer.unref();
  const transport=tls?require('node:https'):http;
  const server=transport.createServer({...tls,requestTimeout:10000,headersTimeout:8000},async(req,res)=>{
    const path=req.url,method=req.method,get=method==='GET'||method==='HEAD';
    const staff=path.startsWith('/staff/');
    res.setHeader('Referrer-Policy',staff?'same-origin':'no-referrer');
    res.setHeader('Cache-Control','private, no-store, max-age=0');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' "+(staff?"'unsafe-inline'":"")+
      (drive && !staff?"; frame-src https://drive.google.com/file/d/":"")+"; style-src 'self' 'unsafe-inline'; connect-src 'self'; media-src 'self' blob:; img-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const send=(status,value='',mime='text/html; charset=utf-8')=>{res.writeHead(status,{'Content-Type':mime});res.end(value)};
    const json=(status,data)=>send(status,JSON.stringify(data),'application/json');
    const gone=()=>send(404,missing);
    try{
      if(req.headers.host!==new URL(origin).host || (!get && req.headers.origin!==origin))return send(403);
      purge();
      if(staff){
        const sid=/(?:^|; *)lkPilot=([A-Za-z0-9_-]{22})(?:;|$)/.exec(req.headers.cookie||'')?.[1];
        const session=sessions.get(sid);
        if(path==='/staff/login' && method==='POST'){
          const code=new URLSearchParams(await body(req)).get('code'),invite=codes.get(code);
          if(!invite || invite.until<=now())return send(403);
          codes.delete(code);sessions.delete(sid);
          const id=token();
          sessions.set(id,{account:invite.account,binding:token(),until:now()+3600000});
          res.setHeader('Set-Cookie','lkPilot='+id+'; HttpOnly; SameSite=Strict; Path=/staff/; Max-Age=3600'+(origin===stage||tls?'; Secure':''));
          res.setHeader('Location','/staff/');return send(303);
        }
        if(path==='/staff/'&&get){
          if(!session)return send(200,login);
          const {account,binding}=session;
          return send(200,bundle(null,{...assets(account),account,binding}));
        }
        if(!session || req.headers['x-pilot-session']!==session.binding)return send(403);
        const owns=x=>x && x.account===session.account;
        if(path==='/staff/shares' && get)
          return json(200,[...shares.values()].filter(owns).map(({handle,until})=>({handle,until})));
        if(path==='/staff/shares' && method==='POST'){
          if(req.headers['content-type']!=='application/json')return send(415);
          const input=JSON.parse(await body(req));
          if(!input || Object.keys(input).sort().join(',')!=='includeFacebook,vehicle' ||
            typeof input.includeFacebook!=='boolean'||typeof input.vehicle!=='string')return send(400);
          const {vehicle,includeFacebook}=input,{account,binding}=session;
          if(shares.size>=30)return send(429);
          let snapshot;
          try{snapshot=await resolve(account,assets(account),vehicle,includeFacebook)}catch{return send(403)}
          if(sessions.get(sid)!==session||session.until<=now()||shares.size>=30)return send(409);
          const key=token(),handle=token(),until=now()+ttl;
          shares.set(key,{...snapshot,account,handle,until});
          return json(201,{token:key,handle,until,vehicle,includeFacebook,ready:true,binding});
        }
        const del=path.match(/^\/staff\/shares\/([\w-]{22})$/);
        if(del && method==='DELETE'){
          for(const [key,x] of shares)if(x.handle===del[1] && owns(x)){shares.delete(key);return json(200,{revoked:true})}
        }
        return gone();
      }
      if(!get)return gone();
      if(path==='/viewer.js')return send(200,shell.js,'text/javascript');
      if(path==='/page.css')return send(200,shell.css,'text/css');
      const m=/^\/d\/([\w-]{22})(?:\/(details|status|documents\/(?:0|[1-9]\d{0,4})|[pve]\/[0-9]))?$/.exec(path);
      const entry=m && shares.get(m[1]);
      if(!entry || entry.until<=now())return gone();
      if(!m[2])return send(200,shell.html);
      if(m[2]==='status')return send(204);
      if(m[2]==='details'){
        // Keep slot numbers stable so a revoked document can never alias another.
        const documents=[];
        for(const [slot,doc] of entry.documents.entries()){
          if(entry.details.drive){
            if(await doc.ref())documents.push({more:doc.more,slot});
          }else documents.push({more:doc.more,sample:doc.more?
            'Sample · '+entry.details.info.rep+' · Additional vehicle notes':'Sample · Dealership inspection summary'});
        }
        if(shares.get(m[1])!==entry || entry.until<=now())return gone();
        return json(200,{...entry.details,documents,remaining:entry.until-now()});
      }
      if(m[2].startsWith('documents/')){
        const doc=entry.documents[Number(m[2].split('/')[1])];
        const id=entry.details.drive && doc && await doc.ref();
        if(!id || shares.get(m[1])!==entry || entry.until<=now())return gone();
        res.setHeader('Location','https://drive.google.com/file/d/'+id+'/view');
        return send(302);
      }
      if(m[2][0]==='e'){
        const ref=entry.refs?.[Number(m[2][2])];
        const file=ref && await ref();
        if(!file || shares.get(m[1])!==entry || entry.until<=now())return gone();
        return json(200,{file});
      }
      const item=entry[m[2][0]][Number(m[2][2])];
      return item?bytes(req,res,item):gone();
    }catch{return send(400)}
  });
  server.on('close',()=>{clearInterval(timer);sessions.clear();codes.clear();shares.clear()});
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok)});
  if(!origin)origin=(tls?'https':'http')+'://127.0.0.1:'+server.address().port;
  return {server,origin,invites};
}
module.exports={start};
if(require.main===module){
  if(!process.stdout.isTTY)throw Error('Use a private interactive terminal for temporary staff codes');
  start({port:Number(process.env.LK_PORT||0),origin:process.env.LK_PILOT_ORIGIN||''}).then(({origin,invites})=>{
    console.log('Private synthetic staff test only',origin+'/staff/');
    console.log('One-time access codes expire in ten minutes. Keep private.',invites);
  });
}
