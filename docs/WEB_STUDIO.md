# NEXORA Web Studio — Architecture and Delivery Standard

Status: foundation proposal for implementation
Scope: websites, web applications, progressive web apps (PWA), and web modules embedded in NEXORA.
Principle: a generated page is a draft until it passes review, tests, accessibility, security, and deployment checks.

## 1. Product capability

Web Studio turns a user goal into a governed engineering workflow:

1. Discover requirements, audience, content, devices, integrations, privacy needs, and acceptance criteria.
2. Inspect an existing repository or create a project from an approved template.
3. Propose information architecture, navigation, user journeys, wireframes, design tokens, and responsive components.
4. Generate semantic HTML, CSS, JavaScript/TypeScript, application logic, APIs, and tests as separate reviewable changes.
5. Run static checks, unit/integration tests, accessibility checks, dependency and security scans, and browser/device validation in an isolated worker.
6. Present a diff, evidence, limitations, and deployment plan for user review.
7. Deploy only after explicit approval; verify the deployed URL and retain a rollback path.

AI agents can research and propose. They cannot silently publish, access unrelated personal data, expose secrets, or bypass the Permission Manager and Operation Gateway.

## 2. Engineering standards

### Structure and compatibility
- Prefer semantic HTML and progressive enhancement.
- Separate content/structure, presentation, and behavior where practical.
- Use responsive layouts from small screens upward; test touch, keyboard, screen readers, zoom, and narrow viewports.
- Support current major browsers and document the actual compatibility matrix.
- Keep dependencies purposeful, pinned, reviewed, and replaceable.

### Accessibility
- Target WCAG 2.2 AA as the default acceptance target.
- Provide keyboard operation, visible focus, logical headings, labels, text alternatives, sufficient contrast, reduced-motion support, and understandable validation/error messages.
- Automated checks are necessary but not sufficient; perform manual keyboard and screen-reader review for important flows.

### Performance
- Set performance budgets per project and measure real pages.
- Minimize JavaScript and third-party scripts; split code when useful.
- Optimize images, fonts, caching, compression, and loading behavior.
- Track Core Web Vitals (LCP, INP, CLS) and test on constrained mobile hardware and networks.
- Avoid loading heavy frameworks or assets without a demonstrated need.

### Security and privacy
- Never put API keys, private tokens, passwords, or signing secrets in client-side code or public repositories.
- Keep privileged integrations behind a server-side backend and scoped credentials.
- Validate input on the server, encode output, use secure session handling, apply least privilege, and review dependencies.
- Define data collection, consent, retention, deletion, and logging before collecting user information.
- Use a content security policy and appropriate transport/security headers where hosting permits.
- Treat user-provided content, external websites, generated code, and tool output as untrusted input.

### Search and discoverability
- Give each page a meaningful title, description, canonical URL, language, and social-sharing metadata.
- Use crawlable links, semantic content, sitemap.xml and robots.txt where appropriate.
- Prefer server-rendered or statically generated meaningful content when search discoverability matters.
- Do not use deceptive metadata, hidden keyword stuffing, or low-value duplicate pages.

### Maintainability and sustainability
- Use a small reusable design system: tokens, typography, spacing, colors, components, and interaction patterns.
- Document setup, scripts, architecture, environment variables, deployment, and known limitations.
- Remove unused code, dependencies, tracking, and oversized media.
- Keep the architecture modular; choose frameworks based on project needs rather than fashion.

## 3. NEXORA architecture integration

Web Studio is a capability module, not a separate authority domain.

- Intelligence: requirement analysis, research, planning, framework selection, and code proposals.
- Code Intelligence: repository inventory, language/framework detection, dependency map, static analysis, and diff explanation.
- Interface Studio: information architecture, design tokens, responsive UI, and accessibility review.
- App Builder: approved scaffolding, component generation, backend/API contracts, and test generation.
- Testing Lab: lint/type checks, unit/integration/e2e tests, accessibility, performance, security, and browser matrix.
- Operation Gateway: repository reads/writes, build execution, artifact creation, and deployment adapters.
- Permission Manager: exact repository/environment/resource scopes, risk classification, expiry, quotas, and explicit approvals.
- Audit: record request, policy decision, changed files, commit, test evidence, deployment target, and outcome.

All write, execute, publish, and deployment operations must pass through the existing permission lifecycle. Start with read-only repository inspection. Run generated build/test commands only in isolated workers with time, memory, network, and filesystem limits.

## 4. Proposed project lifecycle and quality gates

| Gate | Required evidence |
| --- | --- |
| G0 — Brief | Audience, purpose, pages, content, supported devices, constraints, acceptance criteria |
| G1 — Design | Sitemap, user flows, wireframe/design tokens, accessibility plan |
| G2 — Implementation | Reviewed diff, semantic structure, responsive behavior, no embedded secrets |
| G3 — Validation | Passing tests, accessibility review, performance report, dependency/security scan |
| G4 — Release approval | User-reviewed artifact, environment, domain/URL, data/privacy disclosure, rollback plan |
| G5 — Verification | Live URL checked, smoke tests, deployment record, rollback instructions |

A failed gate blocks release. The report must distinguish verified results from assumptions and untested areas.

## 5. Initial implementation sequence

1. Add read-only web-project detection to Code Intelligence (HTML/CSS/JS/TS, common frameworks, package managers, build tools).
2. Add a web-project report: file inventory, scripts, dependencies, routes/pages, accessibility/performance/security gaps.
3. Add a small set of reviewed static-site and web-app templates; do not choose a framework until the requirements justify it.
4. Add generated patch previews and isolated build/test execution through Operation Gateway.
5. Add automated accessibility, browser smoke, performance, and dependency checks to CI.
6. Add deployment adapters for GitHub Pages first, then other providers behind the same interface.
7. Add a guided Web Studio workspace to Android and web clients after the backend contracts and permission UX exist.

## 6. LEONIDA pilot findings

The current LEONIDA Field Guide is a useful static-site pilot:
- It has semantic sections, responsive CSS, a local search index, a browser-local progress checklist, and source/provenance notes.
- The deployed page explicitly says its search is local and that generative AI requires a secure NEXORA backend.
- The current deployment workflow and core CI passed for the inspected run.

Before calling LEONIDA production-ready, add:
- Automated tests for search, filtering, progress persistence, and empty states.
- Manual keyboard/screen-reader review and automated WCAG checks.
- Metadata review plus favicon, sitemap/robots where appropriate.
- External-link checks and a process to verify community-sourced game data.
- Mobile performance measurements and a documented support matrix.
- A secure backend contract before connecting generative AI; no provider key in browser code.

## 7. Reference library

- MDN Web Docs — Web performance best practices: https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Performance/Best_practices
- MDN — Web standards and defensive cross-browser design: https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started/Web_standards/The_web_standards_model
- web.dev — guidance for accessible, fast, secure, cross-browser experiences: https://web.dev/
- W3C — Web Platform Design Principles: https://www.w3.org/TR/2026/NOTE-design-principles-20260911/
- W3C — Web Sustainability Guidelines: https://www.w3.org/TR/web-sustainability-guidelines/

Revisit external references periodically; standards and browser behavior evolve.
