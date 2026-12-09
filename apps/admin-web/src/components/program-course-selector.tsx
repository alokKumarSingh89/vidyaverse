'use client';

import { useState } from 'react';

import type { ProgramCourseOption } from '@/lib/server/program-course-options';

interface Reference {
  readonly id: string;
  readonly name: string;
  readonly code: string;
}

function uniqueReferences(references: readonly Reference[]): Reference[] {
  return Array.from(new Map(references.map((item) => [item.id, item])).values()).sort(
    (left, right) => left.name.localeCompare(right.name),
  );
}

export function ProgramCourseSelector({
  courses,
}: {
  readonly courses: readonly ProgramCourseOption[];
}) {
  const [authorityId, setAuthorityId] = useState('');
  const [programId, setProgramId] = useState('');
  const [levelId, setLevelId] = useState('');
  const [termId, setTermId] = useState('');
  const [courseId, setCourseId] = useState('');

  const authorities = uniqueReferences(courses.map((course) => course.authority));

  const authorityCourses = courses.filter(
    (course) => !authorityId || course.authority.id === authorityId,
  );

  const programs = uniqueReferences(authorityCourses.map((course) => course.program));

  const programCourses = authorityCourses.filter(
    (course) => !programId || course.program.id === programId,
  );

  const levels = uniqueReferences(programCourses.map((course) => course.level));

  const levelCourses = programCourses.filter((course) => !levelId || course.level.id === levelId);

  const terms = uniqueReferences(levelCourses.map((course) => course.term));

  const availableCourses = levelCourses.filter((course) => !termId || course.term.id === termId);

  const selected = availableCourses.find((course) => course.value === courseId);

  return (
    <section className="min-w-0 space-y-4">
      <div>
        <h3 className="text-base font-semibold text-heading">Academic placement</h3>

        <p className="vv-help-text">Filter the academic catalog to select an active course.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="vv-field">
          <label htmlFor="course-authority" className="vv-label">
            Academic authority
          </label>

          <select
            id="course-authority"
            className="vv-select"
            value={authorityId}
            onChange={(event) => {
              setAuthorityId(event.target.value);
              setProgramId('');
              setLevelId('');
              setTermId('');
              setCourseId('');
            }}
          >
            <option value="">All authorities</option>

            {authorities.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.code})
              </option>
            ))}
          </select>
        </div>

        <div className="vv-field">
          <label htmlFor="course-program" className="vv-label">
            Academic program
          </label>

          <select
            id="course-program"
            className="vv-select"
            value={programId}
            onChange={(event) => {
              setProgramId(event.target.value);
              setLevelId('');
              setTermId('');
              setCourseId('');
            }}
          >
            <option value="">All programs</option>

            {programs.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.code})
              </option>
            ))}
          </select>
        </div>

        <div className="vv-field">
          <label htmlFor="course-level" className="vv-label">
            Academic level
          </label>

          <select
            id="course-level"
            className="vv-select"
            value={levelId}
            onChange={(event) => {
              setLevelId(event.target.value);
              setTermId('');
              setCourseId('');
            }}
          >
            <option value="">All levels</option>

            {levels.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.code})
              </option>
            ))}
          </select>
        </div>

        <div className="vv-field">
          <label htmlFor="course-term" className="vv-label">
            Academic term
          </label>

          <select
            id="course-term"
            className="vv-select"
            value={termId}
            onChange={(event) => {
              setTermId(event.target.value);
              setCourseId('');
            }}
          >
            <option value="">All terms</option>

            {terms.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="vv-field">
        <label htmlFor="programCourseId" className="vv-label">
          Program course
          <span aria-hidden="true" className="ml-1 text-red-700">
            *
          </span>
        </label>

        <select
          id="programCourseId"
          name="programCourseId"
          aria-describedby="program-course-help"
          className="vv-select"
          required
          value={courseId}
          onChange={(event) => setCourseId(event.target.value)}
        >
          <option value="">Select a program course</option>

          {availableCourses.map((course) => (
            <option key={course.value} value={course.value}>
              {course.label} — {course.authority.name} / {course.program.name} / {course.level.name}{' '}
              / {course.term.name}
              {course.specialization ? ` / ${course.specialization.name}` : ''}
            </option>
          ))}
        </select>

        <p id="program-course-help" className="vv-help-text">
          Select the academic program course associated with this curriculum.
        </p>

        <p className="vv-help-text" role="status">
          {availableCourses.length} available courses
        </p>
      </div>

      {selected && (
        <div className="vv-card-muted space-y-1 p-3">
          <p className="font-medium text-heading">{selected.subject.name}</p>

          <p className="vv-help-text">
            {selected.authority.name} / {selected.program.name}
            {' / '}
            {selected.level.name} / {selected.term.name}
          </p>

          {selected.specialization && (
            <p className="vv-help-text">Specialization: {selected.specialization.name}</p>
          )}
        </div>
      )}

      {availableCourses.length === 0 && (
        <p className="vv-alert vv-alert-warning text-sm">
          No active courses match the selected academic filters.
        </p>
      )}
    </section>
  );
}
