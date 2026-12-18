import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ARCHIVE = require(path.join(ROOT, 'data', 'archive.js'));
const CAR_LIST = fs.readFileSync(path.join(ROOT, 'car_list.txt'), 'utf8');
const INDEX_HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const COMPLETE_HTML = fs.readFileSync(path.join(ROOT, '77CarArchives.complete.html'), 'utf8');

test('car_list.txt lists all required cars, NFS notes, and universe rules', () => {
  const requiredTokens = [
    'Barracuda', 'Cuda',
    '1968 Ford Mustang GT',
    '1970 Dodge Challenger',
    'Cobalt SS', 'Aston Martin DB9', 'Viper SRT-10 ACR',
    'Pontiac GTO',
    '6x6 Marauder', 'rocket thrusters', 'off the road',
    'Porsche Cayman S',
    'Mazda RX-7',
    'Subaru Impreza WRX STi',
    'Audi A4',
    'Nissan 350Z',
    'Evolution IX',
    'SL 65 AMG',
    'OBD-II', 'Sandevistan', 'touge', 'Blacklist',
    'Only the listed crew exists in this universe',
  ];
  for (const tok of requiredTokens) {
    assert.ok(CAR_LIST.includes(tok), `car_list.txt missing required token: ${tok}`);
  }
});

test('zero omitted crew mentions, zero residual BMW/M3, zero Benz+Marauder, and zero Challenger towing across all artifacts', () => {
  const forbidden = /\b(maine|dorio|pilar)\b/i;
  const oldCar = /\b(BMW|M3 GTR|M3)\b/i;
  const benzMarauder = /benz[^\n]*marauder|marauder[^\n]*benz/i;
  const challengerTow = /tow hitch|had to tow/i;
  const stripDataUris = (s) => s.replace(/data:image\/[^;]+;base64,[A-Za-z0-9+/=]+/g, 'data:image/STRIPPED');
  for (const [name, text] of [
    ['car_list.txt', CAR_LIST],
    ['index.html', stripDataUris(INDEX_HTML)],
    ['77CarArchives.complete.html', stripDataUris(COMPLETE_HTML)],
    ['data/archive.js', JSON.stringify(ARCHIVE)],
  ]) {
    assert.ok(!forbidden.test(text), `${name} contains forbidden omitted crew mention`);
    assert.ok(!oldCar.test(text), `${name} contains residual BMW/M3 reference`);
    assert.ok(!benzMarauder.test(text), `${name} attaches Benz to Marauder`);
    assert.ok(!challengerTow.test(text), `${name} contains forbidden Challenger towing reference`);
  }
});

