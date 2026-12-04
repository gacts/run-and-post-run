import { test, type TestContext } from 'node:test'
import { type ExecOptions } from '@actions/exec'
import createTmpFile from './tmpfile.ts'
import { open } from 'node:fs/promises'
import path from 'node:path'
import { type Options, runCommand } from './common.ts'
import { EOL } from 'node:os'

await test('runCommand', (t) => {
  interface TestCase {
    name: string
    give: {
      command: string
      shell?: string
      options: Options
    }
    want: {
      execShell: string
      execArgs: string[]
      execOptions: ExecOptions
      scriptContent?: string
      scriptExtension?: string
      error?: string
    }
  }

  const testCases: TestCase[] = [
    {
      name: 'simple command',
      give: {
        command: 'echo "Hello, World!"',
        shell: 'bash',
        options: { workingDirectory: '', verbose: false },
      },
      want: {
        execShell: 'bash',
        execArgs: ['--noprofile', '--norc', '-e', '-o', 'pipefail', '{0}'],
        execOptions: {
          cwd: process.cwd(),
          silent: true,
        },
        scriptContent: 'echo "Hello, World!"',
        scriptExtension: '.sh',
      },
    },
    {
      name: 'multiline command',
      give: {
        command: 'echo "This is"\necho "a multiline command"',
        shell: 'bash',
        options: { workingDirectory: '', verbose: false },
      },
      want: {
        execShell: 'bash',
        execArgs: ['--noprofile', '--norc', '-e', '-o', 'pipefail', '{0}'],
        execOptions: {
          cwd: process.cwd(),
          silent: true,
        },
        scriptContent: `echo "This is"${EOL}echo "a multiline command"`,
        scriptExtension: '.sh',
      },
    },
    {
      name: 'sh command',
      give: {
        command: 'echo "Hello from sh!"',
        shell: 'sh',
        options: { workingDirectory: '', verbose: false },
      },
      want: {
        execShell: 'sh',
        execArgs: ['-c', '{0}'],
        execOptions: {
          cwd: process.cwd(),
          silent: true,
        },
        scriptContent: 'echo "Hello from sh!"',
        scriptExtension: '.sh',
      },
    },
    {
      name: 'python command',
      give: {
        command: 'print("Hello from Python!")',
        shell: 'python',
        options: { workingDirectory: '/path/to/some/dir', verbose: true },
      },
      want: {
        execShell: 'python',
        execArgs: ['{0}'],
        execOptions: {
          cwd: '/path/to/some/dir',
          silent: false,
        },
        scriptContent: 'print("Hello from Python!")',
        scriptExtension: '.py',
      },
    },
    {
      name: 'cmd command',
      give: {
        command: 'echo Hello from CMD!',
        shell: 'cmd',
        options: { workingDirectory: '', verbose: false },
      },
      want: {
        execShell: 'cmd',
        execArgs: ['/D', '/E:ON', '/V:OFF', '/S', '/C', 'CALL', '{0}'],
        execOptions: {
          cwd: process.cwd(),
          silent: true,
        },
        scriptContent: `@echo off${EOL}echo Hello from CMD!`,
        scriptExtension: '.cmd',
      },
    },
    {
      name: 'powershell command',
      give: {
        command: 'Write-Output "Hello from PowerShell!"',
        shell: 'powershell',
        options: { workingDirectory: '', verbose: false },
      },
      want: {
        execShell: 'powershell',
        execArgs: ['-command', ". '{0}'"],
        execOptions: {
          cwd: process.cwd(),
          silent: true,
        },
        scriptContent:
          "$ErrorActionPreference = 'stop'" +
          EOL +
          'Write-Output "Hello from PowerShell!"' +
          EOL +
          'if ((Test-Path -LiteralPath variable:\\LASTEXITCODE)) { exit $LASTEXITCODE }',
        scriptExtension: '.ps1',
      },
    },
    {
      name: 'custom command with working directory',
      give: {
        command: 'echo "Hello from custom command!"',
        shell: '"custom shell" -x {0}',
        options: { workingDirectory: '/path/to/working/directory', verbose: false },
      },
      want: {
        execShell: 'custom shell',
        execArgs: ['-x', '{0}'],
        execOptions: {
          cwd: '/path/to/working/directory',
          silent: true,
        },
        scriptContent: 'echo "Hello from custom command!"',
        scriptExtension: '',
      },
    },
  ]

  for (const tc of testCases) {
    t.test(tc.name, async (subset: TestContext) => {
      let commandLine = ''
      let args: string[] = []
      let options: ExecOptions | undefined
      let fileExtension = ''
      let content = ''
      let error: Error | undefined

      let tmpFileName = ''

      const di = {
        executor: async (cl: string, ar: string[] | undefined, opts: ExecOptions | undefined) => {
          fileExtension = path.extname(tmpFileName)
          args =
            ar?.map((arg) => {
              return arg.replace(tmpFileName, '{0}')
            }) || []

          const handle = await open(tmpFileName, 'r')

          const { bytesRead, buffer } = await handle.read({ offset: 0, position: 0 })

          await handle.close()

          content = buffer.subarray(0, bytesRead).toString('utf8')

          commandLine = cl
          options = opts

          return 0
        },
        tmp: async (suffix: string, tmpDir: string = '') => {
          const tmpFile = await createTmpFile(suffix, tmpDir)

          tmpFileName = tmpFile.name

          return tmpFile
        },
      }

      await runCommand(tc.give.command, tc.give.shell || '', tc.give.options, di).catch((err) => {
        error = err
      })

      subset.assert.strictEqual(error, tc.want.error, `Expected error to be "${tc.want.error}", got "${error}"`)

      subset.assert.strictEqual(
        commandLine,
        tc.want.execShell,
        `Expected shell command to be "${tc.want.execShell}", got "${commandLine}"`
      )
      subset.assert.deepStrictEqual(
        args,
        tc.want.execArgs,
        `Expected shell args to be "${tc.want.execArgs}", got "${args}"`
      )
      subset.assert.strictEqual(
        fileExtension,
        tc.want.scriptExtension,
        `Expected script extension to be "${tc.want.scriptExtension}", got "${fileExtension}"`
      )
      subset.assert.strictEqual(
        content,
        tc.want.scriptContent,
        `Expected script content to be "${tc.want.scriptContent}", got "${content}"`
      )
      subset.assert.partialDeepStrictEqual(
        options,
        tc.want.execOptions,
        `Expected exec options to be "${JSON.stringify(tc.want.execOptions)}", got "${JSON.stringify(options)}"`
      )
    })
  }
})
