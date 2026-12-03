# Typecheck: complete output and scope

Command: `pnpm typecheck`
Exit code: 0

Complete command output:

```text
$ node scripts/typecheck.mjs
Typecheck leve concluido.
```

`package.json` maps this command to `node scripts/typecheck.mjs`. The script
checks required files and selected code patterns. It does not invoke TypeScript,
does not check all JavaScript types, and does not compile Swift or the iOS target.
The word "typecheck" is the existing script name, not evidence of full type safety.

The local pnpm runtime attempted an automatic dependency installation after
package.json changed. To avoid replacing the existing dependency directory,
the successful repeat used `pnpm_config_verify_deps_before_run=false` in the
command process only. This did not change the project or the check script.
The initial unmodified pnpm command also produced the same successful output.

The production bundles and automated subscription/browser tests are separate
checks. No local browser simulation establishes that camera or real StoreKit
payments work on a physical iPhone/iPad. Those remain pre-submission requirements.
