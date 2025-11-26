-- Drop the existing policy
DROP POLICY IF EXISTS "Users can create friendships" ON public.friendships;

-- Create updated policy that checks for pending requests
CREATE POLICY "Users can create friendships"
ON public.friendships
FOR INSERT
WITH CHECK (
  (user_id_1 = auth.uid() OR user_id_2 = auth.uid())
  AND
  -- Ensure there's a pending friend request between these users that the current user can accept
  EXISTS (
    SELECT 1 FROM public.friend_requests
    WHERE status = 'pending'
    AND (
      -- Current user is the receiver accepting the request
      (receiver_id = auth.uid() AND 
       ((sender_id = user_id_1 AND receiver_id = user_id_2) OR 
        (sender_id = user_id_2 AND receiver_id = user_id_1)))
    )
  )
);