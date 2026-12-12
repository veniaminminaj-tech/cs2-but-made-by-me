import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js";

const socket = io();
const menu = document.querySelector("#menu");
const game = document.querySelector("#game");
const errorBox = document.querySelector("#error");
const canvas = document.querySelector("#scene");
let joined = false, myId = null, roomCode = "PUBLIC", team = "A";
let yaw = 0, pitch = 0, keys = {}, lastSend = 0;
let playerX = 0, playerZ = 12, cameraMode = "first";
let playerY=0, verticalVelocity=0, grounded=true, bhopEnabled=true, knifeEquipped=false;
let selectedSkin="urban",bhopPractice=false,practiceStart=0,practiceJumps=0,practiceSpeed=0;
const isMobile = window.matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const remote = new Map();
const colliders = [];

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8c9aa6);
scene.fog = new THREE.Fog(0x8c9aa6, 35, 100);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, .1, 150);
camera.position.set(0, 1.7, 12);
const viewModel=new THREE.Group();camera.add(viewModel);
const gloveMat=mat(0x263c4b,.9,0.05), gloveTrim=mat(0xd49a42,.65,.15), bladeMat=mat(0xb8c5ce,.28,.8), handleMat=mat(0x252d35,.8,.15);
function vmBox(w,h,d,ma,x,y,z,rz=0){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),ma);m.position.set(x,y,z);m.rotation.z=rz;viewModel.add(m);return m;}
const leftGlove=new THREE.Group();viewModel.add(leftGlove);
vmBox(.19,.16,.3,gloveMat,-.43,-.38,-.62,.22);
vmBox(.2,.07,.08,gloveTrim,-.43,-.31,-.57,.22);
const rightGlove=vmBox(.2,.16,.3,gloveMat,.42,-.39,-.62,-.18);
vmBox(.21,.07,.08,gloveTrim,.42,-.32,-.57,-.18);
let firstPersonItem=makeHeldModel("Pulse Rifle");firstPersonItem.position.set(.43,-.34,-.72);viewModel.add(firstPersonItem);
const knifeGroup=new THREE.Group();viewModel.add(knifeGroup);
const knifeHandle=new THREE.Mesh(new THREE.BoxGeometry(.12,.34,.13),handleMat);knifeHandle.position.set(.48,-.35,-.72);knifeHandle.rotation.z=-.22;knifeGroup.add(knifeHandle);
const guard=new THREE.Mesh(new THREE.BoxGeometry(.27,.055,.13),gloveTrim);guard.position.set(.48,-.16,-.72);guard.rotation.z=-.22;knifeGroup.add(guard);
const blade=new THREE.Mesh(new THREE.BufferGeometry(),bladeMat);
const bladeShape=new THREE.Shape();bladeShape.moveTo(-.07,0);bladeShape.lineTo(.07,0);bladeShape.lineTo(.055,.48);bladeShape.lineTo(0,.65);bladeShape.lineTo(-.055,.48);bladeShape.closePath();
blade.geometry=new THREE.ExtrudeGeometry(bladeShape,{depth:.035,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:1});
blade.position.set(.48,-.13,-.72);blade.rotation.z=-.22;knifeGroup.add(blade);
knifeGroup.visible=false;
scene.add(new THREE.HemisphereLight(0xdce8f2, 0x414b54, 2));
const sun = new THREE.DirectionalLight(0xffe5c2, 2.2);
sun.position.set(-12, 24, 8); sun.castShadow = true; scene.add(sun);

