import { getInput, getMultilineInput, info } from '@actions/core'
import { exec, type ExecOptions } from '@actions/exec'
import process from 'process'

// read action inputs
export const input = {
  run: getMultilineInput('run'),
  post: getMultilineInput('post', { required: true }),
  workingDirectory: getInput('working-directory'),
  shell: getInput('shell'),
  postShell: getInput('post-shell'),
} as const

/**
 * Merge lines joined by a trailing backslash into single commands.
 */
export const joinMultilineCommands = (commands: Array<string>): Array<string> => {
  const result: Array<string> = []
  const buf: Array<string> = []
  const re = /\\\s*$/ // trailing backslash = line continuation

  for (const cmd of commands) {
    buf.push(cmd.replace(re, '')) // strip the continuation, accumulate

    if (!re.test(cmd)) {
      // line does not continue -> flush the buffer as one command
      result.push(buf.join(' '))
      buf.length = 0
    }
  }

  return result
}

/**
 * Run commands sequentially.
 *
 * `exec()` rejects on a non-zero exit code, so a failing command aborts the sequence and propagates as a thrown
 * error to the caller.
 */
export const runCommands = async (commands: Array<string>, shell: string): Promise<void> => {
  const options: ExecOptions = {
    cwd: input.workingDirectory || process.env.GITHUB_WORKSPACE || process.cwd(),
    // drop undefined values to satisfy exec's Record<string, string> env type
    env: Object.fromEntries(Object.entries(process.env).filter((e): e is [string, string] => e[1] !== undefined)),
    silent: true, // suppress exec's own echo; we stream output ourselves via the listeners below
    listeners: {
      stdline: (data) => info(data),
      errline: (data) => info(data),
    },
  }

  for (const command of commands) {
    if (command.trim().length === 0) {
      continue
    }

    info(`\x1b[1m$ ${command}\x1b[0m`) // echo the command in bold

    // empty shell -> call the command directly (otherwise run it through the shell)
    if (shell === '') {
      await exec(command, [], options)
    } else {
      await exec(shell, ['-c', command], options)
    }
  }
}
