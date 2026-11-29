import { readFileSync } from 'node:fs';

const SUPPORTED_EVENTS = ['push', 'release'];

/**
 * Load and validate the event payload the action was triggered with.
 *
 * The action supports the `push` and `release` events, and reads the payload
 * from the file at `GITHUB_EVENT_PATH` rather than calling the GitHub API.
 */
export function loadEvent({ eventName, eventPath }) {
  if (!SUPPORTED_EVENTS.includes(eventName)) {
    throw new Error(
      `This action only supports the "push" and "release" events, but it was triggered by "${eventName}".`,
    );
  }

  if (!eventPath) {
    throw new Error(
      'The GITHUB_EVENT_PATH environment variable is not set; this action must run inside a GitHub Actions job.',
    );
  }

  let raw;
  try {
    raw = readFileSync(eventPath, 'utf8');
  } catch (err) {
    throw new Error(
      `Could not read the ${eventName} event payload at "${eventPath}": ${err.message}`,
    );
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (err) {
    throw new Error(
      `Could not parse the ${eventName} event payload at "${eventPath}" as JSON: ${err.message}`,
    );
  }

  // A push payload degrades gracefully field by field, but a release payload
  // without its `release` object or `action` has nothing to post and nothing
  // to filter on: fail loudly rather than post an empty embed.
  if (
    eventName === 'release' &&
    (typeof payload?.action !== 'string' ||
      typeof payload.release !== 'object' ||
      payload.release === null)
  ) {
    throw new Error(
      `The release event payload at "${eventPath}" has no "action" or no "release" object.`,
    );
  }

  return payload;
}
