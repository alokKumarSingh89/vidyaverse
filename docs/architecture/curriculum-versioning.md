# Curriculum Versioning and Interactive Experiences

## Ownership

Curriculum Service owns:

- Curriculum definitions
- Curriculum versions
- Hierarchical curriculum units
- Learning concepts
- Learning objectives
- Concept prerequisites
- Interactive experience definitions
- Content translations

Learning Service will own learner activity,
progress and mastery.

## Version Lifecycle

DRAFT
IN_REVIEW
CHANGES_REQUESTED
APPROVED
PUBLISHED
ARCHIVED

Only draft versions may be edited through future
application write services.

Published content must remain immutable.

A new version must be created when published
learning content requires modification.

Only one version per curriculum may be published
at a given time.

## Interactive Experience Configuration

Experiences use declarative JSON configuration.

Configurations must be validated before persistence
through application write services.

Supported configuration includes:

- Renderer identifier and version
- Configuration schema version
- Camera position and target
- Primitive objects
- Asset identifiers
- Object transformations
- Interaction capabilities
- Simulation parameters
- Accessibility requirements
- Learning objective references

Arbitrary executable code is not supported.

External assets must be resolved through a trusted
asset management service.

## Version Isolation

Composite foreign keys prevent:

- Parent units belonging to another version.
- Concepts referencing units from another version.
- Prerequisites referencing concepts from another version.

## Graph Integrity

Application services must validate the complete
dependency graph before creating or changing edges.

Graph validation and persistence must occur under
a shared transactional locking policy.

## Localization

Curriculum units, concepts and experiences support
independent translations.

English is the initial default language.

Hindi is the initial additional language.

## Security

Identity references are external UUIDs.

Curriculum Service does not create cross-database
foreign keys into Identity Service.

Future administrative write operations require
authentication and authorization.

AI-generated configurations must undergo schema
validation and educational review.

## Current Limitations

- Lifecycle policy utilities are not yet connected
  to administrative write services.
- Published content immutability is not yet enforced
  across all database writers.
- Indirect graph cycles are not prevented by database
  constraints alone.
- Transactional graph mutation services are pending.
- Objective ownership validation is pending for
  arbitrary experience writes.
- Asset resolution and asset security are pending.
- Renderer capability implementation is pending.
- Accessibility flags describe intended capabilities,
  not verified renderer behavior.
- Seed content is illustrative and not an officially
  reviewed school syllabus.
