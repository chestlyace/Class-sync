// Moves cards on the Clasync project board. Run by .github/workflows/project-sync.yml.

const OWNER = 'chestlyace'
const PROJECT_NUMBER = 1
const RELEASE_BRANCH = 'Development'
/** Twice the schedule's interval and more: GitHub often starts scheduled runs late. */
const RECENT_MS = 45 * 60_000
const DAY_MS = 24 * 60 * 60_000
const CI_FAILED = ['FAILURE', 'TIMED_OUT', 'STARTUP_FAILURE']

export function issueStatus(action, stateReason) {
  if (action === 'opened' || action === 'reopened') return 'Backlog'
  if (action === 'closed' && stateReason === 'completed') return 'Done'
  return null
}

export function pullRequestStatus(pr) {
  if (pr.ci && CI_FAILED.includes(pr.ci)) return 'Blocked'
  if (pr.isDraft || pr.reviewDecision === 'CHANGES_REQUESTED') return 'In Progress'
  return 'In Review'
}

const endOf = (sprint) => new Date(Date.parse(sprint.startDate) + sprint.duration * DAY_MS).toISOString().slice(0, 10)

export function currentSprint(sprints, today) {
  return sprints.find((s) => s.startDate <= today && today < endOf(s)) ?? null
}

export function needsRollover(card, sprint, today) {
  return Boolean(sprint && card.open && card.status !== 'Done' && card.sprint && endOf(card.sprint) <= today)
}

async function loadBoard(github) {
  const { user } = await github.graphql(
    `query($owner: String!, $number: Int!) {
      user(login: $owner) {
        projectV2(number: $number) {
          id
          status: field(name: "Status") { ... on ProjectV2SingleSelectField { id options { id name } } }
          sprint: field(name: "Sprint") {
            ... on ProjectV2IterationField { id configuration { iterations { id startDate duration } } }
          }
        }
      }
    }`,
    { owner: OWNER, number: PROJECT_NUMBER },
  )
  return user.projectV2
}

async function setField(github, board, itemId, fieldId, value) {
  await github.graphql(
    `mutation($projectId: ID!, $itemId: ID!, $fieldId: ID!, $value: ProjectV2FieldValue!) {
      updateProjectV2ItemFieldValue(input: { projectId: $projectId, itemId: $itemId, fieldId: $fieldId, value: $value }) {
        clientMutationId
      }
    }`,
    { projectId: board.id, itemId, fieldId, value },
  )
}

/** Adding an issue that is already on the board returns its existing card. */
async function cardOf(github, board, issueId) {
  const { addProjectV2ItemById } = await github.graphql(
    `mutation($projectId: ID!, $contentId: ID!) {
      addProjectV2ItemById(input: { projectId: $projectId, contentId: $contentId }) {
        item {
          id
          status: fieldValueByName(name: "Status") { ... on ProjectV2ItemFieldSingleSelectValue { name } }
          sprint: fieldValueByName(name: "Sprint") { ... on ProjectV2ItemFieldIterationValue { iterationId } }
        }
      }
    }`,
    { projectId: board.id, contentId: issueId },
  )
  return addProjectV2ItemById.item
}

async function setStatus(github, board, card, status) {
  if (card.status?.name === status) return
  const option = board.status.options.find((o) => o.name === status)
  if (!option) throw new Error(`The board has no status "${status}"`)
  await setField(github, board, card.id, board.status.id, { singleSelectOptionId: option.id })
}

async function openPullRequests(github, repo) {
  const { repository } = await github.graphql(
    `query($owner: String!, $repo: String!) {
      repository(owner: $owner, name: $repo) {
        pullRequests(states: OPEN, first: 50, orderBy: { field: UPDATED_AT, direction: DESC }) {
          nodes {
            number updatedAt isDraft reviewDecision headRefName
            closingIssuesReferences(first: 20) { nodes { id number closed } }
            commits(last: 1) {
              nodes { commit { checkSuites(last: 50) { nodes { conclusion workflowRun { workflow { name } } } } } }
            }
          }
        }
      }
    }`,
    { owner: repo.owner, repo: repo.repo },
  )
  return repository.pullRequests.nodes.map((pr) => ({
    ...pr,
    // The latest finished CI run; other apps' checks don't count.
    ci: pr.commits.nodes[0]?.commit.checkSuites.nodes
      .filter((s) => s.workflowRun?.workflow.name === 'CI' && s.conclusion)
      .at(-1)?.conclusion,
  }))
}

async function syncPullRequests({ github, context, core, board, sprint }) {
  const finishedCi = context.payload.workflow_run?.pull_requests?.map((pr) => pr.number) ?? []
  const since = new Date(Date.now() - RECENT_MS).toISOString()
  for (const pr of await openPullRequests(github, context.repo)) {
    const ciFinished = finishedCi.includes(pr.number)
    if (pr.headRefName === RELEASE_BRANCH || (!ciFinished && pr.updatedAt < since)) continue
    const status = pullRequestStatus(pr)
    for (const issue of pr.closingIssuesReferences.nodes) {
      if (issue.closed) continue
      const card = await cardOf(github, board, issue.id)
      // A card blocked by hand stays blocked until its CI passes again.
      if (card.status?.name === 'Blocked' && !ciFinished) continue
      await setStatus(github, board, card, status)
      if (sprint && !card.sprint) await setField(github, board, card.id, board.sprint.id, { iterationId: sprint.id })
      core.info(`#${issue.number} -> ${status} (pull request #${pr.number})`)
    }
  }
}

async function loadCards(github, board) {
  const cards = []
  let after = null
  do {
    const { node } = await github.graphql(
      `query($id: ID!, $after: String) {
        node(id: $id) {
          ... on ProjectV2 {
            items(first: 100, after: $after) {
              pageInfo { hasNextPage endCursor }
              nodes {
                id
                content { ... on Issue { number state } ... on PullRequest { number state } }
                status: fieldValueByName(name: "Status") { ... on ProjectV2ItemFieldSingleSelectValue { name } }
                sprint: fieldValueByName(name: "Sprint") { ... on ProjectV2ItemFieldIterationValue { startDate duration } }
              }
            }
          }
        }
      }`,
      { id: board.id, after },
    )
    for (const n of node.items.nodes) {
      cards.push({ id: n.id, number: n.content?.number, open: n.content?.state === 'OPEN', status: n.status?.name, sprint: n.sprint })
    }
    after = node.items.pageInfo.hasNextPage ? node.items.pageInfo.endCursor : null
  } while (after)
  return cards
}

async function rollOver({ github, core, board, sprint, today }) {
  if (!sprint) {
    core.warning('No sprint covers today: add the next ones to the Sprint field on the board')
    return
  }
  for (const card of await loadCards(github, board)) {
    if (!needsRollover(card, sprint, today)) continue
    await setField(github, board, card.id, board.sprint.id, { iterationId: sprint.id })
    core.info(`#${card.number} moved to the current sprint`)
  }
}

export async function run({ github, context, core, rollover = false }) {
  const board = await loadBoard(github)
  const today = new Date().toISOString().slice(0, 10)
  const sprint = currentSprint(board.sprint.configuration.iterations, today)

  if (context.eventName === 'issues') {
    const { action, issue } = context.payload
    const status = issueStatus(action, issue.state_reason)
    if (!status) return
    await setStatus(github, board, await cardOf(github, board, issue.node_id), status)
    core.info(`#${issue.number} -> ${status}`)
    return
  }
  if (rollover) await rollOver({ github, core, board, sprint, today })
  await syncPullRequests({ github, context, core, board, sprint })
}
