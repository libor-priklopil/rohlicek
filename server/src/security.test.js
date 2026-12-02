import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { guardRequest, isAllowedHost, isAllowedRemote, isSameOrigin, securityHeaders } from './security.js';

describe('isAllowedRemote', () => {
  test('accepts this computer and private network addresses', () => {
    for (const ip of ['127.0.0.1', '::1', '::ffff:192.168.0.20', '10.1.2.3', '172.16.0.5', '172.31.9.9']) {
      assert.equal(isAllowedRemote(ip), true, ip);
    }
  });

  test('refuses public addresses and missing ones', () => {
    for (const ip of ['8.8.8.8', '172.32.0.1', '192.169.0.1', '2001:db8::1', '', undefined]) {
      assert.equal(isAllowedRemote(ip), false, String(ip));
    }
  });
});

describe('isAllowedHost (DNS rebinding)', () => {
  test('accepts the ways people really open the app', () => {
    for (const host of ['localhost:4173', '127.0.0.1:4173', '192.168.1.25:4173', '[::1]:4173', 'DESKTOP-4F2A:4173', 'mypc.local:4173', 'localhost']) {
      assert.equal(isAllowedHost(host), true, host);
    }
  });

  test('refuses a public site name that has been pointed at this computer', () => {
    for (const host of ['evil.example:4173', 'evil.example', 'a.b.co.uk:80', '8.8.8.8:4173', '1234', '', undefined]) {
      assert.equal(isAllowedHost(host), false, String(host));
    }
  });
});

describe('isSameOrigin', () => {
  test('accepts the app itself and requests with no Origin', () => {
    assert.equal(isSameOrigin('http://192.168.1.25:4173', '192.168.1.25:4173'), true);
    assert.equal(isSameOrigin(undefined, '192.168.1.25:4173'), true);
  });

  test('refuses another site, "null" and garbage', () => {
    assert.equal(isSameOrigin('https://evil.example', 'localhost:4173'), false);
    assert.equal(isSameOrigin('http://localhost:9999', 'localhost:4173'), false);
    assert.equal(isSameOrigin('null', 'localhost:4173'), false);
    assert.equal(isSameOrigin('', 'localhost:4173'), false);
  });
});

function run(middleware, { remote = '127.0.0.1', method = 'GET', headers = {} } = {}) {
  const out = { status: null, nexted: false, headers: {} };
  const req = { socket: { remoteAddress: remote }, method, headers };
  const res = {
    status(code) { out.status = code; return this; },
    send() { return this; },
    set(h) { Object.assign(out.headers, h); },
  };
  middleware(req, res, () => { out.nexted = true; });
  return out;
}

describe('guardRequest', () => {
  test('lets a normal page load and its own posts through', () => {
    assert.equal(run(guardRequest, { headers: { host: 'localhost:4173' } }).nexted, true);
    const post = run(guardRequest, { method: 'POST', headers: { host: 'localhost:4173', origin: 'http://localhost:4173' } });
    assert.equal(post.nexted, true);
  });

  test('blocks a public connection, a foreign Host and a cross-site post', () => {
    assert.equal(run(guardRequest, { remote: '8.8.8.8', headers: { host: 'localhost' } }).status, 403);
    assert.equal(run(guardRequest, { headers: { host: 'evil.example:4173' } }).status, 403);
    const cross = run(guardRequest, { method: 'POST', headers: { host: 'localhost:4173', origin: 'https://evil.example' } });
    assert.equal(cross.status, 403);
    assert.equal(cross.nexted, false);
  });

  test('a cross-site DELETE is blocked too, not just POST', () => {
    const out = run(guardRequest, { method: 'DELETE', headers: { host: 'localhost:4173', origin: 'https://evil.example' } });
    assert.equal(out.status, 403);
  });
});

describe('securityHeaders', () => {
  test('forbids framing, sniffing and referrers, and limits where things load from', () => {
    const out = run(securityHeaders);
    assert.equal(out.nexted, true);
    assert.equal(out.headers['X-Frame-Options'], 'DENY');
    assert.equal(out.headers['X-Content-Type-Options'], 'nosniff');
    assert.equal(out.headers['Referrer-Policy'], 'no-referrer');
    assert.match(out.headers['Content-Security-Policy'], /frame-ancestors 'none'/);
    assert.match(out.headers['Content-Security-Policy'], /connect-src 'self'/);
  });
});
