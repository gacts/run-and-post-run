import { setFailed } from '@actions/core'
import { input, joinMultilineCommands, runCommands } from './common'

/**
 * Post entrypoint - run the `post` commands after the job finished; `post-shell` falls back to `shell`.
 */
try {
  await runCommands(joinMultilineCommands(input.post), input.postShell ? input.postShell : input.shell)
} catch (err) {
  setFailed(err instanceof Error ? err.message : String(err))
}
