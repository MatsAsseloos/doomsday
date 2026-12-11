const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { load } = require('./harness');

const CODE = path.join(__dirname, '..', 'Code.gs');
const OLD = [['name', 'updated', 'seen'], ['Mats', '', ''], ['Lisa', '', 'im1']];

function setup() {
  const s = load(CODE, OLD);
  const mats = s.post({ action: 'login', name: 'Mats', pin: '5555' });
  const bob = s.post({ action: 'create', name: 'Bob', pin: '1111' });
  const ann = s.post({ action: 'create', name: 'Ann', pin: '2222' });
  const who = name => s.get().people.find(p => p.name === name);
  return { s, who, M: { id: mats.id, pin: '5555' }, B: { id: bob.id, pin: '1111' }, A: { id: ann.id, pin: '2222' } };
}

test('avatar sets pic', () => {
  const { s, who, B } = setup();
  assert.equal(s.post({ action: 'avatar', ...B, pic: 'thor' }).ok, true);
  assert.equal(who('Bob').pic, 'thor');
});

test('unknown pic rejected', () => {
  const { s, B } = setup();
  assert.deepEqual(s.post({ action: 'avatar', ...B, pic: 'batman' }), { ok: false, error: 'pic' });
});

test('avatar needs the right PIN', () => {
  const { s, who, B } = setup();
  assert.equal(s.post({ action: 'avatar', id: B.id, pin: '9999', pic: 'thor' }).error, 'wrong');
  assert.equal(who('Bob').pic, '');
});

test('second claim is taken', () => {
  const { s, B, A } = setup();
  s.post({ action: 'avatar', ...B, pic: 'thor' });
  assert.deepEqual(s.post({ action: 'avatar', ...A, pic: 'thor' }), { ok: false, error: 'taken' });
});

test('same person can switch', () => {
  const { s, who, B, A } = setup();
  s.post({ action: 'avatar', ...B, pic: 'thor' });
  assert.equal(s.post({ action: 'avatar', ...B, pic: 'hulk' }).ok, true);
  assert.equal(who('Bob').pic, 'hulk');
  assert.equal(s.post({ action: 'avatar', ...A, pic: 'thor' }).ok, true);
});

test('empty pic clears own', () => {
  const { s, who, B } = setup();
  s.post({ action: 'avatar', ...B, pic: 'thor' });
  s.post({ action: 'avatar', ...B, pic: '' });
  assert.equal(who('Bob').pic, '');
});

test('save keeps pic', () => {
  const { s, who, B } = setup();
  s.post({ action: 'avatar', ...B, pic: 'thor' });
  s.post({ action: 'save', ...B, seen: ['im1'] });
  assert.equal(who('Bob').pic, 'thor');
  assert.deepEqual(who('Bob').seen, ['im1']);
});

test('rename keeps pic', () => {
  const { s, who, M, B } = setup();
  s.post({ action: 'avatar', ...B, pic: 'thor' });
  assert.equal(s.post({ action: 'rename', ...M, target: B.id, newName: 'Robert' }).ok, true);
  assert.equal(who('Robert').pic, 'thor');
});

test('login and resetpin keep pic', () => {
  const { s, who, M, B } = setup();
  s.post({ action: 'avatar', ...B, pic: 'thor' });
  s.post({ action: 'resetpin', ...M, target: B.id });
  s.post({ action: 'login', name: 'Bob', pin: '3333' });
  assert.equal(who('Bob').pic, 'thor');
});

test('delete frees character', () => {
  const { s, M, B, A } = setup();
  s.post({ action: 'avatar', ...B, pic: 'thor' });
  s.post({ action: 'delete', ...M, target: B.id });
  assert.equal(s.post({ action: 'avatar', ...A, pic: 'thor' }).ok, true);
});

test('clearpic admin only', () => {
  const { s, who, M, B, A } = setup();
  s.post({ action: 'avatar', ...B, pic: 'thor' });
  assert.equal(s.post({ action: 'clearpic', ...A, target: B.id }).error, 'admin');
  assert.equal(s.post({ action: 'clearpic', ...M, target: B.id }).ok, true);
  assert.equal(who('Bob').pic, '');
});

test('old rows have empty pic', () => {
  const s = load(CODE, OLD);
  const lisa = s.get().people.find(p => p.name === 'Lisa');
  assert.equal(lisa.pic, '');
  assert.deepEqual(lisa.seen, ['im1']);
});

test('doom is a valid character', () => {
  const { s, who, M } = setup();
  assert.equal(s.post({ action: 'avatar', ...M, pic: 'doom' }).ok, true);
  assert.equal(who('Mats').pic, 'doom');
});
