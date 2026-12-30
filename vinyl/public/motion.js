function lessMotion(){
 return !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
}
function motion(node,frames,duration=420,delay=0){
 if(!node?.animate||lessMotion())return
 return node.animate(frames,{duration,delay,fill:"backwards",easing:"cubic-bezier(.22,.75,.28,1)"})
}
function rise(node,delay=0){
 motion(node,[{opacity:0,transform:"translateY(14px)"},{opacity:1,transform:"translateY(0)"}],430,delay)
}
function revealShelf(){
 for(const [i,card] of [...document.querySelectorAll(".stage .card")].entries()){
  const distance=Math.abs(i-4)
  motion(card,[{opacity:0,translate:"0 34%",scale:".72"},{opacity:1,translate:"0 0",scale:"1"}],680,distance*58)
 }
 rise($("header"))
 rise($("main h1"),175)
 rise($("main p"),220)
 rise($(".pager"),270)
 rise($("footer"),310)
}
function sceneCover(){
 return document.querySelector(".front .cover,.split>.cover,.machine>.cover")
}
function captureArt(old,page){
 if(old===page||lessMotion()||document.getElementById("welcome"))return
 const node=sceneCover()
 if(!node)return
 return {rect:node.getBoundingClientRect(),image:node.style.backgroundImage}
}
function animateScene(old,page,frame){
 if(document.getElementById("welcome")||lessMotion())return
 if(page==="albums"&&old===page){
  if(!$(".moving")){
   rise($("main h1"));rise($("main p"),55)
  }
  return
 }
 if(page==="albums")revealShelf()
 const art=sceneCover()
 if(art&&frame&&art.style.backgroundImage===frame.image&&page!=="albums"){
  const a=frame.rect,b=art.getBoundingClientRect()
  if(b.width){
   const x=a.left+a.width/2-b.left-b.width/2,y=a.top+a.height/2-b.top-b.height/2
   motion(art,[{translate:x+"px "+y+"px",scale:String(a.width/b.width),rotate:"-3deg"},{translate:"0 0",scale:"1",rotate:"0deg"}],640)
  }
 }else if(art&&page!=="albums"){
  motion(art,[{opacity:0,translate:"-15% 0",rotate:"-6deg"},{opacity:1,translate:"0 0",rotate:"0deg"}],570)
 }
 if(page==="deck"){
  rise($(".machine~h1"),240)
  rise($(".machine~p"),300)
 }else if(page!=="albums"){
  rise($(".panel h1,.tracks h1"))
  rise($(".actions"),80)
  Array.from(document.querySelectorAll(".line")).slice(0,14).forEach((row,i)=>rise(row,60+i*34))
 }
}
document.addEventListener("click",e=>{
 const b=e.target.closest("button")
 if(!b||b.matches(".card")||lessMotion())return
 const icon=b.querySelector("svg")||b
 if(b.matches("[data-like],[data-pick],#play,#shuffle,#repeat")){
  motion(icon,[{scale:"1"},{scale:"1.34",offset:.34},{scale:".95",offset:.75},{scale:"1"}],440)
 }else motion(icon,[{scale:".9"},{scale:"1"}],280)
})
