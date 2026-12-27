# Design

## Images cached by the browser without CORS headers

A plain `<img>` request has no `Origin`, so the bucket answers it without
`Access-Control-Allow-Origin`, and the browser may keep that answer for a year
(`immutable`). With the rule set, answers carry `Vary: Origin`, so the browser
does not reuse them for a CORS request. Copies from before the rule have no
`Vary` and would make the CORS request fail. The worker therefore repeats a
failed CORS request once with `cache: "reload"`.

`crossorigin` on every `<img>` would avoid the repeat, but then a missing or
wrong bucket rule would break the pictures for everyone, not only offline.

## If the rule is missing

When both CORS requests fail, the worker makes the plain request, returns it
to the page and does not store it. Pictures stay visible online, and books are
not reported as saved. So a wrong rule costs offline reading, not the site.
This is why the rule had to be set before the deploy.

## Copies stored by the first version

They stay in the same cache and are shown offline. When a book is stored
again, opaque entries count as missing and are replaced; if the download
fails, the old entry stays. No cache is dropped, so stored books survive.

## An illustration that is missing on the server

A 404 or 5xx now counts as an incomplete download: the book is not reported as
saved, and an older complete edition stays for offline use. Publishing uploads
images before the record that names them, so this means a passing failure, and
the next online visit tries again. Online the new edition is always shown.

## Setting the rule

The publishing token has *Object Read & Write* only, which excludes bucket
settings, and stays that way: a publishing secret in CI should not be able to
change who may read the bucket. The rule is static, so it is set by hand with
the Cloudflare CLI login, and `publish/r2-cors.json` is the reviewed copy.
