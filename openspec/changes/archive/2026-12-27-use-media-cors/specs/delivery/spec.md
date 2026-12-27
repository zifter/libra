# Spec Delta

## ADDED Requirements

### Requirement: Media is readable by the site across origins
The media domain SHALL allow cross-origin `GET` and `HEAD` requests from `https://libra.zifter.dev` and from no other origin.

#### Scenario: Request from the site
- **WHEN** an illustration is requested with `Origin: https://libra.zifter.dev`
- **THEN** the response has `Access-Control-Allow-Origin: https://libra.zifter.dev`

#### Scenario: Request from another origin
- **WHEN** an illustration is requested with `Origin: https://example.com`
- **THEN** the response has no `Access-Control-Allow-Origin`
