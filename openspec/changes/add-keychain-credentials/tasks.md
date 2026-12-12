# Tasks

## 1. Keychain launcher

- [x] 1.1 Add `publish/bin/libra-publish-keychain` and verify that without Keychain items it exits 1 naming the missing item and printing no secret
- [x] 1.2 Document token creation, Keychain storage and rotation in `publish/README.md` and the root README, and verify the documented `security` commands prompt for values instead of taking them as arguments

## 2. Verification

- [ ] 2.1 With the owner's token in the Keychain, publish the fixture with the launcher and verify `libra-sources` holds its archive
- [x] 2.2 Run `openspec validate --all --strict` and verify it passes

## Workflow follow-up

- Archive the change after merge.
