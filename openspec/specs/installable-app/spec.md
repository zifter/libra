# installable-app Specification

## Purpose

Libra as an app on a phone's or tablet's home screen: how it is described to
the browser, and how an installed copy receives new versions.

## Requirements

### Requirement: Web app manifest
Every page SHALL link a web app manifest with the name and short name `Libra`, `lang` `ru`, `start_url` and `scope` `/`, `display` `standalone`, theme and background colours equal to the site's light background, PNG icons of 192×192 and 512×512 pixels, and a maskable 512×512 icon whose drawing lies in the maskable safe zone.

#### Scenario: Installable in Chrome
- **WHEN** the home page is opened in Chrome
- **THEN** Chrome reports no installability errors

### Requirement: iOS home screen
Every page SHALL carry a 180×180 `apple-touch-icon`, the app title `Libra` and the meta tags that make iOS open the site without browser controls.

#### Scenario: Page head
- **WHEN** any page is requested
- **THEN** its head links `apple-touch-icon` and has `apple-mobile-web-app-capable` `yes` and `apple-mobile-web-app-title` `Libra`

### Requirement: Browser colours follow the theme
Every page SHALL name a `theme-color` equal to the page background for the light and for the dark colour scheme.

#### Scenario: Dark theme
- **WHEN** a page is opened on a device in dark mode
- **THEN** the applicable `theme-color` is the site's dark background

### Requirement: New deploys take over
A service worker from a new deploy SHALL replace the previous one without waiting for tabs or the installed app to be closed, SHALL keep saved books, and MUST NOT reload an open page.

#### Scenario: Deploy while a book is open
- **GIVEN** the app is open on a reader page and a book is saved
- **WHEN** a new version is deployed and the browser checks for updates
- **THEN** the new worker becomes active while the page stays open, the previous version's app shell is deleted, and the saved book is still readable offline

### Requirement: Service worker is restricted
The service worker's script SHALL be sent with a `Content-Security-Policy` that allows connections only to the site and the media domain. Pages MUST NOT need inline scripts.

#### Scenario: Worker policy
- **WHEN** `/sw.js` is requested
- **THEN** its only `Content-Security-Policy` contains `connect-src 'self' https://libra-media.zifter.dev` and `default-src 'none'`