const mapObjects=[];
function mat(color,roughness=.82,metalness=.05){return new THREE.MeshStandardMaterial({color,roughness,metalness});}
function addMesh(geometry,material,x,y,z,rx=0,ry=0,rz=0){
 const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=true;m.receiveShadow=true;scene.add(m);mapObjects.push(m);return m;
}
function block(x,y,z,w,h,d,color=0x68747a){
 const m=addMesh(new THREE.BoxGeometry(w,h,d),mat(color),x,y+h/2,z);
 colliders.push({x,z,hx:w/2,hz:d/2});return m;
}
function crate(x,z,size=2,color=0x806342){
 block(x,0,z,size,size,size,color);
 for(let y=.25;y<size;y+=.5)addMesh(new THREE.BoxGeometry(size+.025,.055,size+.025),mat(0x493b2e),x,y,z);
 addMesh(new THREE.BoxGeometry(.12,size+.04,size+.04),mat(0x493b2e),x, size/2,z);
}
function barrel(x,z,color=0x52636a){
 const metal=mat(color,.55,.45);
 addMesh(new THREE.CylinderGeometry(.55,.55,1.35,12),metal,x,.68,z);
 for(const y of [.25,1.05])addMesh(new THREE.TorusGeometry(.56,.045,6,12),mat(0x28343b,.45,.65),x,y,z,Math.PI/2,0,0);
}
function lamp(x,z){
 addMesh(new THREE.CylinderGeometry(.07,.11,4,8),mat(0x29343d,.5,.55),x,2,z);
 addMesh(new THREE.BoxGeometry(.65,.16,.3),mat(0x303b44,.4,.5),x,3.9,z);
 const glow=mat(0xffd58a,.25,.1);glow.emissive=new THREE.Color(0xffa63d);glow.emissiveIntensity=.65;
 addMesh(new THREE.BoxGeometry(.42,.08,.2),glow,x,3.78,z);
}
function container(x,z,color=0x426c75){
 block(x,0,z,8,3.1,3,color);
 for(let i=-3.5;i<=3.5;i+=.5)addMesh(new THREE.BoxGeometry(.07,2.95,3.04),mat(0x263d45,.65,.35),x+i,1.55,z);
 for(const xx of [x-3.85,x+3.85])addMesh(new THREE.BoxGeometry(.16,3.2,3.15),mat(0x263d45,.5,.5),xx,1.55,z);
}
function makeHeldModel(kind="Pulse Rifle"){
 const g=new THREE.Group(),body=mat(kind==="Hand Cannon"?0x8b6548:0x26343d,.48,.55),dark=mat(0x111a20,.55,.25),accent=mat(0xd3a34d,.42,.45),glow=mat(0x48c9d4,.25,.65);
 const box=(w,h,d,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;g.add(o)};
 const cyl=(r,len,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,10),m);o.rotation.x=Math.PI/2;o.position.set(x,y,z);g.add(o)};
 if(kind==="TACTICAL KNIFE"){
  box(.12,.34,.12,dark,0,-.12,0);box(.26,.045,.12,accent,0,.07,0);
  const blade=new THREE.Mesh(new THREE.ConeGeometry(.095,.62,5),mat(0xb9c8d2,.22,.85));blade.rotation.x=-Math.PI/2;blade.position.set(0,.39,0);g.add(blade);
 }else if(kind==="Hand Cannon"){
  box(.24,.25,.34,body,0,0,0);box(.12,.28,.16,dark,0,-.23,.04);cyl(.055,.42,dark,0,.08,-.32);box(.27,.08,.13,accent,0,.15,-.04);box(.07,.06,.08,glow,0,.04,-.12);
 }else{
  box(.3,.2,.66,body,0,0,0);box(.14,.22,.25,dark,0,-.2,.1);box(.12,.28,.2,dark,0,-.2,-.05);cyl(.065,.58,dark,0,.04,-.57);box(.36,.08,.28,dark,0,.13,-.12);box(.07,.07,.08,glow,0,.12,-.27);box(.08,.08,.22,accent,-.12,-.02,.18);
 }
 return g;
}
function character(teamColor){
 const g=new THREE.Group(),armor=mat(teamColor,.58,.22),dark=mat(0x18232c,.72,.18),fabric=mat(0x34434a),trim=mat(0xb58b4e,.55,.35);
 const part=(geo,ma,x,y,z,rx=0,ry=0,rz=0)=>{const o=new THREE.Mesh(geo,ma);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=true;o.receiveShadow=true;g.add(o);return o};
 part(new THREE.BoxGeometry(.62,.76,.34),fabric,0,1.08,0);
 part(new THREE.BoxGeometry(.72,.48,.4),armor,0,1.18,-.045);
 part(new THREE.BoxGeometry(.52,.12,.42),dark,0,1.43,-.03);
 part(new THREE.BoxGeometry(.18,.62,.22),dark,-.47,1.08,0,0,0,-.08);
 part(new THREE.BoxGeometry(.18,.62,.22),dark,.47,1.08,0,0,0,.08);
 part(new THREE.SphereGeometry(.16,10,8),armor,-.48,1.38,0);part(new THREE.SphereGeometry(.16,10,8),armor,.48,1.38,0);
 part(new THREE.BoxGeometry(.22,.64,.24),fabric,-.2,.42,0);part(new THREE.BoxGeometry(.22,.64,.24),fabric,.2,.42,0);
 part(new THREE.BoxGeometry(.29,.18,.38),dark,-.2,.09,-.025);part(new THREE.BoxGeometry(.29,.18,.38),dark,.2,.09,-.025);
 part(new THREE.SphereGeometry(.22,14,12),mat(0xc79b78),0,1.72,0);
 part(new THREE.SphereGeometry(.27,14,10,0,Math.PI*2,0,Math.PI/2),dark,0,1.82,0);
 part(new THREE.BoxGeometry(.43,.12,.32),dark,0,1.56,-.04);part(new THREE.BoxGeometry(.3,.42,.18),dark,0,1.08,.25);
 part(new THREE.BoxGeometry(.34,.08,.08),trim,0,1.23,-.25);part(new THREE.BoxGeometry(.12,.22,.08),trim,-.23,1.15,-.24);part(new THREE.BoxGeometry(.12,.22,.08),trim,.23,1.15,-.24);
 const mount=new THREE.Group();mount.position.set(.47,1.13,-.18);g.add(mount);g.weaponMount=mount;
 const item=makeHeldModel("Pulse Rifle");item.position.set(0,-.02,-.28);item.rotation.set(.08,-.08,-.12);mount.add(item);
 scene.add(g);return g;
}
function buildMap(mapName){
 for(const obj of mapObjects)scene.remove(obj);mapObjects.length=0;colliders.length=0;
 const palettes={"Dust District":[0x626d72,0x707b7f],"Harbor":[0x49636b,0x547b83],"Neon Yard":[0x292e49,0x51436e],"Old Town":[0x777064,0x8b806e],"Foundry":[0x484d52,0x666b70]};
 const colors=palettes[mapName]||palettes["Dust District"];
 scene.background=new THREE.Color(mapName==="Neon Yard"?0x171a32:mapName==="Harbor"?0x7899a4:0x8c9aa6);
 scene.fog=new THREE.Fog(scene.background,38,105);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(110,110),new THREE.MeshStandardMaterial({color:colors[0],roughness:.95}));
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);mapObjects.push(floor);
 const grid=new THREE.GridHelper(100,50,0x879196,0x707b80);grid.position.y=.015;scene.add(grid);mapObjects.push(grid);
 if(mapName==="Harbor"){
  for(let i=-2;i<=2;i++){block(i*15,0,-18,9,3,7,colors[1]);block(i*15,0,18,9,3,7,colors[1]);}
  block(-25,0,0,4,5,24,0x38535d);block(25,0,0,4,5,24,0x38535d);
 }else if(mapName==="Neon Yard"){
  for(let i=-2;i<=2;i++){block(i*14,0,-16,5,4,5,0x6d4c91);block(i*14,0,16,5,4,5,0x326b83);}
  block(-18,0,0,5,3,14,0x4a4774);block(18,0,0,5,3,14,0x4a4774);
 }else if(mapName==="Old Town"){
  for(let x=-2;x<=2;x++)for(let z=-1;z<=1;z++)if((x+z)%2===0)block(x*16,0,z*16,8,4,8,0x8b806e);
  block(0,0,0,12,1.5,5,0x655b50);
 }else if(mapName==="Foundry"){
  for(let i=-2;i<=2;i++){block(i*12,0,-20,6,5,8,0x747a80);block(i*12,0,20,6,5,8,0x747a80);}
  block(-20,0,0,8,3,8,0x555b60);block(20,0,0,8,3,8,0x555b60);
 }else{
  for(let i=-2;i<=2;i++){block(i*12,0,-18,7,3,5,colors[1]);block(i*12,0,18,7,3,5,colors[1]);}
  block(-23,0,0,5,4,18,0x56636a);block(23,0,0,5,4,18,0x56636a);
  block(0,0,-5,9,2.4,3,0x59666c);block(0,0,7,9,2.4,3,0x59666c);
 }
 // Distinctive, low-poly environmental models for each arena.
 if(mapName==="Harbor"){
  for(let i=-1;i<=1;i++){container(i*15,-29,0x3d737b);container(i*15,29,0x8b6245);}
  for(let i=-2;i<=2;i++){crate(i*8,-7,1.8,0x806344);barrel(i*8+3,7,0x344f5b);}
  for(let x of [-42,42]){lamp(x,-10);lamp(x,10);}
  block(0,0,-40,95,.5,3,0x263f49);block(0,0,40,95,.5,3,0x263f49);
 }else if(mapName==="Neon Yard"){
  for(let x=-2;x<=2;x++){block(x*17,0,-34,1,7,1,0x29283d);block(x*17,0,34,1,7,1,0x29283d);lamp(x*17,-33);lamp(x*17,33);}
  for(let i=-1;i<=1;i++){crate(i*13,-7,2,0x55416d);crate(i*13,8,2,0x315e75);}
  const sign=mat(0x8d55e9,.3,.1);sign.emissive=new THREE.Color(0x5c22b8);sign.emissiveIntensity=1;
  addMesh(new THREE.BoxGeometry(9,1.1,.18),sign,0,5,-28);
  for(let x of [-34,34])block(x,0,0,2,5,28,0x242b45);
 }else if(mapName==="Old Town"){
  for(let x=-2;x<=2;x++)for(let z=-1;z<=1;z++){
   if((x+z)%2===0){const bx=x*16,bz=z*16;
    block(bx,0,bz,8,4.2,8,0x8b806e);
    for(let wx of [-2.4,2.4])for(let wy of [1.8,3.1])addMesh(new THREE.BoxGeometry(.85,.9,.08),mat(0x34434b),bx+wx,wy,bz-4.06);
    addMesh(new THREE.BoxGeometry(8.5,.25,8.5),mat(0x51483f),bx,4.25,bz);
   }
  }
  for(let x of [-35,35]){lamp(x,-30);lamp(x,30);}
  crate(-8,-8,1.7,0x765638);barrel(9,8,0x59645e);
 }else if(mapName==="Foundry"){
  for(let x=-2;x<=2;x++){container(x*18,-31,0x555d63);container(x*18,31,0x444c52);}
  for(let x of [-30,30]){block(x,0,0,2,7,30,0x343a3e);for(let z=-12;z<=12;z+=12)barrel(x+3,z,0x9a633e);}
  for(let x=-2;x<=2;x++){addMesh(new THREE.CylinderGeometry(.22,.22,12,10),mat(0x8a4c32,.55,.5),x*13,6,-10);addMesh(new THREE.CylinderGeometry(.22,.22,12,10),mat(0x8a4c32,.55,.5),x*13,6,10);}
  crate(-10,0,2,0x596166);crate(10,0,2,0x596166);
 }else{
  for(let x=-2;x<=2;x++){crate(x*17,-8,1.7,0x755b40);barrel(x*17,8,0x56666c);}
  for(let x of [-38,38]){lamp(x,-27);lamp(x,27);}
  for(let x=-2;x<=2;x++){block(x*18,0,-34,1,4,1,0x555e62);block(x*18,0,34,1,4,1,0x555e62);}
  addMesh(new THREE.BoxGeometry(12,.35,3),mat(0x4b5358),0,2.8,-5);
 }
}
buildMap("Dust District");
const own=character(0xd6a14c);own.visible=false;
const SKINS={urban:{armor:0xc18a43,fabric:0x34434a,trim:0xd8b36b},arctic:{armor:0x8fc5d8,fabric:0xd5e0e5,trim:0x5a8ea5},ember:{armor:0xc84f35,fabric:0x38252b,trim:0xe6a04d}};
function applySelectedSkin(){const skin=SKINS[selectedSkin];if(!skin||!own.skinMaterials)return;own.skinMaterials.armor.color.setHex(skin.armor);own.skinMaterials.fabric.color.setHex(skin.fabric);own.skinMaterials.trim.color.setHex(skin.trim);}
document.querySelectorAll("[data-skin]").forEach(button=>button.addEventListener("click",()=>{selectedSkin=button.dataset.skin;document.querySelectorAll("[data-skin]").forEach(b=>b.classList.toggle("selected",b===button));applySelectedSkin();}));
function makePlayer(color){return character(color);}
function updateRoster(players){
 const el=document.querySelector("#players");el.innerHTML="";
 players.forEach(p=>{const line=document.createElement("div");line.textContent=(p.team==="A"?"ALPHA":"BRAVO")+" · "+p.name+(p.id===myId?" (YOU)":"");el.append(line)});
}
function syncPlayers(players){
 const seen=new Set();
 for(const p of players){
  if(p.id===myId){team=p.team;document.querySelector("#teamLabel").textContent="TEAM: "+(team==="A"?"ALPHA":"BRAVO");continue}
  seen.add(p.id);let obj=remote.get(p.id);
  if(!obj){obj=makePlayer(p.team==="A"?0x5e9cbd:0xb96c5d);remote.set(p.id,obj)}
  obj.position.set(p.x,0,p.z);obj.rotation.y=p.yaw;
 }
 for(const [id,obj] of remote){if(!seen.has(id)){scene.remove(obj);remote.delete(id)}}
 updateRoster(players);
}
socket.on("state",state=>{if(!joined)return;syncPlayers(state.players);document.querySelector("#friendlyFire").checked=state.settings.friendlyFire});
socket.on("playerMoved",p=>{const obj=remote.get(p.id);if(obj){obj.position.set(p.x,0,p.z);obj.rotation.y=p.yaw}});
socket.on("chat",m=>{const log=document.querySelector("#chatLog");const row=document.createElement("div");row.className="chatLine";row.textContent=(m.team===team?"[TEAM] ":"")+m.name+": "+m.text;log.append(row);while(log.children.length>5)log.firstChild.remove()});

