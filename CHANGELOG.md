# Changelog

All notable changes to this project will be documented in this file.

## [1.1.0](https://github.com/Pawel2923/projectcollab-app/compare/v1.0.0...v1.1.0) (2026-12-31)


### Features

* **api:** preserve attachment names, allow all types, and scan with ClamAV ([6af402d](https://github.com/Pawel2923/projectcollab-app/commit/6af402d0642b2cde0d952718f53e82972397eba8))
* **caddy:** serve Microsoft identity association file in production ([909d716](https://github.com/Pawel2923/projectcollab-app/commit/909d716b6bf232ea797576f256e7787f886192d5))
* **docker:** add ClamAV service and raise upload limits to 20 MB ([844f43a](https://github.com/Pawel2923/projectcollab-app/commit/844f43ae902a4d2c3bd7cce0f3c8cfbaebc0bde4))
* issue attachments hardening ([083b5f0](https://github.com/Pawel2923/projectcollab-app/commit/083b5f0ca431f2438d917531ed19f23529170cf3))
* **spa:** display preserved attachment names, scan status, and 20 MB limit ([cab56a6](https://github.com/Pawel2923/projectcollab-app/commit/cab56a679c5a885463af330169c2c412f94955c5))
* **spa:** move attachments section below issue description ([22608f7](https://github.com/Pawel2923/projectcollab-app/commit/22608f7d605a889a4ad368684aef3af86554163a))
* **spa:** show file-type icons for issue attachments ([c81850e](https://github.com/Pawel2923/projectcollab-app/commit/c81850e22d9fcc5a509714f6b238fbfa43e5807a))


### Bug Fixes

* **api:** block unverified users from app resources and expose verification status ([bd5128c](https://github.com/Pawel2923/projectcollab-app/commit/bd5128c9f6c2a72fde41e84e7bb9ab8e24c73f05))
* **caddy:** pin Mercure resource_identifier and trust proxy headers ([965e6c3](https://github.com/Pawel2923/projectcollab-app/commit/965e6c3cf9c0302c3a2ccae980a40b96b7ba3508))
* **docker:** apply Debian security updates to patch linux-libc-dev CVE-2026-146371 ([33c5dac](https://github.com/Pawel2923/projectcollab-app/commit/33c5dac3659d9aebb13d12892f08e93ee79b4685))
* fix auth configuration ([d41a9e5](https://github.com/Pawel2923/projectcollab-app/commit/d41a9e5fab1736d8efc5becb92f87295b6723670))
* fix input autocomplete ([7b05823](https://github.com/Pawel2923/projectcollab-app/commit/7b05823251405c3803356a3e75f94dc255c3ca62))
* **spa:** add extension autofill opt-out attributes when Input autoComplete is off ([ddfcd5b](https://github.com/Pawel2923/projectcollab-app/commit/ddfcd5b323babc7f000d582a5d143712013da490))
* **spa:** add semantic autocomplete attributes to account profile inputs ([191f6fb](https://github.com/Pawel2923/projectcollab-app/commit/191f6fb2bb41c3847b13625209dc2ff262da5ca6))
* **spa:** align attachment size limit hint to the left ([2937a96](https://github.com/Pawel2923/projectcollab-app/commit/2937a96322b49a0e4b1b1d52895d960e6e67b34b))
* **spa:** disable autocomplete on search, filter, and picker inputs ([a77e745](https://github.com/Pawel2923/projectcollab-app/commit/a77e745be6f61c76990cc3cc7c3efba43cbbb4dd))
* **spa:** redirect unverified users to email verification and block app access ([839ab8e](https://github.com/Pawel2923/projectcollab-app/commit/839ab8e2ccfb19073f0eb57dfa21968a27d3132a))
* **spa:** refresh tokens at most once per Mercure disconnect cycle ([d525ace](https://github.com/Pawel2923/projectcollab-app/commit/d525aced12c0c53955222e5555b7e07f93b642b6))
* **spa:** use domain-specific input names and disable autofill on entity forms ([30bd950](https://github.com/Pawel2923/projectcollab-app/commit/30bd950a23a7a2b07e9319790477a9c84263e6c7))

## [1.0.0]

Initial production release of ProjectCollab.
