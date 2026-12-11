#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════
 * 复古粒子字幕 MV · 单文件构建器（自动生成，勿手改）
 * 由 scripts/bundle.mjs 从 templates/ + scripts/lib/ + scripts/build.mjs 打包。
 * 重新生成：node scripts/bundle.mjs
 * ═══════════════════════════════════════════════════════════════ */

import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

/* 模板已内联：templates/mv.template.html */
const TEMPLATE_HTML = "<!DOCTYPE html>\n<html lang=\"zh-CN\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>{{PAGE_TITLE}}</title>\n<style>\n:root{\n{{THEME_ROOT}}\n}\n*{margin:0;padding:0;box-sizing:border-box;}\nhtml,body{background:var(--bg);color:var(--ink);\n  font-family:\"Press Start 2P\",\"Courier New\",ui-monospace,monospace;\n  min-height:100vh;display:flex;align-items:center;justify-content:center;}\n.stage{width:var(--stage-w);padding:18px 22px;}\n/* ── 头部 ── */\nheader{border:1px solid var(--line);background:var(--panel);padding:14px 18px;\n  display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;}\nh1{font-size:clamp(18px,2.6vw,30px);color:var(--bright);letter-spacing:.14em;\n  font-family:inherit;text-shadow:2px 2px 0 var(--shadow);}\n.meta{font-size:10px;letter-spacing:.22em;color:var(--dim);margin-top:10px;}\n.verse{font-size:10px;letter-spacing:.3em;color:var(--dim);white-space:nowrap;}\n.verse b{color:var(--accent);font-weight:normal;}\n/* ── 视窗 ── */\n.viewport-wrap{margin-top:14px;border:1px solid var(--line);background:#000;position:relative;}\n.viewport{display:block;width:100%;aspect-ratio:var(--aspect);image-rendering:pixelated;\n  image-rendering:crisp-edges;background:#000;}\n.crt{position:absolute;inset:0;pointer-events:none;\n  background:repeating-linear-gradient(0deg,rgba(0,0,0,.22) 0 1px,transparent 1px 3px);}\n.viewport-wrap canvas.overlay{position:absolute;inset:0;pointer-events:none;background:transparent;}\n.vignette{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 90px 30px rgba(0,0,10,.75);}\n/* ── 控制区 ── */\n.controls{margin-top:14px;border:1px solid var(--line);background:var(--panel);\n  padding:14px 18px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;}\n.time{font-size:10px;letter-spacing:.15em;color:var(--ink);min-width:44px;}\n.bar{flex:1;height:8px;background:#0d1226;border:1px solid var(--line);position:relative;\n  cursor:pointer;min-width:120px;}\n.bar .fill{position:absolute;left:0;top:0;bottom:0;width:0%;\n  background:linear-gradient(90deg,var(--grad-a),var(--grad-b));}\n.bar .thumb{position:absolute;top:50%;width:10px;height:10px;background:var(--bright);\n  transform:translate(-50%,-50%);box-shadow:0 0 8px var(--accent);}\nbutton{font-family:inherit;font-size:10px;letter-spacing:.25em;color:var(--bright);\n  background:#0d1330;border:1px solid #2a3560;padding:12px 18px;cursor:pointer;}\nbutton:hover{background:var(--shadow);box-shadow:0 0 10px var(--glow);}\nbutton:active{transform:translateY(1px);}\n.status{margin-left:auto;font-size:9px;letter-spacing:.25em;color:var(--dim);white-space:nowrap;}\n.tip{margin-top:12px;font-size:9px;letter-spacing:.2em;color:var(--dim);text-align:center;}\n@media(max-width:640px){.status{display:none;}}\n</style>\n</head>\n<body>\n<div class=\"stage\">\n  <header>\n    <div>\n      <h1>{{SONG_TITLE}}</h1>\n      <div class=\"meta\">{{HEADER_META}}</div>\n    </div>\n    <div class=\"verse\">{{VERSE_LABEL}} <b id=\"verseNo\">–</b>{{VERSE_TOTAL}}</div>\n  </header>\n\n  <div class=\"viewport-wrap\">\n    <canvas class=\"viewport\" id=\"view\" width=\"{{CANVAS_W}}\" height=\"{{CANVAS_H}}\"></canvas>\n    <canvas class=\"viewport overlay\" id=\"deco\" width=\"{{CANVAS_W}}\" height=\"{{CANVAS_H}}\"></canvas>\n    <div class=\"crt\"></div>\n    <div class=\"vignette\"></div>\n  </div>\n\n  <div class=\"controls\">\n    <span class=\"time\" id=\"tCur\">0:00</span>\n    <div class=\"bar\" id=\"bar\"><div class=\"fill\" id=\"fill\"></div><div class=\"thumb\" id=\"thumb\"></div></div>\n    <span class=\"time\" id=\"tTotal\">{{TOTAL_LABEL}}</span>\n    <button id=\"btnPlay\">▶ PLAY</button>\n    <button id=\"btnReplay\">↻ REPLAY</button>\n    <button id=\"btnRec\">● RECORD · WEBM</button>\n    <span class=\"status\" id=\"status\">就绪 · VP9 + Opus</span>\n  </div>\n  <div class=\"tip\">{{TIP_TEXT}}</div>\n</div>\n\n<audio id=\"song\" preload=\"auto\" src=\"{{AUDIO_SRC}}\"></audio>\n\n<script>\n\"use strict\";\n/* ═══════════ 配置（由 build.mjs 注入，勿手改） ═══════════ */\nconst CFG = {{CFG_JSON}};\n\n/* ═══════════ 画布 ═══════════ */\nconst W = CFG.width, H = CFG.height;\nconst view=document.getElementById(\"view\"),ctx=view.getContext(\"2d\");\nctx.imageSmoothingEnabled=false;\n\n/* ── 第1层：复古波点场（正弦干涉底纹） ── */\nconst bg=document.createElement(\"canvas\");bg.width=W;bg.height=H;\nconst bctx=bg.getContext(\"2d\");\nlet bgT=0;\nfunction renderBG(){\n  bctx.fillStyle=CFG.bg.dotField; bctx.fillRect(0,0,W,H);\n  bgT+=0.016;\n  const rows=CFG.bg.rows, cols=CFG.bg.cols;\n  for(let r=0;r<rows;r++){\n    const y=8+r*((H-16)/(rows-1));\n    for(let c=0;c<cols;c++){\n      const x=4+c*((W-8)/(cols-1));\n      const v=Math.sin(x*CFG.bg.f1+y*CFG.bg.f2+bgT*CFG.bg.s1)\n             +Math.sin(x*CFG.bg.f3-y*CFG.bg.f4-bgT*CFG.bg.s2)\n             +CFG.bg.amp*Math.sin(y*CFG.bg.f5+bgT*CFG.bg.s3);\n      const w=v/2.6; /* -1..1 */\n      if(w>CFG.bg.th){\n        const a=Math.min(1,(w-CFG.bg.th)*1.9);\n        const s=Math.min(3,1+(w-CFG.bg.th)*4);\n        bctx.fillStyle=`rgba(${40+40*a|0},${60+60*a|0},${140+100*a|0},${a*0.9})`;\n        bctx.fillRect(x-s/2,y-s/2,s,s);\n      }\n    }\n  }\n}\n\n/* ── 第2层：粒子字幕系统（文字→像素采样→弹簧凝聚/爆散） ── */\nconst off=document.createElement(\"canvas\");off.width=W;off.height=H;\nconst octx=off.getContext(\"2d\");\nfunction sampleText(text,fontSize,yFrac){\n  octx.clearRect(0,0,W,H);\n  octx.font=\"bold \"+fontSize+\"px \"+CFG.fontStack;\n  octx.textAlign=\"center\";octx.textBaseline=\"middle\";\n  octx.fillStyle=\"#fff\";\n  octx.fillText(text,W/2,H*yFrac);\n  const img=octx.getImageData(0,0,W,H).data;\n  const step=CFG.particle.sampleStep, pts=[];\n  for(let y=0;y<H;y+=step){\n    for(let x=0;x<W;x+=step){\n      if(img[(y*W+x)*4+3]>CFG.particle.alpha) pts.push([x,y]);\n    }\n  }\n  return pts;\n}\n/* 长句自动折行：保证字号不低于可读下限 */\nfunction wrapText(text,maxChars){\n  const ch=[...text];\n  if(ch.length<=maxChars) return [text];\n  const rows=[];\n  for(let i=0;i<ch.length;i+=maxChars) rows.push(ch.slice(i,i+maxChars).join(\"\"));\n  return rows;\n}\nfunction buildLine(line){\n  const P=CFG.particle;\n  const chars=[...line.text].length;\n  /* 字号按句子宽度自适应：宽画布大句多、窄画布自动缩字，避免顶出画面 */\n  const fit=Math.floor((W*0.94)/chars);\n  const fs=line.title\n    ? Math.min(CFG.particle.titleFontSize, fit)\n    : Math.max(P.minFontSize, Math.min(P.fontSize, fit));\n  /* 缩到下限仍放不下才折行 */\n  const perRow=CFG.particle.maxCharsPerRow || Math.max(1,Math.floor((W*0.94)/fs));\n  const rows=wrapText(line.text,perRow);\n  const homes=[];\n  const lineH=fs*0.95;\n  rows.forEach((row,ri)=>{\n    const yf=line.title?P.titleY:P.lyricY;\n    const shift=rows.length>1 ? (ri-(rows.length-1)/2)*lineH/H : 0;\n    sampleText(row,fs,yf+shift).forEach(p=>homes.push(p));\n  });\n  const pal=CFG.palettes[line.verse%Object.keys(CFG.palettes).length];\n  const ps=new Array(homes.length);\n  for(let i=0;i<homes.length;i++){\n    const a=Math.random()*Math.PI*2, r=P.spawnMin+Math.random()*P.spawnRange;\n    ps[i]={\n      hx:homes[i][0],hy:homes[i][1],\n      x:W/2+Math.cos(a)*r, y:H*0.5+Math.sin(a)*r*P.spawnSquash,\n      vx:0,vy:0,\n      s:2+((Math.random()*2)|0),\n      c:pal[(Math.random()*pal.length)|0],\n      d:Math.random()*P.stagger /* 形成时差，错落的凝聚感 */\n    };\n  }\n  return ps;\n}\nlet activeIdx=-1, particles=null;\nfunction setActive(i){\n  activeIdx=i;\n  particles = i>=0 ? buildLine(CFG.lyrics[i]) : null;\n}\nfunction updateParticles(now,dt){\n  if(activeIdx<0||!particles)return;\n  const L=CFG.lyrics[activeIdx];\n  const lt=now-L.t0, remain=L.t1-now;\n  const dispersing = remain<CFG.particle.out;\n  const P=CFG.particle;\n  for(let i=0;i<particles.length;i++){\n    const p=particles[i];\n    if(dispersing){\n      p.vx+=(Math.random()-0.5)*P.burst;\n      p.vy+=(Math.random()-0.5)*P.burst-P.rise;\n      p.vx*=P.disperseDamp;p.vy*=P.disperseDamp;\n      p.x+=p.vx;p.y+=p.vy;\n    }else if(lt>p.d){\n      p.vx=(p.vx+(p.hx-p.x)*P.k)*P.damp;\n      p.vy=(p.vy+(p.hy-p.y)*P.k)*P.damp;\n      p.x+=p.vx;p.y+=p.vy;\n    }else{\n      p.x+=(Math.random()-0.5)*P.idle;\n      p.y+=(Math.random()-0.5)*P.idle;\n    }\n  }\n}\nfunction drawParticles(){\n  if(!particles)return;\n  for(let i=0;i<particles.length;i++){\n    const p=particles[i];\n    ctx.fillStyle=p.c;\n    ctx.fillRect(p.x|0,p.y|0,p.s,p.s);\n  }\n}\n\n/* ── 第3层：二进制雨（边缘加亮） ── */\nconst RAIN=[];\nfor(let i=0;i<CFG.rain.count;i++)RAIN.push({\n  x:Math.random()*W,y:Math.random()*H,\n  v:CFG.rain.vMin+Math.random()*CFG.rain.vRange,\n  tail:CFG.rain.tailMin+(Math.random()*CFG.rain.tailRange|0)});\nfunction rainBit(x,y){const s=Math.sin(x*12.9898+y*78.233)*43758.5453;return (s-Math.floor(s))>0.5?'1':'0';}\nfunction drawRain(dt){\n  ctx.font=CFG.rain.font;ctx.textAlign='left';ctx.textBaseline='top';\n  for(const c of RAIN){\n    c.y+=c.v*dt;if(c.y-c.tail*10>H+20){c.y=-20;c.x=Math.random()*W;}\n    const edge=Math.min(c.x/W,1-c.x/W);           /* 0=贴边 */\n    const boost=edge<CFG.rain.edgeZone?CFG.rain.edgeBoost:1.0;\n    for(let k=0;k<c.tail;k++){\n      const yy=c.y-k*10;\n      if(yy<-12||yy>H+12)continue;\n      if(k===0)ctx.fillStyle=`rgba(${CFG.rain.rgbHead},${Math.min(1,0.85*boost)})`;\n      else     ctx.fillStyle=`rgba(${CFG.rain.rgbTail},${(1-k/c.tail)*0.42*boost})`;\n      ctx.fillText(rainBit(c.x,yy),c.x,yy);\n    }\n  }\n}\n\n/* ── 第4层：HUD 角框 + 代码标注 + 故障亮线 ── */\nconst HEXBLOCKS=CFG.hud.blocks;\nfunction drawHUD(t,verse){\n  ctx.lineWidth=1;\n  ctx.strokeStyle=CFG.hud.frame;\n  const m=CFG.hud.margin,L=CFG.hud.corner;\n  [[m,m,1,1],[W-m,m,-1,1],[m,H-m,1,-1],[W-m,H-m,-1,-1]].forEach(([x,y,dx,dy])=>{\n    ctx.beginPath();ctx.moveTo(x+L*dx,y);ctx.lineTo(x,y);ctx.lineTo(x,y+L*dy);ctx.stroke();\n  });\n  ctx.strokeStyle=CFG.hud.innerFrame;\n  ctx.strokeRect(m+4,m+4,W-2*m-8,H-2*m-8);\n  ctx.font=CFG.hud.hexFont;ctx.textAlign='left';ctx.textBaseline='top';\n  for(const b of HEXBLOCKS){\n    for(let i=0;i<b.lines.length;i++){\n      const flick=Math.sin(t*7+i*3+b.x)>0.92?0.25:1;  /* 偶发闪烁 */\n      ctx.fillStyle=`rgba(${CFG.hud.rgb},${0.5*flick})`;\n      ctx.fillText(b.lines[i],Math.min(b.x,W-70),b.y+i*10);\n    }\n  }\n  ctx.font=CFG.hud.statFont;\n  ctx.fillStyle=CFG.hud.statColor;\n  ctx.fillText('SIG '+((88+Math.sin(t*1.3)*4)|0)+'% ▓▓▓▓░',m+8,H-m-16);\n  ctx.textAlign='right';\n  const blink=(Math.floor(t*2)%2===0);\n  ctx.fillStyle=blink?CFG.hud.recOn:CFG.hud.recOff;\n  ctx.fillText('● REC '+(verse>0?('V'+verse):'IDLE'),W-m-8,H-m-16);\n  ctx.textAlign='left';\n  if(Math.random()<CFG.hud.glitchChance){\n    const gy=(Math.random()*H)|0;\n    ctx.fillStyle=CFG.hud.glitchColor;\n    ctx.fillRect(0,gy,W,2+((Math.random()*3)|0));\n  }\n}\n\n/* ── 第5层：东方美学装饰（檐角 · 梅枝 · 落花，像素风） ── */\nconst deco=document.getElementById(\"deco\"),dctx=deco.getContext(\"2d\");\ndctx.imageSmoothingEnabled=false;\n/* 确定性伪随机（装饰每帧重绘但不闪烁） */\nfunction mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}\nconst rng=mulberry32(CFG.seed);\nconst sDeco=document.createElement(\"canvas\");sDeco.width=W;sDeco.height=H;\nconst sctx=sDeco.getContext(\"2d\");\n(function drawStaticDeco(){\n  if(!CFG.deco.enabled) return;\n  const D=CFG.deco, BEAM=D.beam, BEAM_HI=D.beamHi, BEAM_DK=D.beamDk, TIP=D.tip;\n  /* ── 顶边檐角 ── */\n  sctx.fillStyle=BEAM;  sctx.fillRect(20,3,W-40,9);\n  sctx.fillStyle=BEAM_HI;sctx.fillRect(20,3,W-40,2);\n  sctx.fillStyle=BEAM_DK;\n  for(let x=24;x<W-24;x+=8)sctx.fillRect(x,12,2,5);\n  sctx.fillStyle=BEAM_DK;sctx.fillRect(20,12,W-40,1);\n  for(let i=0;i<6;i++){ sctx.fillStyle=i<2?TIP:BEAM; sctx.fillRect(0,i*2+1,20-i*3,2); }\n  sctx.fillStyle=TIP;sctx.fillRect(0,0,4,2);\n  sctx.fillStyle=D.tipHi;sctx.fillRect(0,0,2,1);\n  for(let i=0;i<6;i++){ sctx.fillStyle=i<2?TIP:BEAM; sctx.fillRect(W-20+i*3,i*2+1,20-i*3,2); }\n  sctx.fillStyle=TIP;sctx.fillRect(W-4,0,4,2);\n  sctx.fillStyle=D.tipHi;sctx.fillRect(W-2,0,2,1);\n  /* ── 底边台基 + 回纹点阵 ── */\n  sctx.fillStyle=BEAM_DK;sctx.fillRect(14,H-8,W-28,4);\n  sctx.fillStyle=D.plinth;\n  for(let x=20;x<W-16;x+=12){sctx.fillRect(x,H-7,3,2);sctx.fillRect(x+6,H-6,2,2);}\n  sctx.fillStyle=BEAM;sctx.fillRect(14,H-9,W-28,1);\n  /* ── 梅枝：递归分叉 ── */\n  function blossom(x,y,big){\n    const c=D.pinks[(rng()*D.pinks.length)|0];\n    sctx.fillStyle=c;\n    const d=big?5:4;\n    sctx.fillRect(x-1,y-d,2,2);sctx.fillRect(x-1,y+d-1,2,2);\n    sctx.fillRect(x-d,y-1,2,2);sctx.fillRect(x+d-1,y-1,2,2);\n    if(rng()<0.6){sctx.fillRect(x-d+1,y-d+1,2,2);sctx.fillRect(x+d-2,y-d+1,2,2);}\n    sctx.fillStyle=D.pinkCore;sctx.fillRect(x,y,1,1);\n  }\n  function bud(x,y){sctx.fillStyle=D.bud;sctx.fillRect(x,y,2,2);}\n  function branch(x,y,len,ang,depth){\n    const steps=Math.max(2,Math.floor(len/4));\n    for(let i=0;i<steps;i++){\n      x+=Math.cos(ang)*4;y+=Math.sin(ang)*4;\n      sctx.fillStyle=depth>2?D.branchDk:D.branch;\n      const w=depth>2?3:2;\n      sctx.fillRect(x|0,y|0,w,w);\n    }\n    if(depth<=1||len<14){if(rng()<0.85)blossom(x,y,rng()<0.35);else bud(x,y);return;}\n    if(rng()<0.85)branch(x,y,len*(0.55+rng()*0.2),ang-(0.25+rng()*0.5),depth-1);\n    if(rng()<0.85)branch(x,y,len*(0.5+rng()*0.2),ang+(0.2+rng()*0.45),depth-1);\n    if(rng()<0.5)blossom(x+(rng()*10-5),y+(rng()*8-4),rng()<0.3);\n    else bud(x,y);\n  }\n  for(const b of D.branches) branch(b[0],b[1],b[2],b[3],b[4]);\n})();\nconst PETALS=[];\nfor(let i=0;i<CFG.deco.petalCount;i++)PETALS.push({\n  x:rng()*W,y:rng()*H,v:7+rng()*9,ph:rng()*6.28,\n  c:CFG.deco.pinks[i%CFG.deco.pinks.length]});\nfunction drawDeco(t,dt){\n  dctx.clearRect(0,0,W,H);\n  if(!CFG.deco.enabled) return;\n  dctx.drawImage(sDeco,0,0);\n  for(const p of PETALS){\n    p.y+=p.v*dt;p.x+=Math.sin(t*1.1+p.ph)*0.35;\n    if(p.y>H+4){p.y=-4;p.x=Math.random()*W;}\n    dctx.fillStyle=p.c;\n    dctx.fillRect(p.x|0,p.y|0,2,3);\n  }\n}\n\n/* ═══════════ 播放控制 ═══════════ */\nconst audio=document.getElementById(\"song\");\nconst btnPlay=document.getElementById(\"btnPlay\"),btnReplay=document.getElementById(\"btnReplay\"),\n      btnRec=document.getElementById(\"btnRec\"),status=document.getElementById(\"status\"),\n      bar=document.getElementById(\"bar\"),fill=document.getElementById(\"fill\"),\n      thumb=document.getElementById(\"thumb\"),tCur=document.getElementById(\"tCur\"),\n      tTotal=document.getElementById(\"tTotal\"),verseNo=document.getElementById(\"verseNo\");\nfunction fmt(s){s=Math.max(0,s|0);return ((s/60)|0)+\":\"+String(s%60).padStart(2,\"0\");}\n\nlet playing=false;\nbtnPlay.onclick=()=>{ playing?audio.pause():audio.play(); };\nbtnReplay.onclick=()=>{ audio.currentTime=0;setActive(-1);audio.play(); };\naudio.onplay=()=>{playing=true;btnPlay.textContent=\"❚❚ PLAYING\";};\naudio.onpause=()=>{playing=false;btnPlay.textContent=\"▶ PLAY\";};\naudio.onended=()=>{playing=false;btnPlay.textContent=\"▶ PLAY\";if(recorder)stopRec();};\naudio.addEventListener(\"loadedmetadata\",()=>{\n  /* 以真实音频时长为准，回写显示与进度基准 */\n  if(isFinite(audio.duration)&&audio.duration>0) CFG.duration=audio.duration;\n  tTotal.textContent=fmt(CFG.duration);\n});\n\nfunction seek(e){\n  const r=bar.getBoundingClientRect();\n  audio.currentTime=Math.min(0.999,Math.max(0,(e.clientX-r.left)/r.width))*CFG.duration;\n  setActive(-1);\n}\nbar.addEventListener(\"pointerdown\",e=>{seek(e);\n  const mv=ev=>seek(ev), up=()=>{window.removeEventListener(\"pointermove\",mv);window.removeEventListener(\"pointerup\",up);};\n  window.addEventListener(\"pointermove\",mv);window.addEventListener(\"pointerup\",up);\n});\n\n/* ── 录制 WEBM（画布 60fps + 音轨合成） ── */\nlet recorder=null,chunks=[];\nbtnRec.onclick=()=>{\n  if(recorder){stopRec();return;}\n  try{\n    const actx=new (window.AudioContext||window.webkitAudioContext)();\n    const src=actx.createMediaElementSource(audio);\n    src.connect(actx.destination);\n    const dest=actx.createMediaStreamDestination();\n    src.connect(dest);\n    const vs=view.captureStream(60);\n    const mixed=new MediaStream([...vs.getVideoTracks(),...dest.stream.getAudioTracks()]);\n    recorder=new MediaRecorder(mixed,{mimeType:MediaRecorder.isTypeSupported(\"video/webm;codecs=vp9,opus\")?\"video/webm;codecs=vp9,opus\":\"video/webm\"});\n    chunks=[];\n    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};\n    recorder.onstop=()=>{\n      const blob=new Blob(chunks,{type:\"video/webm\"});\n      const a=document.createElement(\"a\");\n      a.href=URL.createObjectURL(blob);a.download=CFG.outputName;a.click();\n      status.textContent=\"就绪 · VP9 + Opus\";btnRec.textContent=\"● RECORD · WEBM\";\n      recorder=null;\n    };\n    recorder.start(200);\n    audio.currentTime=0;setActive(-1);audio.play();\n    btnRec.textContent=\"■ STOP · SAVE\";\n    status.textContent=\"REC ● 录制中\";\n  }catch(err){status.textContent=\"录制不可用:\"+err.message;}\n};\nfunction stopRec(){try{recorder.stop();}catch(e){}}\n\n/* ═══════════ 主循环 ═══════════ */\nlet last=performance.now();\nfunction frame(nowMs){\n  const dt=Math.min(0.05,(nowMs-last)/1000);last=nowMs;\n  const t=audio.currentTime;\n  /* 字幕状态机：命中区间即切换粒子目标 */\n  let idx=-1;\n  for(let i=0;i<CFG.lyrics.length;i++){ if(t>=CFG.lyrics[i].t0&&t<CFG.lyrics[i].t1){idx=i;break;} }\n  if(idx!==activeIdx)setActive(idx);\n  renderBG();\n  ctx.drawImage(bg,0,0);\n  drawRain(dt);\n  updateParticles(t,dt);\n  drawParticles();\n  const cv=idx>=0?CFG.lyrics[idx].verse:0;\n  drawHUD(t,cv);\n  drawDeco(t,dt);\n  const pc=Math.min(100,t/CFG.duration*100);\n  fill.style.width=pc+\"%\";thumb.style.left=pc+\"%\";\n  tCur.textContent=fmt(t);\n  verseNo.textContent = idx>=0&&CFG.lyrics[idx].verse>0 ? CFG.lyrics[idx].verse : \"–\";\n  requestAnimationFrame(frame);\n}\nrequestAnimationFrame(frame);\n</script>\n</body>\n</html>\n";

