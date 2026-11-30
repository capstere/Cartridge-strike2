export const FAMILY_ROOM_ALIAS = 'JESPERS-ROOM';
export const FAMILY_ROOM_PATH = '/room/' + FAMILY_ROOM_ALIAS;

// Return destinations are fixed public menus. A shared room URL never carries a redirect URL.
export function roomMenuPath(returnTo) {
  return returnTo === 'pages' ? 'https://capstere.github.io/Cartridge-strike2/fps/' : '/play/fps/';
}

export function isFamilyRoomLink(search) {
  const query = new URLSearchParams(search);
  return query.get('network') === 'internet' && query.get('family') === FAMILY_ROOM_ALIAS;
}
