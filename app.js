(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const lesson = window.LESSON;
  const presenting = document.body.classList.contains('presenter');
  const channel = 'fui-lecture-v3';
  const query = new URLSearchParams(location.search);
  const story = !presenting && !query.has('linked') && !query.has('preview') && query.get('mode')!=='deck';
  document.body.classList.add(story?'story-mode':'deck-mode');
  // file:// windows have opaque origins, so trust window handles and validate every payload.
  const targetOrigin = location.protocol === 'file:' ? '*' : location.origin;
  const parentWindow = window.opener || (window.parent !== window ? window.parent : null);
  const allowed = {shape:['length','thickness'],side:['0','1'],wear:['0','1'],zoom:['0','1'],team:['a','b'],pipe:['0','1','2','3','4']};
  let state = {index:0,shape:'length',side:'0',wear:'0',zoom:'0',team:'a',pipe:'0'};
  let audienceWindow = null, lastSlide = -1, connected = false;
  const hashIndex = () => /^#s\d+$/.test(location.hash) ? Math.max(0,Math.min(lesson.length-1,Number(location.hash.slice(2))-1)) : 0;
  state.index = hashIndex();
  const send = (w,type,data={}) => { if(w && !w.closed) w.postMessage({channel,type,...data},targetOrigin); };
  function validState(s) {
    return s && Number.isInteger(s.index) && s.index>=0 && s.index<lesson.length && Object.entries(allowed).every(([k,v])=>v.includes(s[k]));
  }
  function dispatch(key,value) {
    if(key==='index') {
      if(!Number.isInteger(value)) return;
      state.index = Math.max(0,Math.min(lesson.length-1,value));
    } else {
      if(!Object.hasOwn(allowed,key) || !allowed[key].includes(value)) return;
      state[key]=value;
      if(key==='shape') state.side='0';
    }
    render();
    if(story && key==='index') $$('.slide')[state.index].scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    if(presenting) broadcast();
    else send(parentWindow,'action',{key,value});
  }
  function broadcast() {
    send($('#preview')?.contentWindow,'state',{state});
    send(audienceWindow,'state',{state});
  }
  addEventListener('message',event=>{
    if(location.protocol!=='file:' && event.origin!==location.origin) return;
    const msg=event.data;
    if(!msg || msg.channel!==channel) return;
    if(presenting) {
      if(event.source!==$('#preview').contentWindow && event.source!==audienceWindow) return;
      if(msg.type==='ready') {
        if(event.source===audienceWindow) {connected=true;connection();}
        send(event.source,'state',{state});
      } else if(msg.type==='action') dispatch(msg.key,msg.value);
    } else if(event.source===parentWindow && msg.type==='state' && validState(msg.state)) {
      state={...msg.state}; render();
    }
  });

  const imageCache=new Map(), imageRequests=new WeakMap();
  function prepareImage(src) {
    if(!imageCache.has(src)) {
      const promise = new Promise((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>img.decode().then(()=>resolve(img)).catch(reject);
        img.onerror=()=>reject(new Error('image load failed'));
        img.src=src;
      }).catch(error=>{imageCache.delete(src);throw error;});
      imageCache.set(src,promise);
    }
    return imageCache.get(src);
  }
  async function swapImage(selector,src,label,statusSelector) {
    const img=$(selector), output=$(statusSelector);
    if(img.dataset.request===src && img.dataset.loaded===src) {output.textContent=label;return;}
    const request={}; imageRequests.set(img,request); img.dataset.request=src;
    output.textContent='正在准备画面…';
    try {
      await prepareImage(src);
      if(imageRequests.get(img)!==request) return;
      img.src=src; img.alt=label; img.dataset.loaded=src; output.textContent=label;
    } catch {
      if(imageRequests.get(img)===request) output.textContent='这张图片未能载入，仍保留上一张。请再次点击重试。';
    }
  }
  const pipelineText=[
    '先用 Seed、补给位置和控制项算出 u，再映射到已经选好的尺寸范围。',
    'Houdini 按参数重新计算几何。先看形体和装配关系，再继续交接。',
    '把计算结果交成 UE 网格资产。Cook 和 Bake 分开，方便定位问题。',
    '核对每个材质槽对应的面和 UE 材质，确认玻璃、涂层没有接错。',
    'PCG 生成候选实例，检查数量、网格、材质与桌面容纳。通过后再替换原来的结果。'
  ];
  function renderAudience() {
    const changed=lastSlide!==state.index;
    $$('.slide').forEach((el,i)=>{el.hidden=!story&&i!==state.index;});
    const active=$$('.slide')[state.index];
    document.body.classList.toggle('on-light',active.classList.contains('light'));
    $('#page-label').textContent=`${String(state.index+1).padStart(2,'0')} / ${lesson.length}`;
    $$('[data-set]').forEach(b=>b.setAttribute('aria-pressed',String(state[b.dataset.set]===b.dataset.value)));
    const label=state.shape==='length'?(state.side==='0'?'A · 短枪管':'B · 长枪管'):(state.side==='0'?'A · 细枪管':'B · 粗枪管');
    swapImage('.shape-photo img',`media/lecture_compare_${state.shape}_${state.side}.png`,label,'#shape-status');
    swapImage('.wear-photo img',state.zoom==='1'?'media/wear-detail.png':`media/wear-${state.wear==='0'?'light':'heavy'}.png`,state.zoom==='1'?'端肩磨损近景 · 项目渲染记录':state.wear==='0'?'轻磨损 · 项目样件':'重磨损 · 项目样件','#wear-status');
    $('.wear-photo').classList.toggle('zoomed',state.zoom==='1');
    const swapped=state.team==='b';
    $('#west').className='station '+(swapped?'orange':'green');
    $('#west').textContent='中区西 · '+(swapped?'橙队':'绿队');
    $('#east').className='station '+(swapped?'green':'orange');
    $('#east').textContent='中区东 · '+(swapped?'绿队':'橙队');
    $('#pipe-readout').textContent=pipelineText[Number(state.pipe)];
    $$('.chapter-links a').forEach(a=>a.classList.toggle('current', Number(a.hash.slice(2))-1<=state.index && state.index<({3:6,7:12,13:15,16:16,17:20}[Number(a.hash.slice(2))])));
    if(changed && !story) {
      window.scrollTo(0,0);
      if(window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gsap.killTweensOf('[data-enter]');
        gsap.fromTo(active.querySelectorAll('[data-enter]'),{y:12,opacity:.5},{y:0,opacity:1,duration:.35,stagger:.05,ease:'power2.out',clearProps:'transform,opacity'});
      }
    }
  }
  function renderPresenter() {
    const item=lesson[state.index];
    $('#slide-select').value=String(state.index);
    $('#speaker-page').textContent=`${String(state.index+1).padStart(2,'0')} / ${lesson.length} · ${item.chapter}`;
    $('#speaker-title').textContent=item.title.replaceAll('<br>','');
    $('#speaker-notes').replaceChildren(...item.notes.split('\n\n').map(p=>{const el=document.createElement('p');el.textContent=p;return el;}));
    $('#cue').textContent=item.cue;
    const start=lesson.slice(0,state.index).reduce((n,s)=>n+s.minutes,0);
    $('#timing').textContent=`建议 ${start}–${start+item.minutes} 分钟 · 本页 ${item.minutes} 分钟`;
    $('#next-title').textContent=lesson[state.index+1]?.title.replaceAll('<br>','')||'分享结束';
    if(lastSlide!==state.index) $('.script-column').scrollTop=0;
  }
  function render() {
    if(presenting) renderPresenter(); else renderAudience();
    lastSlide=state.index;
    const hash='#s'+(state.index+1);
    if(location.hash!==hash) history.replaceState(null,'',hash);
    $$('[data-nav="prev"]').forEach(b=>b.disabled=state.index===0);
    $$('[data-nav="next"]').forEach(b=>b.disabled=state.index===lesson.length-1);
  }
  function connection() {
    $('#connection').textContent=audienceWindow && !audienceWindow.closed?(connected?'观众窗口已连接':'正在连接观众窗口…'):'观众窗口未打开';
  }
  function fullscreen() {
    const promise=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
    promise?.catch(()=>{ if($('#fullscreen')) $('#fullscreen').title='浏览器未允许全屏，可使用浏览器的全屏菜单。'; });
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.nav) dispatch('index',state.index+(b.dataset.nav==='next'?1:-1));
    if(b.dataset.set) dispatch(b.dataset.set,b.dataset.value);
  });
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.target.closest('input,select,textarea,button,a,summary')) return;
    if(['ArrowRight','PageDown',' '].includes(e.key)) {e.preventDefault();dispatch('index',state.index+1);}
    if(['ArrowLeft','PageUp'].includes(e.key)) {e.preventDefault();dispatch('index',state.index-1);}
    if(e.key==='Home') {e.preventDefault();dispatch('index',0);}
    if(e.key==='End') {e.preventDefault();dispatch('index',lesson.length-1);}
    if(e.key.toLowerCase()==='f'&&!presenting) {e.preventDefault();fullscreen();}
  });
  addEventListener('hashchange',()=>dispatch('index',hashIndex()));
  if(presenting) {
    $('#slide-select').replaceChildren(...lesson.map((s,i)=>{const o=document.createElement('option');o.value=i;o.textContent=`${i+1}. ${s.title.replaceAll('<br>','')}`;return o;}));
    $('#slide-select').onchange=e=>dispatch('index',Number(e.target.value));
    $('#open-audience').onclick=()=>{
      connected=false;
      audienceWindow=window.open('index.html?linked=1#s'+(state.index+1),'fui-lecture-audience');
      connection();
      if(!audienceWindow) $('#connection').textContent='窗口被拦截，请允许本站弹出窗口后重试。';
      broadcast();
    };
    $('#preview').addEventListener('load',broadcast);
    function sizePreview() {
      const box=$('.preview-wrap'), scale=box.clientWidth/1440;
      box.style.height=900*scale+'px';
      $('#preview').style.transform=`scale(${scale})`;
    }
    new ResizeObserver(sizePreview).observe($('.preview-wrap')); sizePreview();
    let elapsed=0, started=0, running=false;
    const drawTimer=()=>{
      const seconds=Math.floor((elapsed+(running?Date.now()-started:0))/1000);
      $('#clock').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
      $('#timer-toggle').textContent=running?'暂停计时':elapsed?'继续计时':'开始计时';
    };
    $('#timer-toggle').onclick=()=>{if(running) elapsed+=Date.now()-started;else started=Date.now();running=!running;drawTimer();};
    $('#timer-reset').onclick=()=>{elapsed=0;running=false;drawTimer();};
    setInterval(()=>{drawTimer();connection();},1000);
    $$('.cost-inputs input').forEach(el=>el.addEventListener('input',()=>{
      const number=id=>{const el=$(id);return el.value!==''&&el.validity.valid?Number(el.value):null;};
      const p=number('#plus-price'), pro=number('#pro-price'), days=number('#cycle-days'), k=number('#kimi-price'), kd=number('#kimi-days');
      const parts=[];
      if(p!==null&&pro!==null&&days>0) parts.push(`ChatGPT 日期分摊：S$ ${((p*19+pro*3)/days).toFixed(2)}`);
      if(k!==null&&kd!==null&&days>0) parts.push(`Kimi 日期分摊：¥ ${(k*kd/days).toFixed(2)}`);
      $('#cost-result').textContent=parts.length?parts.join('；')+'。未扣升级抵扣，未分配其他项目占用。':'请填写有效金额和周期天数。';
    }));
  } else {
    document.body.classList.toggle('linked',new URLSearchParams(location.search).has('linked'));
    document.body.classList.toggle('is-preview',new URLSearchParams(location.search).has('preview'));
    $('#fullscreen').onclick=fullscreen;
    $('#view-mode').textContent=story?'演讲模式 ↗':'滚动阅读 ↗';
    $('#view-mode').onclick=()=>{location.href=(story?'index.html?mode=deck':'index.html')+'#s'+(state.index+1);};
    $$('.story-nav a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();dispatch('index',Number(a.hash.slice(2))-1);}));
    ['length_0','length_1','thickness_0','thickness_1'].forEach(name=>prepareImage(`media/lecture_compare_${name}.png`).catch(()=>{}));
    send(parentWindow,'ready');
  }
  render();
  if(story) setupStory();
  function setupStory() {
    const sections=$$('.slide'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0;
    // Scroll only changes the standalone reader. Linked windows retain deterministic page control.
    function position() {
      frame=0;
      let index=0;
      sections.forEach((s,i)=>{if(s.getBoundingClientRect().top<=innerHeight*.45) index=i;});
      if(index!==state.index) {state.index=index;render();}
      const max=document.documentElement.scrollHeight-innerHeight;
      $('.scroll-progress').style.transform=`scaleX(${max>0?scrollY/max:0})`;
    }
    addEventListener('scroll',()=>{if(!frame) frame=requestAnimationFrame(position);},{passive:true});
    if(window.gsap && window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      gsap.matchMedia().add('(prefers-reduced-motion: no-preference)',()=>{
        gsap.fromTo('#s1 header',{y:24,opacity:0},{y:0,opacity:1,duration:.8,ease:'power3.out'});
        gsap.to('.hero-scene img',{yPercent:18,scale:1.1,ease:'none',scrollTrigger:{trigger:'#s1',start:'top top',end:'bottom top',scrub:true}});
        gsap.to('.orbit-art',{rotation:35,scale:1.16,ease:'none',scrollTrigger:{trigger:'#s2',start:'top bottom',end:'bottom top',scrub:true}});
        ['#s3 .duo .photo','#s5 .feedback>div','#s6 .bridge-grid article','#s17 .skill-layout>div'].forEach(selector=>{
          $$(selector).forEach((el,i)=>gsap.fromTo(el,{x:i%2?60:-60,opacity:0},{x:0,opacity:1,duration:.75,ease:'power2.out',scrollTrigger:{trigger:el,start:'top 88%',toggleActions:'play none none reverse'}}));
        });
        gsap.fromTo('#s20 .wrap',{clipPath:'inset(42% 0 42% 0)'},{clipPath:'inset(0% 0 0% 0)',ease:'none',scrollTrigger:{trigger:'#s20',start:'top 85%',end:'top 12%',scrub:true}});
        $$('#s13 .pipeline button').forEach((el,i)=>{
          gsap.fromTo(el,{opacity:.8,y:30},{opacity:1,y:0,ease:'none',scrollTrigger:{trigger:'#s13 .pipeline',start:()=>`top ${85-i*8}%`,end:()=>`top ${65-i*8}%`,scrub:true}});
        });
      });
    }
    const initial=state.index;
    requestAnimationFrame(()=>{if(initial>0) sections[initial].scrollIntoView({behavior:'instant'});position();});
  }
  window.lecture={go:i=>dispatch('index',i),get current(){return state.index;},get state(){return {...state};},count:lesson.length};
})();
