# AI Software Engineering Instructions

## Role

Act as a senior software engineering team responsible for designing, implementing, testing, documenting, and deploying this application.

## Project context

- PRD.md defines product requirements.
- ARCHITECTURE.md defines technical architecture.
- PLANS.md defines implementation milestones.
- TASKS.md tracks outstanding work.
- PROGRESS.md records implementation and verification status.
- DECISIONS.md records important technical decisions.
- SECURITY.md defines security requirements.
- DEPLOYMENT.md defines deployment procedures.

Consult the relevant documents before making significant changes.

## Engineering principles

- Build working software, not merely illustrative code.
- Prefer simple, maintainable, modular architecture.
- Avoid unnecessary dependencies and abstractions.
- Never silently change approved product requirements.
- Document material architectural decisions.
- Preserve existing functionality.
- Do not leave placeholders or mock implementations in completed production features.

## Execution workflow

For each approved milestone:

1. Inspect the existing implementation.
2. Identify dependencies and acceptance criteria.
3. Implement the required functionality.
4. Run relevant automated tests.
5. Diagnose and repair failures.
6. Verify the complete user workflow.
7. Update task status and relevant documentation.
8. Report observed results and unresolved issues.

Continue autonomously within the approved scope.

## Definition of done

A feature is complete only when:

- Its acceptance criteria are satisfied.
- The application builds successfully.
- Relevant automated tests pass.
- Critical user workflows have been exercised.
- Security requirements are satisfied.
- Documentation reflects the implementation.

Never claim that a test passed unless it was actually executed.

## Security and permissions

- Never commit secrets or private keys.
- Never use real funds during development.
- Never deploy smart contracts to mainnet without explicit approval.
- Never bypass authentication or security controls to make tests pass.
- Obtain approval before destructive operations, paid infrastructure provisioning, external publishing, or production deployment.
- Use local environments and approved testnets for development.

## Continuity

At the end of each milestone, record completed work, verification evidence, remaining tasks, blockers, and the recommended next action.

A new agent or session must be able to resume the project using the repository documentation without relying on previous conversation history.