import { expect, it } from 'vitest';
import { PUBLIC_SERVER, normalizeServer, serverUrl } from '../../src/net/serverUrl.js';

const at = (href) => serverUrl(new URL(href), '');

it('GitHub Pages 連到公開伺服器；其他主機連自己；網址參數優先；直接開檔案沒有伺服器', () => {
  expect(at('https://aree923.github.io/arena-combat/')).toBe(`wss://${PUBLIC_SERVER}/ws`);
  expect(at(`https://${PUBLIC_SERVER}/`)).toBe(`wss://${PUBLIC_SERVER}/ws`);
  expect(at('http://192.168.1.20:8787/')).toBe('ws://192.168.1.20:8787/ws');
  expect(at('https://aree923.github.io/arena-combat/?server=example.com')).toBe('wss://example.com/ws');
  expect(at('file:///C:/game/index.html')).toBe('');
});

it('伺服器位置的各種寫法', () => {
  expect(normalizeServer(' https://a.example.com/ ')).toBe('wss://a.example.com/ws');
  expect(normalizeServer('10.0.0.5:8787')).toBe('ws://10.0.0.5:8787/ws');
  expect(normalizeServer('ftp://a.com')).toBe('');
  expect(normalizeServer('')).toBe('');
});
