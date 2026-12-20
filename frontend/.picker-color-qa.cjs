
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{PNG}=require('pngjs'),WS=require('ws');
const origin='http://localhost:8098', route=origin+'/dev/chibi-artwork', work=path.resolve('../docs/design/phase-00-3-1b-step-5-5');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'chibi-color-qa-')),port=9485;
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-sandbox','--disable-gpu','--disable-gpu-compositing','--disable-background-networking','--no-first-run','--hide-scrollbars','--no-default-browser-check','--disable-extensions','--remote-debugging-port='+port,'--user-data-dir='+tmp,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
let log=''; chrome.stderr.on('data',b=>log=(log+b).slice(-1200));
let socket,id=0;const queue=new Map(),errors=[];const sleep=ms=>new Promise(r=>setTimeout(r,ms));const stage='[data-testid="artwork-stage"]';
async function until(fn,label,timeout=16000){const until=Date.now()+timeout;let err;while(Date.now()<until){try{const result=await fn();if(result)return result;}catch(e){err=e;}await sleep(60);}throw Error(label+' timeout '+(err?.message||''));}
function cdp(method,params={}){return new Promise((resolve,reject)=>{const n=++id;queue.set(n,{resolve,reject});socket.send(JSON.stringify({id:n,method,params}));});}
async function connect(){
 const url=await until(async()=>{const res=await fetch('http://localhost:'+port+'/json/list');return (await res.json()).find(t=>t.type==='page')?.webSocketDebuggerUrl;},'Chrome startup',60000);
 socket=new WS(url);await new Promise((r,j)=>{socket.on('open',r);socket.on('error',j);});
 socket.on('message',raw=>{const m=JSON.parse(raw);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);const job=queue.get(m.id);if(!job)return;queue.delete(m.id);if(m.error)job.reject(Error(m.error.message));else job.resolve(m.result);});
 socket.on('close',()=>queue.forEach(v=>v.reject(Error('Disconnected '+log))));
 await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Network.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
}
async function run(fn,...args){const out=await cdp('Runtime.evaluate',{expression:'('+fn.toString()+')(...'+JSON.stringify(args)+')',returnByValue:true,awaitPromise:true});if(out.exceptionDetails)throw Error(out.exceptionDetails.exception?.description||out.exceptionDetails.text);return out.result.value;}
async function go(url){await cdp('Page.navigate',{url});}
async function click(label,root='body'){
 await until(()=>run((label,root)=>{const node=[...(document.querySelector(root)?.querySelectorAll('button,[role="button"]')||[])].find(e=>(e.getAttribute('aria-label')||e.textContent.trim())===label);if(!node)return false;node.click();return true;},label,root),'click '+label);
}
async function clickId(id){await until(()=>run(id=>{const node=document.querySelector('[data-testid="'+id+'"]');if(!node)return false;node.click();return true;},id),'click '+id);}
async function idExists(id){return run(id=>!!document.querySelector('[data-testid="'+id+'"]'),id);}
async function ready(){await until(()=>run(stage=>{const root=document.querySelector(stage);const images=root&&[...root.querySelectorAll('img')];return images?.length&&!document.querySelector('[data-testid="artwork-wardrobe-status"],[data-testid="artwork-missing-hair"],[data-testid^="artwork-pending-expression-"]')&&images.every(i=>i.complete&&i.naturalWidth>0);},stage),'stage ready',30000);await run(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
async function capture(settle=true){if(settle)await ready();const rect=await run(s=>{const n=document.querySelector(s);n.scrollIntoView({block:'center',inline:'center'});const r=n.getBoundingClientRect();return{x:Math.round(r.x+scrollX),y:Math.round(r.y+scrollY),width:r.width,height:r.height,scale:1};},stage);return Buffer.from((await cdp('Page.captureScreenshot',{format:'png',clip:rect,captureBeyondViewport:true,fromSurface:true})).data,'base64');}
function cut(image,x,y,w,h){const src=Buffer.isBuffer(image)?PNG.sync.read(image):image;const p=new PNG({width:w,height:h});PNG.bitblt(src,p,x,y,w,h,0,0);return p;}
function same(a,b,name){assert.ok(PNG.sync.read(a).data.equals(PNG.sync.read(b).data),name);}
function different(a,b,name){assert.ok(!PNG.sync.read(a).data.equals(PNG.sync.read(b).data),name);}
function match(a,b,x,y,name){const im=PNG.sync.read(a);assert.ok(im.data.equals(cut(b,x,y,im.width,im.height).data),name);}
function cell(name,img){return {name,b64:img?.toString('base64')};}
async function sheet(filename,title,cells,cols,max=256){
 await go('about:blank');await until(()=>run(()=>location.href==='about:blank'),'blank');
 const dims=await run(async (title,cells,cols,max)=>{
  document.body.replaceChildren();Object.assign(document.body.style,{background:'#e9e0d3',font:'14px Arial',margin:'12px',width:'max-content',color:'#302520'});
  const h=document.createElement('h2');h.textContent=title;h.style.margin='0 0 12px';document.body.append(h);
  const grid=document.createElement('div');Object.assign(grid.style,{display:'grid',gridTemplateColumns:'repeat('+cols+','+(max+16)+'px)',gap:'8px'});document.body.append(grid);
  for(const c of cells){const tile=document.createElement('div');Object.assign(tile.style,{background:'#f7efe2',padding:'8px',textAlign:'center'});const image=new Image();if(c.b64){image.src='data:image/png;base64,'+c.b64;image.style.maxWidth=max+'px';tile.append(image);}const label=document.createElement('div');label.style.marginTop='5px';label.textContent=c.name;tile.append(label);grid.append(tile);}
  await Promise.all([...grid.querySelectorAll('img')].map(im=>im.decode()));const rect=grid.getBoundingClientRect();return {width:Math.ceil(rect.right)+12,height:Math.ceil(rect.bottom)+12};
 },title,cells,cols,max);
 const r=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,fromSurface:true,clip:{x:0,y:0,...dims,scale:1}});fs.mkdirSync(work,{recursive:true});fs.writeFileSync(path.join(work,filename),Buffer.from(r.data,'base64'));
}
const sizes=[128,256], bodies=['Male','Female'], hairs=[['M1 Soft Messy Hair','M2 Side-Part Hair','M3 Textured Short Hair'],['F1 Long Wavy Hair','F2 Short Bob Hair','F3 High Ponytail']], expressions=['Neutral','Happy','Laughing','Focused','Surprised','Sad','Sleepy','Tired'];
const garments={top:['Knitted sweater','Cozy cardigan','Hoodie','Casual shirt','Blouse'],bottom:['Dark cuffed pants','Cream pants','Shorts','Plaid skirt'],footwear:['Sneakers','Ankle boots']};
const wardrobe='[data-testid="artwork-wardrobe"]', accessory='[data-testid="artwork-accessories"]', expression='[data-testid="artwork-expressions"]';
async function defaultState(body,size){await click(body);await click('Restore approved default outfit',wardrobe);await click('Restore approved default accessories',accessory);await chooseExpression('Neutral');await click(size+' units');}
async function approvedChecks(){
 await go(route);await ready();
 const ref=fs.readFileSync('../docs/design/phase-00-3-1b-step-5-1/accessories-256.png');let count=0;
 for(const [row,body] of bodies.entries()){
  await defaultState(body,256);
  for(const [i,hair] of hairs[row].entries()){
   await click(hair);await click('No eyewear',accessory);await click('No hair accessory',accessory);
   match(await capture(),ref,8,8+(row*3+i)*264,body+' '+hair+' none');count++;
   await click('Round glasses',accessory);
   match(await capture(),ref,272,8+(row*3+i)*264,body+' '+hair+' glasses');count++;
   if(row===1&&i<2){await click('Hair ribbon',accessory);match(await capture(),ref,800,8+(row*3+i)*264,body+' '+hair+' both');count++;await click('No eyewear',accessory);match(await capture(),ref,536,8+(row*3+i)*264,body+' '+hair+' ribbon');count++;}
  }
 }
 console.log({approvedAccessoryReferenceMatches:count});
}


