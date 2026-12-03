// Pinned Riposte 05-audio.js and SFX bank. The table gives the authored
// frame length and attack peak at 48 kHz, from each bank's meta.json.
// Source credits are carried in licenses/riposte-sfx-credits.json.
export const experienceCueTiming = Object.freeze({
  'armes/g_sup_pistol_pov-1.mp3': [11520, 92],
  'armes/g_sup_pistol_pov-2.mp3': [11520, 92],
  'armes/g_sup_rifle_pov-1.mp3': [11520, 405],
  'armes/g_sup_rifle_pov-2.mp3': [11520, 431],
  'armes/g_sup_near-1.mp3': [9661, 157],
  'armes/g_sup_near-2.mp3': [9591, 145],
  'armes/g_sup_far-1.mp3': [44833, 211],
  'armes/g_sup_far-2.mp3': [29075, 127],
  'ui/ui_click-1.mp3': [5482, 176],
  'foley/p_down.mp3': [31220, 708],
  'foley/p_hurt-1.mp3': [11471, 350],
  'foley/s_concrete-1.mp3': [11773, 532],
  'foley/s_concrete-2.mp3': [12095, 828],
  'foley/s_concrete-3.mp3': [12165, 612],
  'foley/s_concrete-4.mp3': [12797, 783],
  'foley/s_concrete-5.mp3': [12278, 411],
  'foley/s_concrete-6.mp3': [12306, 221],
  'foley/s_dirt-1.mp3': [12477, 2512],
  'foley/s_dirt-2.mp3': [13625, 666],
  'foley/s_dirt-3.mp3': [13051, 482],
  'foley/s_dirt-4.mp3': [12448, 1241],
  'foley/s_dirt-5.mp3': [12350, 1134],
  'foley/s_gear-1.mp3': [13727, 4850],
  'foley/s_gear-2.mp3': [12247, 3768],
  'foley/s_gear-3.mp3': [14063, 6572],
  'foley/s_gear-4.mp3': [13561, 4372],
  'foley/s_grass-1.mp3': [13053, 686],
  'foley/s_grass-2.mp3': [13547, 1056],
  'foley/s_grass-3.mp3': [13242, 685],
  'foley/s_grass-4.mp3': [13008, 437],
  'foley/s_grass-5.mp3': [13278, 1101],
  'foley/s_gravel-1.mp3': [14783, 372],
  'foley/s_gravel-2.mp3': [14620, 1108],
  'foley/s_gravel-3.mp3': [13423, 967],
  'foley/s_gravel-4.mp3': [14556, 1464],
  'foley/s_gravel-5.mp3': [14015, 950],
  'foley/s_jump-1.mp3': [15832, 199],
  'foley/s_jump-2.mp3': [15394, 4446],
  'foley/s_land-1.mp3': [16083, 246],
  'foley/s_land-2.mp3': [15512, 252],
  'foley/s_land_soft.mp3': [15872, 217],
  'foley/s_metal-1.mp3': [13999, 194],
  'foley/s_metal-2.mp3': [14039, 197],
  'foley/s_metal-3.mp3': [13174, 3462],
  'foley/s_metal-4.mp3': [14702, 157],
  'foley/s_metal-5.mp3': [14258, 114],
  'foley/s_slide_soft.mp3': [38400, 2065],
  'foley/s_snow-1.mp3': [11577, 1376],
  'foley/s_snow-2.mp3': [10102, 160],
  'foley/s_snow-3.mp3': [9721, 606],
  'foley/s_snow-4.mp3': [11535, 686],
  'foley/s_snow-5.mp3': [10811, 1284],
  'foley/s_water-1.mp3': [14475, 1863],
  'foley/s_water-2.mp3': [15622, 469],
  'foley/s_water-3.mp3': [14937, 346],
  'foley/s_water-4.mp3': [15415, 901],
  'foley/s_wood-1.mp3': [10598, 171],
  'foley/s_wood-2.mp3': [12064, 192],
  'foley/s_wood-3.mp3': [12403, 168],
  'foley/s_wood-4.mp3': [12189, 240],
  'foley/s_wood-5.mp3': [12513, 115],
  'impacts/b_fall-1.mp3': [24808, 522],
  'impacts/h_head-1.mp3': [5914, 619],
  'impacts/h_kill-1.mp3': [13315, 1366],
  'impacts/i_head-1.mp3': [14400, 206],
  'impacts/i_dirt-1.mp3': [24000, 882],
  'impacts/i_snow-1.mp3': [17795, 1024],
  'impacts/i_water-1.mp3': [20265, 600],
  'impacts/i_leaf-1.mp3': [21600, 2239],
  'impacts/o_break_glass-1.mp3': [48000, 3653],
  'impacts/x_near-2.mp3': [120000, 2651],
  'impacts/x_far-2.mp3': [144000, 1032],
  'impacts/x_debris-1.mp3': [65046, 10044],
  'impacts/n_bounce-1.mp3': [8903, 105],
  'impacts/n_bounce_soft-1.mp3': [8979, 1951],
  'series/st_capture.mp3': [72000, 8029],
  'series/st_lost.mp3': [72000, 5325],
  'series/st_ready.mp3': [62400, 3617],
});

// The file order and encoder metadata come from the supplied 5.6.0 foley bank.
// Picking between decoded takes keeps a partial/cold bank usable.
export const movementBanks = {};
for (const name of Object.keys(experienceCueTiming)) {
  if (!name.startsWith('foley/s_')) continue;
  const bank = name.slice('foley/s_'.length).replace(/(-\d+)?\.mp3$/, '');
  (movementBanks[bank] ??= []).push(name);
}

export const menuClickFile = 'ui/ui_click-1.mp3';

export function riposteCueUrl(name) {
  return new URL('../../assets/fps/audio/riposte-'+name.split('/').at(-1),import.meta.url);
}

const surfaces = {
  carpet:'dirt', gravel:'gravel', grass:'grass', moss:'grass', dirt:'dirt', sand:'dirt', ash:'dirt',
  snow:'snow', crushedice:'snow', water:'water',
  metal:'metal', hull:'metal', rust:'metal', grating:'metal', panel:'metal',
  wood:'wood', paintwood:'wood', boards:'wood'
};

export function stepSurface(surface) {
  return Object.hasOwn(surfaces,surface) ? surfaces[surface] : 'concrete';
}

export function softSurface(surface) {
  return ['dirt','grass','snow','gravel','water','carpet'].includes(surface);
}

export function impactSurface(surface='') {
  if (/metal|hull|grating|rust|panel/.test(surface)) return 'metal';
  if (/glass|frost/.test(surface)) return 'glass';
  if (/wood|boards/.test(surface)) return 'wood';
  if (/dirt|sand|grass|ground|ash|moss/.test(surface)) return 'dirt';
  if (/leaf/.test(surface)) return 'leaf';
  if (/snow/.test(surface)) return 'snow';
  if (/water/.test(surface)) return 'water';
  return 'concrete';
}
