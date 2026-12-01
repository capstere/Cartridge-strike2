const canonical = 'https://cs2.capstere.com/play/fps/';
const screens = new Set(['main','play','solo','friends','family','join','create','maps','profile','classes','outfits','loadout','options','news']);
export function canonicalGameAddress(address) {
  const old = new URL(address), q = old.searchParams, next = new URL(canonical);
  let screen = q.get('screen');
  if (q.get('family') === 'JESPERS-ROOM') screen = 'family';
  else if (q.has('room')) screen = 'join';
  else if (q.get('intent') === 'create' || q.get('network') === 'internet') screen = 'create';
  else if (!screen && (q.has('character') || q.has('avatar'))) screen = 'solo';
  if (screens.has(screen)) next.searchParams.set('screen',screen);
  if (screen === 'join' && /^[A-Za-z0-9_-]{1,32}$/.test(q.get('room') || '')) next.searchParams.set('room',q.get('room'));
  for (const [key,allowed] of [['team',/^(analysts|counterAnalysts)$/],['mode',/^(classic|tdm|ffa|dom|endless)$/],
      ['level',/^[a-z0-9-]{1,48}$/],['seed',/^\d{1,6}$/]]) {
    if (q.has(key) && allowed.test(q.get(key))) next.searchParams.set(key,q.get(key));
  }
  if (screen === 'profile' && /^#public-matches(?:\/[A-Za-z0-9_-]{1,32})?$/.test(old.hash)) next.hash = old.hash;
  if (screen === 'join' && /^#(?:[\w-]{43}|[A-Z2-9]{10})$/i.test(old.hash)) next.hash = old.hash;
  return next;
}

function legacyHandoff() {
  // Retain the old install's clean-launch offline page on this origin.
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(() => {});
  }
  const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches ||
    matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: minimal-ui)').matches;
  const target = canonicalGameAddress(location.href);
  const input = document.getElementById('move-address');
  const open = document.getElementById('open-full-game');
  const status = document.getElementById('move-status');
  const refresh = () => {
    input.value = target.href;
    // In installed legacy mode there is deliberately no cross-origin navigation.
    if (!installed) open.href = target.href;
  };
  refresh();
  document.getElementById(installed?'move-installed':'move-browser').hidden = false;
  document.getElementById('copy-game-address').onclick = async () => {
    try {
      await navigator.clipboard.writeText(input.value);
      status.textContent = 'Address copied. Open it in your browser.';
    } catch {
      input.focus(); input.select();
      status.textContent = 'Select Copy, then paste the address into your browser.';
    }
  };
  const button = document.getElementById('download-local-saves');
  button.onclick = async () => {
    button.disabled = true;
    status.textContent = 'Preparing the save file…';
    try {
      const {exportLocalSaves} = await import('./local-saves.mjs');
      const {file,skipped} = await exportLocalSaves();
      const url = URL.createObjectURL(file);
      const download = document.createElement('a');
      download.download = 'cartridge-strike-local.cs3save'; download.href = url;
      document.body.append(download); download.click(); download.remove();
      setTimeout(() => URL.revokeObjectURL(url),60000);
      target.searchParams.set('import','saves'); refresh();
      status.textContent = 'Save the file to this device, then open the new app.';
      if (skipped.length) status.textContent += ' Skipped '+skipped.length+' unreadable or unsupported '+
        (skipped.length===1?'character':'characters')+' ('+skipped.join(', ')+'). The original copies are still on this device.';
    } catch (error) {
      status.textContent = error.message || 'The save file could not be prepared.';
    } finally { button.disabled = false; }
  };
}
function showImport(opener) {
  if (document.getElementById('save-import')) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'save-panel'; dialog.id = 'save-import';
  dialog.setAttribute('aria-labelledby','save-import-title');
  dialog.innerHTML = `<h2 id="save-import-title">Import local saves</h2>
    <p>Choose the save file downloaded from your old game. Your saved characters will be added to this device.</p>
    <label>Local save file<input type="file" accept=".cs3save,application/octet-stream"></label>
    <p><label><input type="checkbox" name="use-settings"> Use settings and guest loadout from the file where choices differ</label></p>
    <div class="save-actions"><button type="button" class="save-primary" data-restore disabled>Import</button>
    <button type="button" data-dismiss>Cancel</button></div><p role="status" aria-live="polite"></p>`;
  document.body.append(dialog);
  const file = dialog.querySelector('[type=file]'), overwrite = dialog.querySelector('[type=checkbox]');
  const start = dialog.querySelector('[data-restore]'), done = dialog.querySelector('[data-dismiss]');
  const status = dialog.querySelector('[role=status]');
  let busy = false, imported = false;
  function dismiss() {
    if (busy) return;
    dialog.close();
    if (imported) location.reload();
  }
  dialog.oncancel = e => { e.preventDefault(); dismiss(); };
  dialog.onclose = () => { dialog.remove(); opener?.focus(); };
  done.onclick = dismiss;
  file.onchange = () => { start.disabled = !file.files?.length; status.textContent = ''; };
  start.onclick = async () => {
    if (busy || !file.files?.length) return;
    busy = true;
    file.disabled = start.disabled = done.disabled = overwrite.disabled = true;
    status.textContent = 'Reading your local save…';
    try {
      const {importLocalSaves} = await import('./local-saves.mjs');
      const result = await importLocalSaves(file.files[0],{useIncoming:overwrite.checked});
      status.textContent = `Ready. Saved characters: ${result.characters}. Settings imported: ${result.settings}.`;
      imported = true; done.textContent = 'Continue'; start.hidden = true;
    } catch (error) {
      status.textContent = error.message || 'This file could not be imported.';
      file.disabled = start.disabled = overwrite.disabled = false;
    } finally { busy = false; done.disabled = false; }
  };
  dialog.showModal();
}
export function installSaveImport() {
  if (!location.pathname.startsWith('/play/fps/')) return;
  document.addEventListener('click', event => {
    const opener = event.target.closest?.('[data-import-saves]');
    if (opener) showImport(opener);
  });
  const url = new URL(location.href);
  if (url.searchParams.get('import') === 'saves') {
    url.searchParams.delete('import');
    history.replaceState(history.state,'',url);
    showImport(null);
  }
}
if (typeof document !== 'undefined' && document.getElementById('move-title')) legacyHandoff();
