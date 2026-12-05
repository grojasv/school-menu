<p align="center"><img src="docs/mascot.svg" width="150" alt="Gus, a little red cooking pot in a chef's hat, arms up and smiling"></p>

<h1 align="center">School Menu</h1>

<p align="center">Today's school lunch and a dinner idea, served by Gus the chef pot.</p>

<p align="center">
  <a href="https://grojasv.github.io/school-menu/"><b>▶ Play</b></a>
  &nbsp;·&nbsp; CA · ES · EN
  &nbsp;·&nbsp; installs on your phone
</p>

<p align="center"><img src="docs/phones.png" width="760" alt="School Menu on three phones: Gus's intro, a school day with four colourful courses and the dinner idea, and a holiday with Gus in sunglasses"></p>

## What it does

- **Today's lunch first:** the CIDE school canteen's menu for the day, one food emoji and one colour per course, and the school's dinner idea. A weekend opens on Monday.
- **Any day in a swipe:** arrows, keys or a swipe move between days, across months; holidays get confetti.
- **Gus talks:** a line for today, the weekend, a holiday or a menu that is not loaded yet, in Catalan, Spanish or English.
- **Share and install:** send the day's menu to WhatsApp in one tap, install it as an app, and read it offline.
- **Kept up to date:** a GitHub Action spots the school's new monthly PDF, and Claude Code reads it into the app with `/update-menu`.

## Run it locally

```bash
npm install && npm start    # then open http://localhost:8765/  (or: python3 -m http.server 8765)
```

## More

[How it's built, the data pipeline and the monthly update](docs/DEVELOPMENT.md) · [Spec](SPEC.md) · [Changelog](CHANGELOG.md)

<p align="center"><sub>Part of <a href="https://rvlabs.app/">RV Labs</a>: small apps with big mascots.</sub></p>
