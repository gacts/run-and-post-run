import { collectOptions, runCommand } from './common.ts'
import * as core from '@actions/core'
import { setFailed } from '@actions/core'

const postShell = core.getInput('post-shell')

// Post entrypoint: execute the `post` commands after the workflow job ends.
runCommand(core.getInput('post', { required: true }), postShell || core.getInput('shell'), collectOptions()).catch(
  setFailed
)
