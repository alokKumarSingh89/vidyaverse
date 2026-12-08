# ADR-0002: Extensible Curriculum Model

## Status

Proposed

## Context

VidyaVerse is an interactive education platform covering
LKG through Master's degree.

The platform must not assume that all learners follow
a school grade-based curriculum.

## Decision

Model education using independently configurable entities:

- Education system
- Academic authority
- Education stage
- Academic program
- Academic level
- Academic term
- Subject or course
- Curriculum
- Curriculum version
- Curriculum unit
- Learning concept
- Learning objective
- Learning prerequisite
- Localization

Academic authorities may represent school boards,
universities, institutions or independent organizations.

Academic levels support kindergarten, grades,
academic years and configurable levels.

Academic terms support annual, semester, trimester,
quarter and flexible structures.

Curriculum units use a hierarchical structure rather
than a fixed chapter-topic-subtopic depth.

Subjects and courses may be shared across programs
through explicit curriculum associations.

Higher education supports credits, electives,
laboratories, projects, internships and dissertations.

Published curriculum versions must remain immutable.

Translations must be associated with the appropriate
curriculum content version.

Curriculum data belongs to the Curriculum Service.

Identity data remains owned by the Identity Service.

Cross-service identifiers must not create cross-database
foreign keys.

## Initial content pilot

CBSE Class 6-8 Mathematics.

This pilot does not restrict the supported product scope.

## Early childhood requirements

- Age-appropriate content
- Audio-assisted learning
- Visual learning
- Parent-mediated access
- Minimal text requirements
- Child privacy and safeguarding

## Higher education requirements

- Degree programs
- Specializations
- Semester-based courses
- Academic credits
- Prerequisites
- Electives
- Laboratory work
- Research and dissertations

## Consequences

The flexible model requires more explicit relationships,
validation and publishing controls.

It avoids redesigning the entire curriculum database
when introducing higher education or new academic systems.
