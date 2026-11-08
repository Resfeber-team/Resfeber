"use client";
import { useSyncExternalStore } from "react";
type Viewport={height:number;top:number;inset:number};
let value:Viewport|null=null,frame=0;
const listeners=new Set<()=>void>();
function update(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const vv=window.visualViewport;const next={height:vv?.height??window.innerHeight,top:vv?.offsetTop??0,inset:Math.max(0,window.innerHeight-(vv?.height??window.innerHeight)-(vv?.offsetTop??0))};if(!value||Math.abs(value.height-next.height)>1||Math.abs(value.top-next.top)>1||Math.abs(value.inset-next.inset)>1){value=next;listeners.forEach(fn=>fn());}});}
function subscribe(fn:()=>void){listeners.add(fn);if(listeners.size===1){update();window.visualViewport?.addEventListener("resize",update);window.visualViewport?.addEventListener("scroll",update);window.addEventListener("resize",update);}return()=>{listeners.delete(fn);if(!listeners.size){window.visualViewport?.removeEventListener("resize",update);window.visualViewport?.removeEventListener("scroll",update);window.removeEventListener("resize",update);cancelAnimationFrame(frame);value=null;}};}
const noop=()=>()=>{};
const snapshot=()=>value;
const empty=()=>null;
export function useVisualViewport(active=true){return useSyncExternalStore(active?subscribe:noop,active?snapshot:empty,empty);}