document.querySelector("#createRoomButton").addEventListener("click",createRoom);
document.querySelector("#quickJoinButton").addEventListener("click",()=>joinMatch(true));
document.querySelector("#joinButton").addEventListener("click",()=>joinMatch(false));
function enterRoom(result){
 if(!result?.ok){errorBox.textContent=result?.error||"Could not join room";return}
 joined=true;bhopPractice=false;myId=result.id;roomCode=result.roomCode;playerX=0;playerZ=12;setCameraMode(isMobile?"third":"first");camera.position.set(playerX,1.7,playerZ);buildMap(result.state.map);applySelectedSkin();document.querySelector("#modeLabel").textContent="MODE: ONLINE";document.querySelector("#mapLabel").textContent="MAP: "+result.state.map;menu.hidden=true;game.hidden=false;
 document.querySelector("#roomLabel").textContent="ROOM: "+roomCode;syncPlayers(result.state.players);
}
function createRoom(){
 errorBox.textContent="Creating room…";
 socket.emit("createRoom",{name:document.querySelector("#playerName").value,map:document.querySelector("#createMap").value},enterRoom);
}
function joinMatch(quick){
 errorBox.textContent="Connecting…";
 socket.emit(quick?"quickJoin":"join",{name:document.querySelector("#playerName").value,roomCode:document.querySelector("#roomCode").value},enterRoom);
}
document.querySelector("#leaveButton").addEventListener("click",()=>location.reload());
document.querySelector("#friendlyFire").addEventListener("change",e=>socket.emit("setFriendlyFire",e.target.checked));
document.querySelector("#chatForm").addEventListener("submit",e=>{e.preventDefault();const input=document.querySelector("#chatInput");if(input.value.trim())socket.emit("chat",{text:input.value});input.value=""});

