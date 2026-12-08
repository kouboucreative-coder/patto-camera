'use strict';
const $=id=>document.getElementById(id);
const video=$('video');let stream=null,facing='environment',busy=false,photoURL=null,request=0;
const message=text=>{$('status').textContent=text;};
function clearPhoto(){if(photoURL){URL.revokeObjectURL(photoURL);photoURL=null;}$('photo').removeAttribute('src');$('photo').hidden=true;$('review').hidden=true;}
function stopTracks(){if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;}
function controls(){const active=!!stream; $('shutter').disabled=!active||busy||!$('photo').hidden;$('switch').disabled=!active||busy;$('stop').disabled=!active||busy;$('start').disabled=busy;}
function shutdown(){request++;stopTracks();clearPhoto();$('welcome').hidden=false;$('live').hidden=true;controls();message('カメラを終了しました。もう一度起動できます。');}
async function startCamera(){if(busy)return;busy=true;const token=++request;clearPhoto();stopTracks();controls();message('カメラを準備しています…');
try{if(!window.isSecureContext)throw Object.assign(new Error(),{name:'InsecureContext'});if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(new Error(),{name:'Unsupported'});
const next=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:1920},height:{ideal:1440}}});
if(token!==request||document.hidden){next.getTracks().forEach(t=>t.stop());return;}stream=next;video.srcObject=stream;await video.play();if(token!==request)return;
const actual=stream.getVideoTracks()[0].getSettings().facingMode; if(actual==='user'||actual==='environment')facing=actual;
video.classList.toggle('mirror',facing==='user');$('mode').textContent=facing==='user'?'インカメラ':'アウトカメラ';$('welcome').hidden=true;$('live').hidden=false;message('中央の白いボタンで撮影。右の「切替」でカメラを変更できます。');
}catch(error){if(token!==request)return;stopTracks();$('welcome').hidden=false;$('live').hidden=true;const errors={NotAllowedError:'カメラが許可されていません。ブラウザのサイト設定でカメラを許可して、もう一度起動してください。',NotFoundError:'カメラが見つかりません。カメラのあるスマホやパソコンで開いてください。',NotReadableError:'カメラを起動できません。他のアプリで使用中の場合は閉じて、もう一度お試しください。',InsecureContext:'カメラを使うにはHTTPSのリンクで開いてください。',Unsupported:'このブラウザはカメラに対応していません。SafariやChromeでリンクを開いてください。'};message(errors[error.name]||'カメラを起動できませんでした。SafariやChromeで開き直してお試しください。');
}finally{busy=false;controls();}}
$('start').onclick=startCamera;
$('switch').onclick=()=>{facing=facing==='environment'?'user':'environment';startCamera();};
$('stop').onclick=shutdown;
$('shutter').onclick=()=>{if(!stream||busy||!video.videoWidth)return;busy=true;controls();const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;const ctx=canvas.getContext('2d');if(facing==='user'){ctx.translate(canvas.width,0);ctx.scale(-1,1);}ctx.drawImage(video,0,0);const token=request;$('flash').classList.remove('on');void $('flash').offsetWidth;$('flash').classList.add('on');canvas.toBlob(blob=>{busy=false;if(token!==request||!stream){controls();return;}if(!blob){message('撮影できませんでした。もう一度お試しください。');controls();return;}clearPhoto();photoURL=URL.createObjectURL(blob);$('photo').src=photoURL;$('photo').hidden=false;$('review').hidden=false;$('save').href=photoURL;$('save').download='patto-'+new Date().toISOString().replace(/[:.]/g,'-')+'.jpg';message('撮影しました。「写真を保存」で端末へ保存できます。');controls();},'image/jpeg',.94);};
$('retake').onclick=()=>{clearPhoto();controls();message('もう一枚、撮影できます。');};
$('save').onclick=()=>message('保存が始まります。iPhoneで画像が開いた場合は、画像の長押し、または共有メニューから「画像を保存」を選んでください。');
window.addEventListener('pagehide',shutdown);
document.addEventListener('visibilitychange',()=>{if(document.hidden)shutdown();});