test('parody & car fidelity across all 19 chapters', () => {
  assert.equal(ARCHIVE.entries.length, 19, `Expected 19 chapters, got ${ARCHIVE.entries.length}`);
  assert.deepEqual(
    ARCHIVE.entries.map((e) => e.order),
    Array.from({ length: 19 }, (_, i) => i + 1),
    'Chapters must be ordered 1..19'
  );

  // Ch 2: Forty eddies plus gas (zero Two hundred eddies)
  const ch2 = ARCHIVE.entries.find((e) => e.id === 'ch-02');
  const ch2Text = ch2.messages.map((m) => m.text || '').join('\n');
  assert.ok(ch2Text.includes('Forty eddies'), 'Ch 2 must include "Forty eddies"');
  assert.ok(!/Two hundred eddies/i.test(ch2Text), 'Ch 2 must not contain "Two hundred eddies"');

  // Ch 3: 100-year-old pushrods + no/zero electronics defense
  const ch3 = ARCHIVE.entries.find((e) => e.id === 'ch-03');
  assert.ok(ch3, 'Missing ch-03');
  const ch3Text = ch3.messages.map((m) => m.text || '').join('\n');
  assert.match(ch3Text, /100-year-old pushrods/i, 'Ch 3 must include 100-year-old pushrods roast');
  assert.match(ch3Text, /(no electronics|zero electronics)/i, 'Ch 3 must include Blue_Milk no/zero electronics justification');

  // Ch 5: strikethrough + bold WARNING.
  const ch5 = ARCHIVE.entries.find((e) => e.id === 'ch-05');
  assert.ok(ch5.messages.some((m) => m.type === 'server' && m.strikethrough === true), 'Ch 5 must have strikethrough server disconnect');
  assert.ok(ch5.messages.some((m) => m.type === 'server' && m.boldToken === 'WARNING.'), 'Ch 5 must have boldToken WARNING.');

  // Zero 20Net/Car or bonus intermission entries remain
  assert.ok(
    !ARCHIVE.entries.some((e) => e.networkHeader === '20Net/Car' || e.status === 'bonus'),
    'Archive must not contain any 20Net/Car or bonus intermission chapter'
  );

  // Ch 17: bold WARNING.
  const ch17 = ARCHIVE.entries.find((e) => e.id === 'ch-17');
  assert.ok(ch17.messages.some((m) => m.type === 'server' && m.boldToken === 'WARNING.'), 'Ch 17 must have boldToken WARNING.');

  // Ch 19: public archive closer + casual IRC phrasing
  const ch19 = ARCHIVE.entries.find((e) => e.id === 'ch-19');
  const ch19Text = ch19.messages.map((m) => m.text || '').join('\n');
  assert.ok(
    ch19Text.includes('Half the regulars got impounded or laying low.'),
    'Ch 19 must include "Half the regulars got impounded or laying low."'
  );
  assert.ok(
    ch19.messages[ch19.messages.length - 1].text.includes('User V0rtex has requested a public archive'),
    'Ch 19 must close with User V0rtex requesting a public archive'
  );

  // Zero Unicode em-dashes (—) in any human chat message across all 19 chapters
  for (const e of ARCHIVE.entries) {
    for (const m of e.messages) {
      if (m.type === 'chat' && m.text) {
        assert.ok(
          !m.text.includes('\u2014'),
          `${e.id} chat message by ${m.handle} contains forbidden Unicode em-dash: ${m.text}`
        );
      }
    }
  }

  // Ch 18: Smasher rocket-thruster 6x6 Marauder pushing rivals off the road
  const ch18 = ARCHIVE.entries.find((e) => e.id === 'ch-18');
  const ch18Text = ch18.messages.map((m) => m.text || '').join('\n');
  assert.match(ch18Text, /rocket thrusters/i, 'Ch 18 must feature Marauder rocket thrusters');
  assert.match(ch18Text, /off the road/i, 'Ch 18 must feature pushing/shoving rivals off the road');

  // Key cars & worldbuilding terms across full archive
  const allText = ARCHIVE.entries.map((e) => [e.title, ...e.messages.map((m) => m.text || '')].join(' ')).join('\n');
  const requiredWorldTokens = [
    'Cuda', 'Mustang', 'Challenger', 'Cobalt', 'DB9', 'Viper SRT-10 ACR',
    'GTO', 'Marauder', 'Cayman', 'RX-7', 'WRX', 'A4', '350Z', 'Evo',
    'SL 65', 'Sandevistan', 'ECU', 'touge', 'Blacklist', 'BLACKLIST UPDATE',
  ];
  for (const tok of requiredWorldTokens) {
    assert.ok(allText.includes(tok), `Archive missing key car/worldbuilding token: ${tok}`);
  }
});

test('cadence smoke check: 10-40 messages per chapter and median <= 10 words on chat lines', () => {
  for (const e of ARCHIVE.entries) {
    assert.ok(
      e.messages.length >= 10 && e.messages.length <= 40,
      `${e.id} has ${e.messages.length} messages (expected 10..40)`
    );
    const chatWordCounts = e.messages
      .filter((m) => m.type === 'chat' && m.text)
      .map((m) => m.text.trim().split(/\s+/).filter(Boolean).length)
      .sort((a, b) => a - b);
    assert.ok(chatWordCounts.length > 0, `${e.id} has no chat messages`);
    const median = chatWordCounts[Math.floor(chatWordCounts.length / 2)];
    assert.ok(median <= 10, `${e.id} chat median words/msg is ${median} (expected <= 10)`);
  }
});

