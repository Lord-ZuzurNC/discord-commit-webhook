# Discord Commit Notifier

A GitHub Action that posts a summary of a `push` event, or a newly published release, to a Discord channel or forum thread, using a Discord incoming webhook.

## Contents

- [Discord Commit Notifier](#discord-commit-notifier)
  - [Contents](#contents)
  - [Quick start](#quick-start)
  - [Inputs](#inputs)
  - [Hiding who pushed](#hiding-who-pushed)
    - [Short and ordinary names](#short-and-ordinary-names)
  - [Changing the layout](#changing-the-layout)
    - [What the format strings can and cannot do](#what-the-format-strings-can-and-cannot-do)
    - [Keeping a format string in a file](#keeping-a-format-string-in-a-file)
  - [Outputs](#outputs)
  - [Posting into a thread or forum post](#posting-into-a-thread-or-forum-post)
  - [Announcing releases](#announcing-releases)
  - [Getting a Discord webhook URL](#getting-a-discord-webhook-url)
    - [Do not add `/github` to the URL](#do-not-add-github-to-the-url)
  - [Pinning a version](#pinning-a-version)
  - [Licence](#licence)

## Quick start

Only `webhook_url` is required.
Every other input is listed below at its default value: uncomment the ones you need.

```yaml
name: Notify Discord

on:
  push:
    branches: ['main']

jobs:
  notify:
    runs-on: ubuntu-latest
    steps:
      - uses: Lord-ZuzurNC/discord-commit-webhook@v1
        with:
          webhook_url: ${{ secrets.DISCORD_WEBHOOK_URL }}
          # webhook_id: '' # alternative to webhook_url, together with webhook_token
          # webhook_token: '' # alternative to webhook_url, together with webhook_id
          # thread_id: '' # post into this thread or forum post instead of the channel
          # repo_name: '' # overrides the repository name shown in the embed
          # censor_username: false # mask everyone detected in the push
          # censor_names: '' # mask only these names, one per line or comma-separated
          # hide_links: false # emit no hyperlinks at all
          # color: '7dbbe6'
          # max_commits: 10 # clamped to 25
          # commit_message_max_length: 120
          # commit_format: '{sha} {subject} — {author}'
          # title_format: '{count} new {commits}'
          # repo_format: '{repo}' # embed header
          # footer_format: '{branch} · {pusher}'
          # more_format: '…and {count} more' # overflow line past max_commits
          # webhook_username: '' # overrides the webhook's display name
          # webhook_avatar_url: '' # overrides the webhook's avatar
          # fail_on_error: true # false turns delivery failures into warnings
```

## Inputs

| id                          | type    | required    | default    | meaning                                                                 |
| --------------------------- | ------- | ----------- | ---------- | ----------------------------------------------------------------------- |
| `webhook_url`               | string  | conditional | —          | Full Discord webhook URL.                                               |
| `webhook_id`                | string  | conditional | —          | Webhook id. Used only when `webhook_url` is absent.                     |
| `webhook_token`             | string  | conditional | —          | Webhook token. Used only when `webhook_url` is absent.                  |
| `thread_id`                 | string  | no          | `''`       | Post into this existing thread or forum post instead of the channel.    |
| `repo_name`                 | string  | no          | `''`       | Override the repository name shown in the embed.                        |
| `censor_username`           | boolean | no          | `'false'`  | Mask commit author names.                                               |
| `hide_links`                | boolean | no          | `'false'`  | Emit no hyperlinks at all.                                              |
| `color`                     | string  | no          | `'7dbbe6'` | Embed accent colour, RRGGBB hex, leading `#` tolerated.                 |
| `max_commits`               | integer | no          | `'10'`     | Maximum commits listed individually.                                    |
| `commit_message_max_length` | integer | no          | `'120'`    | Per-commit message truncation budget, in characters.                    |
| `webhook_username`          | string  | no          | `''`       | Override the display name of the webhook poster.                        |
| `webhook_avatar_url`        | string  | no          | `''`       | Override the avatar of the webhook poster.                              |
| `fail_on_error`             | boolean | no          | `'true'`   | If `false`, delivery failures are warnings and the step still succeeds. |

Set either `webhook_url`, or both `webhook_id` and `webhook_token`.

`max_commits` is clamped to a maximum of `25`, because a Discord embed description has a hard 4096-character limit.

## Hiding who pushed

Two inputs drive censoring, and either one switches it on.

`censor_username: true` masks everyone the action can detect in the push.
`censor_names` masks only the people you list, and leaves everyone else named.

```yaml
with:
  webhook_url: ${{ secrets.DISCORD_WEBHOOK_URL }}
  censor_names: |
    username1
    anothercontributor
    athirdparty
```

A single comma-separated line works too.
Action inputs are delivered as environment variables, so there is no list type and a YAML sequence is not accepted.

Setting both is a union: everyone detected is masked, plus any extra name you listed.

Masking replaces a name with its first character followed by three asterisks.
It applies to the author label on each commit line, to the pusher shown in the footer, and to the same names wherever they appear inside the commit subjects — merge commits otherwise read `Merge pull request #7 from your-account/branch` and would give the account away.

### Short and ordinary names

A name is matched only when no word character and no hyphen sits against either edge.
So an author called `al` does not turn `already` into `a***ready`, nor `al-dente` into `a***-dente`.

That rule cannot help when the name **is** an ordinary word.
Censoring `refactor` turns `refactor: split the parser` into `r***: split the parser`, and no matching rule can tell the username from the verb.

A name you list is censored regardless, because you named it deliberately, and the action warns you when an entry is shorter than four characters or is a common word.
Automatic detection is more cautious: it skips any label shorter than three characters, since nobody asked for it by name.

The bias is deliberate.
Over-redacting mangles a word; under-redacting exposes a person.

**`censor_username` alone does not hide the account.**
A working link to a GitHub commit necessarily contains the owner of the repository, so the link targets still carry it even though no name is visible.
Combine both options when the account must not appear at all:

```yaml
with:
  webhook_url: ${{ secrets.DISCORD_WEBHOOK_URL }}
  censor_username: true
  hide_links: true
```

The action emits a warning when `censor_username` is enabled and `hide_links` is not, so this never passes unnoticed.

The repository name shown in the embed header is not censored, because it is how a reader tells one repository from another.
Override it with `repo_name` when it should not appear.

## Changing the layout

Five inputs control how the embed reads.
Each one is a format string with `{placeholder}` tokens, so you can put emoji or wording wherever you like without the action needing a template file.

```yaml
with:
  webhook_url: ${{ secrets.DISCORD_WEBHOOK_URL }}
  repo_format: '📁 {repo}'
  title_format: '⚡ {count} new {commits} on {branch}'
  commit_format: '🔧 {sha} {subject} — {author}'
  footer_format: '🌳 {branch} · {pusher}'
  more_format: '➕ {count} more {commits}'
```

| input           | placeholders                                         | default                      |
| --------------- | ---------------------------------------------------- | ---------------------------- |
| `commit_format` | `{sha}` `{subject}` `{author}`                       | `{sha} {subject} — {author}` |
| `title_format`  | `{count}` `{commits}` `{branch}` `{repo}`            | `{count} new {commits}`      |
| `repo_format`   | `{repo}` `{branch}` `{count}` `{commits}`            | `{repo}`                     |
| `footer_format` | `{branch}` `{pusher}` `{repo}` `{count}` `{commits}` | `{branch} · {pusher}`        |
| `more_format`   | `{count}` `{commits}`                                | `…and {count} more`          |

`{commits}` is the word `commit` or `commits`, already agreed with `{count}`.
`{sha}` is the rendered short id: a linked code span, or a bare one when `hide_links` is set.

Leaving an input unset keeps the default, so the layout only changes where you ask it to.

### What the format strings can and cannot do

The commit line is the only field where Discord renders Markdown, so a format string may style it — `'{sha} **{subject}**'` works.
The title, the header and the footer are plain text in Discord, and Markdown written there would be shown literally.

Values are escaped for you.
A commit message containing `*args` cannot open formatting that spills into the following lines, whatever your format string looks like.

There is deliberately no `{url}` placeholder.
Handing out the raw commit URL would let a format string put a link back in and quietly defeat `hide_links`.

An unknown placeholder fails the step immediately, naming the input and listing the ones you can use.
Write `{{` or `}}` when you need a literal brace.

An empty value takes its separator with it, so `'{branch} · {pusher}'` reads `main` rather than `main · ` when the event carries no pusher.

### Keeping a format string in a file

The action reads no files, so it needs no `actions/checkout`.
If you would rather keep a long format in the repository, let the workflow read it and pass the result in:

```yaml
- id: fmt
  run: echo "commit=$(cat .github/discord-commit-format.txt)" >> "$GITHUB_OUTPUT"

- uses: Lord-ZuzurNC/discord-commit-webhook@v1
  with:
    webhook_url: ${{ secrets.DISCORD_WEBHOOK_URL }}
    commit_format: ${{ steps.fmt.outputs.commit }}
```

## Outputs

| id           | meaning                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| `delivered`  | `'true'` if Discord accepted the message, `'false'` otherwise.                                        |
| `message_id` | The Discord message id when one was returned, otherwise the empty string.                             |
| `skipped`    | `'true'` when nothing was posted: a push with no commits, or a release action other than `published`. |

## Posting into a thread or forum post

Set `thread_id` to the id of an existing thread or forum post.
The action routes the message there instead of into the channel itself.

## Announcing releases

The action also handles the `release` event.
It posts when a release is published — stable or prerelease — and ignores every other release action (`created`, `edited`, `deleted`, …): those end the step successfully with `skipped` set to `'true'`.

```yaml
name: Notify Discord of releases
on:
  release:
    types: [published]
jobs:
  notify:
    runs-on: ubuntu-latest
    steps:
      - uses: Lord-ZuzurNC/discord-commit-webhook@v1
        with:
          webhook_url: ${{ secrets.DISCORD_WEBHOOK_URL }}
```

The embed carries the release notes as its description, links its header to the release page, and is stamped with the publication time.
Notes longer than Discord's 4096-character limit are cut, with a trailing link to the full notes.

The shared inputs apply: `color`, `repo_name`, `thread_id` and the webhook overrides work as for a push.
`hide_links` drops every link, including any URL inside the notes.
`censor_username` and `censor_names` mask the publisher exactly as they mask a pusher, in the embed and inside the notes.

Two inputs control the layout:

| input                   | placeholders                         | default                  |
| ----------------------- | ------------------------------------ | ------------------------ |
| `release_title_format`  | `{repo}` `{tag}` `{name}` `{author}` | `🏷️ New release: {name}` |
| `release_footer_format` | `{repo}` `{tag}` `{author}`          | `{repo} · {tag}`         |

`{name}` is the release title, falling back to the tag when the release has none.
`{author}` is the GitHub login of whoever published it.
`release_footer_format` lays out the line shown above the title, which links to the release.

## Getting a Discord webhook URL

Open the target channel's settings in Discord, go to **Integrations → Webhooks**, and create a new webhook.
Copy its **Webhook URL**: it already contains the webhook id and token embedded in the path.
Or, here how to extract the id and token of the Webhook URL:

```text
https://discord.com/api/webhooks/<id>/<token>
```

Store it as a repository secret, then reference it from your workflow:

```yaml
webhook_url: ${{ secrets.DISCORD_WEBHOOK_URL }}
```

Never commit a webhook URL directly into a workflow file: anyone who can read it can post to your channel.

### Do not add `/github` to the URL

Discord also exposes `/github` and `/slack` endpoints under every webhook.
Those parse a raw GitHub or Slack payload rather than a Discord message, so sending an embed to one answers `400` with a complaint about a field of that foreign shape:

```
Discord webhook delivery failed with HTTP 400: {"sender": ["This field is required"]}
```

That suffix is for pointing GitHub's own webhook settings at Discord, not an action.
This action ignores it and posts to the webhook itself, logging a notice when it does, so an existing secret keeps working — but the suffix serves no purpose here and is clearer removed.

From your repo, go to `Settings` > `Secrets and Variables` > `Actions` > `New repository secret`

## Pinning a version

Pin the action to the floating major tag so you receive patches automatically:

```yaml
uses: Lord-ZuzurNC/discord-commit-webhook@v1
```

## Licence

MIT by Lord-ZuzurNC
