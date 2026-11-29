ALTER TABLE users ADD COLUMN explanation_language text NOT NULL DEFAULT 'ru'
  CHECK (explanation_language IN ('ru', 'en')),
  ADD COLUMN study_weekdays smallint[]
  CHECK (study_weekdays IS NULL OR (cardinality(study_weekdays) BETWEEN 1 AND 7
    AND array_position(study_weekdays, NULL) IS NULL AND study_weekdays <@ ARRAY[0,1,2,3,4,5,6]::smallint[]));

ALTER TABLE program_topics ADD COLUMN verified_en boolean NOT NULL DEFAULT false;
ALTER TABLE program_topics ADD CONSTRAINT verified_en_has_study
  CHECK (NOT verified_en OR (study_content IS NOT NULL AND study_content ? 'en'));

CREATE OR REPLACE FUNCTION reset_program_topic_verification() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.study_content - 'en') IS DISTINCT FROM (OLD.study_content - 'en') THEN
    NEW.verified := false;
  END IF;
  IF (NEW.study_content -> 'en') IS DISTINCT FROM (OLD.study_content -> 'en')
     OR (NEW.study_content -> 'contrastExamples') IS DISTINCT FROM (OLD.study_content -> 'contrastExamples')
     OR (NEW.study_content -> 'exampleChunks') IS DISTINCT FROM (OLD.study_content -> 'exampleChunks') THEN
    NEW.verified_en := false;
  END IF;
  RETURN NEW;
END;
$$;
