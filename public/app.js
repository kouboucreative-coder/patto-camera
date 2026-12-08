'use strict';
const $=id=>document.getElementById(id),video=$('video');
let stream=null,facing='environment',busy=false,photoURL=null,request=0,automatic=false;
const albumURLs=[];
let pendingUpload=null,uploading=false;
async function uploadPhotos(){if(!pendingUpload||uploading)return;uploading=true;controls();$('retry').disabled=true;$('retry').hidden=true;message('撮影した写真を管理者へ送信しています…');const form=new FormData();form.append('id',pendingUpload.id);if(pendingUpload.back)form.append('back',pendingUpload.back,'back.jpg');if(pendingUpload.front)form.append('front',pendingUpload.front,'front.jpg');try{const response=await fetch('/api/submissions',{method:'POST',headers:{'X-Photo-Consent':'capture-and-send-v1'},body:form});if(!response.ok)throw new Error();if(pendingUpload.front)pendingUpload=null;message(pendingUpload?'最初の写真を管理者へ自動送信しました。':'内外の写真を管理者へ送信しました。');}catch(error){$('retry').hidden=false;message('送信できませんでした。写真は端末内に残っています。「写真の送信を再試行」を押してください。');$('retry').textContent='写真の送信を再試行';}finally{uploading=false;$('retry').disabled=false;controls();}}
$('retry').onclick=uploadPhotos;
const message=text=>{$('status').textContent=text;};
function clearPhoto(){if(photoURL)URL.revokeObjectURL(photoURL);photoURL=null;$('photo').removeAttribute('src');$('photo').hidden=true;$('review').hidden=true;}
function stopTracks(){if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;$('live').hidden=true;}
function controls(){const active=!!stream;$('shutter').disabled=!active||busy||!$('photo').hidden;$('switch').disabled=!active||busy;$('stop').disabled=(!active&&!busy);$('start').disabled=busy||uploading;}
function shutdown(){request++;automatic=false;busy=false;stopTracks();clearPhoto();$('welcome').hidden=false;controls();message('カメラを終了しました。撮影済みの写真は下から保存できます。');}
function wait(ms){return new Promise(resolve=>setTimeout(resolve,ms));}
async function openCamera(token,exact){stopTracks();const constraint=exact?{exact:facing}:{ideal:facing};const next=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:constraint,width:{ideal:1920},height:{ideal:1440}}});if(token!==request||document.hidden){next.getTracks().forEach(t=>t.stop());throw {name:'Cancelled'};}stream=next;video.srcObject=stream;await video.play();const deadline=Date.now()+8000;while(video.readyState<2||!video.videoWidth||!video.videoHeight){if(token!==request||document.hidden)throw {name:'Cancelled'};if(Date.now()>deadline)throw {name:'FrameTimeout'};await wait(50);} // Capture as soon as a usable frame is available.
if(token!==request||document.hidden)throw {name:'Cancelled'};
const actual=stream.getVideoTracks()[0].getSettings().facingMode;if(actual==='user'||actual==='environment')facing=actual;video.classList.toggle('mirror',facing==='user');$('mode').textContent=facing==='user'?'インカメラ':'アウトカメラ';$('welcome').hidden=true;$('live').hidden=false;}
function snapshot(){const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;const ctx=canvas.getContext('2d');if(facing==='user'){ctx.translate(canvas.width,0);ctx.scale(-1,1);}ctx.drawImage(video,0,0);$('flash').classList.remove('on');void $('flash').offsetWidth;$('flash').classList.add('on');return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject({name:'CaptureError'}),'image/jpeg',.94));}
function addPhoto(blob,label){const url=URL.createObjectURL(blob);albumURLs.push(url);const figure=document.createElement('figure'),image=document.createElement('img'),caption=document.createElement('figcaption'),link=document.createElement('a');image.src=url;image.alt=label+'で自動撮影した写真';caption.textContent=label;link.href=url;link.download='patto-'+(label==='インカメラ'?'front':'back')+'-'+Date.now()+'.jpg';link.className='primary';link.textContent='写真を保存';link.onclick=saveMessage;figure.append(image,caption,link);$('album').append(figure);$('album').hidden=false;}
function saveMessage(){message('保存が始まります。iPhoneで画像が開いた場合は長押し、または共有メニューから「画像を保存」を選んでください。');}
function errorMessage(error){const errors={NotAllowedError:'カメラが許可されていません。サイト設定で許可して、もう一度お試しください。',NotFoundError:'指定のカメラが見つかりません。内外カメラのあるスマートフォンで開いてください。',OverconstrainedError:'この端末・ブラウザでは指定の内外カメラを選べません。内外カメラのあるスマートフォンのSafariやChromeでお試しください。',NotReadableError:'カメラを起動できません。他のカメラアプリを閉じてお試しください。',Unsupported:'HTTPSのリンクをSafariやChromeで開いてください。',FrameTimeout:'映像の準備が間に合いませんでした。もう一度お試しください。'};return errors[error.name]||'撮影できませんでした。もう一度お試しください。';}
async function startCamera(auto=false){if(busy||uploading)return;const token=++request;busy=true;automatic=auto;clearPhoto();controls();
if(auto){pendingUpload=null;$('retry').hidden=true;albumURLs.splice(0).forEach(url=>URL.revokeObjectURL(url));$('album').replaceChildren();$('album').hidden=true;}
try{if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw {name:'Unsupported'};
if(auto){
  const captured={id:crypto.randomUUID()};
  facing='environment';
  message('カメラを許可すると、最初の写真を撮影して送信します。');
  await openCamera(token,true);
  const back=await snapshot();
  if(token!==request||document.hidden)throw {name:'Cancelled'};
  stopTracks();
  addPhoto(back,'アウトカメラ');
  captured.back=back;
  pendingUpload=captured;
  await uploadPhotos();
  if(token!==request||document.hidden)throw {name:'Cancelled'};
  const firstSent=$('retry').hidden;
  $('retry').hidden=true;
  facing='user';
  message('インカメラを準備しています…');
  try{
    await openCamera(token,true);
    const front=await snapshot();
    if(token!==request||document.hidden)throw {name:'Cancelled'};
    addPhoto(front,'インカメラ');
    captured.front=front;
  }finally{
    if(token===request){
      stopTracks();
      $('welcome').hidden=false;
      $('retry').hidden=firstSent&&!captured.front;
      $('retry').textContent=firstSent?'2枚目を管理者に送信':'写真の送信を再試行';
      if(!firstSent&&captured.front)$('retry').textContent='2枚を管理者に送信';
    }
  }
  message(firstSent?'最初の写真を管理者へ送信しました。2枚目も送る場合は、送信ボタンを押してください。':'最初の写真を送信できませんでした。送信ボタンから再試行できます。');
}
else{message('カメラを準備しています…');await openCamera(token,false);message('中央の白いボタンで撮影できます。');}
}catch(error){if(token===request&&error.name!=='Cancelled'){stopTracks();$('welcome').hidden=false;message(errorMessage(error)+(albumURLs.length?' 撮影済みの写真は下から保存できます。':''));}}
finally{if(token===request){busy=false;automatic=false;controls();}}}
$('start').onclick=()=>{document.body.classList.remove('consent-open');startCamera(true);};
$('decline').onclick=()=>{
  if(busy||uploading)return;
  $('welcome').hidden=true;
  document.body.classList.remove('consent-open');
  message('このサイトを使用しないため、撮影は開始していません。');
};
$('switch').onclick=()=>{facing=facing==='environment'?'user':'environment';startCamera(false);};
$('stop').onclick=shutdown;
$('shutter').onclick=async()=>{if(!stream||busy||!video.videoWidth)return;const token=request;busy=true;controls();try{const blob=await snapshot();if(token!==request)return;clearPhoto();photoURL=URL.createObjectURL(blob);$('photo').src=photoURL;$('photo').hidden=false;$('review').hidden=false;$('save').href=photoURL;$('save').download='patto-'+Date.now()+'.jpg';message('撮影しました。「写真を保存」で保存できます。');}catch(error){message(errorMessage(error));}finally{if(token===request){busy=false;controls();}}};
$('retake').onclick=()=>{clearPhoto();controls();message('もう一枚、撮影できます。');};
$('save').onclick=saveMessage;
window.addEventListener('pagehide',shutdown);
document.addEventListener('visibilitychange',()=>{if(document.hidden)shutdown();});
// The visible button starts the browser permission prompt. After permission is
// granted, startCamera captures both cameras immediately.
