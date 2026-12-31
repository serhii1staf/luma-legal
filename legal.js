const menu=document.querySelector('details')
const sections=[...document.querySelectorAll('main h2')]
const links=document.querySelectorAll('nav a')
document.addEventListener('click',e=>{if(!e.target.closest('summary'))menu.open=false})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus()}})
let current
const locale=document.querySelector(".locale")
const alternate=locale.getAttribute("href")
// Hold the selected section during smooth anchor navigation and focus changes.
let target,anchor
function selectAnchor(hash){
 const part=hash==='#refunds'?document.getElementById('refunds'):null
 target=sections.find(h=>'#'+h.id===(part?'#premium':hash))
 anchor=part?hash:undefined
 highlight()
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]')
 if(a && !e.defaultPrevented && !e.metaKey && !e.ctrlKey)selectAnchor(a.hash)
})
addEventListener('hashchange',()=>selectAnchor(location.hash))
function resumeTracking(){target=undefined;anchor=undefined}
for(const type of ['wheel','touchmove'])addEventListener(type,resumeTracking,{passive:true})
addEventListener('pointerdown',e=>{if(e.clientX>=document.documentElement.clientWidth)resumeTracking()})
addEventListener('keydown',e=>{
 if(['PageUp','PageDown','Home','End','ArrowDown','ArrowUp',' '].includes(e.key))resumeTracking()
})
function highlight(){
 const limit=document.querySelector('header').offsetHeight+48
 const section=target||sections.filter(h=>h.getBoundingClientRect().top<=limit).pop()||sections[0]
 const href=alternate+(anchor||"#"+section.id)
 if(locale.getAttribute("href")!==href)locale.setAttribute("href",href)
 if(section===current)return
 current=section
 for(const a of links){
  if(a.hash==='#'+current.id)a.setAttribute('aria-current','location')
  else a.removeAttribute('aria-current')
 }
}
addEventListener('scroll',highlight,{passive:true})
addEventListener('resize',highlight)
selectAnchor(location.hash)
