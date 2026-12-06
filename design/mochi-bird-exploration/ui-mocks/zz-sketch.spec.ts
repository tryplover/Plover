import { test } from "./fixtures";
import fs from "node:fs";
const ST=process.env.STYLE!; const out=`${process.env.OUT}/sketch`; fs.mkdirSync(out,{recursive:true});
const fn=fs.readFileSync("sketch.js","utf8");
const T={checkInPending:false,checkInTaskId:null,nudgeText:null,nudgeUntil:0,celebrateUntil:0,extendOffer:false,awaitingStart:false};
const task={id:"t1",title:"Write the essay intro",createdAt:Date.now(),doneAt:null,parked:null,lastActiveAt:Date.now(),steps:[{id:"a",title:"Outline three points",done:true},{id:"b",title:"Draft the hook",done:false},{id:"c",title:"Write thesis sentence",done:false}]};
for(const theme of ["light","dark"]) test(`sketch ${theme}`,async({context,serviceWorker,extensionId,signIn,seed})=>{
 test.setTimeout(120000); await signIn();
 await serviceWorker.evaluate((t)=>chrome.storage.sync.set({settings:{theme:t}}),theme);
 for(const scr of ["idle","working"]){
  if(scr==="working") await seed({timer:{phase:"work",phaseEndsAt:Date.now()+16*60000,blocksCompleted:0,pausedAt:null},phaseStartedAt:Date.now()-9*60000,cycleId:"c1",tasks:[task],activeTaskId:"t1",transient:T});
  else await seed({transient:T});
  for(const full of [false,true]){
   const p=await context.newPage(); await p.setViewportSize({width:360,height:scr==="idle"?640:740});
   await p.goto(`chrome-extension://${extensionId}/popup.html`); await p.waitForTimeout(900);
   if(scr==="idle") await p.getByRole("textbox",{name:"What are you working on?"}).fill("Write my essay intro");
   const go=()=>p.evaluate(`(${fn})(${JSON.stringify({style:["stand","peek","chick","ball"].includes(ST)?"soft6b":ST,full,dark:theme==="dark"})})`);
   await go(); await p.waitForTimeout(150); await go(); await p.waitForTimeout(400);
   await p.screenshot({path:`${out}/${ST}-${theme}-${scr}-${full?"full":"light"}.png`}); await p.close();
  }}
});
