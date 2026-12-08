-- Protect curriculum content outside DRAFT status.

CREATE OR REPLACE FUNCTION vv_assert_draft_version(
  target_version_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  current_status TEXT;
BEGIN
  IF target_version_id IS NULL THEN
    RAISE EXCEPTION 'Curriculum version reference required'
      USING ERRCODE = '23514';
  END IF;

  SELECT status::TEXT
  INTO current_status
  FROM curriculum_versions
  WHERE id = target_version_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Curriculum version not found'
      USING ERRCODE = '23503';
  END IF;

  IF current_status <> 'DRAFT' THEN
    RAISE EXCEPTION 'Only draft curriculum content can be modified'
      USING ERRCODE = '23514';
  END IF;
END;
$$;


CREATE OR REPLACE FUNCTION vv_resolve_content_version(
  source_table TEXT,
  row_data JSONB
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
  version_id UUID;
BEGIN
  CASE source_table

    WHEN 'curriculum_units',
         'learning_concepts',
         'learning_concept_prerequisites'
    THEN
      version_id :=
        (row_data ->> 'curriculum_version_id')::UUID;

    WHEN 'learning_objectives',
         'learning_experiences',
         'learning_concept_translations'
    THEN
      SELECT curriculum_version_id
      INTO version_id
      FROM learning_concepts
      WHERE id =
        (row_data ->> 'learning_concept_id')::UUID;

    WHEN 'curriculum_unit_translations'
    THEN
      SELECT curriculum_version_id
      INTO version_id
      FROM curriculum_units
      WHERE id =
        (row_data ->> 'curriculum_unit_id')::UUID;

    WHEN 'learning_experience_translations'
    THEN
      SELECT concept.curriculum_version_id
      INTO version_id
      FROM learning_experiences experience
      JOIN learning_concepts concept
        ON concept.id = experience.learning_concept_id
      WHERE experience.id =
        (row_data ->> 'learning_experience_id')::UUID;

    ELSE
      RAISE EXCEPTION 'Unsupported curriculum content table';
  END CASE;

  RETURN version_id;
END;
$$;


CREATE OR REPLACE FUNCTION vv_protect_curriculum_content()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  old_version_id UUID;
  new_version_id UUID;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    old_version_id := vv_resolve_content_version(
      TG_TABLE_NAME,
      to_jsonb(OLD)
    );

    PERFORM vv_assert_draft_version(old_version_id);
  END IF;

  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    new_version_id := vv_resolve_content_version(
      TG_TABLE_NAME,
      to_jsonb(NEW)
    );

    PERFORM vv_assert_draft_version(new_version_id);
  END IF;

  IF TG_OP = 'UPDATE'
     AND old_version_id IS DISTINCT FROM new_version_id
  THEN
    RAISE EXCEPTION 'Content cannot move between curriculum versions'
      USING ERRCODE = '23514';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;


CREATE OR REPLACE FUNCTION vv_reject_curriculum_truncate()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Curriculum table truncation is prohibited'
    USING ERRCODE = '23514';
END;
$$;


DO $$
DECLARE
  table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'curriculum_units',
    'learning_concepts',
    'learning_objectives',
    'learning_experiences',
    'learning_concept_prerequisites',
    'curriculum_unit_translations',
    'learning_concept_translations',
    'learning_experience_translations'
  ]
  LOOP
    EXECUTE format(
      'CREATE TRIGGER protect_curriculum_content
       BEFORE INSERT OR UPDATE OR DELETE ON %I
       FOR EACH ROW
       EXECUTE FUNCTION vv_protect_curriculum_content()',
      table_name
    );

    EXECUTE format(
      'CREATE TRIGGER protect_curriculum_truncate
       BEFORE TRUNCATE ON %I
       FOR EACH STATEMENT
       EXECUTE FUNCTION vv_reject_curriculum_truncate()',
      table_name
    );
  END LOOP;
END;
$$;


CREATE OR REPLACE FUNCTION vv_protect_curriculum_version()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status::TEXT <> 'DRAFT' THEN
      RAISE EXCEPTION 'New curriculum versions must start as drafts'
        USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD.status::TEXT <> 'DRAFT' THEN
      RAISE EXCEPTION 'Non-draft curriculum versions cannot be deleted'
        USING ERRCODE = '23514';
    END IF;

    RETURN OLD;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.curriculum_id IS DISTINCT FROM OLD.curriculum_id
     OR NEW.version IS DISTINCT FROM OLD.version
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.created_by_user_id IS DISTINCT FROM OLD.created_by_user_id
  THEN
    RAISE EXCEPTION 'Curriculum version identity is immutable'
      USING ERRCODE = '23514';
  END IF;

  IF OLD.status::TEXT <> 'DRAFT'
     AND (
       NEW.title IS DISTINCT FROM OLD.title
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.default_locale IS DISTINCT FROM OLD.default_locale
       OR NEW.change_summary IS DISTINCT FROM OLD.change_summary
     )
  THEN
    RAISE EXCEPTION 'Non-draft version content is immutable'
      USING ERRCODE = '23514';
  END IF;

  IF OLD.status::TEXT IN ('PUBLISHED', 'ARCHIVED')
     AND (
       NEW.published_at IS DISTINCT FROM OLD.published_at
       OR NEW.published_by_user_id IS DISTINCT FROM OLD.published_by_user_id
       OR NEW.reviewed_by_user_id IS DISTINCT FROM OLD.reviewed_by_user_id
     )
  THEN
    RAISE EXCEPTION 'Publication metadata is immutable'
      USING ERRCODE = '23514';
  END IF;

  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  IF NOT (
    (OLD.status::TEXT = 'DRAFT'
      AND NEW.status::TEXT IN ('IN_REVIEW', 'ARCHIVED'))
    OR
    (OLD.status::TEXT = 'IN_REVIEW'
      AND NEW.status::TEXT IN ('CHANGES_REQUESTED', 'APPROVED'))
    OR
    (OLD.status::TEXT = 'CHANGES_REQUESTED'
      AND NEW.status::TEXT IN ('DRAFT', 'ARCHIVED'))
    OR
    (OLD.status::TEXT = 'APPROVED'
      AND NEW.status::TEXT IN ('PUBLISHED', 'CHANGES_REQUESTED'))
    OR
    (OLD.status::TEXT = 'PUBLISHED'
      AND NEW.status::TEXT = 'ARCHIVED')
  ) THEN
    RAISE EXCEPTION 'Invalid curriculum status transition'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;


CREATE TRIGGER protect_curriculum_version
BEFORE INSERT OR UPDATE OR DELETE
ON curriculum_versions
FOR EACH ROW
EXECUTE FUNCTION vv_protect_curriculum_version();


CREATE TRIGGER protect_curriculum_version_truncate
BEFORE TRUNCATE
ON curriculum_versions
FOR EACH STATEMENT
EXECUTE FUNCTION vv_reject_curriculum_truncate();
