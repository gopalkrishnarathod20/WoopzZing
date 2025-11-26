import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

interface FriendRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string | undefined;
}

export const FriendRequestDialog = ({ open, onOpenChange, userId }: FriendRequestDialogProps) => {
  const [uniqueId, setUniqueId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSendRequest = async () => {
    if (!userId || !uniqueId.trim()) return;

    setIsLoading(true);

    try {
      // Find user by unique_id
      const { data: targetUser, error: findError } = await supabase
        .from("profiles")
        .select("id")
        .eq("unique_id", uniqueId.trim().toLowerCase())
        .single();

      if (findError || !targetUser) {
        toast({
          variant: "destructive",
          title: "User not found",
          description: "No user found with that ID",
        });
        return;
      }

      if (targetUser.id === userId) {
        toast({
          variant: "destructive",
          title: "Error",
          description: "You cannot send a friend request to yourself",
        });
        return;
      }

      // Check if already friends
      const { data: existingFriendship } = await supabase
        .from("friendships")
        .select("id")
        .or(
          `and(user_id_1.eq.${userId},user_id_2.eq.${targetUser.id}),and(user_id_1.eq.${targetUser.id},user_id_2.eq.${userId})`
        )
        .single();

      if (existingFriendship) {
        toast({
          variant: "destructive",
          title: "Already friends",
          description: "You are already friends with this user",
        });
        return;
      }

      // Send friend request
      const { error: requestError } = await supabase.from("friend_requests").insert({
        sender_id: userId,
        receiver_id: targetUser.id,
        status: "pending",
      });

      if (requestError) {
        if (requestError.code === "23505") {
          toast({
            variant: "destructive",
            title: "Request already sent",
            description: "You have already sent a friend request to this user",
          });
        } else {
          throw requestError;
        }
        return;
      }

      toast({
        title: "Friend request sent!",
        description: "Your request has been sent successfully",
      });

      setUniqueId("");
      onOpenChange(false);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Friend</DialogTitle>
          <DialogDescription>
            Enter your friend's unique ID to send them a friend request
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="unique-id">Friend's Unique ID</Label>
            <Input
              id="unique-id"
              placeholder="e.g., abc123de"
              value={uniqueId}
              onChange={(e) => setUniqueId(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSendRequest}
            disabled={isLoading || !uniqueId.trim()}
            className="bg-gradient-primary"
          >
            {isLoading ? "Sending..." : "Send Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
