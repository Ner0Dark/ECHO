const intro=$("#welcome"), sting=new Audio(media("intro.mp3"))
function exitIntro(){
 if(!intro.isConnected)return
 clearTimeout(exitTimer)
 sting.pause()
 intro.remove()
 for(const el of document.querySelectorAll("header,main,footer"))el.inert=false
 revealShelf()
}
for(const el of document.querySelectorAll("header,main,footer"))el.inert=true
intro.classList.add("running")
const exitTimer=setTimeout(exitIntro,lessMotion()?550:4650)
if(!lessMotion()){
 sting.volume=.66
 sting.play().catch(()=>{})
}
$("#skipIntro").onclick=exitIntro
window.addEventListener("keydown",e=>{
 if(!intro.isConnected)return
 e.stopPropagation()
 if(e.key==="Tab")return
 e.preventDefault()
 if(["Enter"," ","Escape"].includes(e.key)||e.keyCode===10009)exitIntro()
},true)
for(const event of ["pointermove","pointerdown","keydown","focusin"])document.addEventListener(event,wake,{passive:true,capture:true})
let drag=null,coast
function scrollShelf(position){
 const stage=$(".stage")
 if(!stage)return
 const nearest=Math.round(position)
 if(idx!==mod(nearest,albums.length)){idx=mod(nearest,albums.length);render("albums")}
 for(const card of stage.children){
 let d=mod(Number(card.dataset.album)-position+albums.length/2,albums.length)-albums.length/2
 let k=Math.abs(d),s=Math.max(-1,Math.min(1,d))
 card.style.setProperty("--r",-s*63+"deg")
 card.style.setProperty("--x",s*34+d*32+"%")
 card.style.setProperty("--k",1-.06*Math.min(1,k)-.045*k)
 card.style.zIndex=100-Math.round(k*10)
 }
}
main.addEventListener("pointerdown",e=>{
 if(!e.isPrimary||e.button!==0)return
 let arm=e.target.closest(".arm"),stage=e.target.closest(".stage")
 if(!arm&&!stage)return
 cancelAnimationFrame(coast);stage?.classList.remove("moving")
 if(arm){
 e.preventDefault()
 arm.setPointerCapture(e.pointerId)
 arm.classList.add("held","touched")
 const r=$(".machine").getBoundingClientRect()
 drag={arm,x:r.right-r.width*.0065,y:r.top+r.height*.05,start:e.clientX,p:audio.currentTime/audio.duration||0}
 }else{
 drag={stage,start:e.clientX,x:e.clientX,t:e.timeStamp,v:0,pos:idx,step:Math.max(85,$(".front").offsetWidth*.45)}
 }
})
main.addEventListener("pointermove",e=>{
 const g=drag
 if(!g||!e.isPrimary)return
 if(g.arm){
 const angle=Math.atan2(g.x-e.clientX,e.clientY-g.y)*180/Math.PI
 g.moved=true
 g.angle=Math.max(-5,Math.min(37,angle))
 g.p=Math.max(0,(g.angle-14)/23)
 g.arm.style.transform="rotate("+g.angle+"deg)"
 $("#seek").value=g.p*1000
 $("#elapsed").textContent=fmt(g.p*audio.duration)
 return
 }
 if(!g.moved&&Math.abs(e.clientX-g.start)<6)return
 if(!g.moved){g.stage.setPointerCapture(e.pointerId);g.stage.classList.add("moving");g.moved=true}
 const dx=(g.x-e.clientX)/g.step
 g.pos+=dx
 g.v=.6*g.v+.4*dx/Math.max(8,e.timeStamp-g.t)
 g.t=e.timeStamp;g.x=e.clientX
 scrollShelf(g.pos)
})
function release(e){
 const g=drag;drag=null
 if(!g)return
 if(g.arm){
 g.arm.style.transform=""
 g.arm.classList.remove("held")
 if(e.type==="pointercancel")return
 if(!g.moved)return toggle()
 if(g.angle<9)return audio.pause()
 if(isFinite(audio.duration))audio.currentTime=g.p*Math.max(0,audio.duration-.1)
 if(audio.paused)toggle()
 }else if(g.moved){
 swipe=Date.now()
 const from=g.pos, target=Math.round(from+(e.timeStamp-g.t<100?Math.max(-4,Math.min(4,g.v*160)):0))
 const start=performance.now()
 function step(t){
 if(!g.stage.isConnected)return
 const p=Math.min(1,(t-start)/420)
 scrollShelf(from+(target-from)*(1-(1-p)**3))
 if(p<1)coast=requestAnimationFrame(step)
 else{g.stage.classList.remove("moving");render()}
 }
 coast=requestAnimationFrame(step)
 }
}
window.addEventListener("pointerup",release)
window.addEventListener("pointercancel",release)
function saveSets(){
 localStorage.setItem("echo-sets",JSON.stringify(collections))
}
function showSets(){
 const set=collections[activeSet]
 if(view==="lists"){
 panel("Playlists","")
 $(".panel").insertAdjacentHTML("beforeend",'<form class="newList"><input type="text" placeholder="Nome da playlist" required maxlength="48" aria-label="Nome da playlist"><button class="pill">Criar</button></form><div class="rows"></div>')
 $(".rows").innerHTML=collections.map((c,i)=>'<div class="line"><button data-set="'+i+'">'+icons["list-music"]+esc(c.name)+'</button><small>'+c.ids.length+' faixas</small></div>').join("")
 $(".newList").onsubmit=e=>{
 e.preventDefault()
 const name=$(".newList input").value.trim()
 if(!name)return
 activeSet=collections.push({name,ids:[]})-1;saveSets();render("edit")
 }
 }else{
 panel(esc(set.name),view==="edit"?"Selecione as faixas na ordem em que quer ouvir.":"")
 $(".panel button").dataset.go="lists"
 $(".panel").insertAdjacentHTML("beforeend",'<div class="actions"><button class="pill" data-go="'+(view==="edit"?'mix">Concluir':'edit">Editar faixas')+'</button></div><div class="rows"></div>')
 const tracks=all()
 if(view==="mix"){
 const map=new Map(tracks.map(t=>[t.id,t]))
 rows(set.ids.map(id=>map.get(id)).filter(Boolean))
 }else{
 $(".rows").innerHTML=tracks.map((t,i)=>'<div class="line"><button data-pick="'+i+'" aria-pressed="'+set.ids.includes(t.id)+'">'+cover(t.a)+info(t)+'</button></div>').join("")
 }
 }
}
document.addEventListener("click",e=>{
 const b=e.target.closest("button")
 if(!b)return
 if(b.dataset.set!=null){activeSet=+b.dataset.set;render("mix")}
 if(b.dataset.pick!=null){
 const set=collections[activeSet],id=all()[+b.dataset.pick].id
 set.ids=set.ids.includes(id)?set.ids.filter(x=>x!==id):[...set.ids,id]
 saveSets();b.setAttribute("aria-pressed",set.ids.includes(id))
 }
})