const cameraModeButton=document.querySelector("#cameraModeButton");
function setCameraMode(mode){cameraMode=mode;cameraModeButton.textContent=mode==="first"?"VIEW: FIRST PERSON":"VIEW: THIRD PERSON";document.querySelector("#crosshair").hidden=mode!=="first";viewModel.visible=mode==="first";if(mode==="third")document.exitPointerLock?.();}
function equipKnife(on){knifeEquipped=on;knifeGroup.visible=false;document.querySelector("#weaponLabel").textContent=on?"TACTICAL KNIFE":weapon;refreshHeldItems();}
function refreshHeldItems(){
 const kind=knifeEquipped?"TACTICAL KNIFE":weapon;
 if(firstPersonItem?.parent)firstPersonItem.parent.remove(firstPersonItem);
 firstPersonItem=makeHeldModel(kind);firstPersonItem.position.set(.43,-.34,-.72);viewModel.add(firstPersonItem);
 const all=[own,...remote.values()];
 for(const player of all){if(!player?.weaponMount)continue;while(player.weaponMount.children.length)player.weaponMount.remove(player.weaponMount.children[0]);const item=makeHeldModel(player===own?kind:"Pulse Rifle");item.position.set(0,-.02,-.28);item.rotation.set(.08,-.08,-.12);player.weaponMount.add(item);}
}
cameraModeButton.addEventListener("click",()=>setCameraMode(cameraMode==="first"?"third":"first"));
document.querySelector("#mobileCameraButton").addEventListener("click",()=>setCameraMode(cameraMode==="first"?"third":"first"));
document.querySelector("#mobileShopButton").addEventListener("click",showShop);
document.querySelector("#mobileItemButton").addEventListener("click",()=>{if(joined)equipKnife(!knifeEquipped)});
document.addEventListener("keydown",e=>{if(e.code==="KeyV"&&joined)setCameraMode(cameraMode==="first"?"third":"first");if(e.code==="Digit4"&&joined)equipKnife(!knifeEquipped);if(e.code==="Space"&&joined)e.preventDefault()});
canvas.addEventListener("click",()=>{if(joined)canvas.requestPointerLock()});
document.addEventListener("mousemove",e=>{if(document.pointerLockElement===canvas){yaw-=e.movementX*(lookSensitivity/3);pitch=Math.max(-1.2,Math.min(1.2,pitch-e.movementY*(lookSensitivity/3)))}});
document.addEventListener("keydown",e=>{keys[e.code]=true});
document.addEventListener("keyup",e=>{keys[e.code]=false});
const mobileControls=document.querySelector("#mobileControls");
if(isMobile){document.body.classList.add("mobile-device");mobileControls.hidden=false;document.querySelector("#deviceLabel").textContent="MOBILE MODE";}
else{document.body.classList.add("desktop-device");document.querySelector("#deviceLabel").textContent="PC MODE";}
document.querySelectorAll("[data-move]").forEach(button=>{
 const code=button.dataset.move;
 const down=e=>{e.preventDefault();keys[code]=true;button.setPointerCapture?.(e.pointerId)};
 const up=e=>{e.preventDefault();keys[code]=false};
 button.addEventListener("pointerdown",down);button.addEventListener("pointerup",up);
 button.addEventListener("pointercancel",up);button.addEventListener("lostpointercapture",up);
});
const moveJoystick=document.querySelector("#moveJoystick"),joystickThumb=document.querySelector("#joystickThumb");
if(moveJoystick&&joystickThumb){
 let stickPointer=null;
 const updateStick=e=>{const r=moveJoystick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,limit=r.width*.34;let dx=e.clientX-cx,dy=e.clientY-cy;const len=Math.hypot(dx,dy);if(len>limit){dx=dx/len*limit;dy=dy/len*limit;}moveStickX=dx/limit;moveStickY=dy/limit;joystickThumb.style.transform=`translate(${dx}px, ${dy}px)`;};
 const releaseStick=e=>{if(stickPointer!==e.pointerId)return;stickPointer=null;moveStickX=0;moveStickY=0;joystickThumb.style.transform="translate(0, 0)";};
 moveJoystick.addEventListener("pointerdown",e=>{e.preventDefault();stickPointer=e.pointerId;moveJoystick.setPointerCapture(e.pointerId);updateStick(e)});
 moveJoystick.addEventListener("pointermove",e=>{if(stickPointer===e.pointerId){e.preventDefault();updateStick(e)}});
 moveJoystick.addEventListener("pointerup",releaseStick);moveJoystick.addEventListener("pointercancel",releaseStick);moveJoystick.addEventListener("lostpointercapture",releaseStick);
}
let lookTouch=null,moveStickX=0,moveStickY=0,lookSensitivity=.006;
const sensitivityInput=document.querySelector("#lookSensitivity");
const sensitivityValue=document.querySelector("#sensitivityValue");
if(sensitivityInput){sensitivityInput.addEventListener("input",()=>{lookSensitivity=Number(sensitivityInput.value)*.0001;sensitivityValue.textContent=sensitivityInput.value+"%";});}
canvas.addEventListener("pointerdown",e=>{if(isMobile&&joined&&e.pointerType==="touch"&&!e.target.closest("button")){lookTouch={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)}});
canvas.addEventListener("pointermove",e=>{if(!lookTouch||e.pointerId!==lookTouch.id)return;const dx=e.clientX-lookTouch.x,dy=e.clientY-lookTouch.y;lookTouch.x=e.clientX;lookTouch.y=e.clientY;yaw-=dx*lookSensitivity;pitch=Math.max(-1.0,Math.min(1.0,pitch-dy*lookSensitivity))});
const stopLook=()=>{lookTouch=null};
canvas.addEventListener("pointerup",stopLook);canvas.addEventListener("pointercancel",stopLook);

