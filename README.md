<p align="center">
  <img src="https://avatars.githubusercontent.com/u/44036562?s=200&v=4" alt="Logo" width="90" />
</p>

# Run and post run Action

![Release version][badge_release_version]
[![Build Status][badge_build]][link_build]
[![License][badge_license]][link_license]

A simple GitHub Action that allows you to execute commands on place and in post-run, once a workflow job has ended.

[Linked GitHub issue][community_issue].

## Usage

```yaml
jobs:
  run-some-action:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7

      - name: Run this action
        uses: gacts/run-and-post-run@v2
        with:
          run: echo "First"
              "(can be multiline)"
          post: |
            echo "First post"
            echo "(can run multiply commands)"
            ls -la /tmp \
              /bin /opt

      - name: Post command only
        uses: gacts/run-and-post-run@v2
        with:
          post: echo "Second post"
```

This above configuration will produce the following:

![CI output example](https://github.com/gacts/run-and-post-run/assets/7326800/a73d2138-c773-494a-9922-2ae182ba87d5)

More examples can be found in the [tests](./.github/workflows/tests.yml).

## Customizing

### Inputs

The following inputs can be used as `step.with` keys:

| Name                |   Type    | Default | Required | Description                                                                                                                                  |
|---------------------|:---------:|:-------:|:--------:|----------------------------------------------------------------------------------------------------------------------------------------------|
| `run`               | `string`  |         |    no    | Command(s) or script that needs to be run in place                                                                                           |
| `post`              | `string`  |         |   yes    | Command(s) or script that needs to be run once a workflow job has ended                                                                      |
| `working-directory` | `string`  |         |    no    | Working directory from which the command needs to be run                                                                                     |
| `shell`             | `string`  | `bash`  |    no    | Shell to use for executing `run` commands (and `post` commands unless `post-shell` is set). Set to `''` for platform default (`pwsh` / `sh`) |
| `post-shell`        | `string`  |         |    no    | Shell to use for executing `post` commands. Defaults to value of `shell`                                                                     |
| `verbose`           | `boolean` | `false` |    no    | Enable verbose output (prints the executed shell command line in logs; also enabled automatically in Actions debug mode)                     |

> [!NOTE]
> `shell` and `post-shell` support GitHub Actions built-in shells (`bash`, `sh`, `cmd`, `powershell`, `pwsh`, `python`) as well as custom format strings containing `{0}` as the temporary script file placeholder (for example, `python3 {0}`).

## Upgrading from v1 to v2

Update your workflow references from `@v1` to `@v2`:

```yaml
- uses: gacts/run-and-post-run@v2
```

Most existing `v1` configurations will continue to work without changes. However, `v2` rewrites command execution to write a temporary script file and run it the same way GitHub Actions' native `run:` step does (instead of executing each line separately via `<shell> -c <line>`).

Before upgrading, double-check the following in your workflows:

1. **Multi-line scripts run in a single shell session**
   - In `v1`, each line ran in a separate `<shell> -c` invocation.
   - In `v2`, the entire `run` or `post` block runs as one script file. Local variables, functions, multi-line blocks (`if`/`for`), and `cd` directory changes now persist across lines within the same step. If an earlier line changes directories with `cd`, subsequent lines will run in that new directory.

2. **Built-in `bash` uses `-e -o pipefail` (and `--noprofile --norc`)**
   - In `v1`, `bash` ran as `bash -c <line>` without `pipefail` or `-e` across lines.
   - In `v2`, `bash` runs with `--noprofile --norc -e -o pipefail`, matching GitHub Actions' default `bash` behavior. Any non-zero exit code—including inside a pipeline such as `cmd1 | cmd2`—will immediately fail the step unless explicitly handled (e.g., `|| true`).

3. **Empty `shell: ''` uses the platform default shell**
   - In `v1`, `shell: ''` executed each line directly without a shell.
   - In `v2`, `shell: ''` falls back to `pwsh` on Windows and `sh` on Linux/macOS. Verify commands using `shell: ''` are valid in `pwsh`/`sh`.

4. **Custom `shell` / `post-shell` values require `{0}`**
   - Built-in shells (`bash`, `sh`, `cmd`, `powershell`, `pwsh`, `python`) work by name. Note that `python` is now supported natively without needing custom flags.
   - Any other custom `shell` or `post-shell` value must include the `{0}` placeholder for the generated script path (for example, `python3 {0}` or `zsh -e {0}`).

5. **Built-in `cmd`, `powershell`, and `pwsh` runner conventions**
   - `cmd` prepends `@echo off`.
   - `powershell` and `pwsh` prepend `$ErrorActionPreference = 'stop'` and propagate `$LASTEXITCODE`, which may surface errors that previously succeeded silently.

6. **Command echoing in logs (`verbose`)**
   - `v1` echoed every line as `$ <command>`. `v2` still streams all stdout/stderr output, but suppresses echoing the shell invocation by default. Set `verbose: true` (or enable Actions debug logging) if you want the executed command line logged.

## Releasing

To release a new version:

- Build the action distribution (`npm run build`).
- Commit and push changes (including `dist` directory changes - this is important) to the `master|main` branch.
- Publish the new release using the repo releases page (the git tag should follow the `vX.Y.Z` format).

Major and minor git tags (`v2` and `v2.1` if you publish a `v2.1.Z` release) will be updated automatically.

> [!TIP]
> Use [Dependabot][dep_upd] to keep this action updated in your repository.

[dep_upd]:https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/auto-update-actions

## Support

[![Issues][badge_issues]][link_issues]
[![Pull Requests][badge_pulls]][link_pulls]

If you find any errors in the action, please [create an issue][link_create_issue] in this repository.

## License

This is open-source software licensed under the [MIT License][link_license].

[badge_build]:https://img.shields.io/github/actions/workflow/status/gacts/run-and-post-run/tests.yml?branch=main&maxAge=30
[badge_release_version]:https://img.shields.io/github/release/gacts/run-and-post-run.svg?maxAge=30
[badge_license]:https://img.shields.io/github/license/gacts/run-and-post-run.svg?longCache=true
[badge_issues]:https://img.shields.io/github/issues/gacts/run-and-post-run.svg?maxAge=45
[badge_pulls]:https://img.shields.io/github/issues-pr/gacts/run-and-post-run.svg?maxAge=45
[link_build]:https://github.com/gacts/run-and-post-run/actions
[link_license]:https://github.com/gacts/run-and-post-run/blob/main/LICENSE
[link_issues]:https://github.com/gacts/run-and-post-run/issues
[link_create_issue]:https://github.com/gacts/run-and-post-run/issues/new
[link_pulls]:https://github.com/gacts/run-and-post-run/pulls
[community_issue]:https://github.com/orgs/community/discussions/26743
