import { censorLabel, collectIdentities, scrubIdentities, isCensoredIdentity } from './author.js';
import { stripUrls } from './links.js';
import { applyFormat, DEFAULT_FORMATS } from './format.js';
import { LIMITS, clampText } from './limits.js';
import { censoringRequested, repoDisplayName } from './embed.js';

/**
 * Fit the release notes into the embed description.
 *
 * The notes are GitHub-flavoured Markdown written to be rendered, so unlike a
 * commit subject they are not escaped. When they overflow, a trailing link to
 * the release says where the rest is — unless `hide_links` forbids links, in
 * which case the ellipsis alone has to do.
 */
// ponytail: a hard cut may split a Markdown construct (link, code fence) mid-way;
// cut at a block boundary if that ever renders badly in practice.
function fitNotes(notes, htmlUrl, hideLinks) {
  if (Array.from(notes).length <= LIMITS.description) {
    return notes;
  }
  if (hideLinks || !htmlUrl) {
    return clampText(notes, LIMITS.description);
  }
  const trailer = `\n\n[Read the full notes →](${htmlUrl})`;
  return clampText(notes, LIMITS.description - Array.from(trailer).length) + trailer;
}

/**
 * Build the single Discord embed describing a published release.
 *
 * Kept apart from `buildEmbed`: a release is one document with a body, where a
 * push is a list of commits, and the two payloads share almost no fields.
 */
export function buildReleaseEmbed(payload, config) {
  const release = payload.release ?? {};
  const tag = typeof release.tag_name === 'string' ? release.tag_name : '';
  const login = release.author?.login;

  // The publisher is treated exactly like a pusher: `censor_username` sweeps
  // them in, `censor_names` adds the listed names.
  const identities = censoringRequested(config)
    ? collectIdentities([], login, {
        includeAuthors: Boolean(config.censorUsername),
        explicitNames: config.censorNames ?? [],
      })
    : [];
  const scrub = (text) => (identities.length > 0 ? scrubIdentities(text, identities) : text);

  let author = '';
  if (typeof login === 'string' && login.length > 0) {
    author = isCensoredIdentity(login, identities) ? censorLabel(login) : login;
  }

  const name = scrub(
    typeof release.name === 'string' && release.name.length > 0 ? release.name : tag,
  );
  const repo = repoDisplayName(config, payload);

  let notes = typeof release.body === 'string' ? release.body : '';
  if (config.hideLinks) {
    notes = stripUrls(notes);
  }
  notes = scrub(notes);

  // title and author.name are plain text in Discord, so nothing is escaped.
  const title = applyFormat(
    config.releaseTitleFormat ?? DEFAULT_FORMATS.releaseTitleFormat,
    { repo, tag, name, author },
    'release_title_format',
  );

  const header = applyFormat(
    config.releaseFooterFormat ?? DEFAULT_FORMATS.releaseFooterFormat,
    { repo, tag, author },
    'release_footer_format',
  );

  const embedAuthor = { name: clampText(header, LIMITS.authorName) };
  if (!config.hideLinks && release.html_url) {
    embedAuthor.url = release.html_url;
  }

  const description = fitNotes(notes, release.html_url, config.hideLinks);

  return {
    author: embedAuthor,
    title: clampText(title, LIMITS.title),
    // Discord rejects an empty description; a release without notes omits it.
    ...(description.length > 0 && { description }),
    timestamp: release.published_at,
    color: config.color,
  };
}