let trainingScore=0, credits=500, weapon="Pulse Rifle";
let horizontalVelocity=new THREE.Vector3();
const targets=[];
function addTrainingTarget(x,z){
 const g=new THREE.Group();
 const torso=new THREE.Mesh(new THREE.BoxGeometry(.7,1.1,.45),new THREE.MeshStandardMaterial({color:0x65b7a4}));
 torso.position.y=1;g.add(torso);
 const plate=new THREE.Mesh(new THREE.CircleGeometry(.42,24),new THREE.MeshStandardMaterial({color:0xe6b45a,side:THREE.DoubleSide}));
 plate.position.set(0,1.45,-.35);g.add(plate);g.position.set(x,0,z);scene.add(g);targets.push(g);
}


function startBhopPractice(){
 joined=true;bhopPractice=true;myId=null;roomCode="BHOP";playerX=0;playerZ=30;playerY=0;verticalVelocity=0;grounded=true;horizontalVelocity.set(0,0,0);practiceJumps=0;practiceStart=performance.now();
 for(const obj of mapObjects)scene.remove(obj);mapObjects.length=0;colliders.length=0;
 scene.background=new THREE.Color(0x101c2b);scene.fog=new THREE.Fog(0x101c2b,55,150);
 const floor=addMesh(new THREE.PlaneGeometry(150,150),mat(0x263642,.95),0,-.04,0,-Math.PI/2);
 const stripe=(z,color)=>addMesh(new THREE.BoxGeometry(16,.06,.22),mat(color,.5,.2),0,.03,z);
 for(let z=24;z>=-100;z-=8)stripe(z,z%16===0?0x45b8c7:0x647b87);
 for(let i=0;i<8;i++){const z=12-i*13;addMesh(new THREE.BoxGeometry(5,.14,1.1),mat(i%2?0xd49a42:0x4b9baa),0,.08,z);}
 for(const x of [-8,8]){addMesh(new THREE.BoxGeometry(.25,3,120),mat(0x344c59),x,1.5,-35);}
 own.visible=true;own.position.set(0,0,30);own.rotation.y=0;setCameraMode(isMobile?"third":"first");
 document.querySelector("#menu").hidden=true;game.hidden=false;
 document.querySelector("#roomLabel").textContent="ROOM: SOLO";document.querySelector("#mapLabel").textContent="MAP: BHOP COURSE";document.querySelector("#modeLabel").textContent="MODE: BHOP PRACTICE";
 document.querySelector("#teamLabel").textContent="SOLO";document.querySelector("#players").textContent="Practice run";
 document.querySelector("#scoreLabel").textContent="JUMPS: 0";document.querySelector("#weaponLabel").textContent="BHOP";document.querySelector("#speedLabel").textContent="SPEED: 0";
 document.querySelector("#friendlyFire").parentElement.hidden=true;document.querySelector("#shopButton").hidden=true;document.querySelector("#chatForm").hidden=true;
}
document.querySelector("#bhopPracticeButton").addEventListener("click",startBhopPractice);

