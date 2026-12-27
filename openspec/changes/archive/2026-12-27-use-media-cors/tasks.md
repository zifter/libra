# Tasks

## 1. Bucket rule

- [x] 1.1 Record the rule in `publish/r2-cors.json`, test it against the site's origin, and document how to set it
- [x] 1.2 Set the rule on `libra-books`; check allowed and refused origins on the media domain

## 2. Service worker

- [x] 2.1 Download with CORS, repeat past the HTTP cache, fall back to a plain request that is not stored
- [x] 2.2 Replace opaque entries when a book is stored again
- [x] 2.3 Remove the broken-picture report from the page and the worker

## 3. Verification

- [x] 3.1 Unit tests and Chrome tests: failing media domain, refused origin, opaque entries
- [x] 3.2 Run `openspec validate --all --strict`
- [x] 3.3 With the rule set: store and read published books offline in Chrome against the real media domain
