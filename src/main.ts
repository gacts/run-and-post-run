import { collectOptions, runCommand } from './common.ts'
import { getInput, setFailed } from '@actions/core'

runCommand(getInput('run'), getInput('shell'), collectOptions()).catch(setFailed)
