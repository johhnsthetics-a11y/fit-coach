SET lock_timeout = '5s';

UPDATE storage.buckets SET public = false WHERE id = 'workout-videos';

DROP POLICY IF EXISTS "authenticated checkin photos read" ON storage.objects;
DROP POLICY IF EXISTS "authenticated checkin photos insert" ON storage.objects;
DROP POLICY IF EXISTS "authenticated checkin photos update" ON storage.objects;
DROP POLICY IF EXISTS "authenticated checkin photos delete" ON storage.objects;

DROP POLICY IF EXISTS "coach workout videos read" ON storage.objects;
DROP POLICY IF EXISTS "coach workout videos insert" ON storage.objects;
DROP POLICY IF EXISTS "coach workout videos update" ON storage.objects;
DROP POLICY IF EXISTS "coach workout videos delete" ON storage.objects;

CREATE POLICY "coach workout videos read" ON storage.objects
FOR SELECT TO authenticated USING (
  bucket_id = 'workout-videos' AND EXISTS (
    SELECT 1 FROM public.workouts w
    WHERE w.id::text = split_part(storage.objects.name, '/', 1)
      AND w.coach_id = (SELECT auth.uid())
  )
);
CREATE POLICY "coach workout videos insert" ON storage.objects
FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'workout-videos' AND EXISTS (
    SELECT 1 FROM public.workouts w
    WHERE w.id::text = split_part(storage.objects.name, '/', 1)
      AND w.coach_id = (SELECT auth.uid())
  )
);
CREATE POLICY "coach workout videos update" ON storage.objects
FOR UPDATE TO authenticated USING (
  bucket_id = 'workout-videos' AND EXISTS (
    SELECT 1 FROM public.workouts w
    WHERE w.id::text = split_part(storage.objects.name, '/', 1)
      AND w.coach_id = (SELECT auth.uid())
  )
) WITH CHECK (
  bucket_id = 'workout-videos' AND EXISTS (
    SELECT 1 FROM public.workouts w
    WHERE w.id::text = split_part(storage.objects.name, '/', 1)
      AND w.coach_id = (SELECT auth.uid())
  )
);
CREATE POLICY "coach workout videos delete" ON storage.objects
FOR DELETE TO authenticated USING (
  bucket_id = 'workout-videos' AND EXISTS (
    SELECT 1 FROM public.workouts w
    WHERE w.id::text = split_part(storage.objects.name, '/', 1)
      AND w.coach_id = (SELECT auth.uid())
  )
);

-- Legacy native clients sign directly through Storage, with a student JWT.
-- Private helpers read ownership despite coach-only table RLS; no arbitrary user argument.
CREATE OR REPLACE FUNCTION private.coachfit_student_can_read_workout_video(object_name text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.workouts w
    JOIN public.students s ON s.id = w.student_id AND s.coach_id = w.coach_id
    JOIN public.student_invites i ON i.student_id = s.id AND i.coach_id = s.coach_id
    WHERE w.id::text = split_part(object_name, '/', 1)
      AND s.auth_user_id = (SELECT auth.uid())
      AND w.active AND w.publication_status = 'published'
      AND public.coachfit_student_financial_access_by_invite(i.code)
  );
$function$;
REVOKE ALL ON FUNCTION private.coachfit_student_can_read_workout_video(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.coachfit_student_can_read_workout_video(text) TO authenticated;
CREATE POLICY "student assigned workout video read" ON storage.objects
FOR SELECT TO authenticated USING (
  bucket_id = 'workout-videos'
  AND private.coachfit_student_can_read_workout_video(name)
);

CREATE OR REPLACE FUNCTION private.coachfit_student_can_read_checkin_photo(object_name text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.checkins c
    JOIN public.students s ON s.id = c.student_id
    WHERE c.id::text IN (split_part(object_name, '/', 1), split_part(object_name, '/', 2))
      AND s.auth_user_id = (SELECT auth.uid())
  );
$function$;
REVOKE ALL ON FUNCTION private.coachfit_student_can_read_checkin_photo(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.coachfit_student_can_read_checkin_photo(text) TO authenticated;
CREATE POLICY "student own checkin photos read" ON storage.objects
FOR SELECT TO authenticated USING (
  bucket_id = 'checkin-photos' AND private.coachfit_student_can_read_checkin_photo(name)
);

-- A secret invite in a known path allows signing, not discovering other invite paths.
ALTER POLICY "student invite can read checkin photos" ON storage.objects USING (
  bucket_id = 'checkin-photos'
  AND storage.allow_any_operation(ARRAY['object.sign', 'object.sign_many', 'object.get_authenticated'])
  AND private.coachfit_valid_student_checkin_photo_path(name)
);
ALTER POLICY "coach can update checkin photos" ON storage.objects
WITH CHECK (
  bucket_id = 'checkin-photos' AND EXISTS (
    SELECT 1 FROM public.checkins c JOIN public.students s ON s.id = c.student_id
    WHERE c.id::text IN (split_part(storage.objects.name, '/', 1), split_part(storage.objects.name, '/', 2))
      AND s.coach_id = (SELECT auth.uid())
  )
);

-- Verified identical non-unique indexes; retain invoices_student_idx.
DROP INDEX IF EXISTS public.invoices_student_id_idx;