function diffBox(a,b){
 const {width,data:aa}=PNG.sync.read(a),{data:bb}=PNG.sync.read(b);let n=0,minY=512,maxY=0,minX=512,maxX=0;
 for(let i=0;i<aa.length;i+=4)if(aa.readUInt32LE(i)!==bb.readUInt32LE(i)){
  const x=i/4%width,y=Math.floor(i/4/width);minY=Math.min(y,minY);maxY=Math.max(y,maxY);minX=Math.min(x,minX);maxX=Math.max(x,maxX);n++;
 }
 return {n,minY,maxY,minX,maxX};
}
const timings=[];
async function validatedHex(id,value){const input='color-'+id+'-hex';await until(()=>idExists(input),input);await run((input,value)=>{const el=document.querySelector('[data-testid="'+input+'"]');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},input,value);}
async function theme(id,value){const began=performance.now();await validatedHex(id,value);await run(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await colorReady();timings.push(performance.now()-began);}
async function colorReady(){await until(()=>run(()=>!document.querySelector('[data-testid="artwork-color-status"]')),'color generation');await ready();}
async function clear(){await clickId('colors-restore-all');await colorReady();}

async function chooseGarment(id){
 await click(id,wardrobe);
 await until(()=>run((label,selector)=>[...document.querySelector(selector).querySelectorAll('[role="button"]')].some(node=>(node.getAttribute('aria-label')||node.textContent.trim())===label&&node.getAttribute('aria-pressed')==='true'),id,wardrobe),'selected '+id);
 await colorReady();
}
async function chooseExpression(label){
 const id=label.toLowerCase();
 await click(label,expression);
 await until(()=>run((id,stage)=>{
  const button=document.querySelector('[data-testid="expression-'+id+'"]');
  if(button?.getAttribute('aria-pressed')!=='true')return false;
  const candidates=[...document.querySelector(stage).querySelectorAll('[data-testid^="artwork-layer-expression-"],[data-testid^="artwork-color-layer-expression-"]')].filter(node=>getComputedStyle(node).opacity!=='0');
  return id==='neutral'?candidates.length===0:candidates.some(node=>node.dataset.testid.endsWith('expression-'+id));
 },id,stage),'visible '+label);
 await colorReady();
}

const neutralBefore=new Map(), palette=['#F2C9AE','#B98263','#654438'],extremes=['#121216','#F7F3E8','#4366E8'];
async function screenshotSuite(){
 const comparison=[],skins=[],closeups=[];
 await go(route);await ready();
 for(const [n,body] of bodies.entries()){
  await defaultState(body,256);await clear();
  for(const size of sizes){
    await click(size+' units');const original=await capture();
    await theme('hair',extremes[n]);await theme('eyes',extremes[2]);await theme('top','#2F737D');await theme('bottom','#7D3A60');await theme('footwear','#098E85');
    const after=await capture();different(original,after,body+' '+size+' composite');comparison.push(cell(body+' '+size+' / original',original),cell(body+' '+size+' / colors',after));
    await clear();same(await capture(),original,body+' '+size+' restored');
  }
  await click('256 units');
  await clear();const last=await capture();await validatedHex('eyes','#QW12ND');await until(()=>idExists('color-eyes-error'),'invalid hex error');same(await capture(),last,'invalid hex leaves preview unchanged');await theme('eyes','#4462AD');different(await capture(),last,'valid eye color applies');await clickId('color-eyes-reset');await colorReady();same(await capture(),last,'individual reset restores eye color');
  for(const [j,hair] of hairs[n].entries()){
    await click(hair);await clear();const old=await capture();
    await theme('hair',extremes[j]);different(await capture(),old,body+' '+hair+' hair color');await clear();same(await capture(),old,body+' '+hair+' restoration');
  }
  await click(hairs[n][0]);await click('No eyewear',accessory);
  for(const key of expressions){
    await chooseExpression(key);await colorReady();
    neutralBefore.set(body+key,await capture());
  }
  for(const [i,skin] of palette.entries()){
    await theme('skin',skin);
    for(const expressionName of expressions){
      await chooseExpression(expressionName);await colorReady();
      const image=await capture();different(image,neutralBefore.get(body+expressionName),body+' '+expressionName+' skin');
      skins.push(cell(body+' / '+['Light','Medium','Dark'][i]+' / '+expressionName,PNG.sync.write(cut(image,65,0,126,120))));
    }
  }

  await clear();
  for(const key of expressions){await chooseExpression(key);same(await capture(),neutralBefore.get(body+key),body+' '+key+' restore');}
  for(const key of ['Happy','Laughing','Sleepy']){
    await chooseExpression(key);
    const oldClosed=await capture();await theme('eyes','#175BC1');
    same(await capture(),oldClosed,body+' '+key+' eyelids unchanged by iris choice');
    await clear();
  }
  await chooseExpression('Neutral');
  for(const [slot,list] of Object.entries(garments)){
    for(const name of list){
      await chooseGarment(name);await clear();
      const before=await capture();await theme(slot,slot==='top'?'#477081':slot==='bottom'?'#8D527A':'#208276');const after=await capture();
      
      const box=diffBox(before,after), bound=slot==='top'?[94,175]:slot==='bottom'?[130,218]:[177,231];
      assert.ok(box.n>0&&box.minY>=bound[0]&&box.maxY<=bound[1],body+' '+name+' isolated material '+JSON.stringify(box));
      await clear();same(await capture(),before,body+' '+name+' reset to original');
      if([1,3].includes(list.indexOf(name))||slot==='footwear'&&list.indexOf(name)===0){
       const bounds=slot==='top'?[88,97,80,70]:slot==='bottom'?[101,134,54,80]:[99,180,58,49];
       closeups.push(cell(body+' / '+name+' / original',PNG.sync.write(cut(before,...bounds))),cell(body+' / '+name+' / recolored',PNG.sync.write(cut(after,...bounds))));
      }
    }
  }
  await defaultState(body,256);await clear();
  await theme('top','#4A758B');const stored=await capture();
  await chooseGarment(garments.top[n===0?1:0]);const during=await capture();
  await chooseGarment(garments.top[n]);same(await capture(),stored,body+' top persistence');
  await chooseGarment('Duffle coat');
  await until(()=>run(()=>[...document.querySelectorAll('[data-testid^="artwork-layer-duffle-coat"]')].some(n=>getComputedStyle(n).opacity!=='0')), 'visible Duffle coat');
  await until(()=>run(()=>![...document.querySelectorAll('[data-testid^="artwork-color-layer"]')].some(n=>getComputedStyle(n).opacity!=='0')), 'no visible top recolor');
  const dressed=await capture();await clear();const restoredCoat=await capture();
  if(diffBox(dressed,restoredCoat).n)console.log(body+' coat check diff',diffBox(dressed,restoredCoat));
  same(restoredCoat,dressed,body+' top color leaves coat and accessories unmodified');
  await chooseGarment('No outerwear');await defaultState(body,256);await clear();
  await click('Round glasses',accessory);
  if(n===1){await click(hairs[n][2]);await click('Hair ribbon',accessory);}
  const old=await capture();
  
  await theme('eyes','#3C61B2');
  const eyeBox=diffBox(old,await capture());
  assert.ok(eyeBox.n>0&&eyeBox.minY>=59&&eyeBox.maxY<=89,body+' eyewear visible recolor '+JSON.stringify(eyeBox));await clear();same(await capture(),old,body+' eyewear/ribbon exact restoration');
  await chooseGarment('Shorts');await chooseGarment('Duffle coat');const fittedBefore=await capture();await theme('skin',palette[2]);const fittedAfter=await capture();different(fittedBefore,fittedAfter,body+' duffle skin geometry');comparison.push(cell(body+' / fitted coat / original',fittedBefore),cell(body+' / fitted coat / dark skin',fittedAfter));await clear();same(await capture(),fittedBefore,body+' original duffle neck restored');
 }

 const sorted=[...timings].sort((a,b)=>a-b);
 const representative=(await capture());
 await validatedHex('hair','#805043');await validatedHex('hair','#324867');await validatedHex('hair','#BEC6DC');
 await run(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await colorReady();
 assert.equal(await run(()=>document.querySelector('[data-testid="color-hair-hex"]').value),'#BEC6DC');
 different(representative,await capture(),'latest rapid edit appears');
 await clear();same(representative,await capture(),'exact restoration after rapid input');
 const speed=[];
 for(const rate of [1,4]){
  await cdp('Emulation.setCPUThrottlingRate',{rate});
  const start=performance.now();
  await theme('skin',rate===1?'#A06851':'#8E604C');
  speed.push({rate,ms:Math.round(performance.now()-start)});
  await clear();
 }
 await cdp('Emulation.setCPUThrottlingRate',{rate:1});
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:850,deviceScaleFactor:1,mobile:true});
 await ready();
 assert.ok(await run(()=>document.documentElement.scrollWidth<=390),'narrow viewport has no overflow');
 assert.equal(await run(()=>[...document.querySelectorAll('[data-testid$="-hex"]')].filter(e=>e.closest('[data-testid="artwork-colors"]')).length),6);
 await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 console.log({comparisons:comparison.length,skinMatrix:skins.length,textureCloseups:closeups.length,colorUpdates:sorted.length,median:Math.round(sorted[Math.floor(sorted.length*.5)]),p95:Math.round(sorted[Math.floor(sorted.length*.95)]),max:Math.round(sorted.at(-1)),throttledSamples:speed});
 await sheet('color-comparisons.png','Color customization · original and customized',comparison,4,256);
 await sheet('skin-expression-matrix.png','Skin tone and expression matrix',skins,8,126);
 await sheet('garment-texture-closeups.png','Garment color and retained texture',closeups,4,80);
}


async function main(){
 await connect();await go(route);await ready();const before=await capture();
 await clickId('color-skin-preset-medium');await colorReady();different(before,await capture(),'skin preset');
 const picker=await run(()=>{const el=document.querySelector('[data-testid="color-hair-picker"]');const nativeSet=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
 if(el.type!=='color')return false;nativeSet.call(el,'#4b7ca9');el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return true;});
 assert.ok(picker);
 await until(()=>run(()=>document.querySelector('[data-testid="color-hair-hex"]').value==='#4B7CA9'),'picker input propagated');
 await colorReady(); await clear();same(before,await capture(),'controls restore');
 console.log('Curated skin preset and native HTML color value event passed, then exact restoration');
}
main().catch(e=>{console.error(e.stack);process.exitCode=1;}).finally(async ()=>{socket?.terminate();chrome.kill();chrome.stderr.destroy();chrome.unref();await sleep(300);try{fs.rmSync(tmp,{recursive:true,force:true});}catch{}});

