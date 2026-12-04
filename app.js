(() => {
  'use strict';
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const sections=$$('.slide'), lesson=window.LESSON, reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current=0, timerStart=0, elapsed=0, running=false, toastHandle;
  const animate=(target,vars)=>{if(window.gsap&&!reduce)gsap.fromTo(target,{autoAlpha:.4,y:8},{autoAlpha:1,y:0,duration:.24,overwrite:true,...vars});};
  function toast(text){$('#toast').textContent=text;$('#toast').style.display='block';clearTimeout(toastHandle);toastHandle=setTimeout(()=>$('#toast').style.display='none',3500);}
  function setCurrent(i){
    current=Math.max(0,Math.min(sections.length-1,i));
    $('#chapter-label').textContent=lesson[current].chapter;
    $('#page-number').textContent=String(current+1).padStart(2,'0')+' / '+sections.length;
    $('#progress-fill').style.transform=`scaleX(${(current+1)/sections.length})`;
    $('#prev').disabled=current===0;$('#next').disabled=current===sections.length-1;
    $('#note-title').textContent=lesson[current].title.replaceAll('<br>',' ');
    $('#note-time').textContent=lesson[current].minutes||lesson[current].chapter;
    $('#note-body').textContent=lesson[current].notes;
    $('#note-cue').textContent=lesson[current].cue||'本页不需要修改UE工程。';
  }
  function go(i){i=Math.max(0,Math.min(sections.length-1,i));sections[i].scrollIntoView({behavior:'instant',block:'start'});setCurrent(i);try{history.replaceState(null,'','#s'+(i+1));}catch{} }
  let scrollPending=false;
  addEventListener('scroll',()=>{if(scrollPending)return;scrollPending=true;requestAnimationFrame(()=>{let best=0;sections.forEach((s,i)=>{if(s.getBoundingClientRect().top<=innerHeight*.35)best=i;});setCurrent(best);scrollPending=false;});},{passive:true});
  $('#prev').onclick=()=>go(current-1);$('#next').onclick=()=>go(current+1);
  function notes(){const open=$('#notes').hidden;$('#notes').hidden=!open;$('#notes-toggle').setAttribute('aria-expanded',String(open));if(open)$('#notes-close').focus();else $('#notes-toggle').focus();}
  $('#notes-toggle').onclick=notes;$('#notes-close').onclick=notes;
  async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{toast('浏览器不支持全屏时，可使用 F11。');}}
  $('#fullscreen').onclick=fullscreen;
  $('#contents').onclick=()=>$('#toc').showModal();$('#toc-close').onclick=()=>$('#toc').close();
  $('#toc-list').innerHTML=lesson.map((s,i)=>`<a href="#s${i+1}"><span>${String(i+1).padStart(2,'0')}</span>${s.title.replaceAll('<br>',' ')}</a>`).join('');
  $$('#toc-list a').forEach((a,i)=>a.onclick=e=>{e.preventDefault();$('#toc').close();go(i);});
  $$('a[href^="#s"]').filter(a=>!a.closest('#toc')).forEach(a=>a.onclick=e=>{e.preventDefault();go(Number(a.hash.slice(2))-1);});
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,textarea,select')||$('#toc').open)return;
    if(e.key==='Escape'&&!$('#notes').hidden){notes();return;}
    if(e.key.toLowerCase()==='n'){e.preventDefault();notes();return;}
    if(e.key.toLowerCase()==='f'){e.preventDefault();fullscreen();return;}
    if(!$('#notes').hidden)return;
    if(['ArrowRight','PageDown'].includes(e.key)||e.key===' '&&!e.target.closest('button,a')){e.preventDefault();go(current+1);}
    if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();go(current-1);}
    if(e.key==='Home'){e.preventDefault();go(0);}if(e.key==='End'){e.preventDefault();go(sections.length-1);}
  });
  $('#timer').onclick=()=>{if(running){elapsed+=Date.now()-timerStart;running=false;}else{timerStart=Date.now();running=true;}renderTimer();};
  function renderTimer(){if(!running&&!elapsed)return;const seconds=Math.floor((elapsed+(running?Date.now()-timerStart:0))/1000);$('#timer').textContent=(running?'':'暂停 ')+String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');}
  setInterval(renderTimer,1000);
  let kind='length',side=0;
  function updateShape(){const box=$('[data-compare="shape"]');box.querySelector('img').src=`media/lecture_compare_${kind}_${side}.png`;box.querySelector('img').alt=(kind==='length'?'长度':'粗细')+'对比'+(side?'B':'A');box.querySelector('output').textContent=kind==='length'?(side?'长枪管 · .85':'短枪管 · .45'):(side?'粗枪管 · 1.35':'细枪管 · .75');$$('[data-shape]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.shape===kind)));$$('[data-side]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.side)===side)));animate(box.querySelector('img'),{});}
  $$('[data-shape]').forEach(b=>b.onclick=()=>{kind=b.dataset.shape;side=0;updateShape();});
  $$('[data-side]').forEach(b=>b.onclick=()=>{side=Number(b.dataset.side);updateShape();});
  $$('[data-wear]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.wear),img=$('[data-compare="wear"] img');img.src=`media/lecture_compare_wear_${i}.png`;img.alt=i?'重磨损同机位样件':'轻磨损同机位样件';$$('[data-wear]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));animate(img,{});});
  const pipeText=['参数：使用已测试的范围，同时记录需要保持的值。','HDA Cook：检查几何、装配与有限参数变化。','Bake：核对九个角色的分槽，确认每个槽都有对应的面。','UE材质：恢复正确引用，检查磨损坐标与尺寸适配。','PCG：检查实际生成的数量、区域归属，以及枪是否放得下。'];
  let pipeTimers=[];
  function selectPipe(i){$$('[data-pipe]').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));$('.pipeline-readout').textContent=pipeText[i];animate($('.pipeline-readout'),{});}
  $$('[data-pipe]').forEach(b=>b.onclick=()=>{pipeTimers.forEach(clearTimeout);selectPipe(Number(b.dataset.pipe));});
  $('#play-pipeline').onclick=()=>{pipeTimers.forEach(clearTimeout);if(reduce){selectPipe(4);return;}selectPipe(0);pipeTimers=[1,2,3,4].map(i=>setTimeout(()=>selectPipe(i),i*650));};
  $$('[data-team-seed]').forEach(b=>b.onclick=()=>{const seed=Number(b.dataset.teamSeed),swap=seed===43;$('#west').className='station '+(swap?'orange':'olive');$('#east').className='station '+(swap?'olive':'orange');$('#west strong').textContent=swap?'橙色':'橄榄';$('#east strong').textContent=swap?'橄榄':'橙色';$('.team-demo output').textContent='规则示意 · 当前 Seed'+seed;$$('[data-team-seed]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));animate($('.middle-stations'),{});});
  const channelText=['中区阵营改变时，灯色一起切换；造型、磨损档和摆放保持原样。','长度需要重新Cook。根部装配、材料映射与桌面容纳都要重新检查。','粗细需要重新Cook。外壳、内套和接头保持合理的包围关系。','磨损切换轻／重材质配置，复用当前网格。','线束变化需要重新Cook，使用已经测试的线束预设与合法范围。','摆放复用网格。小幅角度变化后仍检查完整包围盒。'];
  $$('[data-channel]').forEach(b=>b.onclick=()=>{$$('[data-channel]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$('.channel-readout').textContent=channelText[Number(b.dataset.channel)];animate($('.channel-readout'),{});});
  $$('[data-outcome]').forEach(b=>b.onclick=()=>{const pass=b.dataset.outcome==='pass';$('#candidate-status').textContent=pass?'检查通过':'检查失败';$('.commit-result').textContent=pass?'检查通过，切换到新结果':'检查未通过，继续显示原来的4把枪';$('.candidate').style.borderColor=pass?'var(--accent)':'var(--orange)';animate($('.commit-result'),{});});
  setCurrent(0);const hash=Number(location.hash.replace('#s',''));if(Number.isInteger(hash)&&hash>0&&hash<=sections.length)requestAnimationFrame(()=>go(hash-1));
  if(window.gsap&&!reduce){gsap.from('.hero h1',{y:24,autoAlpha:0,duration:.7,ease:'power3.out'});gsap.from('.hero .lead,.cover-facts,.hero a.primary',{y:12,autoAlpha:0,duration:.5,stagger:.09,delay:.25});gsap.from('.cover-visual img',{scale:1.04,duration:1.05,ease:'power2.out'});}
  window.lecture={go,get current(){return current;},count:sections.length};
})();
