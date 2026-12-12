import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js";

const socket = io();
const menu = document.querySelector("#menu");
const game = document.querySelector("#game");
const errorBox = document.querySelector("#error");
const canvas = document.querySelector("#scene");
let joined = false, myId = null, roomCode = "PUBLIC", team = "A";
let yaw = 0, pitch = 0, keys = {}, lastSend = 0;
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
scene.add(new THREE.HemisphereLight(0xdce8f2, 0x414b54, 2));
const sun = new THREE.DirectionalLight(0xffe5c2, 2.2);
sun.position.set(-12, 24, 8); sun.castShadow = true; scene.add(sun);

const mapObjects=[];
function block(x,y,z,w,h,d,color=0x68747a){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.85}));
 m.position.set(x,y+h/2,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);mapObjects.push(m);colliders.push({x,z,hx:w/2,hz:d/2});return m;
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
}
buildMap("Dust District");
const own = new THREE.Mesh(new THREE.CapsuleGeometry(.42,.85,4,8),new THREE.MeshStandardMaterial({color:0xd6a14c}));
own.position.y=1;own.castShadow=true;scene.add(own);

function makePlayer(color){
 const group=new THREE.Group();
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(.42,.85,4,8),new THREE.MeshStandardMaterial({color}));
 body.position.y=1;body.castShadow=true;group.add(body);
 const marker=new THREE.Mesh(new THREE.BoxGeometry(.15,.12,.55),new THREE.MeshStandardMaterial({color:0x202a32}));
 marker.position.set(0,1.2,-.42);group.add(marker);
 scene.add(group);return group;
}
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

document.querySelector("#quickJoinButton").addEventListener("click",()=>joinMatch(true));
document.querySelector("#joinButton").addEventListener("click",()=>joinMatch(false));
function joinMatch(quick){
 errorBox.textContent="Connecting…";
 socket.emit(quick?"quickJoin":"join",{name:document.querySelector("#playerName").value,roomCode:document.querySelector("#roomCode").value},result=>{
  if(!result?.ok){errorBox.textContent=result?.error||"Could not join room";return}
  joined=true;myId=result.id;roomCode=result.roomCode;buildMap(result.state.map);document.querySelector("#mapLabel").textContent="MAP: "+result.state.map;menu.hidden=true;game.hidden=false;
  document.querySelector("#roomLabel").textContent="ROOM: "+roomCode;syncPlayers(result.state.players);
 });
}
document.querySelector("#leaveButton").addEventListener("click",()=>location.reload());
document.querySelector("#friendlyFire").addEventListener("change",e=>socket.emit("setFriendlyFire",e.target.checked));
document.querySelector("#chatForm").addEventListener("submit",e=>{e.preventDefault();const input=document.querySelector("#chatInput");if(input.value.trim())socket.emit("chat",{text:input.value});input.value=""});

canvas.addEventListener("click",()=>{if(joined)canvas.requestPointerLock()});
document.addEventListener("mousemove",e=>{if(document.pointerLockElement===canvas){yaw-=e.movementX*.002;pitch=Math.max(-1.2,Math.min(1.2,pitch-e.movementY*.002))}});
document.addEventListener("keydown",e=>{keys[e.code]=true});
document.addEventListener("keyup",e=>{keys[e.code]=false});

let trainingScore=0, credits=500, weapon="Pulse Rifle";
const targets=[];
function addTrainingTarget(x,z){
 const g=new THREE.Group();
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.38,.72,4,8),new THREE.MeshStandardMaterial({color:0x65b7a4}));
 torso.position.y=1;g.add(torso);
 const plate=new THREE.Mesh(new THREE.CircleGeometry(.42,24),new THREE.MeshStandardMaterial({color:0xe6b45a,side:THREE.DoubleSide}));
 plate.position.set(0,1.45,-.35);g.add(plate);g.position.set(x,0,z);scene.add(g);targets.push(g);
}


const shopPanel=document.querySelector("#shopPanel");
function showShop(){shopPanel.hidden=false;document.exitPointerLock?.()}
function hideShop(){shopPanel.hidden=true}
document.querySelector("#shopButton").addEventListener("click",showShop);
document.querySelector("#closeShop").addEventListener("click",hideShop);
document.querySelectorAll("[data-buy]").forEach(b=>b.addEventListener("click",()=>{
 const cost=Number(b.dataset.cost), item=b.dataset.buy;
 if(credits<cost){document.querySelector("#shopMessage").textContent="Not enough credits";return}
 credits-=cost;weapon=item;
 document.querySelector("#credits").textContent=credits;
 document.querySelector("#shopMessage").textContent=item+" equipped!";
 document.querySelector("#weaponLabel").textContent=weapon;
}));
document.addEventListener("keydown",e=>{
 if(e.code==="KeyE"&&joined&&camera.position.distanceTo(new THREE.Vector3(0,1.7,27))<6)showShop();
 if(e.code==="Escape")hideShop();
 if(["Digit1","Digit2","Digit3"].includes(e.code)){
  weapon=["Pulse Rifle","Hand Cannon","Arcade Charge"][Number(e.code.slice(-1))-1];
  document.querySelector("#weaponLabel").textContent=weapon;
 }
});
document.addEventListener("mousedown",e=>{
 if(!joined||e.button!==0||!shopPanel.hidden)return;
 const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(0,0),camera);
 const hit=ray.intersectObjects(targets,true)[0];
 if(hit){
  trainingScore+=10;credits+=5;
  document.querySelector("#scoreLabel").textContent="SCORE: "+trainingScore;
  document.querySelector("#credits").textContent=credits;
  hit.object.material.color.setHex(0xe7c46b);
 }
});

function animate(t){
 requestAnimationFrame(animate);
 const dt=Math.min(.05,(t-(animate.last||t))/1000);animate.last=t;
 if(joined){
  const forward=(keys.KeyW?1:0)-(keys.KeyS?1:0);
  const side=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  const speed=7*dt;
  const dx=(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed;
  const dz=(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*speed;
  const nx=THREE.MathUtils.clamp(camera.position.x+dx,-46,46);
  const nz=THREE.MathUtils.clamp(camera.position.z+dz,-46,46);
  const blocked=(x,z)=>colliders.some(b=>x>b.x-b.hx-.55&&x<b.x+b.hx+.55&&z>b.z-b.hz-.55&&z<b.z+b.hz+.55);
  if(!blocked(nx,camera.position.z))camera.position.x=nx;
  if(!blocked(camera.position.x,nz))camera.position.z=nz;
  camera.position.y=1.7;
  camera.rotation.order="YXZ";camera.rotation.set(pitch,yaw,0);
  own.position.set(camera.position.x,0,camera.position.z);own.visible=false;
  if(t-lastSend>50){socket.emit("move",{x:camera.position.x,z:camera.position.z,yaw});lastSend=t}
 }
 renderer.render(scene,camera);
}
requestAnimationFrame(animate);
addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
