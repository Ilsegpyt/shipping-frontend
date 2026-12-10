import test from 'node:test';
import assert from 'node:assert/strict';
import { getSafeCmsLink, resolveCmsLinkDestination } from '../src/utils/staticLinkPages.js';
import { cleanImageUrl, cleanHtmlImages } from '../src/utils/mediaUrl.js';

const origin = 'https://www.ilsegypt.com';
globalThis.window = { location: { origin } };

const linkCases = [
  ['/solutions/sea-freight', { to: '/solutions/sea-freight' }],
  ['/#contact', { to: '/#contact' }],
  ['/#solutions', { to: '/#solutions' }],
  [`${origin}/news?category=updates#latest`, { to: '/news?category=updates#latest' }],
  ['https://example.com/path', { href: 'https://example.com/path' }],
  ['http://example.com/path', { href: 'http://example.com/path' }],
  ['/a/../news', { to: '/news' }],
  ['javascript:alert(1)', null],
  ['//example.com', null],
  ['/a/..//example.com', null],
  ['/a/%2e%2e//example.com', null],
  [`${origin}//example.com`, null],
  ['/\\example.com', null],
  ['https://user:password@example.com', null],
  ['data:text/html,example', null],
];
for (const [input, expected] of linkCases) {
  test(`CMS link: ${input}`, () => assert.deepEqual(getSafeCmsLink(input), expected));
}
test('Static CMS title mapping is preserved', () => {
  assert.deepEqual(resolveCmsLinkDestination({title: 'Nafeza Platform', linkUrl: '/nafeza'}), {to: '/resources/nafeza-platform'});
});

const apiBase = 'http://localhost:5250';
const mediaCases = [
  ['/uploads/img.webp', '', '/uploads/img.webp'],
  ['uploads/img.webp', apiBase, `${apiBase}/uploads/img.webp`],
  ['/uploads/img with space.webp', apiBase, `${apiBase}/uploads/img with space.webp`],
  ['/assets/hero.webp', apiBase, '/assets/hero.webp'],
  ['/src/assets/hero.webp', apiBase, '/src/assets/hero.webp'],
  ['/public/hero.webp', apiBase, '/public/hero.webp'],
  ['http://localhost:5250/uploads/img.webp?version=2#x', '', '/uploads/img.webp?version=2#x'],
  ['http://127.0.0.1:5250/uploads/img.webp', apiBase, `${apiBase}/uploads/img.webp`],
  ['https://localhost.example.com/img.webp', '', 'https://localhost.example.com/img.webp'],
  ['https://127.0.0.1.example.com/img.webp', '', 'https://127.0.0.1.example.com/img.webp'],
  ['https://cdn.example.com/img.webp', apiBase, 'https://cdn.example.com/img.webp'],
  ['http://example.com/img.webp', '', 'http://example.com/img.webp'],
  ['blob:http://localhost:5173/test', apiBase, 'blob:http://localhost:5173/test'],
  ['data:image/png;base64,AAAA', apiBase, 'data:image/png;base64,AAAA'],
  ['data:image/svg+xml,%3Csvg%3E', '', 'data:image/svg+xml,%3Csvg%3E'],
  ['data:text/html,example', '', ''],
  ['javascript:alert(1)', '', ''],
  ['file:///tmp/image.png', '', ''],
  ['//example.com/img.webp', '', ''],
  ['/a/..//example.com/img.webp', '', ''],
  ['http://localhost:5250//example.com/img.webp', '', ''],
  ['/\\example.com/img.webp', '', ''],
  ['https://user:password@example.com/img.webp', '', ''],
  ['https://', '', ''],
  ['', '', ''],
  [null, '', ''],
];
for (const [input, base, expected] of mediaCases) {
  test(`Media URL: ${input}`, () => assert.equal(cleanImageUrl(input, base), expected));
}
test('Rich text image paths are normalized and non-image data is rejected', () => {
  assert.equal(cleanHtmlImages('<p>Hello</p><img src="/uploads/img.webp"><img src="data:text/html,example">', apiBase), `<p>Hello</p><img src="${apiBase}/uploads/img.webp"><img src="">`);
});
