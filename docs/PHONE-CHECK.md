# Phone check: what only a real phone can confirm

`npm test` runs the app on emulated phones (`scripts/test-phone.mjs`). These need a real iPhone and a real Android phone, once per release that changes the shell:

1. **iPhone, Safari:** Share → «Afegeix a la pantalla d’inici» installs School Menu with Gus's icon (his head on flat teal) and the name «Menú» under it; it opens full screen, with the top bar clear of the notch and the footer clear of the home bar.
2. **Android, Chrome:** «Instal·la l’app» opens Chrome's own install prompt, and the installed app opens without the browser bar.
3. **Swipe:** a sideways swipe changes the day and never fights the page's own scroll or the iPhone's back gesture from the screen's edge; a tap on ‹ or › soon after a quick swipe still changes the day.
4. **Update:** with the installed app open, publish a release, send the app to the background and back: it reloads once onto the new version and Gus says so.
5. **Offline:** in airplane mode the installed app still opens on today's menu.
6. **Big text:** with the phone's text size at its largest, today's lunch, the arrows and the footer stay readable and nothing is cut off.
7. **Your data:** «Exporta les meves dades» opens the share sheet (Files, WhatsApp, Drive); «Importa» picks that file back and the language returns.
8. **Secrets:** five quick taps on Gus, and a long press on the version in the footer, work with a finger, and the long press does not open the phone's text selection menu.
9. **Dark mode:** with the phone in dark mode, the status bar matches the app and the Santa hat stays visible.
10. **Voice:** in Spanish, «Léemelo» plays Gus's recorded line and then the phone's voice reads the menu, also with the iPhone's silent switch on; in Catalan a Catalan voice reads it when the phone has one; the speaker button silences him and stays muted after closing the app; a pinch still zooms the menu.
