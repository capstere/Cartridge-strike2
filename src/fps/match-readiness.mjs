// Shared by the small loading UI and the independently loaded game engine.
export const enginePreparation={stage:'level',ready:false};

// Yield a paint before submitting the next batch. A hidden tab waits for the
// foreground, while cancellation still releases its observer and pending frame.
export function preparationFrame(signal) {
  signal?.throwIfAborted();
  return new Promise((resolve,reject)=>{
    let raf=0;
    function cleanup(){
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange',schedule);
      signal?.removeEventListener('abort',cancel);
    }
    function cancel(){cleanup();reject(signal.reason);}
    function schedule(){
      cancelAnimationFrame(raf);
      if(!document.hidden)raf=requestAnimationFrame(()=>{raf=requestAnimationFrame(()=>{cleanup();resolve();});});
    }
    document.addEventListener('visibilitychange',schedule);
    signal?.addEventListener('abort',cancel,{once:true});
    schedule();
  });
}