/* ── 内联：scripts/lib/audio.mjs ── */
/**
 * 音频探测与能量包络分析
 * 依赖沙箱预装的 ffmpeg / ffprobe，无需任何 npm 包。
 */




const AUDIO_MIME = {
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.mp4': 'audio/mp4',
  '.aac': 'audio/aac', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
  '.opus': 'audio/opus', '.flac': 'audio/flac', '.weba': 'audio/webm',
  '.webm': 'audio/webm', '.aiff': 'audio/aiff', '.amr': 'audio/amr'
};

function run(cmd, args, timeoutMs = 120000) {
  const r = spawnSync(cmd, args, { encoding: 'buffer', timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw new Error(`${cmd} 执行失败：${r.error.message}`);
  if (r.status !== 0) {
    throw new Error(`${cmd} 退出码 ${r.status}：${(r.stderr || Buffer.alloc(0)).toString('utf8').slice(-800)}`);
  }
  return r.stdout;
}

function assertMediaTools() {
  for (const tool of ['ffmpeg', 'ffprobe']) {
    const r = spawnSync(tool, ['-version'], { encoding: 'utf8', timeout: 15000 });
    if (r.error || r.status !== 0) {
      throw new Error(`未检测到 ${tool}，无法分析音频。请先确认沙箱媒体工具可用。`);
    }
  }
}

function probeDuration(file) {
  const out = run('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1', file
  ], 30000).toString('utf8').trim();
  const d = Number(out);
  if (!Number.isFinite(d) || d <= 0) throw new Error(`无法解析音频时长：${out || '(空)'}`);
  return d;
}

/**
 * RMS 能量包络：ffmpeg 解码为单声道 PCM → 每 hopMs 计算均方根 → 归一化 0..1
 * @returns {{hopMs:number, values:number[]}}
 */
function rmsEnvelope(file, hopMs = 20) {
  const dir = mkdtempSync(join(tmpdir(), 'mv-rms-'));
  try {
    const pcm = join(dir, 'raw.pcm');
    run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-ac', '1', '-ar', '8000', '-f', 's16le', pcm], 180000);
    const buf = readFileSync(pcm);
    const samplesPerHop = Math.max(1, Math.round((8000 * hopMs) / 1000));
    const n = Math.floor(buf.length / 2);
    const values = [];
    for (let start = 0; start < n; start += samplesPerHop) {
      let sum = 0, cnt = 0;
      for (let i = start; i < Math.min(start + samplesPerHop, n); i++) {
        const s = buf.readInt16LE(i * 2) / 32768;
        sum += s * s; cnt++;
      }
      values.push(cnt ? Math.sqrt(sum / cnt) : 0);
    }
    const max = values.reduce((a, b) => (b > a ? b : a), 0) || 1;
    return { hopMs, values: values.map((v) => v / max) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** 在 [lo,hi] 秒范围内寻找能量最低点（句间停顿），用于字幕边界吸附 */
function findValley(env, lo, hi) {
  const a = Math.max(0, Math.floor(lo * 1000 / env.hopMs));
  const b = Math.min(env.values.length - 1, Math.ceil(hi * 1000 / env.hopMs));
  if (b <= a) return (lo + hi) / 2;
  let best = a, bestV = Infinity;
  for (let i = a; i <= b; i++) if (env.values[i] < bestV) { bestV = env.values[i]; best = i; }
  return best * env.hopMs / 1000;
}

/** 人声起止粗定位：首个/末个超过阈值的帧，用于裁掉前奏静音 */
function voiceSpan(env, threshold = 0.12) {
  const idx = env.values.map((v, i) => (v >= threshold ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return { start: 0, end: env.values.length * env.hopMs / 1000 };
  return { start: idx[0] * env.hopMs / 1000, end: (idx.at(-1) + 1) * env.hopMs / 1000 };
}

function toDataURL(file) {
  const ext = extname(file).toLowerCase();
  const mime = AUDIO_MIME[ext] || 'audio/mpeg';
  return `data:${mime};base64,${readFileSync(file).toString('base64')}`;
}

/**
 * 为离线单文件交付压缩音频（内嵌 base64 会让 HTML 膨胀约 1.37 倍）
 * @param {{bitrateKbps?:number}} opts
 */
function transcodeForEmbed(file, bitrateKbps = 128) {
  const dir = mkdtempSync(join(tmpdir(), 'mv-embed-'));
  const out = join(dir, 'song.m4a');
  run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vn',
    '-c:a', 'aac', '-b:a', `${bitrateKbps}k`, '-movflags', '+faststart', out], 240000);
  return { file: out, dir, mime: 'audio/mp4' };
}

function cleanup(...dirs) {
  for (const d of dirs) { try { rmSync(d, { recursive: true, force: true }); } catch { /* 忽略 */ } }
}

/* ── 内联：scripts/lib/lyrics.mjs ── */
/**
 * 歌词解析 + 主歌/副歌分段 + 能量谷值时间轴对齐
 */

const TIME_TAG = /\[(\d{1,2}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g;

function toSeconds(min, sec) {
  return Number(min) * 60 + Number(sec);
}

/** 解析 LRC：支持一行多时间戳、元数据标签 */
function parseLRC(text) {
  const meta = {};
  const lines = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const mInfo = line.match(/^\[([a-zA-Z#]+)\s*:\s*(.*)\]$/);
    if (mInfo) { meta[mInfo[1].toLowerCase()] = mInfo[2].trim(); continue; }
    const tags = [...line.matchAll(TIME_TAG)].map((m) => toSeconds(m[1], m[2]));
    if (!tags.length) continue;
    const content = line.replace(TIME_TAG, '').trim();
    if (!content) continue;
    for (const t of tags) lines.push({ t0: t, text: content });
  }
  lines.sort((a, b) => a.t0 - b.t0);
  for (let i = 0; i < lines.length; i++) {
    lines[i].t1 = i + 1 < lines.length ? lines[i + 1].t0 : null;
  }
  return { meta, lines };
}

/** 解析 SRT / VTT */
function parseSRT(text) {
  const lines = [];
  const blocks = String(text).replace(/^WEBVTT.*$/m, '').split(/\r?\n\s*\r?\n/);
  for (const block of blocks) {
    const rows = block.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
    const idx = rows.findIndex((r) => r.includes('-->'));
    if (idx === -1) continue;
    const m = rows[idx].match(/(\d{1,2}:)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})\s*-->\s*(\d{1,2}:)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})/);
    if (!m) continue;
    const at = (h, mi, s, ms) => (Number(h || 0) * 3600 + Number(mi) * 60 + Number(s)) + Number('0.' + ms);
    const content = rows.slice(idx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (!content) continue;
    lines.push({ t0: at(m[1], m[2], m[3], m[4]), t1: at(m[5], m[6], m[7], m[8]), text: content });
  }
  lines.sort((a, b) => a.t0 - b.t0);
  return { meta: {}, lines };
}

/** 纯文本歌词：无时间戳，按 duration + 能量包络自动铺时间轴 */
function parsePlain(text) {
  const rows = String(text).split(/\r?\n/).map((r) => r.trim()).filter((r) => r && !/^\[.*\]$/.test(r));
  return { meta: {}, lines: rows.map((t) => ({ t0: null, t1: null, text: t })) };
}

function detectFormat(text) {
  if (/-->/.test(text)) return 'srt';
  if (TIME_TAG.test(text)) { TIME_TAG.lastIndex = 0; return 'lrc'; }
  TIME_TAG.lastIndex = 0;
  return 'plain';
}

function parseLyrics(text, format) {
  const f = format || detectFormat(text);
  const r = f === 'srt' ? parseSRT(text) : f === 'lrc' ? parseLRC(text) : parsePlain(text);
  return { format: f, ...r };
}

/** 去掉标点与空白后的纯文字，用于副歌指纹比对 */
function fingerprint(s) {
  return [...String(s)].filter((c) => /[\p{L}\p{N}]/u.test(c)).join('').toLowerCase();
}

/**
 * 主歌/副歌分段（hook 锚点法）
 *
 * 反复出现的歌词行（如「我爱你」）是副歌锚点：**每一次锚点出现开启一个新的乐段**，
 * 其后的铺陈行归入该段，直到下一个锚点。连续多行的副歌块整体算一段。
 * 锚点之前（含点题句）为 verse 0，对应 HUD 的 IDLE 态与标题配色。
 * 这与参考成品 verse:0/1/2/3/4 的分组完全一致。
 */
function segmentVerses(lines, opts = {}) {
  const fps = lines.map((l) => fingerprint(l.text));
  const counts = new Map();
  for (const fp of fps) if (fp) counts.set(fp, (counts.get(fp) || 0) + 1);
  const minRepeat = opts.minRepeat ?? 2;
  const isHook = (i) => { const fp = fps[i]; return !!fp && counts.get(fp) >= minRepeat; };

  let verse = 0;
  lines.forEach((l, i) => {
    const prevIsHook = i > 0 && isHook(i - 1);
    /* 锚点行开启新段；副歌块内连续锚点沿用同段 */
    if (isHook(i) && !prevIsHook) verse++;
    l.verse = verse;
    l.chorus = isHook(i);
  });

  const chorusCount = [...counts.values()].filter((n) => n >= minRepeat).length;

  /* 无任何重复行的歌（通谱体/念白）：按固定行数为一段，保证粒子仍有轮色 */
  if (verse === 0) {
    const per = opts.linesPerVerse ?? 4;
    let idx = 0;
    lines.forEach((l, i) => {
      if (i === 0 && l.title) { l.verse = 0; return; }
      l.verse = Math.floor(idx / per) + 1;
      idx++;
    });
    return { lines, verseCount: Math.max(1, Math.ceil(idx / per)), chorusCount: 0, fallback: true };
  }

  return { lines, verseCount: verse, chorusCount, fallback: false };
}

/**
 * 无时间戳歌词 → 按字符数权重铺满 duration，再吸附到能量谷值。
 * 短前奏/尾奏自动留白。
 */
function distributeTiming(lines, duration, env, opts = {}) {
  const lead = opts.lead ?? Math.min(1.2, duration * 0.02);
  const tail = opts.tail ?? Math.min(0.6, duration * 0.01);
  const weights = lines.map((l) => Math.max(2, [...l.text].length));
  const total = weights.reduce((a, b) => a + b, 0);
  const span = Math.max(1, duration - lead - tail);
  let cursor = lead;
  lines.forEach((l, i) => {
    const w = (weights[i] / total) * span;
    l.t0 = cursor;
    l.t1 = i === lines.length - 1 ? Math.min(duration, cursor + w + tail) : cursor + w;
    cursor = l.t1;
  });
  return alignToEnergy(lines, env, opts);
}

/**
 * 已有时间戳的歌词 → 把边界吸附到音频能量谷值（句间停顿），
 * 使字幕切换与真实换气/乐句分界一致。
 */
function alignToEnergy(lines, env, opts = {}) {
  const win = opts.window ?? 0.45;      // 谷值搜索半径（秒）
  const minGap = opts.minGap ?? 0.15;   // 相邻句最小间隔
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const next = lines[i + 1];
    if (l.t1 == null) l.t1 = next ? next.t0 : null;
    if (l.t1 == null) l.t1 = l.t0 + 3;
    if (env && env.values.length) {
      const lo = Math.max(l.t0 + minGap, l.t1 - win);
      const hi = next ? Math.min(l.t1 + win, next.t1 - minGap) : l.t1 + win * 0.5;
      if (hi > lo) {
        const snapped = findValleySafe(env, lo, hi);
        if (snapped != null) l.t1 = snapped;
      }
    }
    if (next && next.t0 < l.t1 + minGap * 0.4) next.t0 = l.t1 + minGap * 0.4;
  }
  return lines;
}

function findValleySafe(env, lo, hi) {
  const a = Math.max(0, Math.floor(lo * 1000 / env.hopMs));
  const b = Math.min(env.values.length - 1, Math.ceil(hi * 1000 / env.hopMs));
  if (b <= a) return null;
  let best = a, bestV = Infinity;
  for (let i = a; i <= b; i++) if (env.values[i] < bestV) { bestV = env.values[i]; best = i; }
  /* 谷值不明显（能量全程高位）时保留原边界，避免强行吸附造成错位 */
  return bestV > 0.55 ? null : best * env.hopMs / 1000;
}

/** 首行标记为 title（大字号居中呈现），与参考实现一致 */
function markTitle(lines, songTitle) {
  if (!lines.length) return lines;
  const fp = fingerprint(songTitle || '');
  lines[0].title = fp ? fingerprint(lines[0].text) === fp : true;
  return lines;
}

function toLyricJSON(lines) {
  return lines.map((l) => ({
    t0: Number(l.t0.toFixed(2)),
    t1: Number(l.t1.toFixed(2)),
    text: l.text,
    verse: l.verse,
    ...(l.title ? { title: true } : {}),
    ...(l.chorus ? { chorus: true } : {})
  }));
}

/* ── 内联：scripts/lib/themes.mjs ── */
/**
 * 视效主题：页面 CSS token + 画布渲染参数
 * 默认 cyber-blue 完整复刻参考成品「我爱你不问归期 · 复古粒子MV」。
 */

const FORMATS = {
  '16:9': { w: 640, h: 360, stage: 'min(96vw,1180px)', maxChars: 12 },
  '9:16': { w: 360, h: 640, stage: 'min(96vw,460px)', maxChars: 7 },
  '4:3': { w: 560, h: 420, stage: 'min(96vw,1000px)', maxChars: 10 },
  '1:1': { w: 480, h: 480, stage: 'min(96vw,760px)', maxChars: 8 }
};

const THEMES = {
  'cyber-blue': {
    label: '赛博靛蓝（默认 · 复刻参考成品）',
    root: {
      bg: '#05070f', panel: '#0a0e1c', line: '#1b2340', ink: '#8fa4d8',
      bright: '#cfe0ff', accent: '#6f8dff', dim: '#3a4a7a',
      shadow: '#16204a', gradA: '#2a3a7a', gradB: '#6f8dff', glow: 'rgba(111,141,255,.35)'
    },
    canvas: { dotField: '#02040a' },
    palettes: {
      0: ['#9db4ff', '#cfe0ff', '#6f8dff'],
      1: ['#6f8dff', '#8fb0ff', '#5a78e8'],
      2: ['#7fd0ff', '#a8e2ff', '#5fb0e8'],
      3: ['#b48cff', '#d4bcff', '#9a6ef0'],
      4: ['#7fd0ff', '#cfe0ff', '#6f8dff']
    },
    rain: { rgbHead: '127,208,255', rgbTail: '70,100,190' },
    hud: {
      frame: 'rgba(111,141,255,0.6)', innerFrame: 'rgba(60,80,160,0.35)',
      rgb: '110,140,230', statColor: 'rgba(143,164,216,0.85)',
      recOn: 'rgba(127,208,255,0.95)', recOff: 'rgba(127,208,255,0.3)',
      glitchColor: 'rgba(140,180,255,0.10)'
    },
    deco: {
      beam: '#26324f', beamHi: '#4a5c8a', beamDk: '#1b2440', tip: '#5a6ea8',
      tipHi: '#7f96d8', plinth: '#31405f', branch: '#3d3040', branchDk: '#2e2430',
      pinks: ['#d98aa2', '#e8a4b8', '#f0c0cc'], pinkCore: '#f5e3ea', bud: '#b06a82'
    }
  },

  'ink-gold': {
    label: '墨金古风（诗词/国风歌曲）',
    root: {
      bg: '#0a0806', panel: '#12100c', line: '#3a3222', ink: '#c8b48a',
      bright: '#f0e2c0', accent: '#d4a843', dim: '#6b5a38',
      shadow: '#2a2416', gradA: '#6b5220', gradB: '#d4a843', glow: 'rgba(212,168,67,.35)'
    },
    canvas: { dotField: '#060503' },
    palettes: {
      0: ['#f0e2c0', '#d4a843', '#b08830'],
      1: ['#d4a843', '#e8c86a', '#a87820'],
      2: ['#e8b060', '#f5d090', '#c08830'],
      3: ['#c8d8b0', '#9ab878', '#6b8848'],
      4: ['#f0e2c0', '#d4a843', '#8a6a28']
    },
    rain: { rgbHead: '232,200,106', rgbTail: '150,110,40' },
    hud: {
      frame: 'rgba(212,168,67,0.6)', innerFrame: 'rgba(140,110,50,0.35)',
      rgb: '200,160,90', statColor: 'rgba(200,180,138,0.85)',
      recOn: 'rgba(240,226,192,0.95)', recOff: 'rgba(240,226,192,0.3)',
      glitchColor: 'rgba(240,226,192,0.10)'
    },
    deco: {
      beam: '#4a3a1e', beamHi: '#7a6030', beamDk: '#2e2412', tip: '#a8843c',
      tipHi: '#d4a843', plinth: '#5a4626', branch: '#4a3420', branchDk: '#382618',
      pinks: ['#e8b0a0', '#f5cdb8', '#d0907c'], pinkCore: '#fdf0e0', bud: '#a86a52'
    }
  },

  'peach-blossom': {
    label: '桃粉柔光（情歌/甜系）',
    root: {
      bg: '#0d0710', panel: '#150c18', line: '#3a2040', ink: '#e0b8d0',
      bright: '#ffe4f0', accent: '#ff8fb8', dim: '#7a4868',
      shadow: '#2a1430', gradA: '#8a3868', gradB: '#ff8fb8', glow: 'rgba(255,143,184,.35)'
    },
    canvas: { dotField: '#08040a' },
    palettes: {
      0: ['#ffe4f0', '#ff8fb8', '#e06898'],
      1: ['#ff8fb8', '#ffb0cc', '#f06898'],
      2: ['#c8a0ff', '#e0c8ff', '#a878e8'],
      3: ['#ff9fb0', '#ffc8b8', '#e87888'],
      4: ['#ffe4f0', '#ff8fb8', '#a878e8']
    },
    rain: { rgbHead: '255,176,204', rgbTail: '180,90,140' },
    hud: {
      frame: 'rgba(255,143,184,0.6)', innerFrame: 'rgba(160,80,130,0.35)',
      rgb: '230,130,180', statColor: 'rgba(224,184,208,0.85)',
      recOn: 'rgba(255,228,240,0.95)', recOff: 'rgba(255,228,240,0.3)',
      glitchColor: 'rgba(255,228,240,0.10)'
    },
    deco: {
      beam: '#4a2440', beamHi: '#7a3c68', beamDk: '#2e1428', tip: '#a85888',
      tipHi: '#ff8fb8', plinth: '#5a2c4c', branch: '#4a2038', branchDk: '#38182c',
      pinks: ['#ffb0cc', '#ffd0e0', '#f090b0'], pinkCore: '#fff4f8', bud: '#c06888'
    }
  },

  'jade-mist': {
    label: '青玉烟雨（山水/禅意）',
    root: {
      bg: '#060d0c', panel: '#0c1816', line: '#1e3a36', ink: '#9ac8bc',
      bright: '#d8f0e8', accent: '#4fc8a8', dim: '#3a6a5e',
      shadow: '#14302c', gradA: '#1e6a58', gradB: '#4fc8a8', glow: 'rgba(79,200,168,.35)'
    },
    canvas: { dotField: '#030807' },
    palettes: {
      0: ['#d8f0e8', '#4fc8a8', '#2fa888'],
      1: ['#4fc8a8', '#80e0c8', '#28907a'],
      2: ['#a0d8f0', '#c8e8f8', '#68b0d0'],
      3: ['#c8e090', '#e0f0b8', '#98b860'],
      4: ['#d8f0e8', '#4fc8a8', '#68b0d0']
    },
    rain: { rgbHead: '128,224,200', rgbTail: '50,140,120' },
    hud: {
      frame: 'rgba(79,200,168,0.6)', innerFrame: 'rgba(40,120,100,0.35)',
      rgb: '90,180,160', statColor: 'rgba(154,200,188,0.85)',
      recOn: 'rgba(128,224,200,0.95)', recOff: 'rgba(128,224,200,0.3)',
      glitchColor: 'rgba(128,224,200,0.10)'
    },
    deco: {
      beam: '#22463e', beamHi: '#3e6e60', beamDk: '#16302a', tip: '#4e8a7a',
      tipHi: '#7fc8b0', plinth: '#2e5a4e', branch: '#3a2e28', branchDk: '#2a2220',
      pinks: ['#e8c0d0', '#f5d8e4', '#d0a0b8'], pinkCore: '#fdf4f8', bud: '#a87088'
    }
  },

  'crimson-noir': {
    label: '朱砂暗夜（戏腔/武侠）',
    root: {
      bg: '#0c0508', panel: '#160a10', line: '#401828', ink: '#d8a0b0',
      bright: '#ffe0e8', accent: '#e83a5a', dim: '#803048',
      shadow: '#30101c', gradA: '#8a1830', gradB: '#e83a5a', glow: 'rgba(232,58,90,.35)'
    },
    canvas: { dotField: '#080305' },
    palettes: {
      0: ['#ffe0e8', '#e83a5a', '#c02040'],
      1: ['#e83a5a', '#ff6880', '#b8203c'],
      2: ['#f0a030', '#ffc868', '#c87818'],
      3: ['#c890ff', '#e0c0ff', '#9a58e0'],
      4: ['#ffe0e8', '#e83a5a', '#f0a030']
    },
    rain: { rgbHead: '255,104,128', rgbTail: '170,40,70' },
    hud: {
      frame: 'rgba(232,58,90,0.6)', innerFrame: 'rgba(150,30,60,0.35)',
      rgb: '220,80,110', statColor: 'rgba(216,160,176,0.85)',
      recOn: 'rgba(255,104,128,0.95)', recOff: 'rgba(255,104,128,0.3)',
      glitchColor: 'rgba(255,104,128,0.10)'
    },
    deco: {
      beam: '#4a1828', beamHi: '#7a2c44', beamDk: '#2e0e1a', tip: '#a83858',
      tipHi: '#e83a5a', plinth: '#5a2030', branch: '#4a2418', branchDk: '#381c14',
      pinks: ['#f0b0a0', '#f8d0c0', '#d89078'], pinkCore: '#fff4f0', bud: '#b06048'
    }
  }
};

/** 粒子物理与镜头参数（与参考成品实测值一致） */
const MOTION = {
  particle: {
    sampleStep: 2, alpha: 140,
    fontSize: 52, titleFontSize: 58, minFontSize: 22,
    titleY: 0.42, lyricY: 0.50,
    spawnMin: 120, spawnRange: 380, spawnSquash: 0.6,
    stagger: 0.25, k: 0.045, damp: 0.86,
    out: 0.75, burst: 2.4, rise: 0.6, disperseDamp: 0.985, idle: 1.5
  },
  bg: { rows: 26, cols: 110, f1: 0.020, f2: 0.11, f3: 0.008, f4: 0.045, f5: 0.30, amp: 0.6, s1: 0.75, s2: 0.45, s3: 0.30, th: 0.42 },
  rain: { count: 22, vMin: 26, vRange: 80, tailMin: 6, tailRange: 12, font: '9px monospace', edgeZone: 0.20, edgeBoost: 1.7 },
  hud: {
    margin: 10, corner: 16, hexFont: '8px monospace', statFont: '9px monospace',
    glitchChance: 0.02,
    blocks: [
      { x: 26, y: 34, lines: ['10110 1110 0', '0111010111 101', '1.10 0011000'] },
      { x: 522, y: 52, lines: ['0x1F 1101', '100111 0111', '10 011001'] },
      { x: 532, y: 274, lines: ['110101', '0011.1', '100111'] },
      { x: 30, y: 280, lines: ['0x1A 0110', '11 010010'] }
    ]
  },
  deco: {
    enabled: true, petalCount: 9,
    branches: [[6, 58, 120, -0.28, 4], [46, 26, 64, -0.9, 3], [150, 30, 52, 0.35, 2]]
  },
  fontStack: "'Microsoft YaHei','PingFang SC','Noto Sans SC',sans-serif"
};

function resolveTheme(name) {
  const t = THEMES[name] || THEMES['cyber-blue'];
  return t;
}

/* ── 构建入口：scripts/build.mjs ── */
/**
 * 复古粒子字幕 MV 构建器
 * 输入：歌曲音频 + 歌词（LRC/SRT/纯文本） + 作者信息
 * 输出：离线单文件 HTML（音频内嵌）或外链音频版
 *
 * 用法：
 *   node build.mjs --config mv.config.json
 *   node build.mjs --audio song.mp3 --lyrics song.lrc --title 歌名 --artist 作者 --out mv.html
 */






function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
}
function flag(name) { return process.argv.includes(`--${name}`); }
function fail(msg) { console.error(`\n✗ ${msg}\n`); process.exit(1); }

function loadConfig() {
  const cp = arg('config');
  const base = cp ? resolve(dirname(cp), '.') : process.cwd();
  const c = cp ? JSON.parse(readFileSync(cp, 'utf8')) : {};
  return {
    audio: arg('audio', c.audio),
    lyrics: arg('lyrics', c.lyrics),
    lyricsFormat: arg('format', c.lyricsFormat),
    title: arg('title', c.title),
    artist: arg('artist', c.artist),
    composer: arg('composer', c.composer),
    lyricist: arg('lyricist', c.lyricist),
    out: arg('out', c.out),
    theme: arg('theme', c.theme) || 'cyber-blue',
    aspect: arg('aspect', c.aspect) || '16:9',
    externalAudio: flag('external-audio') || !!c.externalAudio,
    embedBitrate: Number(arg('bitrate', c.embedBitrate) || 128),
    noDeco: flag('no-deco') || !!c.noDeco,
    seed: Number(arg('seed', c.seed) || 20261209),
    label: arg('label', c.label) || 'MV',
    base,
    raw: c
  };
}

function safeName(s) {
  return String(s).replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '') || 'mv';
}

function adaptForFormat(motion, formatKey, W, H) {
  const m = JSON.parse(JSON.stringify(motion));
  if (formatKey === '16:9') return m;
  const scale = Math.min(W, H) / 360;
  /* 波点场密度随画布面积缩放，保持单点视觉尺寸一致 */
  m.bg.cols = Math.max(30, Math.round(110 * (W / 640)));
  m.bg.rows = Math.max(24, Math.round(26 * (H / 360)));
  m.rain.count = Math.max(10, Math.round(22 * (W / 640)) + Math.round(6 * (H / 360 - 1)));
  m.particle.spawnMin = Math.round(m.particle.spawnMin * scale);
  m.particle.spawnRange = Math.round(m.particle.spawnRange * scale);
  m.hud.blocks = m.hud.blocks.map((b, i) => ({
    x: i === 1 || i === 2 ? W - 118 + (i === 2 ? 10 : 0) : b.x,
    y: i === 2 || i === 3 ? H - 86 + (i === 3 ? 6 : 0) : b.y,
    lines: b.lines
  }));
  if (formatKey === '9:16') {
    m.deco.branches = [[6, 96, 96, -0.24, 4], [40, 44, 56, -0.85, 3], [120, 52, 44, 0.4, 2]];
    m.deco.petalCount = 7;
  }
  return m;
}

function main() {
  const cfg = loadConfig();
  if (!cfg.audio) fail('缺少音频：--audio <歌曲文件> 或 config.audio');
  if (!cfg.lyrics) fail('缺少歌词：--lyrics <lrc/srt/txt> 或 config.lyrics');
  if (!cfg.title) fail('缺少歌名：--title <歌名> 或 config.title');

  const audioPath = resolve(cfg.base, cfg.audio);
  const lyricsPath = resolve(cfg.base, cfg.lyrics);
  if (!existsSync(audioPath)) fail(`音频不存在：${audioPath}`);
  if (!existsSync(lyricsPath)) fail(`歌词文件不存在：${lyricsPath}`);

  const theme = resolveTheme(cfg.theme);
  if (!theme) fail(`主题不存在：${cfg.theme}，可选 ${Object.keys(THEMES).join(' / ')}`);
  const fmt = FORMATS[cfg.aspect];
  if (!fmt) fail(`画幅不支持：${cfg.aspect}，可选 ${Object.keys(FORMATS).join(' / ')}`);

  console.log('▸ 检查媒体工具链…');
  assertMediaTools();

  console.log('▸ 探测音频时长与能量包络…');
  const duration = probeDuration(audioPath);
  const env = rmsEnvelope(audioPath, 20);
  const span = voiceSpan(env);

  console.log('▸ 解析歌词…');
  const parsed = parseLyrics(readFileSync(lyricsPath, 'utf8'), cfg.lyricsFormat);
  if (!parsed.lines.length) fail('歌词解析结果为空，请检查文件格式');
  const A = cfg.raw.align || {};

  /* 先标点题句再分段：hook 锚点法需要知道首行是否为点题句（verse 0） */
  markTitle(parsed.lines, cfg.title);
  const seg = segmentVerses(parsed.lines, { minRepeat: A.minRepeat, linesPerVerse: A.linesPerVerse });

  const hasTiming = parsed.format !== 'plain';
  if (hasTiming) {
    /* LRC 常只给起始时间戳：末句 t1 必须补到曲终，否则尾句提前消散留空窗 */
    seg.lines.at(-1).t1 = null;
    alignToEnergy(seg.lines, env, A);
    seg.lines.at(-1).t1 = Number(duration.toFixed(2));
    console.log(`  时间轴来源：${parsed.format.toUpperCase()}（已按能量谷值微调边界，末句补至曲终）`);
  } else {
    distributeTiming(seg.lines, duration, env, { lead: Math.max(0.4, A.lead ?? span.start), tail: A.tail ?? 0.6 });
    console.log(`  时间轴来源：按字符权重自动铺设 + 能量谷值吸附（纯文本歌词，建议抽听切换点）`);
  }

  const lyricJSON = toLyricJSON(seg.lines);
  const endAt = lyricJSON.at(-1).t1;

  /* 音频内嵌 or 外链 */
  let audioSrc, tempDirs = [], embedFile = audioPath;
  if (cfg.externalAudio) {
    const outDir = dirname(resolve(process.cwd(), cfg.out || 'mv.html'));
    const dest = join(outDir, `${safeName(cfg.title)}${extname(audioPath) || '.mp3'}`);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(dest, readFileSync(audioPath));
    audioSrc = basename(dest);
    console.log(`▸ 外链音频模式：${basename(dest)}`);
  } else {
    console.log(`▸ 转码内嵌音频（AAC ${cfg.embedBitrate}kbps）…`);
    const t = transcodeForEmbed(audioPath, cfg.embedBitrate);
    tempDirs.push(t.dir); embedFile = t.file;
    audioSrc = toDataURL(embedFile);
    console.log(`  内嵌体积：${(Buffer.byteLength(audioSrc) / 1048576).toFixed(2)} MB`);
  }

  const motion = adaptForFormat(MOTION, cfg.aspect, fmt.w, fmt.h);
  const maxChars = cfg.raw.maxCharsPerRow || fmt.maxChars;
  const title = cfg.title;
  const roles = [
    cfg.artist && `制作/演唱：${cfg.artist}`,
    cfg.composer && `作曲：${cfg.composer}`,
    cfg.lyricist && `作词：${cfg.lyricist}`
  ].filter(Boolean).join(' · ');

  const CFG = {
    title,
    artist: cfg.artist || '',
    duration: Number(duration.toFixed(2)),
    width: fmt.w, height: fmt.h,
    seed: cfg.seed,
    outputName: `${safeName(title)}_MV.webm`,
    fontStack: motion.fontStack,
    lyrics: lyricJSON,
    palettes: theme.palettes,
    bg: { ...motion.bg, dotField: theme.canvas.dotField },
    particle: {
      ...motion.particle,
      maxCharsPerRow: maxChars
    },
    rain: { ...motion.rain, ...theme.rain },
    hud: { ...motion.hud, ...theme.hud },
    deco: { ...motion.deco, ...theme.deco, enabled: !cfg.noDeco }
  };

  const metaBits = [
    `${Math.round(duration)}S ${cfg.label}`,
    `${fmt.w * 3}×${fmt.h * 3}`,
    '60FPS',
    '复古数码',
    roles
  ].filter(Boolean).join(' · ');

  let html = TEMPLATE_HTML;
  const rootLines = Object.entries({
    bg: theme.root.bg, panel: theme.root.panel, line: theme.root.line, ink: theme.root.ink,
    bright: theme.root.bright, accent: theme.root.accent, dim: theme.root.dim,
    shadow: theme.root.shadow, 'grad-a': theme.root.gradA, 'grad-b': theme.root.gradB,
    glow: theme.root.glow, 'stage-w': fmt.stage, aspect: `${fmt.w}/${fmt.h}`
  }).map(([k, v]) => `  --${k}:${v};`).join('\n');

  const subs = {
    '{{PAGE_TITLE}}': `${title} · ${cfg.artist || '粒子MV'} · 复古粒子MV`,
    '{{SONG_TITLE}}': escapeHtml(title),
    '{{HEADER_META}}': escapeHtml(metaBits),
    '{{VERSE_LABEL}}': 'VERSE',
    '{{VERSE_TOTAL}}': `/${seg.verseCount}`,
    '{{TOTAL_LABEL}}': `0:${Math.round(duration)}`,
    '{{TIP_TEXT}}': `DOUBLE-CLICK 离线可用 · 歌词${hasTiming ? '按音频能量谷值逐句对齐' : '自动对齐音频能量谷值'} · 字幕像素粒子凝聚/消散`,
    '{{CANVAS_W}}': String(fmt.w),
    '{{CANVAS_H}}': String(fmt.h),
    '{{AUDIO_SRC}}': audioSrc,
    '{{THEME_ROOT}}': rootLines,
    '{{CFG_JSON}}': JSON.stringify(CFG)
  };
  /* 先替换长占位符，避免 AUDIO_SRC 内容吞掉后续标记 */
  for (const [k, v] of Object.entries(subs)) html = html.split(k).join(v);
  if (/\{\{[A-Z_]+\}\}/.test(html)) {
    fail(`模板占位符未替换完成：${html.match(/\{\{[A-Z_]+\}\}/g).slice(0, 5).join(', ')}`);
  }

  const outPath = resolve(process.cwd(), cfg.out || `${safeName(title)}_复古粒子MV.html`);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html);
  cleanup(...tempDirs);

  const kb = Buffer.byteLength(html) / 1024;
  console.log('\n✓ 构建完成');
  console.log(`  产物      ${outPath}`);
  console.log(`  体积      ${kb > 1024 ? (kb / 1024).toFixed(2) + ' MB' : kb.toFixed(0) + ' KB'}`);
  console.log(`  时长      ${duration.toFixed(2)}s（字幕覆盖至 ${endAt.toFixed(2)}s）`);
  console.log(`  画幅      ${cfg.aspect} · ${fmt.w}×${fmt.h} · 字号自适应 ≤${CFG.particle.fontSize}px（下限 ${CFG.particle.minFontSize}px）· 每行≤${maxChars}字`);
  console.log(`  主题      ${theme.label}`);
  console.log(`  分段      ${seg.verseCount} 段（副歌指纹 ${seg.chorusCount} 组）`);
  console.log(`  人声区间  ${span.start.toFixed(2)}s – ${span.end.toFixed(2)}s`);
  console.log(`  字幕      ${lyricJSON.length} 行`);
  console.log(`  装饰层    ${cfg.noDeco ? '已关闭' : '檐角 · 梅枝 · 落花'}`);
  console.log('\n  打开 HTML → ▶ PLAY 播放；● RECORD · WEBM 可导出带音轨的 VP9/Opus 视频。');
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

main();
