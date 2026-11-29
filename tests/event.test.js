import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadEvent } from '../src/event.js';

test('fails with a clear message naming the event when not a push event', () => {
  assert.throws(
    () => loadEvent({ eventName: 'pull_request', eventPath: '/dev/null' }),
    /pull_request/,
  );
});

test('fails when GITHUB_EVENT_PATH is not set', () => {
  assert.throws(() => loadEvent({ eventName: 'push', eventPath: '' }), /GITHUB_EVENT_PATH/);
});

test('fails with a clear message when the event file does not exist', () => {
  assert.throws(() => loadEvent({ eventName: 'push', eventPath: '/nonexistent/path/event.json' }));
});

test('fails with a clear message when the event file is not valid JSON', () => {
  const path = join(tmpdir(), `bad-event-${process.pid}.json`);
  writeFileSync(path, 'not json');
  try {
    assert.throws(() => loadEvent({ eventName: 'push', eventPath: path }), /JSON/);
  } finally {
    unlinkSync(path);
  }
});

test('parses a well-formed push event payload', () => {
  const path = join(tmpdir(), `good-event-${process.pid}.json`);
  const payload = { ref: 'refs/heads/main', commits: [] };
  writeFileSync(path, JSON.stringify(payload));
  try {
    const result = loadEvent({ eventName: 'push', eventPath: path });
    assert.deepEqual(result, payload);
  } finally {
    unlinkSync(path);
  }
});

test('the unsupported-event error names both accepted events', () => {
  assert.throws(
    () => loadEvent({ eventName: 'workflow_dispatch', eventPath: '/dev/null' }),
    (err) => {
      assert.match(err.message, /workflow_dispatch/);
      assert.match(err.message, /"push"/);
      assert.match(err.message, /"release"/);
      return true;
    },
  );
});

test('parses a well-formed release event payload', () => {
  const path = join(tmpdir(), `release-event-${process.pid}.json`);
  const payload = { action: 'published', release: { tag_name: 'v1.0.0' } };
  writeFileSync(path, JSON.stringify(payload));
  try {
    assert.deepEqual(loadEvent({ eventName: 'release', eventPath: path }), payload);
  } finally {
    unlinkSync(path);
  }
});

test('rejects a release payload with no release object', () => {
  const path = join(tmpdir(), `bad-release-${process.pid}.json`);
  writeFileSync(path, JSON.stringify({ action: 'published' }));
  try {
    assert.throws(() => loadEvent({ eventName: 'release', eventPath: path }), /release/);
  } finally {
    unlinkSync(path);
  }
});

test('rejects a release payload with no action', () => {
  const path = join(tmpdir(), `bad-release-action-${process.pid}.json`);
  writeFileSync(path, JSON.stringify({ release: { tag_name: 'v1.0.0' } }));
  try {
    assert.throws(() => loadEvent({ eventName: 'release', eventPath: path }), /action/);
  } finally {
    unlinkSync(path);
  }
});
