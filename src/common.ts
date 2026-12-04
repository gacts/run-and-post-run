import { EOL } from 'node:os'
import { env as processEnv } from 'node:process'

import parseStringArgs from './string-argv'
import createTmpFile from './tmpfile'

import * as core from '@actions/core' // https://github.com/actions/toolkit/tree/main/packages/core
import { exec, ExecOptions } from '@actions/exec' // https://github.com/actions/toolkit/tree/main/packages/exec

// Read action inputs once at module load.
const input = {
  run: core.getInput('run'),
  post: core.getInput('post', { required: true }),
  workingDirectory: core.getInput('working-directory'),
  shell: core.getInput('shell'),
  postShell: core.getInput('post-shell'),
  verbose: core.getBooleanInput('verbose'),
}

export async function run() {
  return runCommand(input.run, input.shell)
}

export async function post() {
  return runCommand(input.post, input.postShell ? input.postShell : input.shell)
}

/**
 * Write commands to a temporary script file and execute them with the resolved shell,
 * mirroring the official GitHub Actions `run` step behavior.
 */
async function runCommand(commands: string, shell: string): Promise<void> {
  const options = {
    cwd: input.workingDirectory || process.env.GITHUB_WORKSPACE || process.cwd(),
    env: processEnv,
    // suppress @actions/exec's command echo unless verbose or Actions debug mode is active;
    // stdout/stderr lines are always streamed via listeners below.
    silent: !(input.verbose || core.isDebug()),
    listeners: {
      stdline: (data: any) => core.info(data),
      errline: (data: any) => core.info(data),
    },
  } as ExecOptions

  core.debug('debug mode enabled')

  let shellCommand, argFormat

  if (shell === '') {
    // empty shell falls back to the platform default ('pwsh' on Windows, 'sh' on Unix-like systems).
    if (core.platform.isWindows) {
      shellCommand = 'pwsh'
    } else {
      shellCommand = 'sh'
    }
    argFormat = getArgFormat(shellCommand)
  } else {
    // parse shell string into executable + optional custom arguments (e.g. `"custom shell" -x {0}`).
    argFormat = parseStringArgs(shell)
    shellCommand = argFormat[0]

    argFormat = argFormat.slice(1)

    if (argFormat.length === 0) {
      argFormat = getArgFormat(shellCommand)
    }
  }

  if (argFormat.length === 0 || !isArgsContainsPlaceholder(argFormat)) {
    throw new Error(
      "Invalid shell option. Shell must be a valid built-in (bash, sh, cmd, powershell, pwsh) or a format string containing '{0}'"
    )
  }

  // apply shell-specific script wrappers/directives and normalize line endings on Windows.
  let content = fixupScript(shellCommand, commands)

  if (core.platform.isWindows) {
    content = content.replace('\r\n', '\n').replace('\n', '\r\n')
  }

  const scriptFile = await createTmpFile(getFileExt(shellCommand))

  // Write the script to disk, substitute `{0}` with its path, execute, and always clean up.
  return scriptFile.handl
    .write(Buffer.from(content, 'utf8'))
    .then(() => scriptFile.handl.close())
    .catch((err: any) => {
      throw new Error('Failed to write to temporary file', { cause: err })
    })
    .then(() => argFormat.map((arg) => arg.replace('{0}', core.toPlatformPath(scriptFile.name))))
    .then((args: string[]) => exec(shellCommand, args, options))
    .then((exitCode: number) => {
      if (exitCode !== 0) throw new Error(`Command failed with exit code ${exitCode}`)
    })
    .catch((err: any) => {
      throw new Error('Command execution failed', { cause: err })
    })
    .finally(() => scriptFile.delete())
}

/**
 * Get the shell argument format for the given script type.
 *
 * The implementation is based on the official actions runner:
 * {@link https://github.com/actions/runner/blob/v2.322.0/src/Runner.Worker/Handlers/ScriptHandlerHelpers.cs#L13}
 */
function getArgFormat(scriptType: string): string[] {
  switch (scriptType) {
    case 'cmd':
      return ['/D', '/E:ON', '/V:OFF', '/S', '/C', 'CALL', '{0}']
    case 'powershell':
    case 'pwsh':
      return ['-command', ". '{0}'"]
    case 'bash':
      return ['--noprofile', '--norc', '-e', '-o', 'pipefail', '{0}']
    case 'sh':
      return ['-c', '{0}']
    case 'python':
      return ['{0}']
  }

  return []
}

/**
 * Get the file extension for the given script type.
 *
 * The implementation is based on the official actions runner:
 * {@link https://github.com/actions/runner/blob/v2.322.0/src/Runner.Worker/Handlers/ScriptHandlerHelpers.cs#L23}
 */
function getFileExt(scriptType: string) {
  switch (scriptType) {
    case 'cmd':
      return '.cmd'
    case 'powershell':
    case 'pwsh':
      return '.ps1'
    case 'bash':
    case 'sh':
      return '.sh'
    case 'python':
      return '.py'
  }
  return ''
}

/**
 * Fixup the script contents for the given script type.
 *
 * The implementation is based on the official actions runner:
 * {@link https://github.com/actions/runner/blob/v2.322.0/src/Runner.Worker/Handlers/ScriptHandlerHelpers.cs#L51}
 */
function fixupScript(scriptType: string, contents: string) {
  switch (scriptType) {
    case 'cmd':
      contents = `@echo off${EOL}${contents}`
      break
    case 'powershell':
    case 'pwsh':
      const prepend = "$ErrorActionPreference = 'stop'"
      const append = 'if ((Test-Path -LiteralPath variable:\\LASTEXITCODE)) { exit $LASTEXITCODE }'
      contents = `${prepend}${EOL}${contents}${EOL}${append}`
      break
  }

  return contents
}

/**
 * Check if the shell argument format contains the `{0}` script path placeholder.
 */
function isArgsContainsPlaceholder(args: string[]) {
  for (const arg of args) {
    if (arg.includes('{0}')) {
      return true
    }
  }
  return false
}
