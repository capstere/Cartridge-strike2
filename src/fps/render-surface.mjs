// Derive the projection and density from the element the player actually sees.
// Mobile browser chrome can resize this surface without resizing the layout viewport.
export function observeRenderSurface(owner) {
  const gpu=owner.renderer, canvas=gpu.domElement;
  const events=new AbortController();
  const options={passive:true,signal:events.signal};
  let scheduled=0,reason='mount',previous='';
  function measure(cause='resize') {
    const rect=canvas.getBoundingClientRect();
    if(!(rect.width>0 && rect.height>0))return;
    const mobile=owner.settings.mobile,low=owner.settings.graphics==='low';
    const ratio=Math.min(window.devicePixelRatio||1,low?(mobile?.78:.85):1)*owner.resScale;
    const w=rect.width,h=rect.height;
    const signature=[w,h,ratio,owner.settings.graphics,window.devicePixelRatio,innerWidth,innerHeight,
      window.visualViewport?.width,window.visualViewport?.height].join('/');
    if(previous===signature && cause!=='webglcontextrestored')return;
    previous=signature;
    gpu.setDrawingBufferSize(w,h,ratio);
    owner.camera.aspect=owner.viewCamera.aspect=w/h;
    owner.camera.userData.cartridgeViewportHeight=canvas.height;
    owner.camera.updateProjectionMatrix();owner.viewCamera.updateProjectionMatrix();
    owner.viewport={cause,rect:[w,h],buffer:[canvas.width,canvas.height],inner:[innerWidth,innerHeight],
      visual:window.visualViewport?[visualViewport.width,visualViewport.height]:null,
      cameras:[owner.camera.aspect,owner.viewCamera.aspect],dpr:window.devicePixelRatio,quality:owner.settings.graphics,scale:owner.resScale};
  }
  function schedule(event) {
    reason=event.type||'canvas resize';
    if(scheduled)return;
    scheduled=requestAnimationFrame(()=>{scheduled=0;measure(reason);});
  }
  for(const name of ['resize','orientationchange','pageshow','focus'])window.addEventListener(name,schedule,options);
  for(const name of ['fullscreenchange','visibilitychange'])document.addEventListener(name,schedule,options);
  window.visualViewport?.addEventListener('resize',schedule,options);
  canvas.addEventListener('webglcontextrestored',schedule,options);
  let density;
  function observeDensity(){
    density=window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    density.addEventListener('change',()=>{schedule({type:'display density'});observeDensity();},{once:true,signal:events.signal});
  }
  observeDensity();
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
  observer?.observe(canvas);
  measure('mount');
  return {measure,dispose(){events.abort();observer?.disconnect();cancelAnimationFrame(scheduled);}};
}