test('standalone single-file HTML, Light/Dark toggle, and 8 base64 inline images (max 1/chapter) checks', () => {
  for (const [name, doc] of [['index.html', INDEX_HTML], ['77CarArchives.complete.html', COMPLETE_HTML]]) {
    assert.ok(!/<script\b[^>]*\bsrc\s*=/i.test(doc), `${name} must not have <script src=...>`);
    assert.ok(!/<link\b[^>]*\brel\s*=\s*["']stylesheet["']/i.test(doc), `${name} must not have external stylesheet <link>`);
    assert.ok(!/\bsrc\s*=\s*["']https?:\/\//i.test(doc), `${name} must not load external http(s):// src=`);
    assert.ok(!/<link\b[^>]*\bhref\s*=\s*["']https?:\/\//i.test(doc), `${name} must not load external http(s):// <link href=`);
    assert.ok(!/\burl\(\s*["']?https?:\/\//i.test(doc), `${name} must not load external http(s):// CSS url()`);
    assert.ok(!doc.includes('assets/inline/'), `${name} must embed inline images as base64 data URIs, not assets/inline/ paths`);
    assert.ok(doc.includes('id="btn-theme"'), `${name} must include #btn-theme Light/Dark toggle`);
    assert.ok(doc.includes('data-theme="light"'), `${name} must include data-theme="light" CSS rules`);
    assert.ok(doc.includes('--text-primary: #e01a1a'), `${name} must use #e01a1a for default-mode --text-primary`);
    assert.ok(doc.includes('--text-primary: #111111'), `${name} must preserve #111111 light-mode --text-primary`);
    assert.ok(doc.includes('ui-monospace'), `${name} must lead monospace stack with ui-monospace`);
    assert.ok(doc.includes('font-weight: 500'), `${name} must set normal font-weight: 500`);
    assert.ok(doc.includes('font-weight: 800'), `${name} must set bold terminal font-weight: 800`);
    assert.ok(!doc.includes('-webkit-font-smoothing: antialiased'), `${name} must not apply -webkit-font-smoothing: antialiased`);
    assert.ok(!doc.includes('inline-media-caption'), `${name} must not render visible inline-media-caption subtitles`);
    assert.ok(!doc.includes('lightbox-caption'), `${name} must not render lightbox-caption subtitles`);
  }
  assert.ok(INDEX_HTML.includes('max-width: min(386px, 100%);'), 'index.html must cap .inline-media-btn to min(386px, 100%) to prevent border overhang');

  let totalInline = 0;
  for (const e of ARCHIVE.entries) {
    assert.ok(COMPLETE_HTML.includes(`id="chapter-${e.id}"`), `77CarArchives.complete.html missing #chapter-${e.id}`);
    assert.ok(COMPLETE_HTML.includes(e.networkHeader), `77CarArchives.complete.html missing networkHeader for ${e.id}`);
    const pageImgs = e.messages.filter((m) => m.image && m.image.src);
    assert.ok(pageImgs.length <= 1, `${e.id} has ${pageImgs.length} inline images (max 1 per page)`);
    for (const m of pageImgs) {
      totalInline += 1;
      const imgAbs = path.join(ROOT, m.image.src);
      assert.ok(fs.existsSync(imgAbs), `Inline image missing on disk: ${m.image.src}`);
      const expectedDataUri = `data:image/jpeg;base64,${fs.readFileSync(imgAbs).toString('base64')}`;
      assert.ok(COMPLETE_HTML.includes(`src="${expectedDataUri}"`), `Missing base64 JPEG for ${m.image.src} in 77CarArchives.complete.html`);
      assert.ok(INDEX_HTML.includes(expectedDataUri), `Missing base64 JPEG for ${m.image.src} in index.html`);
    }
  }
  assert.equal(totalInline, 8, `Expected exactly 8 inline images across 19 chapters, found ${totalInline}`);
  const completeImgTags = COMPLETE_HTML.match(/<img\b[^>]*>/gi) || [];
  assert.equal(completeImgTags.length, 8, `Expected exactly 8 <img> tags in 77CarArchives.complete.html, found ${completeImgTags.length}`);
  assert.ok(!COMPLETE_HTML.includes('20Net/Car'), '77CarArchives.complete.html must not contain removed 20Net/Car chapter');
  assert.ok(COMPLETE_HTML.includes('msg-server is-strikethrough'), '77CarArchives.complete.html missing Ch 5 strikethrough');
  assert.ok(COMPLETE_HTML.includes('<strong class="msg-bold-token">WARNING.</strong>'), '77CarArchives.complete.html missing bold WARNING.');
});
