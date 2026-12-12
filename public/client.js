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

const floor = new THREE.Mesh(new THREE.PlaneGeometry(110,110), new THREE.MeshStandardMaterial({color:0x626d72,roughness:.95}));
floor.rotation.x = -Math.PI/2; floor.receiveShadow = true; scene.add(floor);
const grid = new THREE.GridHelper(100,50,0x879196,0x707b80); grid.position.y=.015; scene.add(grid);
function block(x,y,z,w,h,d,color=0x68747a){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.85}));
 m.position.set(x,y+h/2,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);colliders.push({x,z,hx:w/2,hz:d/2});return m;
}
for(let i=-2;i<=2;i++){block(i*12,0,-18,7,3,5,0x707b7f);block(i*12,0,18,7,3,5,0x707b7f)}
block(-23,0,0,5,4,18,0x56636a);block(23,0,0,5,4,18,0x56636a);
block(0,0,-5,9,2.4,3,0x59666c);block(0,0,7,9,2.4,3,0x59666c);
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

document.querySelector("#joinButton").addEventListener("click",()=>{
 errorBox.textContent="Connecting…";
 socket.emit("join",{name:document.querySelector("#playerName").value,roomCode:document.querySelector("#roomCode").value},result=>{
  if(!result?.ok){errorBox.textContent=result?.error||"Could not join room";return}
  joined=true;myId=result.id;roomCode=result.roomCode;menu.hidden=true;game.hidden=false;
  document.querySelector("#roomLabel").textContent="ROOM: "+roomCode;syncPlayers(result.state.players);
 });
});
document.querySelector("#leaveButton").addEventListener("click",()=>location.reload());
document.querySelector("#friendlyFire").addEventListener("change",e=>socket.emit("setFriendlyFire",e.target.checked));
document.querySelector("#chatForm").addEventListener("submit",e=>{e.preventDefault();const input=document.querySelector("#chatInput");if(input.value.trim())socket.emit("chat",{text:input.value});input.value=""});

canvas.addEventListener("click",()=>{if(joined)canvas.requestPointerLock()});
document.addEventListener("mousemove",e=>{if(document.pointerLockElement===canvas){yaw-=e.movementX*.002;pitch=Math.max(-1.2,Math.min(1.2,pitch-e.movementY*.002))}});
document.addEventListener("keydown",e=>{keys[e.code]=true});
document.addEventListener("keyup",e=>{keys[e.code]=false});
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
