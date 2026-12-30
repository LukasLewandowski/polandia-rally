/**
 * Who made the original: the credits name them and link to their game and its repository. No page of the game links to their profile.
 * `follow` and the logo belong to the hidden step in front of the first start (ONLINE in src/content/features.ts). `ask: false` = nobody has to follow anybody before the first start, the form only asks for the name of the driver.
 */
export const AUTHOR = {
  name: '@matthewabides',
  fullName: 'Matthew Abides',
  game: 'https://rallybenchbymatthewabides.xyz',
  repo: 'https://github.com/matthewthedude/rallybench',
  follow: 'https://x.com/intent/follow?screen_name=matthewabides',
  ask: true,
};

/** Who makes this version; the menu names them. */
export const MAKER = { name: '@lukaslewandev', url: 'https://x.com/lukaslewandev' };

/** Logo of the network that `follow` and MAKER lead to. A drawing only: no script and no request goes there before somebody clicks. */
export const LOGO = '<svg class="logo" viewBox="0 0 1200 1227" aria-label="X" role="img"><path d="M714.163 519.284L1160.89 0H1055.03L667.137 450.887L357.328 0H0L468.492 681.821L0 1226.37H105.866L515.491 750.218L842.672 1226.37H1200L714.137 519.284H714.163ZM569.165 687.828L521.697 619.934L144.011 79.6944H306.615L611.412 515.685L658.88 583.579L1055.08 1150.3H892.476L569.165 687.854V687.828Z"/></svg>';