const shopPanel=document.querySelector("#shopPanel");
function showShop(){shopPanel.hidden=false;document.exitPointerLock?.()}
function hideShop(){shopPanel.hidden=true}
document.querySelector("#shopButton").addEventListener("click",showShop);
document.querySelector("#closeShop").addEventListener("click",hideShop);
document.querySelectorAll("[data-buy]").forEach(b=>b.addEventListener("click",()=>{
 const cost=Number(b.dataset.cost), item=b.dataset.buy;
 if(credits<cost){document.querySelector("#shopMessage").textContent="Not enough credits";return}
 credits-=cost;weapon=item;knifeEquipped=false;refreshHeldItems();
 document.querySelector("#credits").textContent=credits;
 document.querySelector("#shopMessage").textContent=item+" equipped!";
 document.querySelector("#weaponLabel").textContent=weapon;
}));
document.addEventListener("keydown",e=>{
 if(e.code==="KeyE"&&joined&&camera.position.distanceTo(new THREE.Vector3(0,1.7,27))<6)showShop();
 if(e.code==="Escape")hideShop();
 if(["Digit1","Digit2","Digit3"].includes(e.code)){
  weapon=["Pulse Rifle","Hand Cannon","Arcade Charge"][Number(e.code.slice(-1))-1];knifeEquipped=false;knifeGroup.visible=false;refreshHeldItems();
  document.querySelector("#weaponLabel").textContent=weapon;
 }
});
function performPrimaryAction(){
 if(!joined||!shopPanel.hidden)return;
 const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(0,0),camera);
 const hit=ray.intersectObjects(targets,true)[0];
 if(hit){trainingScore+=10;credits+=5;document.querySelector("#scoreLabel").textContent="SCORE: "+trainingScore;document.querySelector("#credits").textContent=credits;hit.object.material.color.setHex(0xe7c46b);}
}
document.addEventListener("mousedown",e=>{if(e.button===0)performPrimaryAction()});
const mobileFireButton=document.querySelector("#mobileFireButton");
mobileFireButton?.addEventListener("pointerdown",e=>{e.preventDefault();performPrimaryAction()});
const mobileAimButton=document.querySelector("#mobileAimButton");
mobileAimButton?.addEventListener("click",()=>{lookSensitivity=mobileAimButton.classList.toggle("active")?.0035:.006;mobileAimButton.textContent=mobileAimButton.classList.contains("active")?"AIM ON":"AIM";});
let mobileCrouched=false;
document.querySelector("#mobileCrouchButton")?.addEventListener("click",e=>{mobileCrouched=!mobileCrouched;e.currentTarget.classList.toggle("active",mobileCrouched);});

