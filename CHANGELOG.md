## [1.2.1](https://github.com/levifrota/focus-ecosystem/compare/v1.2.0...v1.2.1) (2026-12-29)


### Bug Fixes

* **android:** make the usage-access fallback block apps reliably without the accessibility service ([7e8e813](https://github.com/levifrota/focus-ecosystem/commit/7e8e813d70f72641f45a6de8691ac37797f793f7))

# [1.2.0](https://github.com/levifrota/focus-ecosystem/compare/v1.1.0...v1.2.0) (2026-12-10)


### Features

* use the accent wave logo as favicon, extension icon and Android launcher icon ([c9948ee](https://github.com/levifrota/focus-ecosystem/commit/c9948eea78307e88f5a1c38504ecaa8136f84c38))

# [1.1.0](https://github.com/levifrota/focus-ecosystem/compare/v1.0.0...v1.1.0) (2026-12-10)


### Features

* add always-on website blocking with an optional password, and keep unsent settings edits ([724bd47](https://github.com/levifrota/focus-ecosystem/commit/724bd473f02113e8499d6710d921ec370daabc69))

# 1.0.0 (2026-12-10)


### Bug Fixes

* **android:** build with kotlin 2.5, signing order and r8 rules ([8e938b8](https://github.com/levifrota/focus-ecosystem/commit/8e938b818dcd5c8446e265ccc4196597bb72b49b))
* **firebase:** accept a session write that landed before its duplicate was rejected ([88e316e](https://github.com/levifrota/focus-ecosystem/commit/88e316e8cb200e491577b58aba983eb0e933daf1))
* **infra:** drop the redundant single-field sessions index ([99d93e4](https://github.com/levifrota/focus-ecosystem/commit/99d93e4a17282eb9fda94e280c063748a392f48f))
* **infra:** rename the rules deploy script so it does not clash with pnpm deploy ([c6e4b0f](https://github.com/levifrota/focus-ecosystem/commit/c6e4b0fd200b96261498cad1bd5c3eefbd483a61))
* keep blocking tied to a blocklist, serialize extension rule updates, add habit check-in ([4e835f5](https://github.com/levifrota/focus-ecosystem/commit/4e835f5d29182204759cdaff72b7fadb4f54e6d0))
* report why a session update failed instead of always saying offline ([6c81347](https://github.com/levifrota/focus-ecosystem/commit/6c8134700ba071e0abe0bb9c9f0ba87f46cff81a))
* **web:** show specific sign-in errors and stop double account creation on android ([77b9f79](https://github.com/levifrota/focus-ecosystem/commit/77b9f795a3581d8d66020b1e4b46abca1d67ac88))


### Features

* add password-protected phone lock and always-on conscious pause apps ([1806fcc](https://github.com/levifrota/focus-ecosystem/commit/1806fcc997062f667780d509fce563157b5cd08b))
* **android:** add capacitor plugin with accessibility blocker and mindful pause ([4cb408c](https://github.com/levifrota/focus-ecosystem/commit/4cb408ca1984efc4a99395f83940eee32ddd5b4c))
* **android:** report phone as blocking device and show active devices on the timer ([d8f03ef](https://github.com/levifrota/focus-ecosystem/commit/d8f03ef4747e0e6c67f68646e36d25bfd5da3ffc))
* **core:** add focus session engine, tasks, habits and blocklist domain logic ([8ac6257](https://github.com/levifrota/focus-ecosystem/commit/8ac625709ffd4839cfa0311d9f2e2cfa7bc2cb29))
* **extension:** add firefox mv3 build with gecko settings ([ee8bb64](https://github.com/levifrota/focus-ecosystem/commit/ee8bb64fd71c408e7e6d22c47d2b03776177075c))
* **extension:** block websites during focus with mindful pause ([7f687a7](https://github.com/levifrota/focus-ecosystem/commit/7f687a7d52f56b2ea2a673ab203d361378dc42f0))
* **firebase:** add firestore rules, live session sync and progress tracking ([94c4c22](https://github.com/levifrota/focus-ecosystem/commit/94c4c22398681807aa4c7a97965159f5294c8aee))
* **i18n:** add android setup and native block screen strings ([f7fee0d](https://github.com/levifrota/focus-ecosystem/commit/f7fee0d80e1f5ab66c719c64b5e4fa7cbffc90b1))
* **i18n:** add en and pt-BR messages and accessible color themes with font scales ([82474db](https://github.com/levifrota/focus-ecosystem/commit/82474dbd5d79e0cce0a1231eb9203f56ce6ee12c))
* **ui:** add shared accessible components, preferences and timer announcements ([09f974f](https://github.com/levifrota/focus-ecosystem/commit/09f974f044943df3671267474b8e5f8c29210d18))
* **web:** add capacitor android shell with permission setup and native auth ([7207541](https://github.com/levifrota/focus-ecosystem/commit/7207541743314f8a0dda091882b552f819f92c10))
* **web:** add sign-up and password reset screens and clearer Google sign-in errors ([9f1b28d](https://github.com/levifrota/focus-ecosystem/commit/9f1b28d63af9067181a1396f00cc083ddd6d1534))
* **web:** add timer, tasks, habits, blocklists and settings app ([92498c8](https://github.com/levifrota/focus-ecosystem/commit/92498c81bb5ea699f95ce3d95e45cf68240a38f1))
* **web:** add weekly insights with focus totals, best day and streak ([d122bd4](https://github.com/levifrota/focus-ecosystem/commit/d122bd4d66c644390cd11b7e91fb20fa5503cbe1))
* **web:** redesign the interface around a tide-style focus dial ([b368370](https://github.com/levifrota/focus-ecosystem/commit/b368370e911935b3c6e6e1f047787f504e522588))
* **web:** return to sign-in on sign-out and add Vercel deployment config ([f723af6](https://github.com/levifrota/focus-ecosystem/commit/f723af6359bd8a534dce9cc9cc579550d3eb2b8f))


### Performance Improvements

* **web:** split firebase into its own chunk ([9657175](https://github.com/levifrota/focus-ecosystem/commit/965717552ad8ba4f6ada3e708ad49b189384ce0a))
