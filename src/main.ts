import { setFailed } from '@actions/core'
import { input, joinMultilineCommands, runCommands } from './common'

/**
 * Main entrypoint - run the `run` commands in place.
 */
try {
  await runCommands(joinMultilineCommands(input.run), input.shell)
} catch (err) {
  setFailed(err instanceof Error ? err.message : String(err))
}
