# Spec Delta

## Purpose

Browser security headers that every response of the public Libra site carries,
limiting what pages may load and how browsers may treat them.

## ADDED Requirements

### Requirement: Content Security Policy
Every HTML response SHALL carry a `Content-Security-Policy` that allows scripts, styles, fonts and connections only from the site itself, images only from the site and the configured media origin, forbids plugins and framing, and restricts `base-uri` and `form-action` to the site.

#### Scenario: Page CSP
- **WHEN** `/` is requested
- **THEN** the `Content-Security-Policy` contains `default-src 'self'`, `img-src 'self' https://libra-media.zifter.dev`, `object-src 'none'` and `frame-ancestors 'none'`, and no `'unsafe-eval'`

#### Scenario: Injected script is not executed
- **GIVEN** a book whose text contains a `<script>` element
- **WHEN** its reader page is requested
- **THEN** the markup is escaped and the CSP has no `'unsafe-inline'` in `script-src`

### Requirement: Hardening headers
Every response from the site, including 404 pages and static assets, SHALL carry `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` and a `Permissions-Policy` that disables camera, microphone, geolocation, payment and USB.

#### Scenario: 404 response
- **WHEN** `/no-such-page` is requested
- **THEN** the 404 response carries all four headers

#### Scenario: Robots and sitemap
- **WHEN** `/robots.txt` or `/sitemap.xml` is requested
- **THEN** the response carries `X-Content-Type-Options: nosniff`

### Requirement: HTTPS only
Responses served over HTTPS SHALL carry `Strict-Transport-Security` with a `max-age` of at least one year; pages rendered over plain HTTP (local development) MUST NOT carry it.

#### Scenario: Production response
- **WHEN** a page is requested over HTTPS
- **THEN** the response has `Strict-Transport-Security: max-age=31536000; includeSubDomains`

#### Scenario: Local development
- **WHEN** a page is requested from `http://localhost`
- **THEN** the response has no `Strict-Transport-Security` header
