# Changelog

All notable changes to this project will be documented in this file. See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.2.0](https://github.com/front-factory/brigade/compare/v2.1.0...v2.2.0) (2027-01-02)

### Features

* **hooks:** compute the stage of a feature ([c2ce9e8](https://github.com/front-factory/brigade/commit/c2ce9e861279707e7872b297cf642c4011b420e3))
* **hooks:** declare a minimal interface module ([8ffa6a2](https://github.com/front-factory/brigade/commit/8ffa6a2d0fe7197d54af29047018389e8903410a))
* **hooks:** draw the side pane of the feature ([5227aef](https://github.com/front-factory/brigade/commit/5227aeff465869f710be5d3839ff82baa6e1bf31))
* **hooks:** dress the welcome, spinner and agent rows ([f792494](https://github.com/front-factory/brigade/commit/f79249474906b792e7798fc82faa30032a883832))
* **hooks:** give the band colors and a progress bar ([1a817aa](https://github.com/front-factory/brigade/commit/1a817aabbd99f8ec82cf06c9f5ab95c63f04201e))
* **hooks:** give the side pane its own colors and keys ([5189dca](https://github.com/front-factory/brigade/commit/5189dcae64b66ddfb26232801b97fe6d2959e34f))
* **hooks:** open the side pane and add /brigade-board ([0dcb523](https://github.com/front-factory/brigade/commit/0dcb523ffbc9e3b04d0e9dbbe671be9d481ad9a0))
* **hooks:** pick the feature to show among worktrees ([0ec583f](https://github.com/front-factory/brigade/commit/0ec583f1fea18549226f88769fc5b189aaaff319))
* **hooks:** show the current feature above the prompt ([a4862cd](https://github.com/front-factory/brigade/commit/a4862cd0d272515adaae5181a174d942339a9b5b))
* **hooks:** show the running role in the band ([c293a91](https://github.com/front-factory/brigade/commit/c293a911b65b9f64468590f801c9558e3491aab5))
* **hooks:** write the text lines of the band ([69bdaca](https://github.com/front-factory/brigade/commit/69bdacab361ebe89526373da554a621e75fd65b8))

### Bug Fixes

* **hooks:** fill the side pane and soften its greys ([11f6bcd](https://github.com/front-factory/brigade/commit/11f6bcd57615832379c310770bf72fc616107317))
* **hooks:** keep the band after a failed read ([456de72](https://github.com/front-factory/brigade/commit/456de72c8eb4712c667d762c2083814d7c2874b5))

## [2.1.0](https://github.com/front-factory/brigade/compare/v2.0.2...v2.1.0) (2027-01-01)

### Features

* add a short circuit for tiny work ([88a8faf](https://github.com/front-factory/brigade/commit/88a8fafe2f340dcff56e91a02b7f249f6e946550))

## [2.0.2](https://github.com/front-factory/brigade/compare/v2.0.1...v2.0.2) (2027-01-01)

### Bug Fixes

* **agents:** quote the descriptions to keep the frontmatter valid YAML ([400b279](https://github.com/front-factory/brigade/commit/400b2790eebb130718d680af1bed1e5d323cb3d7))

## [2.0.1](https://github.com/front-factory/brigade/compare/v2.0.0...v2.0.1) (2027-01-01)

### Bug Fixes

* **plugin:** make the plugin easier to find in listings ([67c3b97](https://github.com/front-factory/brigade/commit/67c3b97b80da0770553822615978450a8744a838))

## [2.0.0](https://github.com/front-factory/brigade/compare/v1.13.0...v2.0.0) (2027-01-01)

### ⚠ BREAKING CHANGES

* **plugin:** the npm CLI, its status line and the copied kit are
  removed; run /brigade:migrate in a 1.x project.

### Features

* **agents:** add the commis, chef-de-partie and aboyeur agents ([79c6622](https://github.com/front-factory/brigade/commit/79c66224f055f3f26db2b6d9aef5b4934bf9f70a))
* **commands:** add the init, settings and migrate commands ([a19a6e1](https://github.com/front-factory/brigade/commit/a19a6e10a2fb89a3119a2c5ca27678fd104378cf))
* **hooks:** guard git and edits by role ([ea76be9](https://github.com/front-factory/brigade/commit/ea76be92a839578ec17a9bb2a0d056ca1985db36))
* **hooks:** inject the bootstrap and project options at session start ([e0513e0](https://github.com/front-factory/brigade/commit/e0513e0d6b8cb1173cbc73e88f085cd29dae1a57))
* **plugin:** replace the npm cli with a Claude Code plugin ([eed200e](https://github.com/front-factory/brigade/commit/eed200e343486ce56808f9d68d47dfd5d623c42a))
* **skills:** add the feature workflow and discipline skills ([172c038](https://github.com/front-factory/brigade/commit/172c038a1c63a9a4bb75844084d08c72514f8438))

### Bug Fixes

* **templates:** allow unknown git subcommands for the main session ([1781b64](https://github.com/front-factory/brigade/commit/1781b64081c910f2896dfe998d0a5eb611ec1445))

### Dependencies

* **deps:** remove @clack/prompts ([2aeb9eb](https://github.com/front-factory/brigade/commit/2aeb9ebf74657ea54e76584a1914b16a1e2e9876))

## [1.13.0](https://github.com/front-factory/brigade/compare/v1.12.0...v1.13.0) (2026-11-19)

### Features

* **guard:** ask on recoverable discards and add BRIGADE_GIT_GUARD=off ([942bb68](https://github.com/front-factory/brigade/commit/942bb68467d124dceb4654b79be937b2a2d9ada6))
* **templates:** discuss before any behavior change ([bb0d914](https://github.com/front-factory/brigade/commit/bb0d914b8145e299815fb385c350e4e13186bdff))
* **templates:** pass exact excerpts in briefs to cut implementer tokens ([bb3df79](https://github.com/front-factory/brigade/commit/bb3df79eec611bb8896bf9fcb8ccf721b397e4ce))
* **templates:** wait for an explicit go after a plan or approach ([2ae4ac3](https://github.com/front-factory/brigade/commit/2ae4ac3f62a2283a244212f02fd8d38ffcf2a3bc))

## [1.12.0](https://github.com/front-factory/brigade/compare/v1.11.0...v1.12.0) (2026-11-10)

### Features

* **templates:** add design and step plan to the feature workflow ([d71b60f](https://github.com/front-factory/brigade/commit/d71b60fbcd96c81923c0d976955a9ede228ab193))
* **templates:** require a failing test first for feature steps when tests exist ([3f1530f](https://github.com/front-factory/brigade/commit/3f1530f3b45e3f4230dd393844515d97698e20d1))
* **templates:** size feature steps as the smallest checked change ([8feb637](https://github.com/front-factory/brigade/commit/8feb637cfd10bb7fd2e1a133fc1c8df70e86704c))

### Bug Fixes

* **guard:** allow read-only tag and branch listing options ([72e1dd5](https://github.com/front-factory/brigade/commit/72e1dd5321ddd2f2b41ff56c025000cf4b60bdff))

## [1.11.0](https://github.com/front-factory/brigade/compare/v1.10.0...v1.11.0) (2026-11-08)

### Features

* **templates:** add debug skill for root cause first ([edd34eb](https://github.com/front-factory/brigade/commit/edd34eb35db577efa6e66db5e8e50701b05fbf23))
* **templates:** check subagent work against the brief ([55beb0d](https://github.com/front-factory/brigade/commit/55beb0db9becda82d1dee74ba117146dcbb605ab))
* **templates:** guide branch closing at feature end ([11096d6](https://github.com/front-factory/brigade/commit/11096d6850b81852235a205443103ca53f51fcbc))
* **templates:** tie implementer verification to the brief ([f840e0a](https://github.com/front-factory/brigade/commit/f840e0afbaec09507928e07fb470e57d4b80bf87))

### Bug Fixes

* **templates:** resolve architecture coherence audit ([d9db54f](https://github.com/front-factory/brigade/commit/d9db54fafed25deda6d1c9c344934f9f809d04c2))

## [1.10.0](https://github.com/front-factory/brigade/compare/v1.9.0...v1.10.0) (2026-11-05)

### Features

* **templates:** inject working context at session start ([25df31b](https://github.com/front-factory/brigade/commit/25df31b3df0a0c4f10f596f2fa38fcf798856b25))
* **templates:** tighten brief and follow-up rules ([c6e9dfa](https://github.com/front-factory/brigade/commit/c6e9dfac980e9bcfd6c6e1d71f576c73b9601072))

## [1.9.0](https://github.com/front-factory/brigade/compare/v1.8.0...v1.9.0) (2026-11-05)

### Features

* **templates:** add reply style rules ([d5033b4](https://github.com/front-factory/brigade/commit/d5033b4ab89a384d42feb3d46ab690cfb75648ec))
* **templates:** show only changed lines in replies ([986720d](https://github.com/front-factory/brigade/commit/986720dbd6e5a876afe7368979b58bf0a758289b))

## [1.8.0](https://github.com/front-factory/brigade/compare/v1.7.4...v1.8.0) (2026-11-05)

### Features

* **templates:** end skills with a stop condition ([7139160](https://github.com/front-factory/brigade/commit/71391606ac765d05ba6ad3fd45ea11695b70c30a))
* **templates:** end subagent reports with a status line ([28bf73b](https://github.com/front-factory/brigade/commit/28bf73b812fdf788117ffa972befd98b0216c3c2))
* **templates:** make git-operator report in short lines ([15ce2a5](https://github.com/front-factory/brigade/commit/15ce2a5c61b84d8070c6d900df05acf675787172))
* **templates:** require a verification line in implementer reports ([0f2ee21](https://github.com/front-factory/brigade/commit/0f2ee213f1a331bf77fcead2a1e96fbe27914f49))
* **templates:** stop implementer when the work outgrows the brief ([bf3c0a2](https://github.com/front-factory/brigade/commit/bf3c0a2d0f23aab0c2f1c078b9b8934c01f7e5e6))

## [1.7.4](https://github.com/front-factory/brigade/compare/v1.7.3...v1.7.4) (2026-10-30)

### Bug Fixes

* **templates:** unblock build output reads and allow test and install ([59c1b83](https://github.com/front-factory/brigade/commit/59c1b833b2bfca7719a0817d7db97cc3e672b080))

## [1.7.3](https://github.com/front-factory/brigade/compare/v1.7.2...v1.7.3) (2026-10-30)

### Bug Fixes

* **templates:** allow targeted reads of node_modules ([80e5a49](https://github.com/front-factory/brigade/commit/80e5a49223614f8f1b1b70196450371e130a577d))

## [1.7.2](https://github.com/front-factory/brigade/compare/v1.7.1...v1.7.2) (2026-10-29)

### Bug Fixes

* **guard:** check protected branches after a switch in the same command ([345e6a5](https://github.com/front-factory/brigade/commit/345e6a59ff19612a2bc6a91c089457dcb4156d15))
* **guard:** detect git behind timeout, & and a quoted subcommand ([f75fc29](https://github.com/front-factory/brigade/commit/f75fc294de07688b630c1f172d6a0c8354b81daa))
* **guard:** ignore heredoc bodies when looking for git commands ([0ded11d](https://github.com/front-factory/brigade/commit/0ded11d9303c7d24b8cc57e6599283c57959d1a2))
* **guard:** let read-only git commands through ([92b2fd6](https://github.com/front-factory/brigade/commit/92b2fd6cf17a126d8130d8c2d96f1992b7cdac95))
* **hooks:** pick the highest node version in run-node.sh ([5839922](https://github.com/front-factory/brigade/commit/5839922200d867f30d21a6c841720e61b8d5c581))
* **install:** merge settings only when the kit changed them ([a84efa2](https://github.com/front-factory/brigade/commit/a84efa27b11b8da7a67b53f8a75946bb1a5403bf))
* **install:** replace older kit hook entries when merging settings ([23f34fe](https://github.com/front-factory/brigade/commit/23f34fe31500906ddd66516d722ce2c92a144d55))
* **prompt:** refuse a blank answer to "Other…" ([e003e2a](https://github.com/front-factory/brigade/commit/e003e2a08f95a0b37a9a7805aeadb0dc14a32ade))
* **settings:** keep the main session on Opus outside plan mode ([c766df2](https://github.com/front-factory/brigade/commit/c766df2bf5051520cd1a33724e2a342955bfd2d2))
* **uninstall:** stop with a clear error on a manifest without answers ([189715f](https://github.com/front-factory/brigade/commit/189715fbcbc149f6cc31c52829c48a19bafc6852))

## [1.7.1](https://github.com/front-factory/brigade/compare/v1.7.0...v1.7.1) (2026-10-27)

### Bug Fixes

* **settings:** migrate defaultMode acceptEdits to plan on merge ([4c0bfa7](https://github.com/front-factory/brigade/commit/4c0bfa7ffdc05febc242547529ccdcddeee48bac))

## [1.7.0](https://github.com/front-factory/brigade/compare/v1.6.3...v1.7.0) (2026-10-27)

### Features

* **cli:** add the uninstall command ([1e703db](https://github.com/front-factory/brigade/commit/1e703db2ebdadd4f0774d456c025a85098584126))

### Bug Fixes

* **brigade:** refresh the manifest hashes after the lint style ([a37008c](https://github.com/front-factory/brigade/commit/a37008c39cb289f85883dd0c7377317f19bf05dd))
* **cli:** prompt only when stdin and stdout are terminals ([4761c26](https://github.com/front-factory/brigade/commit/4761c2643fedd942d2c8e2618137ce897aa97297))
* **hooks:** warn when node is not found ([ff9805e](https://github.com/front-factory/brigade/commit/ff9805ebc347fe290072604dee9061cf3eec1298))
* **install:** sort the manifest files without the locale ([e7f1ad5](https://github.com/front-factory/brigade/commit/e7f1ad5e1cd062cd673bcb824893790653fca67a))
* **prompt:** throw a cancel error instead of exiting ([284f486](https://github.com/front-factory/brigade/commit/284f486c27595352d9a2d98d4a878221dda8cd09))

## [1.6.3](https://github.com/front-factory/brigade/compare/v1.6.2...v1.6.3) (2026-10-26)

### Bug Fixes

* **settings:** start the main session in plan mode ([ca4b585](https://github.com/front-factory/brigade/commit/ca4b585a00e7a89ae28e4eeeb28b95dc5e907b18))

## [1.6.2](https://github.com/front-factory/brigade/compare/v1.6.1...v1.6.2) (2026-10-26)

### Bug Fixes

* **options:** compute the commit format from the kit instead of storing it ([7061e14](https://github.com/front-factory/brigade/commit/7061e142d86fab5fad9c208b49f2fa3ae264189c))
* **options:** refresh derived commit format on update ([ad05adc](https://github.com/front-factory/brigade/commit/ad05adc0a9f1903cba49384d2f0a9ea139e0f5f7))
* **test:** use forward slashes in the update-vs-fresh-install test ([95129a6](https://github.com/front-factory/brigade/commit/95129a6a2bc44b87138ae1e0e3c7955a0e494ae2))

## [1.6.1](https://github.com/front-factory/brigade/compare/v1.6.0...v1.6.1) (2026-10-26)

### Performance

* **templates:** deny more noisy paths in settings ([7cce256](https://github.com/front-factory/brigade/commit/7cce256fefcd17d515e0e2719d1df300c10b6841))
* **templates:** trim injected context to save tokens ([09f9955](https://github.com/front-factory/brigade/commit/09f99557a660d07b06e207d41fec133851984e9c))
* **templates:** turn legacy settings commands into thin aliases ([4a3b3d3](https://github.com/front-factory/brigade/commit/4a3b3d3dada68f08f027f7016333a61cc7dcd974))

## [1.6.0](https://github.com/front-factory/brigade/compare/v1.5.1...v1.6.0) (2026-10-25)

### Features

* **commands:** add /brigade-settings ([e32cbdc](https://github.com/front-factory/brigade/commit/e32cbdc7d630daef7d34a54a1ea4dd536a4c0506))
* **options:** default replies to English and offer ten languages ([b83695f](https://github.com/front-factory/brigade/commit/b83695fe4d01794e30def731a8db3ad6a9f6ef0d))

### Bug Fixes

* **git-guard:** ask on unknown git writes and allow more reads ([0a4c37f](https://github.com/front-factory/brigade/commit/0a4c37f9d2afa92096965c574c6c7986f8db8f15))
* **rules:** require the audit file when reporting review findings ([2518395](https://github.com/front-factory/brigade/commit/2518395ec1033f1cdcfa44aa5677924cfe5fe8e8))

## [1.5.1](https://github.com/front-factory/brigade/compare/v1.5.0...v1.5.1) (2026-10-23)

### Bug Fixes

* **conventions:** align angular and gitmoji formats with their specs ([9470991](https://github.com/front-factory/brigade/commit/9470991b5139120b1d3f02f5a3813af680746a7c))
* **conventions:** align the conventional format with the 1.0.0 spec ([9ff840e](https://github.com/front-factory/brigade/commit/9ff840e5ac1fa8930da095c871a9b13f2ee11dba))

## [1.5.0](https://github.com/front-factory/brigade/compare/v1.4.0...v1.5.0) (2026-10-23)

### Features

* **commands:** add /brigade-reference-branch ([09253c1](https://github.com/front-factory/brigade/commit/09253c1a7e622329b41f42e0fcff9eedb02742e4))
* **hooks:** let a developer lift the reference branch guard ([ff73a87](https://github.com/front-factory/brigade/commit/ff73a878653383f01f740504a04b600d5d5d878d))

### Bug Fixes

* **brigade:** record run-node.sh in the manifest ([0b870fc](https://github.com/front-factory/brigade/commit/0b870fc8a5293103c048f3d08909af6d3aa303d7))
* **hooks:** find node outside the interactive PATH ([72a62db](https://github.com/front-factory/brigade/commit/72a62db2d71a07f10119f7bf1d3468a465e093d2))
* **hooks:** run the launcher tests on Windows ([fc8707c](https://github.com/front-factory/brigade/commit/fc8707cd8bf3c6e89c5a28f11d4654e950745433))

## [1.4.0](https://github.com/front-factory/brigade/compare/v1.3.0...v1.4.0) (2026-10-23)

### Features

* **hooks:** show Brigade version in status line and session start ([ce8502c](https://github.com/front-factory/brigade/commit/ce8502c3b6dff0b202f1f44550ecca1cc303f460))

## [1.3.0](https://github.com/front-factory/brigade/compare/v1.2.2...v1.3.0) (2026-10-23)

### Features

* **cli:** preview the update and add --dry-run ([898d44e](https://github.com/front-factory/brigade/commit/898d44e78529ffd9e07218b7e27e7d9add3a6eab))
* **install:** merge edited kit files from a stored base copy ([fe60047](https://github.com/front-factory/brigade/commit/fe60047309d017e9dc47c4d5971bf14b59cbf5d1))
* **install:** remove obsolete kit files and merge settings.json ([9e9c19d](https://github.com/front-factory/brigade/commit/9e9c19d11b4dce42bcb58876ba25de54ebd27cd7))
* **merge:** add a line-based three-way merge ([5ed1c76](https://github.com/front-factory/brigade/commit/5ed1c76fe41589245d192fa87bf4190b06295db7))

### Bug Fixes

* **guard:** catch git behind wrappers, groups and dynamic subcommands ([032c9db](https://github.com/front-factory/brigade/commit/032c9dbdb8d70e9992747303dfc7575953b49f9c))
* **install:** reject unknown package managers and escape JSON values ([7a15406](https://github.com/front-factory/brigade/commit/7a1540699d2f819848b4d2c4e6b298d391c26ade))

## [1.2.2](https://github.com/front-factory/brigade/compare/v1.2.1...v1.2.2) (2026-10-22)

### Bug Fixes

* **cli:** refuse a blank custom commit format ([9aaf62e](https://github.com/front-factory/brigade/commit/9aaf62e54fba97f36ec47495989d3067c7659254))

## [1.2.1](https://github.com/front-factory/brigade/compare/v1.2.0...v1.2.1) (2026-10-22)

### Bug Fixes

* **cli:** append ignore lines without a heading ([ca78cb6](https://github.com/front-factory/brigade/commit/ca78cb6f9de622379b560964634fcf5b3e5d575a))
* **hooks:** analyse nested git commands in the guard ([5c7d3f0](https://github.com/front-factory/brigade/commit/5c7d3f05e08f5cc9b00a15b33e66ecd81a21354d))
* **hooks:** ask when the guard payload is unreadable ([65c6222](https://github.com/front-factory/brigade/commit/65c6222976bed0f05e2d69d96662204c0241bdf7))
* **hooks:** ask when the protected branches are unknown ([72189f7](https://github.com/front-factory/brigade/commit/72189f70b1d7c8136ed736b658669041422bfd8d))
* **hooks:** skip git global options in the guard ([5ceb1e2](https://github.com/front-factory/brigade/commit/5ceb1e21fbc53ac0c8cacfbfe193ada5e53f35d9))
* **kit:** deny reading the Bun lockfiles ([817be0d](https://github.com/front-factory/brigade/commit/817be0d4ba52872493acf3971f3dcffb56505069))
* **version:** compare pre-release tags in compareVersions ([fc498fb](https://github.com/front-factory/brigade/commit/fc498fbcc2a4ab17ea5687143f945d2abe3bbc1a))

## [1.2.0](https://github.com/front-factory/brigade/compare/v1.1.1...v1.2.0) (2026-10-21)

### Features

* **cli:** add express setup with editable recap and styled output ([b41e99c](https://github.com/front-factory/brigade/commit/b41e99ca1af5600340c192ff77bef64f21eab96c))
* **install:** move project options to a generated brigade-options.md ([06bf2e6](https://github.com/front-factory/brigade/commit/06bf2e62b0552a66613ad7610264e5a77a1f29fd))

### Bug Fixes

* **test:** drop FORCE_COLOR in ui tests ([c438957](https://github.com/front-factory/brigade/commit/c438957b332f224f0fa26fe2361164e6b9a7c6b8))
* **test:** pin the locale in the install tests ([506c72b](https://github.com/front-factory/brigade/commit/506c72b4c21931f5fb3b9e607501e59c1522ae0d))

## [1.1.1](https://github.com/front-factory/brigade/compare/v1.1.0...v1.1.1) (2026-10-21)

### Bug Fixes

* **cli:** warn when the manifest is lost and share it ([232300c](https://github.com/front-factory/brigade/commit/232300c583bfd84fe7187d3910eba197d5320470))
* **install:** write architecture.md once and never propose over it ([5171fec](https://github.com/front-factory/brigade/commit/5171fecca6ab1be3778010b12ad6d13ed3e3fd4c))

## [1.1.0](https://github.com/front-factory/brigade/compare/v1.0.0...v1.1.0) (2026-10-21)

### Features

* **cli:** make the install atomic and harden the CLI ([1eec657](https://github.com/front-factory/brigade/commit/1eec65721fe5bdf42e39315a70c2183967b6112f))
* **cli:** update without asking again, only ask new options ([7ecf490](https://github.com/front-factory/brigade/commit/7ecf4908a011e3bb8cfda9227a5d2d99991ec0ca))

## 1.0.0 (2026-10-21)

### Features

* add the brigade init CLI and the web kit ([23710f7](https://github.com/front-factory/brigade/commit/23710f7ae56a53cae26ac052d77f7574a3ccea1c))
* **kit:** add the skills, context folder and feature workflow ([0ae172d](https://github.com/front-factory/brigade/commit/0ae172df3784717cb795aa78d3388698457ba86d))