function animate(t){
 requestAnimationFrame(animate);
 const dt=Math.min(.05,(t-(animate.last||t))/1000);animate.last=t;
 if(joined){
  const forward=(keys.KeyW?1:0)-(keys.KeyS?1:0)-moveStickY;
  const side=(keys.KeyD?1:0)-(keys.KeyA?1:0)+moveStickX;
  const inputLength=Math.hypot(forward,side)||1;
  const moveX=(-Math.sin(yaw)*forward+Math.cos(yaw)*side)/inputLength;
  const moveZ=(-Math.cos(yaw)*forward-Math.sin(yaw)*side)/inputLength;
  let dx,dz;
  if(bhopPractice){
   const accel=grounded?24:10,friction=grounded?7:1.2;
   if(forward||side){horizontalVelocity.x+=moveX*accel*dt;horizontalVelocity.z+=moveZ*accel*dt;}
   else horizontalVelocity.multiplyScalar(Math.max(0,1-friction*dt));
   const maxSpeed=13,hv=Math.hypot(horizontalVelocity.x,horizontalVelocity.z);
   if(hv>maxSpeed)horizontalVelocity.multiplyScalar(maxSpeed/hv);
   practiceSpeed=Math.hypot(horizontalVelocity.x,horizontalVelocity.z);
   dx=horizontalVelocity.x*dt;dz=horizontalVelocity.z*dt;
  }else{horizontalVelocity.set(moveX*(grounded?7:8.5),0,moveZ*(grounded?7:8.5));dx=horizontalVelocity.x*dt;dz=horizontalVelocity.z*dt;}
  if(keys.Space&&grounded){verticalVelocity=bhopPractice?8.4:7.2;grounded=false;if(bhopPractice){practiceJumps++;document.querySelector("#scoreLabel").textContent="JUMPS: "+practiceJumps;}}
  verticalVelocity-=19*dt;playerY+=verticalVelocity*dt;if(playerY<=0){playerY=0;verticalVelocity=0;grounded=true;if(bhopPractice&&practiceSpeed>3){horizontalVelocity.multiplyScalar(1.08);}}
  const nx=THREE.MathUtils.clamp(playerX+dx,-46,46);
  const nz=THREE.MathUtils.clamp(playerZ+dz,-46,46);
  const blocked=(x,z)=>colliders.some(b=>x>b.x-b.hx-.55&&x<b.x+b.hx+.55&&z>b.z-b.hz-.55&&z<b.z+b.hz+.55);
  if(!blocked(nx,playerZ))playerX=nx;
  if(!blocked(playerX,nz))playerZ=nz;
  own.position.set(playerX,playerY,playerZ);own.rotation.y=yaw;own.visible=cameraMode==="third";
  if(cameraMode==="first"){camera.position.set(playerX,(mobileCrouched?1.05:1.7)+playerY,playerZ);camera.rotation.order="YXZ";camera.rotation.set(pitch,yaw,0);}
  else{const target=new THREE.Vector3(playerX,(mobileCrouched?0.9:1.35)+playerY,playerZ);const distance=5.2;camera.position.set(playerX+Math.sin(yaw)*distance,2.25+playerY,playerZ+Math.cos(yaw)*distance);camera.lookAt(target);}
  if(!bhopPractice&&t-lastSend>50){socket.emit("move",{x:playerX,z:playerZ,yaw});lastSend=t}
   if(bhopPractice){document.querySelector("#speedLabel").textContent="SPEED: "+Math.round(practiceSpeed*10)/10;document.querySelector("#roomLabel").textContent="TIME: "+((performance.now()-practiceStart)/1000).toFixed(1)+"s";}
 }
 renderer.render(scene,camera);
}
requestAnimationFrame(animate);
addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
