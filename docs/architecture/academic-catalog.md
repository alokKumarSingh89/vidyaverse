# VidyaVerse Academic Catalog

## Scope

LKG through Master's degree.

## Academic Structure

Education System
Academic Authority
Education Stage
Academic Program
Academic Level
Academic Term
Subject
Program Course
Curriculum

## Supported Programs

- Early childhood education
- School education
- Certificate programs
- Diploma programs
- Bachelor's degree
- Integrated degree
- Master's degree
- Professional education

## Academic Flexibility

Programs support configurable academic levels and terms.

Academic levels are not restricted to school grades.

Terms may represent semesters, annual periods,
trimesters, quarters or flexible learning modules.

Program courses associate reusable subjects with
academic terms and optional specializations.

## Higher Education

The academic model supports:

- Credits
- Core subjects
- Elective subjects
- Laboratory courses
- Projects
- Internships
- Thesis
- Dissertation
- Specializations

## Database Integrity

Composite foreign keys prevent:

- Terms referencing levels from another program.
- Courses referencing terms from another program.
- Courses referencing unrelated specializations.

Database constraints prevent negative credits,
negative learning hours and invalid ordering.

## Localization

Program, level and subject translations are stored
independently from their base records.

Initial languages:

- English
- Hindi

Additional languages do not require schema changes.

Locale resolution order:

1. Exact requested locale.
2. Base language.
3. English.
4. Default catalog name.

## Interactive Learning

Academic structures organize content but do not
determine its rendering technology.

A course can contain multiple curriculum units.

Each curriculum unit can contain learning concepts.

Each learning concept can reference multiple
versioned interactive learning experiences.

Examples:

- LKG: object counting and shape manipulation.
- School mathematics: geometry and graph interaction.
- Physics: force and motion simulations.
- Engineering: interactive machine assembly.
- Postgraduate: advanced scientific visualization.

## Seed Data

Seed records are development catalog examples.

Degree durations, credits and course associations
are illustrative and are not official qualifications.

Official curriculum alignment requires verified
academic sources and reviewed curriculum versions.

## Current Limitations

- No administrative catalog APIs yet.
- No academic calendar or enrollment management.
- No elective selection workflow.
- No curriculum versioning or publishing yet.
- No prerequisite graph yet.
- No interactive rendering implementation yet.
- Translation coverage is currently partial.
