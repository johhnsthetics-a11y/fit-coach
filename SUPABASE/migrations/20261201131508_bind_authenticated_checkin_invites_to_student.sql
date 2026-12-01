SET lock_timeout = '5s';
-- Logged-in users must use their own account scope; legacy anonymous invite links remain capabilities.
ALTER POLICY "student invite can read checkin photos" ON storage.objects TO anon;
ALTER POLICY "student invite can upload checkin photos" ON storage.objects WITH CHECK (
  bucket_id = 'checkin-photos'
  AND private.coachfit_valid_student_checkin_photo_path(name)
  AND (
    (SELECT auth.uid()) IS NULL
    OR private.coachfit_student_can_read_checkin_photo(name)
  )
);

