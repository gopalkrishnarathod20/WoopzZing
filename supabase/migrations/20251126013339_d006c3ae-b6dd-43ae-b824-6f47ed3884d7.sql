-- Add INSERT policy for friendships table
-- Users can create friendships when accepting friend requests
CREATE POLICY "Users can create friendships"
ON public.friendships
FOR INSERT
WITH CHECK (
  (user_id_1 = auth.uid() OR user_id_2 = auth.uid())
  AND
  -- Ensure there's an accepted friend request between these users
  EXISTS (
    SELECT 1 FROM public.friend_requests
    WHERE status = 'accepted'
    AND (
      (sender_id = user_id_1 AND receiver_id = user_id_2)
      OR
      (sender_id = user_id_2 AND receiver_id = user_id_1)
    )
  )
);