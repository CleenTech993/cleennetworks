ALTER TABLE public.mood_boost_topics
  DROP CONSTRAINT IF EXISTS mood_boost_topics_created_by_fkey,
  DROP CONSTRAINT IF EXISTS mood_boost_topics_reviewed_by_fkey;

ALTER TABLE public.mood_boost_content
  DROP CONSTRAINT IF EXISTS mood_boost_content_created_by_fkey,
  DROP CONSTRAINT IF EXISTS mood_boost_content_reviewed_by_fkey;

ALTER TABLE public.mood_boost_feedback
  DROP CONSTRAINT IF EXISTS mood_boost_feedback_user_id_fkey;

ALTER TABLE public.mood_boost_history
  DROP CONSTRAINT IF EXISTS mood_boost_history_user_id_fkey;

ALTER TABLE public.mood_boost_user_preferences
  DROP CONSTRAINT IF EXISTS mood_boost_user_preferences_user_id_fkey;