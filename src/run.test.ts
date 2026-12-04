import { beforeEach, describe, expect, test, vi } from 'vitest'
import * as core from '@actions/core'
import { exec, ExecOptions } from '@actions/exec'
import createTmpFile from './tmpfile'
import { open } from 'node:fs/promises'
import { EOL } from 'node:os'
import path from 'node:path'

describe('runCommand', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.resetModules() // reset `./common` so module-level `input` is re-read per test case.
  })

  interface TestCase {
    name: string
    input: {
      post: string
      "working-directory"?: string
      shell?: string
      postShell?: string
    }
    expectedArgs?: string[]
    expectedContent?: string
    expectedError?: string
    expectedShell?: string // optional; falls back to `input.shell` in assertions when omitted
    expectedFileExtension: string
  }

  test.each<TestCase>([
    {
      name: 'simple command',
      input: {
        post: 'echo "Hello, World!"',
        shell: 'bash',
      },
      expectedArgs: ['--noprofile', '--norc', '-e', '-o', 'pipefail', '{0}'],
      expectedContent: 'echo "Hello, World!"',
      expectedFileExtension: '.sh',
    },
    {
      name: 'multiline command',
      input: {
        post: 'echo "This is"\necho "a multiline command"',
        shell: 'bash',
      },
      expectedArgs: ['--noprofile', '--norc', '-e', '-o', 'pipefail', '{0}'],
      expectedContent: `echo "This is"${EOL}echo "a multiline command"`,
      expectedFileExtension: '.sh',
    },
    {
      name: 'sh command',
      input: {
        post: 'echo "Hello from sh!"',
        shell: 'sh',
      },
      expectedArgs: ['-c', '{0}'],
      expectedContent: 'echo "Hello from sh!"',
      expectedFileExtension: '.sh',
    },
    {
      name: 'python command',
      input: {
        post: 'print("Hello from Python!")',
        shell: 'python',
      },
      expectedArgs: ['{0}'],
      expectedContent: 'print("Hello from Python!")',
      expectedFileExtension: '.py',
    },
    {
      name: 'cmd command',
      input: {
        post: 'echo Hello from CMD!',
        shell: 'cmd',
      },
      expectedArgs: ['/D', '/E:ON', '/V:OFF', '/S', '/C', 'CALL', '{0}'],
      expectedContent: `@echo off${EOL}echo Hello from CMD!`,
      expectedFileExtension: '.cmd',
    },
    {
      name: 'powershell command',
      input: {
        post: 'Write-Output "Hello from PowerShell!"',
        shell: 'powershell',
      },
      expectedArgs: ['-command', ". '{0}'"],
      expectedContent:
        "$ErrorActionPreference = 'stop'" +
        EOL +
        'Write-Output "Hello from PowerShell!"' +
        EOL +
        'if ((Test-Path -LiteralPath variable:\\LASTEXITCODE)) { exit $LASTEXITCODE }',
      expectedFileExtension: '.ps1',
    },
    {
      name: 'custom command with working directory',
      input: {
        post: 'echo "Hello from custom command!"',
        shell: '"custom shell" -x {0}',
        "working-directory": '/path/to/working/directory',
      },
      expectedArgs: ['-x', '{0}'],
      expectedContent: 'echo "Hello from custom command!"',
      expectedFileExtension: '',
      expectedShell: 'custom shell',
    },
  ])('$name', async (tc) => {
    vi.mocked(core.getInput).mockImplementation((name: string): string => {
      const val = tc.input[name as keyof typeof tc.input]

      return val !== undefined ? String(val) : ''
    })

    let commandLine = ''
    let args: string[] = []
    let options: ExecOptions | undefined
    let fileExtension = ''
    let content = ''

    // Capture the generated script file inside `exec` before `runCommand`'s `finally` block deletes it.
    vi.mocked(exec).mockImplementation(async (cl: string, ar?: string[], opts?: ExecOptions): Promise<number> => {
      const tmpFile = await vi.mocked(createTmpFile).mock.results[0].value
      fileExtension = path.extname(tmpFile.name)

      args =
        ar?.map((arg) => {
          return arg.replace(tmpFile.name, '{0}')
        }) || []

      const handle = await open(tmpFile.name, 'r')

      const { bytesRead, buffer } = await handle.read({ offset: 0, position: 0 })

      content = buffer.subarray(0, bytesRead).toString('utf8')

      commandLine = cl
      options = opts
      return Promise.resolve(0)
    })

    const act = await import('./common')
    await act.post()

    expect(commandLine).toBe(tc.expectedShell || tc.input.shell)
    expect(args).toEqual(tc.expectedArgs)
    expect(content).toBe(tc.expectedContent)
    expect(options?.cwd).toBe(tc.input["working-directory"] || process.env.GITHUB_WORKSPACE || process.cwd())
    expect(fileExtension).toBe(tc.expectedFileExtension)
  })
})

vi.mock('@actions/exec', () => ({
  exec: vi.fn(),
}))

vi.mock('@actions/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@actions/core')>()
  return {
    ...actual,
    getInput: vi.fn(),
    getBooleanInput: () => false,
  }
})

vi.mock('./tmpfile', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./tmpfile')>()
  return {
    ...actual,
    default: vi.fn(actual.default),
  }
})
