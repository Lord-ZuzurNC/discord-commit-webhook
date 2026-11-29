import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReleaseEmbed } from '../src/release-embed.js';
import { LIMITS } from '../src/limits.js';

function baseConfig(overrides = {}) {
  return {
    repoName: '',
    censorUsername: false,
    hideLinks: false,
    color: 0x7dbbe6,
    ...overrides,
  };
}

function basePayload(releaseOverrides = {}) {
  return {
    action: 'published',
    repository: { full_name: 'acme/widgets' },
    release: {
      tag_name: 'v1.2.0',
      name: 'Widgets 1.2',
      body: '## Changes\n\n- faster widgets, thanks to octocat',
      html_url: 'https://github.com/acme/widgets/releases/tag/v1.2.0',
      published_at: '2026-02-01T09:00:00Z',
      author: { login: 'octocat' },
      ...releaseOverrides,
    },
  };
}

test('a typical published release builds title, header, link and notes', () => {
  const embed = buildReleaseEmbed(basePayload(), baseConfig());
  assert.equal(embed.title, '🏷️ New release: Widgets 1.2');
  assert.equal(embed.author.name, 'acme/widgets · v1.2.0');
  assert.equal(embed.author.url, 'https://github.com/acme/widgets/releases/tag/v1.2.0');
  // Release notes are Markdown meant to render, so they pass through unescaped.
  assert.equal(embed.description, '## Changes\n\n- faster widgets, thanks to octocat');
});

test('{name} falls back to tag_name when the release name is empty', () => {
  const embed = buildReleaseEmbed(basePayload({ name: '' }), baseConfig());
  assert.equal(embed.title, '🏷️ New release: v1.2.0');
});

test('{name} falls back to tag_name when the release name is null', () => {
  const embed = buildReleaseEmbed(basePayload({ name: null }), baseConfig());
  assert.equal(embed.title, '🏷️ New release: v1.2.0');
});

test('timestamp is published_at and colour is the color input', () => {
  const embed = buildReleaseEmbed(basePayload(), baseConfig({ color: 0x00ff00 }));
  assert.equal(embed.timestamp, '2026-02-01T09:00:00Z');
  assert.equal(embed.color, 0x00ff00);
});

test('repo_name overrides the repository shown in the header', () => {
  const embed = buildReleaseEmbed(basePayload(), baseConfig({ repoName: 'custom/name' }));
  assert.equal(embed.author.name, 'custom/name · v1.2.0');
});

test('custom release formats are applied with every placeholder', () => {
  const embed = buildReleaseEmbed(
    basePayload(),
    baseConfig({
      releaseTitleFormat: '{repo} {tag} {name} by {author}',
      releaseFooterFormat: '{author} shipped {tag} of {repo}',
    }),
  );
  assert.equal(embed.title, 'acme/widgets v1.2.0 Widgets 1.2 by octocat');
  assert.equal(embed.author.name, 'octocat shipped v1.2.0 of acme/widgets');
});

test('an unknown placeholder in release_title_format fails naming the input', () => {
  assert.throws(
    () => buildReleaseEmbed(basePayload(), baseConfig({ releaseTitleFormat: '{branch}' })),
    /release_title_format/,
  );
});

test('a release without notes omits the description entirely', () => {
  const embed = buildReleaseEmbed(basePayload({ body: null }), baseConfig());
  assert.equal('description' in embed, false);
});

test('notes exactly at the limit are left untouched', () => {
  const body = 'x'.repeat(LIMITS.description);
  const embed = buildReleaseEmbed(basePayload({ body }), baseConfig());
  assert.equal(embed.description, body);
});

test('over-long notes are truncated and end with a link to the full release', () => {
  const body = 'x'.repeat(LIMITS.description + 500);
  const embed = buildReleaseEmbed(basePayload({ body }), baseConfig());
  assert.ok(Array.from(embed.description).length <= LIMITS.description);
  assert.ok(
    embed.description.endsWith(
      '[Read the full notes →](https://github.com/acme/widgets/releases/tag/v1.2.0)',
    ),
  );
  assert.ok(embed.description.includes('…'));
});

test('over-long notes with hide_links are truncated with no link at all', () => {
  const body = `see https://example.com/docs ${'x'.repeat(LIMITS.description + 500)}`;
  const embed = buildReleaseEmbed(basePayload({ body }), baseConfig({ hideLinks: true }));
  assert.ok(Array.from(embed.description).length <= LIMITS.description);
  assert.ok(embed.description.endsWith('…'));
  assert.doesNotMatch(JSON.stringify(embed), /https?:\/\//);
});

test('hide_links strips URLs from the notes and drops the header link', () => {
  const embed = buildReleaseEmbed(
    basePayload({ body: 'docs at https://example.com/docs now' }),
    baseConfig({ hideLinks: true }),
  );
  assert.equal(embed.description, 'docs at now');
  assert.equal(embed.author.url, undefined);
});

test('censor_username masks the release author everywhere it appears', () => {
  const embed = buildReleaseEmbed(
    basePayload(),
    baseConfig({ censorUsername: true, releaseTitleFormat: '{name} by {author}' }),
  );
  assert.equal(embed.title, 'Widgets 1.2 by o***');
  assert.ok(embed.description.endsWith('thanks to o***'));
});

test('censor_username with hide_links leaves the author nowhere in the embed', () => {
  const embed = buildReleaseEmbed(
    basePayload(),
    baseConfig({ censorUsername: true, hideLinks: true, releaseFooterFormat: '{repo} · {author}' }),
  );
  assert.equal(embed.author.name, 'acme/widgets · o***');
  assert.ok(!JSON.stringify(embed).includes('octocat'));
});

test('censor_names masks only the listed names', () => {
  const embed = buildReleaseEmbed(
    basePayload({ body: 'thanks to alice and octocat' }),
    baseConfig({ censorNames: ['alice'], releaseTitleFormat: '{name} by {author}' }),
  );
  assert.equal(embed.title, 'Widgets 1.2 by octocat');
  assert.equal(embed.description, 'thanks to a*** and octocat');
});

test('censor_username=false leaves the release author intact', () => {
  const embed = buildReleaseEmbed(
    basePayload(),
    baseConfig({ censorUsername: false, releaseTitleFormat: '{author}' }),
  );
  assert.equal(embed.title, 'octocat');
});
