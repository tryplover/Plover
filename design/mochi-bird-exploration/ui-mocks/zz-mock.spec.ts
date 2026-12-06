import { playerBox, test, expect } from "./fixtures";
import fs from "node:fs";
const ST=process.env.STYLE!, W=1100,H=800;
const out=`${process.env.OUT}/${ST}`; fs.mkdirSync(out,{recursive:true});
const T={checkInPending:false,checkInTaskId:null,nudgeText:null as string|null,nudgeUntil:0,celebrateUntil:0,extendOffer:false,awaitingStart:false};
const task={id:"t1",title:"Write the essay intro",createdAt:Date.now(),doneAt:null,parked:null,lastActiveAt:Date.now(),steps:[{id:"a",title:"Outline three points",done:true},{id:"b",title:"Draft the hook",done:false},{id:"c",title:"Write thesis sentence",done:false}]};
const tm=(phase:string)=>({timer:{phase,phaseEndsAt:Date.now()+18*60000,blocksCompleted:0,pausedAt:null},phaseStartedAt:Date.now()-7*60000,cycleId:"c1",tasks:[task],activeTaskId:"t1"});
for(const theme of ["light","dark"]) test(`mock ${theme}`,async({context,serviceWorker,extensionId,signIn,seed,testPage})=>{
 test.setTimeout(180000);
 await signIn();
 await serviceWorker.evaluate((t)=>chrome.storage.sync.set({settings:{theme:t,blocklist:["example.com"]}}),theme);
 const states:[string,Record<string,unknown>][]=[
  ["idle",{transient:T,focus:{on:false,startedAt:null}}],
  ["working",{...tm("work"),transient:T}],
  ["focus",{...tm("work"),focus:{on:true,startedAt:Date.now()},transient:T}],
  ["break",{...tm("shortBreak"),focus:{on:false,startedAt:null},transient:T}],
  ["celebrating",{...tm("shortBreak"),transient:{...T,celebrateUntil:Date.now()+600000}}],
  ["nudging",{...tm("work"),transient:{...T,nudgeText:"Still on it?",nudgeUntil:Date.now()+600000}}],
 ];
 const pop=await context.newPage(); await pop.setViewportSize({width:380,height:640});
 await pop.goto(`chrome-extension://${extensionId}/popup.html`);
 const pg=await context.newPage(); await pg.setViewportSize({width:W,height:H});
 await pg.goto(testPage); await expect(pg.locator("plover-buddy")).toBeAttached();
 await pg.evaluate((d)=>{document.body.style.cssText=`margin:0;padding:40px 90px;font:17px/1.65 Georgia;background:${d?"#1c1d20":"#fff"};color:${d?"#ddd":"#222"}`;document.querySelector("h1")!.textContent="How shorebirds find their way home";document.querySelector("p")!.outerHTML="<p style='max-width:620px'>Each autumn, small waders leave the tundra and fly for days over open ocean. They steer by the sun, the stars and the pull of the earth itself, and they arrive within metres of the place they left.</p>".repeat(6)},theme==="dark");
 for(const [n,s] of states){
  await seed(s); await pg.bringToFront(); await pg.mouse.move(10,10); await pg.waitForTimeout(900);
  await pg.screenshot({path:`${out}/${theme}-pill-${n}.png`,clip:{x:W-260,y:H-76,width:260,height:76}});
  if(n==="working"){const b=playerBox(W,H,{mode:"running"});await pg.mouse.click(b.expand.x,b.expand.y);await pg.mouse.move(10,10);await pg.waitForTimeout(900);await pg.screenshot({path:`${out}/${theme}-page.png`});await pg.keyboard.press("Escape");}
  await pop.bringToFront(); await pop.waitForTimeout(700); await pop.screenshot({path:`${out}/${theme}-popup-${n}.png`});
 }
 await seed({...tm("work"),transient:T,blockingOn:true});
 const bl=await context.newPage(); await bl.setViewportSize({width:800,height:640});
 await bl.goto(`chrome-extension://${extensionId}/blocked.html#https://news.example.com/x`); await bl.waitForTimeout(900);
 await bl.screenshot({path:`${out}/${theme}-blocked.png`});
});
