import { expect, it } from 'vitest'
import { currentSprint, issueStatus, needsRollover, pullRequestStatus, run } from './project-sync.mjs'

const sprints = [
  { id: 's1', startDate: '2026-12-21', duration: 14 },
  { id: 's2', startDate: '2027-01-04', duration: 14 },
]

it('moves issues to Backlog when opened and Done when completed', () => {
  expect(issueStatus('opened', null)).toBe('Backlog')
  expect(issueStatus('reopened', 'reopened')).toBe('Backlog')
  expect(issueStatus('closed', 'completed')).toBe('Done')
  expect(issueStatus('closed', 'not_planned')).toBeNull()
})

it('works out the status of an open pull request', () => {
  expect(pullRequestStatus({ isDraft: true })).toBe('In Progress')
  expect(pullRequestStatus({ isDraft: false })).toBe('In Review')
  expect(pullRequestStatus({ isDraft: false, reviewDecision: 'CHANGES_REQUESTED' })).toBe('In Progress')
  expect(pullRequestStatus({ isDraft: false, ci: 'FAILURE' })).toBe('Blocked')
  expect(pullRequestStatus({ isDraft: false, ci: 'SUCCESS' })).toBe('In Review')
  expect(pullRequestStatus({ isDraft: false, ci: 'CANCELLED' })).toBe('In Review')
})

it('finds the sprint of a day, switching on its first day', () => {
  expect(currentSprint(sprints, '2027-01-03').id).toBe('s1')
  expect(currentSprint(sprints, '2027-01-04').id).toBe('s2')
  expect(currentSprint(sprints, '2027-01-18')).toBeNull()
})

it('rolls over only unfinished cards whose sprint has ended', () => {
  const card = { open: true, status: 'Todo', sprint: sprints[0] }
  expect(needsRollover(card, sprints[1], '2027-01-04')).toBe(true)
  expect(needsRollover(card, sprints[0], '2027-01-03')).toBe(false)
  expect(needsRollover({ ...card, status: 'Done' }, sprints[1], '2027-01-04')).toBe(false)
  expect(needsRollover({ ...card, open: false }, sprints[1], '2027-01-04')).toBe(false)
  expect(needsRollover({ ...card, sprint: null }, sprints[1], '2027-01-04')).toBe(false)
  expect(needsRollover(card, null, '2027-01-18')).toBe(false)
})

/** Runs the sync over one pull request and returns the statuses it set. */
async function syncOne({ pr = {}, cardStatus = 'Todo', workflowRun }) {
  const set = []
  const options = ['Backlog', 'In Progress', 'In Review', 'Blocked', 'Done'].map((name) => ({ id: name, name }))
  const suites = (pr.ci ?? []).map(([name, conclusion]) => ({ conclusion, workflowRun: { workflow: { name } } }))
  const github = {
    async graphql(query, variables) {
      if (query.includes('updateProjectV2ItemFieldValue')) {
        if (variables.value.singleSelectOptionId) set.push(variables.value.singleSelectOptionId)
        return {}
      }
      if (query.includes('addProjectV2ItemById')) {
        return { addProjectV2ItemById: { item: { id: 'card', status: { name: cardStatus }, sprint: null } } }
      }
      if (query.includes('pullRequests(')) {
        const node = {
          number: 7,
          updatedAt: new Date().toISOString(),
          isDraft: false,
          headRefName: 'fix/x',
          closingIssuesReferences: { nodes: [{ id: 'issue', number: 1, closed: false }] },
          ...pr,
          commits: { nodes: [{ commit: { checkSuites: { nodes: suites } } }] },
        }
        return { repository: { pullRequests: { nodes: [node] } } }
      }
      return {
        user: { projectV2: { id: 'p', status: { id: 'status', options }, sprint: { id: 'sprint', configuration: { iterations: [] } } } },
      }
    },
  }
  const payload = workflowRun ? { workflow_run: { pull_requests: [{ number: 7 }] } } : {}
  const context = { eventName: workflowRun ? 'workflow_run' : 'schedule', repo: { owner: 'o', repo: 'r' }, payload }
  await run({ github, context, core: { info() {}, warning() {} } })
  return set
}

it('uses the latest finished CI run and ignores other checks', async () => {
  expect(await syncOne({ pr: { ci: [['CI', 'FAILURE'], ['CI', 'SUCCESS'], ['Vercel', 'FAILURE']] }, workflowRun: true })).toEqual(['In Review'])
  expect(await syncOne({ pr: { ci: [['CI', 'FAILURE'], ['CI', null]] } })).toEqual(['Blocked'])
})

it('keeps a blocked card blocked until its CI finishes', async () => {
  expect(await syncOne({ cardStatus: 'Blocked' })).toEqual([])
  expect(await syncOne({ cardStatus: 'Blocked', pr: { ci: [['CI', 'SUCCESS']] }, workflowRun: true })).toEqual(['In Review'])
})

it('leaves release and quiet pull requests alone', async () => {
  expect(await syncOne({ pr: { headRefName: 'Development' } })).toEqual([])
  expect(await syncOne({ pr: { updatedAt: '2026-01-01T00:00:00Z' } })).toEqual([])
})
