# NEXORA SUPER IA — Algorithm Research & Engineering

## Mission
The Algorithm Engine is a first-class platform capability. It researches established methods, formalizes problems, designs candidate algorithms, implements them, verifies correctness, benchmarks alternatives and records reproducible evidence.

## Research curriculum
1. Foundations: discrete mathematics, logic, proof techniques, asymptotic notation, recurrences and computational models.
2. Data structures: arrays, linked structures, stacks, queues, hash tables, trees, heaps, tries, disjoint sets and graph representations.
3. Design paradigms: brute force, divide-and-conquer, greedy methods, dynamic programming, backtracking, branch-and-bound, randomized and approximation algorithms.
4. Graph and network algorithms: traversal, topological ordering, shortest paths, spanning trees, flow and matching.
5. Text and information: string matching, indexing, compression, parsing, retrieval and streaming.
6. Optimization: constraint solving, scheduling, caching, resource allocation and multi-objective optimization.
7. AI and data: numerical methods, gradient-based optimization, search/planning, inference, ranking, clustering and evaluation.
8. Systems: concurrency, parallelism, distributed algorithms, memory locality and energy-aware computation.
9. Security: cryptographic primitives only through established, reviewed libraries; protocol analysis and defensive algorithms.
10. Algorithmic accountability: data quality, bias, privacy, explainability and limits of automated decisions.

## Engineering lifecycle
Problem specification -> baseline -> candidate design -> correctness argument -> complexity analysis -> implementation -> unit/property/differential tests -> fuzzing -> benchmarks -> security review -> human approval -> versioned release.

Every candidate records:
- Problem definition, assumptions and input constraints.
- Algorithm family and reason for selection.
- Correctness invariants or proof sketch.
- Time and space complexity, including worst/average/expected case where relevant.
- Reference implementation and test corpus.
- Baseline comparison and reproducible benchmark environment.
- Known limitations, security considerations and license/provenance.
- Reviewer decision and rollback target.

## Required verification
- Unit and boundary tests.
- Property-based and randomized tests where appropriate.
- Differential testing against a trusted baseline.
- Fuzzing for parsers and untrusted inputs.
- Static analysis and dependency review.
- Benchmarks on representative datasets; report distributions, not a single flattering timing.
- Regression tests for every confirmed defect.

No algorithm is accepted merely because generated code compiles or passes one example. Claims of novelty require literature and prior-art review; otherwise label it an adaptation or implementation.

## Safety and governance
- The engine does not autonomously deploy algorithms into privileged or production paths.
- Generated code executes in a restricted, disposable environment with no secrets and no network by default.
- Cryptography, authentication, access control and safety-critical code must use vetted implementations and specialist review.
- The Permission Manager mediates tool access and records actions.
- Data used in experiments must be authorized, minimized and documented.

## Foundation 0.1.0
The Android prototype contains educational merge-sort and binary-search implementations with deterministic unit tests. This is a starting sample, not an autonomous algorithm discovery system or production code generator.
